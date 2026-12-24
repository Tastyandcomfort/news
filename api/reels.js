// api/reels.js — All-Topic YouTube Shorts Aggregator (Zero API Key: InnerTube Shorts + Channel Fallback)
const CATEGORY_QUERIES = {
  all: ['trending shorts india #shorts', 'viral shorts today #shorts', 'india news shorts #shorts'],
  trending: ['trending shorts india #shorts', 'viral reels youtube shorts india'],
  entertainment: ['bollywood tollywood movie shorts #shorts', 'music dance comedy shorts india #shorts'],
  tech: ['tech ai gadgets shorts #shorts', 'smartphone tips tricks shorts #shorts'],
  sports: ['cricket ipl match shorts #shorts', 'sports highlights shorts #shorts'],
  comedy: ['comedy funny shorts india #shorts', 'standup comedy shorts #shorts'],
  telangana: ['hyderabad telangana news shorts #shorts', 'telugu trending shorts #shorts'],
  india: ['india news update shorts #shorts', 'indian current affairs shorts #shorts'],
  world: ['world news shorts #shorts', 'global breaking news shorts #shorts'],
  space: ['nasa space isro rocket shorts #shorts', 'universe cosmos science shorts #shorts']
};

const FALLBACK_CHANNELS = {
  telangana: [
    { uc: 'UCDCMjD1XIAsCZsYHNMGVcog', name: 'V6 News Telugu', cat: 'telangana' },
    { uc: 'UCPX6iR4A4W9E5w5x-0L_JZg', name: 'TV9 Telugu', cat: 'telangana' }
  ],
  india: [
    { uc: 'UCYPvAwZP8pZhSMW8qs7cVCw', name: 'India Today', cat: 'india' },
    { uc: 'UCZFMm1mMw0F81Z37aaEzTUA', name: 'NDTV', cat: 'india' },
    { uc: 'UC9CYT9gSNLevX5ey2_6CK0Q', name: 'NDTV India', cat: 'india' }
  ],
  world: [
    { uc: 'UC16niRr50-MSBwiO3YDb3RA', name: 'BBC News', cat: 'world' },
    { uc: 'UCoMdktPbSTixAyNGwb-UYkQ', name: 'Sky News', cat: 'world' },
    { uc: 'UCNye-wNBqNL5ZzHSJj3l8Bg', name: 'Al Jazeera', cat: 'world' }
  ],
  space: [
    { uc: 'UCLA_DiR1FfKNvjuUpBHmylQ', name: 'NASA', cat: 'space' },
    { uc: 'UCAuUUnT6oDeKwE6v1NGQxug', name: 'TED', cat: 'space' }
  ],
  tech: [
    { uc: 'UCBJycsmduvYEL83R_U4JriQ', name: 'MKBHD', cat: 'tech' },
    { uc: 'UCXuqSBlHAE6Xw-yeJA0Tunw', name: 'Linus Tech Tips', cat: 'tech' }
  ],
  entertainment: [
    { uc: 'UCq-Fj5jknLsUf-MWSy4_brA', name: 'T-Series', cat: 'entertainment' }
  ],
  sports: [
    { uc: 'UCt2JXOLxU74y8yV_l5jL77g', name: 'ICC', cat: 'sports' }
  ]
};

function decodeXml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").trim();
}

function parseDurationSec(txt) {
  const m = String(txt || '').trim().match(/^(?:(\d+):)?(\d+):(\d+)$/);
  if (!m) return 999;
  return (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
}

function extractShortsFromInnerTube(node, cat, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) extractShortsFromInnerTube(item, cat, out);
    return out;
  }

  // 1. Modern YouTube Shorts Shelf Card (shortsLockupViewModel)
  if (node.shortsLockupViewModel) {
    const vm = node.shortsLockupViewModel;
    const vid =
      vm.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
      vm.entityId?.replace(/^shorts-shelf-item-/, '') ||
      '';
    const title = vm.overlayMetadata?.primaryText?.content || vm.accessibilityText || 'YouTube Short';
    const thumb = vm.thumbnail?.sources?.[0]?.url || (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : '');
    if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      out.push({
        id: vid,
        youtubeId: vid,
        title: String(title).split(' - play Short')[0].trim(),
        channel: 'YouTube Shorts',
        category: cat,
        publishedAt: new Date().toISOString(),
        thumb,
        link: `https://www.youtube.com/shorts/${vid}`
      });
    }
  }

  // 2. Classic Reel Item Renderer
  if (node.reelItemRenderer?.videoId) {
    const r = node.reelItemRenderer;
    const vid = r.videoId;
    const title = r.headline?.simpleText || 'YouTube Short';
    if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      out.push({
        id: vid,
        youtubeId: vid,
        title,
        channel: 'YouTube Shorts',
        category: cat,
        publishedAt: new Date().toISOString(),
        thumb: r.thumbnail?.thumbnails?.[0]?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        link: `https://www.youtube.com/shorts/${vid}`
      });
    }
  }

  // 3. Video Renderer that is a Short (/shorts/ URL or <= 75s)
  if (node.videoRenderer?.videoId) {
    const v = node.videoRenderer;
    const vid = v.videoId;
    const navUrl = v.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url || '';
    const durSec = parseDurationSec(v.lengthText?.simpleText);
    if (/^[a-zA-Z0-9_-]{11}$/.test(vid) && (navUrl.includes('/shorts/') || durSec <= 75)) {
      const title = v.title?.runs?.map((x) => x.text).join('') || v.title?.simpleText || 'YouTube Short';
      const channel = v.ownerText?.runs?.[0]?.text || 'YouTube';
      out.push({
        id: vid,
        youtubeId: vid,
        title,
        channel,
        category: cat,
        publishedAt: new Date().toISOString(),
        thumb: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        link: `https://www.youtube.com/shorts/${vid}`
      });
    }
  }

  for (const key of Object.keys(node)) {
    if (key !== 'shortsLockupViewModel' && key !== 'reelItemRenderer' && key !== 'videoRenderer') {
      extractShortsFromInnerTube(node[key], cat, out);
    }
  }
  return out;
}

async function searchYoutubeShortsInnerTube(query, cat) {
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20250601.00.00',
            hl: 'en',
            gl: 'IN'
          }
        },
        query
      }),
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return [];
    const data = await res.json();
    return extractShortsFromInnerTube(data, cat, []).slice(0, 14);
  } catch {
    return [];
  }
}

async function fetchChannelRssFallback(ch) {
  const uush = ch.uc.replace(/^UC/, 'UUSH');
  const urls = [
    `https://www.youtube.com/feeds/videos.xml?playlist_id=${uush}`,
    `https://www.youtube.com/feeds/videos.xml?channel_id=${ch.uc}`
  ];

  for (const u of urls) {
    try {
      const res = await fetch(u, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(3800)
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
      if (entries.length === 0) continue;

      return entries.slice(0, 6).map((ent) => {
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
    } catch {}
  }
  return [];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  const cat = String(req.query.category || 'all').toLowerCase();
  const queries = CATEGORY_QUERIES[cat] || CATEGORY_QUERIES.all;

  // Run InnerTube search across YouTube first
  const searchBatches = await Promise.all(queries.map((q) => searchYoutubeShortsInnerTube(q, cat)));
  let items = searchBatches.flat();

  // If InnerTube returned too few, also blend in Channel RSS feeds
  if (items.length < 8) {
    const chPool = cat === 'all'
      ? Object.values(FALLBACK_CHANNELS).flat()
      : (FALLBACK_CHANNELS[cat] || FALLBACK_CHANNELS.india);
    const rssBatches = await Promise.all(chPool.slice(0, 6).map(fetchChannelRssFallback));
    items = [...items, ...rssBatches.flat()];
  }

  const seen = new Set();
  const deduped = items.filter((it) => {
    if (!it?.youtubeId || seen.has(it.youtubeId)) return false;
    seen.add(it.youtubeId);
    return true;
  }).slice(0, 36);

  return res.status(200).json({ ok: true, category: cat, count: deduped.length, items: deduped });
}
