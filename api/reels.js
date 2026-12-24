// api/reels.js — Clean Native Video Reels (Optional Pixabay + Zero-Key Wikimedia Commons & NASA)
const CATEGORY_QUERIES = {
  all: ['waterfall nature', 'city timelapse', 'rocket launch', 'ocean waves'],
  trending: ['timelapse city', 'ocean waves', 'aurora borealis', 'fireworks'],
  nature: ['waterfall forest', 'wildlife', 'ocean waves', 'mountain clouds'],
  tech: ['robot', 'computer circuit', '3d printer', 'drone flight'],
  sports: ['cricket', 'football', 'running', 'basketball'],
  travel: ['india temple', 'train journey', 'beach sunset', 'mountain'],
  food: ['cooking', 'coffee', 'street food'],
  city: ['hyderabad', 'city traffic', 'night skyline'],
  space: ['apollo rocket', 'iss earth', 'mars rover', 'moon']
};

async function fetchPixabayReels(cat, apiKey) {
  if (!apiKey) return [];
  const queries = CATEGORY_QUERIES[cat] || CATEGORY_QUERIES.trending;
  const q = queries[Math.floor(Math.random() * queries.length)];
  try {
    const res = await fetch(
      `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(q)}&per_page=15&safesearch=true`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.hits || [])
      .filter((h) => !h.duration || h.duration <= 45)
      .map((h) => {
        const vObj = h.videos?.small?.url ? h.videos.small : (h.videos?.medium || h.videos?.tiny);
        if (!vObj?.url) return null;
        return {
          id: `pb-${h.id}`,
          mp4Url: vObj.url,
          poster: vObj.thumbnail || '',
          title: h.tags ? h.tags.split(',').slice(0, 3).join(' • ').trim() : 'Short Reel',
          channel: `${h.user || 'Creator'} • Pixabay`,
          category: cat,
          link: h.pageURL || 'https://pixabay.com'
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/* Zero-key free video search via Wikimedia Commons (WebM videos <= 12 MB with thumbnails) */
async function fetchWikimediaReels(cat) {
  const queries = CATEGORY_QUERIES[cat] || CATEGORY_QUERIES.trending;
  const q = queries[Math.floor(Math.random() * queries.length)];
  const apiUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*` +
    `&generator=search&gsrnamespace=6&gsrlimit=18` +
    `&gsrsearch=${encodeURIComponent(`filetype:video ${q}`)}` +
    `&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=640`;

  try {
    const res = await fetch(apiUrl, {
      headers: { 'User-Agent': 'TCNewsHub/1.0 (https://tastyandcomfort.github.io/news/)' },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    return pages
      .map((p) => {
        const info = p?.imageinfo?.[0];
        if (!info?.url) return null;
        const isWebm = info.mime === 'video/webm' || /\.webm(\?|$)/i.test(info.url);
        if (!isWebm) return null;
        if (info.size && info.size > 12 * 1024 * 1024) return null; // Skip heavy >12MB files
        const cleanTitle = String(p.title || '')
          .replace(/^File:/i, '')
          .replace(/\.\w+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim();
        return {
          id: `wm-${p.pageid}`,
          mp4Url: info.url,
          poster: info.thumburl || '',
          title: cleanTitle || 'Short Video Clip',
          channel: 'Wikimedia Commons',
          category: cat,
          link: `https://commons.wikimedia.org/?curid=${p.pageid}`
        };
      })
      .filter(Boolean)
      .slice(0, 12);
  } catch {
    return [];
  }
}

/* Zero-key NASA MP4 videos */
async function fetchNasaMp4Fallback() {
  try {
    const nRes = await fetch('https://images-api.nasa.gov/search?q=earth%20rocket%20mars&media_type=video&page_size=10', {
      signal: AbortSignal.timeout(5000)
    });
    if (!nRes.ok) return [];
    const nd = await nRes.json();
    const col = (nd?.collection?.items || []).slice(0, 8);
    const resolved = await Promise.all(col.map(async (it) => {
      const d = it.data?.[0];
      if (!d?.nasa_id || !it.href) return null;
      try {
        const mRes = await fetch(it.href, { signal: AbortSignal.timeout(3500) });
        const files = await mRes.json();
        const mp4 = (Array.isArray(files) ? files : []).find((u) => /\.mp4$/i.test(u) && /mobile|small|medium/i.test(u))
          || (Array.isArray(files) ? files : []).find((u) => /\.mp4$/i.test(u));
        if (!mp4) return null;
        return {
          id: `nasa-${d.nasa_id}`,
          mp4Url: mp4.replace(/^http:\/\//i, 'https://'),
          poster: it.links?.[0]?.href || '',
          title: d.title || 'NASA Space Clip',
          channel: 'NASA Media',
          category: 'space',
          link: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`
        };
      } catch {
        return null;
      }
    }));
    return resolved.filter(Boolean);
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=3600');

  const cat = String(req.query.category || 'all').toLowerCase();
  const pixabayKey = process.env.PIXABAY_API_KEY || '';

  const tasks = [fetchPixabayReels(cat, pixabayKey)];
  if (!pixabayKey) {
    tasks.push(fetchWikimediaReels(cat));
    if (cat === 'space' || cat === 'all') {
      tasks.push(fetchNasaMp4Fallback());
    }
  }

  const results = await Promise.all(tasks);
  let items = results.flat();

  // If Pixabay returned too few, top up with Wikimedia
  if (pixabayKey && items.length < 5) {
    const wm = await fetchWikimediaReels(cat);
    items = [...items, ...wm];
  }

  const seen = new Set();
  const deduped = items.filter((it) => {
    if (!it?.mp4Url || seen.has(it.id)) return false;
    seen.add(it.id);
    return true;
  }).slice(0, 30);

  return res.status(200).json({
    ok: true,
    category: cat,
    hasApiKey: true,
    count: deduped.length,
    items: deduped
  });
}
