const fs = require('fs');
const path = require('path');

const NEWS_API = 'https://news-lemon-two.vercel.app/api/news';
const istDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

function decodeHtml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/gi, ' ');
}

function stripTags(str) {
  return decodeHtml(String(str || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

async function getScope(scope) {
  try {
    const res = await fetch(`${NEWS_API}?scope=${scope}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

    return items.slice(0, 8).map((item, i) => {
      const titleRaw = item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
      const descRaw = item.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';
      const linkRaw = item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '';
      const sourceRaw = item.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '';
      const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '').trim();

      const title = stripTags(titleRaw).replace(/^\[\d+\]\s*/, '');
      const summary = stripTags(descRaw) || title;
      const source = stripTags(sourceRaw) || 'T&C Wire';
      const link = decodeHtml(linkRaw).replace(/<[^>]+>/g, '').trim();

      const imgMatch =
        item.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
        item.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
        descRaw.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ||
        '';
      const image = imgMatch && /^https?:\/\//i.test(decodeHtml(imgMatch))
        ? decodeHtml(imgMatch).replace(/^http:\/\//i, 'https://')
        : '';

      return { id: `${scope}-${i}`, scope, title, summary, source, link, pubDate, image };
    }).filter((a) => a.title.length > 8);
  } catch (err) {
    console.warn(`Skipped scope=${scope}:`, err.message);
    return [];
  }
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return [];
  }
}

(async () => {
  const [local, national, world] = await Promise.all([
    getScope('local'),
    getScope('national'),
    getScope('world')
  ]);

  const bRaw = readJsonSafe(path.join(__dirname, 'bulletins.json'));
  const jRaw = readJsonSafe(path.join(__dirname, 'manual-jobs.json'));

  const bulletins = (Array.isArray(bRaw) ? bRaw : (bRaw?.bulletins || []))
    .slice(0, 6)
    .map((b, i) => ({
      id: `bul-${i}`,
      title: b.title || b.headline || 'T&C Bulletin',
      summary: b.summary || b.description || b.content || '',
      category: b.category || 'Official Bulletin',
      date: b.date || b.publishedAt || ''
    }));

  const jobs = (Array.isArray(jRaw) ? jRaw : (jRaw?.jobs || []))
    .filter((j) =>
      j?.title &&
      (!j.status || String(j.status).toLowerCase() === 'active') &&
      (!j.expiresAt || String(j.expiresAt) >= istDate)
    )
    .slice(0, 8)
    .map((j, i) => ({
      id: j.id || `job-${i}`,
      title: j.title,
      company: j.company || 'Verified Employer',
      location: j.location || 'Telangana / India',
      eligibility: j.eligibility || 'Check details',
      salary: j.salary || 'As per norms'
    }));

  const outDir = path.join(__dirname, 'epaper');
  fs.mkdirSync(outDir, { recursive: true });

  const outPath = path.join(outDir, `${istDate}.json`);
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        date: istDate,
        generatedAt: new Date().toISOString(),
        local,
        national,
        world,
        bulletins,
        jobs
      },
      null,
      2
    )
  );

  console.log(
    `Saved epaper/${istDate}.json (local: ${local.length}, national: ${national.length}, world: ${world.length}, bulletins: ${bulletins.length}, jobs: ${jobs.length})`
  );
})();
