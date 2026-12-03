// api/s.js — Branded Short Link Redirector + Dynamic OpenGraph Preview Cards
const FS_DOC_BASE = 'https://firestore.googleapis.com/v1/projects/news-61e62/databases/(default)/documents/shared_stories';
const SITE_HOME = 'https://tastyandcomfort.github.io/news/';
const FALLBACK_IMG = 'https://tastyandcomfort.github.io/news/icon-v2-192.png';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isPreviewBot(ua) {
  return /WhatsApp\/|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|Applebot|iMessage|Pinterest|Embedly|SkypeUriPreview|Googlebot|bingbot|curl|wget|python/i.test(ua || '');
}

export default async function handler(req, res) {
  // Prevent Vercel Edge CDN from caching bot HTML and serving it to real browsers
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');

  const id = String(req.query.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (!id) {
    return res.redirect(302, SITE_HOME);
  }

  const targetUrl = `${SITE_HOME}?qn=${encodeURIComponent(id)}`;
  const ua = req.headers['user-agent'] || '';

  // Real human browser -> instant 302 redirect straight to Quick News (with menu opened by default)
  if (!isPreviewBot(ua)) {
    return res.redirect(302, targetUrl);
  }

  // Social/WhatsApp crawler -> fetch story from Firestore & render dynamic OG preview card
  let title = 'T&C Quick News';
  let description = 'Read the latest 60-word news brief on T&C News Hub.';
  let image = FALLBACK_IMG;
  let source = 'T&C News Hub';

  try {
    const fsRes = await fetch(`${FS_DOC_BASE}/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (fsRes.ok) {
      const doc = await fsRes.json();
      const f = doc?.fields || {};
      if (f.title?.stringValue) title = f.title.stringValue;
      if (f.summary?.stringValue) description = f.summary.stringValue;
      if (f.source?.stringValue) source = f.source.stringValue;
      if (f.image?.stringValue && /^https?:\/\//i.test(f.image.stringValue)) {
        image = f.image.stringValue.replace(/^http:\/\//i, 'https://');
      }
    }
  } catch {}

  const host = req.headers['x-forwarded-host'] || req.headers.host || 'tcnews-hub.vercel.app';
  const canonicalShareUrl = `https://${host}/s/${encodeURIComponent(id)}`;
  const fullTitle = `${title} — ${source}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(fullTitle)}</title>
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="T&amp;C News Hub">
  <meta property="og:url" content="${escapeHtml(canonicalShareUrl)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
</head>
<body>
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  <p>Opening story on <a href="${escapeHtml(targetUrl)}">T&amp;C News Hub</a>...</p>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(html);
}
