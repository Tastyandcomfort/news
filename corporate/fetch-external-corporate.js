// corporate/fetch-external-corporate.js — Clean 6h Sync (Official Employment Records Only: UK GOV.UK & US EEOC)
const fs = require('node:fs/promises');
const path = require('node:path');

const DATA_PATH = path.resolve(process.cwd(), 'corporate', 'corporate.json');

const HEADERS = {
  'User-Agent': 'T&C-News-Hub/1.0 (muralimanohar.in@gmail.com)',
  'Accept': 'application/json, application/rss+xml, application/xml, text/xml, */*'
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
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function toIsoDate(raw) {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const d = new Date(raw);
  return isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

async function fetchTimed(url, timeoutMs = 14000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally {
    clearTimeout(t);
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
    if (!link) link = decodeEntities(b.match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] || '').trim();
    const pubDate = getTag('pubDate') || getTag('updated') || getTag('published');
    const description = stripTags(getTag('description') || getTag('summary'));
    if (title && link) items.push({ title, link, caseDate: toIsoDate(pubDate), description });
  }
  return items;
}

async function main() {
  let existing = [];
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) existing = parsed.filter(r => /^TC-/i.test(String(r.id || '')));
  } catch {}

  const external = [];

  try {
    const ukRaw = await fetchTimed('https://www.gov.uk/api/search.json?filter_format=employment_tribunal_decision&count=20&order=-public_timestamp');
    const ukJson = JSON.parse(ukRaw);
    for (const r of (ukJson.results || [])) {
      const url = r.link ? new URL(r.link, 'https://www.gov.uk').href : '';
      if (!url) continue;
      const title = stripTags(r.title || '');
      const companyGuess = title.split(/\bv\.?\b/i).pop()?.split(':')[0]?.trim() || 'UK Tribunal Decision';
      external.push({
        id: `EXT-UK-${Buffer.from(url).toString('base64url').slice(-8)}`,
        company_name: companyGuess,
        case_date: (r.public_timestamp || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
        jurisdiction: 'United Kingdom',
        status: 'Published Tribunal Decision',
        title,
        summary: stripTags(r.description || '') || 'Published official decision on GOV.UK Employment Tribunal Decisions.',
        source_name: 'GOV.UK Employment Tribunals',
        source_url: url
      });
    }
  } catch (err) {
    console.warn('[UK Tribunal] Skipped:', err.message);
  }

  try {
    const eeocXml = await fetchTimed('https://www.eeoc.gov/rss.xml');
    for (const it of parseRssXml(eeocXml).slice(0, 15)) {
      external.push({
        id: `EXT-US-${Buffer.from(it.link).toString('base64url').slice(-8)}`,
        company_name: it.title.split(/\s+(?:Sues|Settles|Resolves|to Pay)\s+/i)[0]?.trim() || 'U.S. EEOC Matter',
        case_date: it.caseDate,
        jurisdiction: 'United States',
        status: 'Official Agency Release',
        title: it.title,
        summary: it.description || it.title,
        source_name: 'U.S. EEOC Official',
        source_url: it.link
      });
    }
  } catch (err) {
    console.warn('[EEOC] Skipped:', err.message);
  }

  const merged = [...existing, ...external].slice(0, 100);
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  console.log(`Synced clean employment records. Total: ${merged.length}`);
}

main().catch((err) => {
  console.warn('Clean corporate sync exited safely:', err.message);
  process.exit(0);
});
