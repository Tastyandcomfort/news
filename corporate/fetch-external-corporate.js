// corporate/fetch-external-corporate.js — Resilient 6h External Feeds (SEBI, SEC Litigation, Google News)
const fs = require('node:fs/promises');
const path = require('node:path');

const DATA_PATH = path.resolve(process.cwd(), 'corporate', 'corporate.json');

const SEC_HEADERS = {
  'User-Agent': 'T&C-News-Hub/1.0 (muralimanohar.in@gmail.com)',
  'Accept': 'application/rss+xml, application/xml, text/xml, */*'
};

const STANDARD_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml, application/xml, text/xml, */*',
  'Accept-Language': 'en-IN,en;q=0.9'
};

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function toIsoDate(raw) {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const d = new Date(raw);
  if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

async function fetchTextTimed(url, headers = STANDARD_HEADERS, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, redirect: 'follow', signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseRssXml(xmlText) {
  const items = [];
  const blocks = String(xmlText || '').match(/<(?:item|entry)[\s>][\s\S]*?<\/(?:item|entry)>/gi) || [];
  for (const b of blocks) {
    const getTag = (tag) => {
      const m = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? decodeEntities(m[1]).trim() : '';
    };
    const title = stripTags(getTag('title'));
    let link = getTag('link').replace(/<[^>]+>/g, '').trim();
    if (!link) {
      const href = b.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (href?.[1]) link = decodeEntities(href[1]).trim();
    }
    const pubDate = getTag('pubDate') || getTag('updated') || getTag('published') || getTag('dc:date');
    const description = stripTags(getTag('description') || getTag('summary'));
    const sourceTag = stripTags(getTag('source'));
    if (!title || !link) continue;
    items.push({ title, link, pubDate, caseDate: toIsoDate(pubDate), description, sourceTag });
  }
  return items;
}

async function fetchFirstWorkingFeed(label, urls, headers = STANDARD_HEADERS) {
  for (const url of urls) {
    try {
      const xml = await fetchTextTimed(url, headers, 15000);
      const parsed = parseRssXml(xml);
      if (parsed.length > 0) {
        console.log(`[${label}] OK (${parsed.length} items) from ${url}`);
        return parsed;
      }
      console.warn(`[${label}] Empty RSS from ${url}`);
    } catch (err) {
      console.warn(`[${label}] Failed ${url}: ${err.message}`);
    }
  }
  return [];
}

function extractSebiCompany(title) {
  const m =
    title.match(/in\s+the\s+matter\s+of\s+(?:M\/s\.?\s+)?([^,.;(\n]{3,75})/i) ||
    title.match(/against\s+(?:M\/s\.?\s+)?([^,.;(\n]{3,75})/i) ||
    title.match(/M\/s\.?\s+([^,.;(\n]{3,70})/i);
  if (m?.[1]) return m[1].replace(/\s+(?:Ltd\.?|Limited|Pvt\.?\s*Ltd\.?|and\s+ors\.?)$/i, (x) => ` ${x.trim()}`).trim();
  return 'SEBI Enforcement Matter';
}

function extractSecCompany(title) {
  const m =
    title.match(/SEC\s+(?:Charges|Sues|Settles\s+With|Obtains[^:]*Against)\s+([^,;:(]{3,75})/i) ||
    title.match(/\bv\.\s+([^,;:(]{3,70})/i);
  return m?.[1] ? m[1].trim() : 'U.S. SEC Enforcement Matter';
}

function extractNewsCompany(cleanTitle, fallbackSource) {
  const m =
    cleanTitle.match(/^([A-Z][A-Za-z0-9&.'\-\s]{2,45}?)\s+(?:faces|sued|fires|lays off|ordered|accused|settles|retaliates|loses|hit with|probe|terminated|reinstated)/) ||
    cleanTitle.match(/\b(?:against|at)\s+([A-Z][A-Za-z0-9&.'\-\s]{2,45}?)(?:\s+(?:over|for|after|in|amid|on)\b|,|$)/);
  if (m?.[1]) return m[1].trim();
  return `Reported Case (${fallbackSource || 'News Wire'})`;
}

function mapNewsCategory(text) {
  const t = text.toLowerCase();
  if (/forced resignation|coerced resignation/i.test(t)) return 'Forced Resignation';
  if (/wrongful termination|unfair dismissal|illegal termination/i.test(t)) return 'Wrongful Termination';
  if (/whistleblower/i.test(t)) return 'Whistleblower Suppression';
  if (/retaliation|retaliatory/i.test(t)) return 'Retaliation';
  if (/provident fund|epfo|unpaid dues|gratuity|unpaid wages/i.test(t)) return 'Unpaid Dues / PF Breach';
  return 'Regulatory / Statutory Violation';
}

function nextExtId(records) {
  const year = new Date().getUTCFullYear();
  let maxNum = 0;
  for (const r of records) {
    const m = String(r.id || '').match(/^EXT-\d{4}-(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return () => {
    maxNum += 1;
    return `EXT-${year}-${String(maxNum).padStart(3, '0')}`;
  };
}

async function main() {
  let existing = [];
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) existing = parsed;
  } catch (err) {
    console.warn('Could not read existing corporate.json, starting fresh:', err.message);
  }

  const [sebiRaw, secRaw, ...newsBuckets] = await Promise.all([
    fetchFirstWorkingFeed('SEBI', [
      'https://www.sebi.gov.in/sebirss.xml',
      'https://sebi.gov.in/sebirss.xml',
      'https://www.sebi.gov.in/sebirss.xml?lang=en'
    ]),
    fetchFirstWorkingFeed('SEC', [
      'https://www.sec.gov/enforcement-litigation/litigation-releases/rss',
      'https://www.sec.gov/rss/litigation/litreleases.xml'
    ], SEC_HEADERS),
    ...[
      {
        label: 'News-ForcedResignation',
        urls: [
          'https://news.google.com/rss/search?q=%22forced+resignation%22+company+OR+employee&hl=en-IN&gl=IN&ceid=IN:en',
          'https://news.google.com/rss/search?q=%22forced+resignation%22&hl=en-US&gl=US&ceid=US:en'
        ]
      },
      {
        label: 'News-WrongfulTermination',
        urls: [
          'https://news.google.com/rss/search?q=%22wrongful+termination%22+OR+%22labour+tribunal%22&hl=en-IN&gl=IN&ceid=IN:en',
          'https://news.google.com/rss/search?q=%22wrongful+termination%22&hl=en-US&gl=US&ceid=US:en'
        ]
      },
      {
        label: 'News-Whistleblower',
        urls: [
          'https://news.google.com/rss/search?q=%22whistleblower%22+%22retaliation%22+company&hl=en-IN&gl=IN&ceid=IN:en',
          'https://news.google.com/rss/search?q=%22whistleblower%22+retaliation&hl=en-US&gl=US&ceid=US:en'
        ]
      }
    ].map(q => fetchFirstWorkingFeed(q.label, q.urls))
  ]);

  const candidates = [];

  for (const it of sebiRaw.slice(0, 15)) {
    const isOrder = /\b(order|adjudication|settlement|disposal|penalty|directions)\b/i.test(`${it.title} ${it.description}`);
    candidates.push({
      company_name: extractSebiCompany(it.title),
      employee_name: 'N/A (Corporate / Regulatory)',
      case_date: it.caseDate,
      category: 'Regulatory / Statutory Violation',
      verification_status: isOrder ? 'VERIFIED ORDER' : 'OFFICIAL FILING',
      record_stage: 'Regulatory Notice / Order',
      unlawful_act: it.title,
      summary: it.description || it.title,
      source_name: 'SEBI Official',
      source_url: it.link,
      pdf_url: /\.pdf$/i.test(it.link) ? it.link : '',
      company_response: 'Official Regulatory Record'
    });
  }

  for (const it of secRaw.slice(0, 15)) {
    const isOrder = /\b(judgment|order|penalty|settlement|enjoined)\b/i.test(`${it.title} ${it.description}`);
    candidates.push({
      company_name: extractSecCompany(it.title),
      employee_name: 'N/A (Corporate / Regulatory)',
      case_date: it.caseDate,
      category: 'Regulatory / Statutory Violation',
      verification_status: isOrder ? 'VERIFIED ORDER' : 'OFFICIAL FILING',
      record_stage: 'Court / Tribunal Order',
      unlawful_act: it.title,
      summary: it.description || it.title,
      source_name: 'U.S. SEC Litigation Releases',
      source_url: it.link,
      pdf_url: /\.pdf$/i.test(it.link) ? it.link : '',
      company_response: 'Official SEC Litigation Release'
    });
  }

  for (const bucket of newsBuckets) {
    for (const it of bucket.slice(0, 6)) {
      const splitParts = it.title.split(/\s+-\s+/);
      const publisher = it.sourceTag || (splitParts.length > 1 ? splitParts.pop().trim() : 'News Report');
      const cleanTitle = splitParts.join(' - ').trim() || it.title;
      const isCourt = /\b(court|tribunal|lawsuit|judge|nlrb|ordered|verdict|ruling)\b/i.test(`${cleanTitle} ${it.description}`);

      candidates.push({
        company_name: extractNewsCompany(cleanTitle, publisher),
        employee_name: 'Reported Claimant / Employee',
        case_date: it.caseDate,
        category: mapNewsCategory(`${cleanTitle} ${it.description}`),
        verification_status: 'REPORTED ALLEGATION',
        record_stage: isCourt ? 'Active Docket / Cause List' : 'Employee Document / Pre-Filing Record',
        unlawful_act: cleanTitle,
        summary: it.description && it.description !== cleanTitle ? it.description : `${cleanTitle} (Reported by ${publisher}).`,
        source_name: publisher,
        source_url: it.link,
        pdf_url: '',
        company_response: 'Pending / Right-of-reply open'
      });
    }
  }

  // Deduplicate by source_url and normalized title+date, preserving all existing entries
  const seenUrls = new Set(existing.map(r => String(r.source_url || '').trim().toLowerCase()).filter(Boolean));
  const seenKeys = new Set(
    existing.map(r => `${String(r.unlawful_act || '').toLowerCase().replace(/[^a-z0-9]+/g, '')}::${r.case_date || ''}`)
  );

  const allocId = nextExtId(existing);
  const newEntries = [];

  for (const c of candidates) {
    const normUrl = String(c.source_url || '').trim().toLowerCase();
    const normKey = `${String(c.unlawful_act || '').toLowerCase().replace(/[^a-z0-9]+/g, '')}::${c.case_date || ''}`;
    if ((normUrl && seenUrls.has(normUrl)) || seenKeys.has(normKey)) continue;
    if (normUrl) seenUrls.add(normUrl);
    seenKeys.add(normKey);

    newEntries.push({
      id: allocId(),
      ...c
    });
  }

  if (newEntries.length === 0) {
    console.log('No new corporate records found (corporate.json left intact).');
    return;
  }

  // Keep manually approved TC-... entries pinned first, or sort newest date while preserving TC entries safely
  const manualEntries = existing.filter(r => /^TC-/i.test(String(r.id || '')));
  const externalEntries = [...newEntries, ...existing.filter(r => !/^TC-/i.test(String(r.id || '')))]
    .sort((a, b) => String(b.case_date || '').localeCompare(String(a.case_date || '')))
    .slice(0, 250);

  const merged = [...manualEntries, ...externalEntries];
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  console.log(`Merged ${newEntries.length} new external records. Total in corporate.json: ${merged.length}`);
}

main().catch((err) => {
  console.warn('External fetch exited safely:', err.message);
  process.exit(0);
});
