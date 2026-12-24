// api/reels.js — Live YouTube Shorts Aggregator (Zero API Key, Uses Official UUSH Shorts Feeds)
const CHANNELS = {
  telangana: [
    { uush: 'UUSHDCMjD1XIAsCZsYHNMGVcog', name: 'V6 News Telugu', cat: 'telangana' }
  ],
  india: [
    { uush: 'UUSHYPvAwZP8pZhSMW8qs7cVCw', name: 'India Today', cat: 'india' },
    { uush: 'UUSHZFMm1mMw0F81Z37aaEzTUA', name: 'NDTV', cat: 'india' },
    { uush: 'UUSH9CYT9gSNLevX5ey2_6CK0Q', name: 'NDTV India', cat: 'india' }
  ],
  world: [
    { uush: 'UUSH16niRr50-MSBwiO3YDb3RA', name: 'BBC News', cat: 'world' },
    { uush: 'UUSHoMdktPbSTixAyNGwb-UYkQ', name: 'Sky News', cat: 'world' },
    { uush: 'UUSHNye-wNBqNL5ZzHSJj3l8Bg', name: 'Al Jazeera', cat: 'world' }
  ],
  space: [
    { uush: 'UUSHLA_DiR1FfKNvjuUpBHmylQ', name: 'NASA', cat: 'space' },
    { uush: 'UUSHAuUUnT6oDeKwE6v1NGQxug', name: 'TED', cat: 'space' }
  ]
};

function decodeXml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").trim();
}

async function fetchYoutubeShortsFeed(ch) {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${ch.uush}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
    return entries.slice(0, 8).map((ent) => {
      const youtubeId = (ent.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i)?.[1] || '').trim();
      const title = decodeXml(ent.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
      const publishedAt = (ent.match(/<published>([^<]+)<\/published>/i)?.[1] || '').trim();
      if (!youtubeId || !title) return null;
      return {
        id: youtubeId,
        youtubeId,
        title,
        channel: ch.name,
        category: ch.cat,
        publishedAt,
        thumb: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
        link: `https://www.youtube.com/shorts/${youtubeId}`
      };
    }).filter(Boolean);
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  const cat = String(req.query.category || 'all').toLowerCase();
  const list = cat === 'all'
    ? [...CHANNELS.telangana, ...CHANNELS.india, ...CHANNELS.world, ...CHANNELS.space]
    : (CHANNELS[cat] || CHANNELS.india);

  const batches = await Promise.all(list.map(fetchYoutubeShortsFeed));
  const seen = new Set();
  const items = batches
    .flat()
    .filter((it) => {
      if (seen.has(it.youtubeId)) return false;
      seen.add(it.youtubeId);
      return true;
    })
    .sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0))
    .slice(0, 32);

  return res.status(200).json({ ok: true, category: cat, count: items.length, items });
}
