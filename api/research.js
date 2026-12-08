
// api/research.js — CORS-Safe Primary Documents & Archival Media Search (DocumentCloud + Internet Archive)
const HEADERS = {
  'User-Agent': 'T&C-News-Hub/1.0 (muralimanohar.in@gmail.com)',
  'Accept': 'application/json, text/plain, */*'
};

function stripTags(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJsonTimed(url, timeoutMs = 9000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function searchDocumentCloud(q) {
  const url = `https://api.www.documentcloud.org/api/documents/search/?q=${encodeURIComponent(q)}&per_page=8`;
  const data = await fetchJsonTimed(url, 9000);
  const list = Array.isArray(data?.results) ? data.results : [];
  return list.map((doc) => {
    const org = doc.organization?.name || 'Investigative Archive';
    const pages = doc.pages ? `${doc.pages} pages • ` : '';
    const canon = doc.canonical_url || `https://www.documentcloud.org/documents/${doc.id}`;
    const thumb = (doc.asset_url && doc.id)
      ? `${doc.asset_url.replace(/\/$/, '')}/documents/${doc.id}/pages/${encodeURIComponent(doc.slug || 'doc')}-p1-small.gif`
      : '';
    return {
      provider: 'documentcloud',
      type: 'Primary Inquiry PDF',
      source: `DocumentCloud (${org})`,
      title: doc.title || 'Primary Case Document',
      snippet: pages + (stripTags(doc.description) || 'Primary investigative PDF document.'),
      date: doc.created_at ? String(doc.created_at).slice(0, 10) : 'Document',
      url: canon,
      embedUrl: `https://www.documentcloud.org/documents/${doc.id}`,
      thumb
    };
  });
}

async function searchInternetArchive(q, mode) {
  const filter = mode === 'media'
    ? 'mediatype:(movies OR audio)'
    : 'mediatype:(texts OR data) AND -collection:(wikipedia)';
  const fullQ = `(${q}) AND ${filter}`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(fullQ)}&fl[]=identifier&fl[]=title&fl[]=description&fl[]=date&fl[]=mediatype&rows=8&page=1&output=json`;
  const data = await fetchJsonTimed(url, 9000);
  const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
  return docs.map((doc) => {
    const rawDesc = Array.isArray(doc.description) ? doc.description[0] : doc.description;
    const cleanDesc = stripTags(rawDesc) || 'Primary archival record from Internet Archive.';
    const encId = encodeURIComponent(doc.identifier);
    const isMedia = doc.mediatype === 'movies' || doc.mediatype === 'audio';
    return {
      provider: 'archive',
      type: isMedia ? 'Archival Video / Audio' : 'Archival Document / Book',
      source: 'Internet Archive',
      title: doc.title || doc.identifier,
      snippet: cleanDesc.slice(0, 320),
      date: doc.date ? String(doc.date).slice(0, 10) : 'Archive',
      url: `https://archive.org/details/${encId}`,
      embedUrl: `https://archive.org/embed/${encId}`,
      thumb: `https://archive.org/services/img/${encId}`
    };
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=120');

  const q = String(req.query.q || '').trim().slice(0, 120);
  const type = String(req.query.type || 'all').toLowerCase();
  if (!q) {
    return res.status(400).json({ ok: false, error: 'Missing query q', docs: [], media: [] });
  }

  const tasks = [];
  let docs = [];
  let media = [];

  if (type === 'all' || type === 'docs') {
    tasks.push(searchDocumentCloud(q).then((r) => { docs = docs.concat(r); }));
    tasks.push(searchInternetArchive(q, 'docs').then((r) => { docs = docs.concat(r); }));
  }
  if (type === 'all' || type === 'media') {
    tasks.push(searchInternetArchive(q, 'media').then((r) => { media = media.concat(r); }));
  }

  await Promise.allSettled(tasks);
  return res.status(200).json({ ok: true, q, docs, media });
}
