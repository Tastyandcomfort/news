export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const q = String(req.query.q || '').trim().slice(0, 2000);
  const sl = /^[a-zA-Z-]{2,10}$/.test(req.query.sl || '') ? req.query.sl : 'auto';
  const tl = /^[a-zA-Z-]{2,10}$/.test(req.query.tl || '') ? req.query.tl : 'en';

  if (!q) {
    return res.status(400).json({ error: 'Missing query text' });
  }

  try {
    const upstream = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(q)}`;
    const response = await fetch(upstream, {
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: 'Translation upstream failed' });
    }

    const data = await response.json();
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Translation timeout or network error' });
  }
}
