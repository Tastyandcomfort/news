// api/news.js — Verified Multi-Source RSS Blend with Whole-Telangana & Strict Telangana / India / World Separation
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
  'Accept-Language': 'en-IN,en;q=0.9'
};

const HTML_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-IN,en;q=0.9'
};

/* ---------- Strict Regional Classifiers ---------- */
const TELANGANA_REGEX = /\b(telangana|hyderabad|hyd|secunderabad|cyberabad|rachakonda|warangal|hanamkonda|kazipet|karimnagar|nizamabad|bodhan|armoor|khammam|madhira|sathupalli|nalgonda|miryalaguda|devarakonda|nagarjuna sagar|mahabubnagar|mahaboobnagar|jadcherla|adilabad|boath|sangareddy|zaheerabad|patancheru|siddipet|gajwel|husnabad|medak|narsapur|medchal|malkajgiri|rangareddy|ranga reddy|shamshabad|ibrahimpatnam|shadnagar|vikarabad|tandur|pargi|kothagudem|bhadradri|bhadrachalam|palvoncha|manuguru|yellandu|kamareddy|banswada|jagtial|korutla|mancherial|bellampalli|chennur|nirmal|bhainsa|basara|suryapet|kodad|huzurnagar|ramagundam|godavarikhani|peddapalli|manthani|yadadri|bhongir|bhuvanagiri|aler|choutuppal|pochampally|wanaparthy|gadwal|jogulamba|alampur|nagarkurnool|achampet|kalwakurthy|narayanpet|mulugu|medaram|jayashankar|bhupalpally|sircilla|vemulawada|asifabad|komaram bheem|kagaznagar|mahabubabad|dornakal|jangaon|station ghanpur|nallamala|amrabad|kaleshwaram|medigadda|annaram|sundilla|singur|manjeera|osman sagar|himayat sagar|hussain sagar|musi|palamuru|ghmc|hmwssb|tgspdcl|tgnpdcl|tgpsc|tspsc|tgsrtc|tsrtc|hydraa|hmda|singareni|sccl|osmania|kakatiya|jntuh|rgukt|tg eapcet|ts eapcet|eamcet|rythu bharosa|rythu bandhu|indiramma|gruha jyothi|bhu bharati|dharani|meeseva|prajavani|bathukamma|bonalu|sammakka|sarakka|yadagirigutta|komuravelli|rgia|revanth reddy|bhatti vikramarka|sridhar babu|ponguleti|uttam kumar|komatireddy|seethakka|ponnam prabhakar|tummala|ktr|kcr|harish rao|bandi sanjay|kishan reddy|etela|owaisi|brs)\b/i;

const INDIA_REGEX = /\b(india|indian|indians|bharat|new delhi|delhi|mumbai|bengaluru|bangalore|chennai|kolkata|ahmedabad|pune|surat|jaipur|lucknow|patna|bhopal|indore|nagpur|kochi|thiruvananthapuram|visakhapatnam|vizag|vijayawada|amaravati|tirupati|guwahati|bhubaneswar|chandigarh|srinagar|jammu|kashmir|ladakh|andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|punjab|rajasthan|sikkim|tamil nadu|tripura|uttar pradesh|uttarakhand|west bengal|narendra modi|pm modi|rahul gandhi|amit shah|rajnath singh|jaishankar|nirmala sitharaman|rupee|rbi|sebi|bcci|isro|drdo|lok sabha|rajya sabha|supreme court of india|eci|pib|nia|cbi|ed summons|sensex|nifty)\b/i;

function isTelanganaItem(item) {
  const hay = `${item.title || ''} ${item.description || ''} ${item.link || ''} ${item.categories || ''}`;
  return TELANGANA_REGEX.test(hay);
}

function isIndiaItem(item) {
  if (isTelanganaItem(item)) return true;
  const hay = `${item.title || ''} ${item.description || ''} ${item.link || ''} ${item.categories || ''}`
    .replace(/\b(indian\s+ocean|indiana|indianapolis)\b/gi, ' ');
  return INDIA_REGEX.test(hay);
}

function filterItemsByScope(items, scopeName) {
  if (scopeName === 'local' || scopeName === 'telangana') {
    return items.filter(isTelanganaItem);
  }
  if (scopeName === 'national' || scopeName === 'india') {
    return items.filter(item => !isTelanganaItem(item));
  }
  if (scopeName === 'world') {
    return items.filter(item => !isTelanganaItem(item) && !isIndiaItem(item));
  }
  return items;
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&mdash;|&ndash;/gi, '-')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanPublisherBoilerplate(text, title = '') {
  let s = String(text || '')
    .replace(/\s*(?:Read more|Continue reading|Read the full story|Click here to read)\s*(?:\.{3}|…|»|->)?\s*$/i, '')
    .replace(/\s*\[\+\d+\s+chars\]\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (title && s.toLowerCase().startsWith(title.toLowerCase())) {
    const rest = s.slice(title.length).replace(/^[\s:\-–—|]+/, '').trim();
    if (rest.split(/\s+/).length >= 12) s = rest;
  }
  return s;
}

function formatTo60Words(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const words = clean.split(' ');
  if (words.length <= 60) return clean;
  const slice = words.slice(0, 60);
  for (let i = slice.length - 1; i >= 45; i--) {
    if (/[.!?]["'”’)]?$/.test(slice[i])) {
      return slice.slice(0, i + 1).join(' ');
    }
  }
  return slice.join(' ').replace(/[,;:\-–—]+$/, '') + '...';
}

function extractBodyParagraphs(htmlText, title = '', seedText = '') {
  const cleanedHtml = String(htmlText || '')
    .replace(/<(script|style|noscript|header|nav|footer|aside|form|svg)[\s\S]*?<\/\1>/gi, ' ');

  const articleMatch = cleanedHtml.match(/<article[\s>][\s\S]*?<\/article>/i)?.[0]
    || cleanedHtml.match(/<main[\s>][\s\S]*?<\/main>/i)?.[0]
    || cleanedHtml;

  const pMatches = articleMatch.match(/<p[^>]*>[\s\S]*?<\/p>/gi) || [];
  const parts = [];
  let totalWords = 0;

  const seedClean = cleanPublisherBoilerplate(seedText, title);
  const seedNorm = seedClean.toLowerCase().slice(0, 45);
  if (seedClean && seedClean.split(/\s+/).length >= 10) {
    parts.push(seedClean);
    totalWords += seedClean.split(/\s+/).length;
  }

  for (const pTag of pMatches) {
    if (totalWords >= 68) break;
    const pText = cleanPublisherBoilerplate(stripTags(pTag), title);
    const wCount = pText.split(/\s+/).filter(Boolean).length;
    if (wCount < 8) continue;
    if (/(?:cookie|privacy policy|subscribe|sign up|newsletter|all rights reserved|copyright|advertisement|follow us|download the app|also read|read also|terms of use|enable javascript|published by|updated:|ist\b)/i.test(pText)) {
      continue;
    }
    const pNorm = pText.toLowerCase().slice(0, 45);
    if (seedNorm && (pNorm === seedNorm || seedClean.toLowerCase().includes(pNorm))) continue;
    if (parts.some(prev => prev.toLowerCase().includes(pNorm))) continue;

    parts.push(pText);
    totalWords += wCount;
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function extractImageFromItem(block, rawDesc, rawEncoded) {
  const mediaUrl =
    block.match(/<media:content[^>]+url=["']([^"']+)["'][^>]*>/i)?.[1] ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["'][^>]*>/i)?.[1] ||
    block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\/[^"']+["']/i)?.[1] ||
    block.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]*url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^"']*)?)["']/i)?.[1] ||
    rawDesc.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i)?.[1] ||
    rawEncoded.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i)?.[1] ||
    '';

  let clean = decodeEntities(mediaUrl).trim();
  if (!clean) return '';
  if (clean.startsWith('//')) clean = 'https:' + clean;
  if (!/^https?:\/\//i.test(clean)) return '';
  if (/1x1|pixel|spacer|blank\.gif|logo-small|feedburner|doubleclick|scorecardresearch/i.test(clean)) return '';
  return clean.replace(/^http:\/\//i, 'https://');
}

function parsePubTimestamp(pubDate) {
  if (!pubDate) return 0;
  const normalized = String(pubDate).replace(/\bIST\b/gi, '+0530').trim();
  const ts = Date.parse(normalized);
  return isNaN(ts) ? 0 : ts;
}

function parseFeedItems(xmlText, publisherTag, categoryTag = '', maxItems = 35) {
  if (!xmlText || xmlText.includes("We're sorry") || !/<(?:item|entry)[\s>]/i.test(xmlText)) return [];
  const rssMatches = xmlText.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const atomMatches = rssMatches.length ? [] : (xmlText.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || []);
  const matches = rssMatches.length ? rssMatches : atomMatches;
  const out = [];

  for (const block of matches.slice(0, maxItems)) {
    const getRaw = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1] : '';
    };
    const title = stripTags(getRaw('title'));
    let link = decodeEntities(getRaw('link')).replace(/<[^>]+>/g, '').trim();
    if (!link) {
      const hrefAttr =
        block.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i) ||
        block.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']alternate["']/i) ||
        block.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (hrefAttr) link = decodeEntities(hrefAttr[1]).trim();
    }
    const pubDate = stripTags(getRaw('pubDate') || getRaw('published') || getRaw('updated') || getRaw('dc:date'));
    const rawDesc = decodeEntities(getRaw('description') || getRaw('summary'));
    const rawEncoded = decodeEntities(getRaw('content:encoded') || getRaw('content'));
    const cleanDesc = cleanPublisherBoilerplate(stripTags(rawEncoded || rawDesc), title);
    const image = extractImageFromItem(block, rawDesc, rawEncoded);
    const categories = (block.match(/<category[^>]*>[\s\S]*?<\/category>/gi) || [])
      .map(c => stripTags(c))
      .join(' ');

    if (!title || !link || !/^https?:\/\//i.test(link)) continue;
    const ts = parsePubTimestamp(pubDate);

    out.push({
      title,
      link,
      pubDate: pubDate || new Date().toUTCString(),
      ts,
      description: cleanDesc,
      image,
      categories,
      publisher: publisherTag,
      category: categoryTag || 'news'
    });
  }
  return out;
}

async function fetchRssWithTimeout(url, timeoutMs = 5500) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) return '';
    return await r.text();
  } catch {
    return '';
  } finally {
    clearTimeout(t);
  }
}

async function enrichArticleMeta(item, timeoutMs = 2600) {
  if (!item?.link || item.link.includes('news.google.com')) return item;
  const wordCount = (item.description || '').split(/\s+/).filter(Boolean).length;
  if (item.image && wordCount >= 45) return item;

  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(item.link, { headers: HTML_HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) return item;
    const text = (await r.text()).slice(0, 140000);

    if (!item.image) {
      const ogImg =
        text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)?.[1] ||
        text.match(/<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '';
      const cleanImg = decodeEntities(ogImg).trim();
      if (/^https?:\/\//i.test(cleanImg) && !/1x1|pixel|logo-small/i.test(cleanImg)) {
        item.image = cleanImg.replace(/^http:\/\//i, 'https://');
      }
    }

    if (wordCount < 45) {
      const ogDesc =
        text.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i)?.[1] ||
        text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '';
      const metaSeed = cleanPublisherBoilerplate(stripTags(ogDesc), item.title);
      const bestSeed = metaSeed.split(/\s+/).length > wordCount ? metaSeed : item.description;

      if (bestSeed.split(/\s+/).filter(Boolean).length >= 48) {
        item.description = bestSeed;
      } else {
        const bodyCombined = extractBodyParagraphs(text, item.title, bestSeed);
        if (bodyCombined.split(/\s+/).filter(Boolean).length > wordCount) {
          item.description = bodyCombined;
        } else if (metaSeed.split(/\s+/).filter(Boolean).length > wordCount) {
          item.description = metaSeed;
        }
      }
    }
  } catch {
    // Ignore blocked/timed-out pages silently
  } finally {
    clearTimeout(t);
  }
  return item;
}

function mergeAndSortFeeds(results, limit = 45) {
  const seenTitles = new Set();
  const seenLinks = new Set();
  const merged = [];
  const maxLen = Math.max(...results.map((arr) => arr.length), 0);

  for (let i = 0; i < maxLen; i++) {
    for (const arr of results) {
      const item = arr[i];
      if (!item) continue;
      const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 75);
      if (seenLinks.has(item.link) || (normTitle && seenTitles.has(normTitle))) continue;
      seenLinks.add(item.link);
      if (normTitle) seenTitles.add(normTitle);
      merged.push(item);
    }
  }

  merged.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return merged.slice(0, limit);
}

const QUICK_CATEGORY_FEEDS = {
  telangana: [
    { url: 'https://www.thehindu.com/news/national/telangana/feeder/default.rss', name: 'The Hindu', cat: 'Telangana', strict: false },
    { url: 'https://www.deccanchronicle.com/rss_feed/', name: 'Deccan Chronicle', cat: 'Telangana', strict: true },
    { url: 'https://www.thehindu.com/news/cities/Hyderabad/feeder/default.rss', name: 'The Hindu', cat: 'Telangana', strict: false },
    { url: 'https://indianexpress.com/section/cities/hyderabad/feed/', name: 'Indian Express', cat: 'Telangana', strict: false },
    { url: 'https://www.siasat.com/feed/', name: 'Siasat Daily', cat: 'Telangana', strict: true },
    { url: 'https://telanganatribune.com/feed', name: 'Telangana Tribune', cat: 'Telangana', strict: true },
    { url: 'https://telanganatoday.com/feed', name: 'Telangana Today', cat: 'Telangana', strict: true },
    { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128816011.cms', name: 'Times of India', cat: 'Telangana', strict: false }
  ],
  india: [
    { url: 'https://indianexpress.com/section/india/feed/', name: 'Indian Express', cat: 'India' },
    { url: 'https://www.thehindu.com/news/national/feeder/default.rss', name: 'The Hindu', cat: 'India' },
    { url: 'https://feeds.feedburner.com/ndtvnews-india-news', name: 'NDTV', cat: 'India' },
    { url: 'https://www.deccanherald.com/rss/india.rss', name: 'Deccan Herald', cat: 'India' },
    { url: 'https://www.theguardian.com/world/india/rss', name: 'The Guardian', cat: 'India' },
    { url: 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', name: 'BBC News', cat: 'India' },
    { url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', name: 'Hindustan Times', cat: 'India' },
    { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms', name: 'Times of India', cat: 'India' }
  ],
  world: [
    { url: 'https://rss.dw.com/xml/rss-en-world', name: 'DW News', cat: 'World' },
    { url: 'https://feeds.npr.org/1004/rss.xml', name: 'NPR World', cat: 'World' },
    { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', name: 'BBC News', cat: 'World' },
    { url: 'https://www.aljazeera.com/xml/rss/all.xml', name: 'Al Jazeera', cat: 'World' },
    { url: 'https://www.france24.com/en/rss', name: 'France24', cat: 'World' },
    { url: 'https://feeds.skynews.com/feeds/rss/world.xml', name: 'Sky News', cat: 'World' }
  ],
  business: [
    { url: 'https://www.livemint.com/rss/money', name: 'LiveMint', cat: 'Business' },
    { url: 'https://www.livemint.com/rss/markets', name: 'LiveMint', cat: 'Business' },
    { url: 'https://economictimes.indiatimes.com/rssfeedstopstories.cms', name: 'Economic Times', cat: 'Business' },
    { url: 'https://www.moneycontrol.com/rss/business.xml', name: 'Moneycontrol', cat: 'Business' },
    { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', name: 'BBC Business', cat: 'Business' },
    { url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', name: 'CNBC', cat: 'Business' }
  ],
  tech: [
    { url: 'https://indianexpress.com/section/technology/feed/', name: 'Indian Express', cat: 'Tech & AI' },
    { url: 'https://techcrunch.com/feed/', name: 'TechCrunch', cat: 'Tech & AI' },
    { url: 'https://www.theverge.com/rss/index.xml', name: 'The Verge', cat: 'Tech & AI' },
    { url: 'https://www.livemint.com/rss/technology', name: 'LiveMint', cat: 'Tech & AI' },
    { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', name: 'BBC Tech', cat: 'Tech & AI' },
    { url: 'https://feeds.feedburner.com/gadgets360-latest', name: 'Gadgets 360', cat: 'Tech & AI' }
  ],
  sports: [
    { url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', name: 'ESPNcricinfo', cat: 'Sports' },
    { url: 'https://indianexpress.com/section/sports/feed/', name: 'Indian Express', cat: 'Sports' },
    { url: 'https://feeds.bbci.co.uk/sport/rss.xml', name: 'BBC Sport', cat: 'Sports' },
    { url: 'https://www.thehindu.com/sport/feeder/default.rss', name: 'The Hindu', cat: 'Sports' },
    { url: 'https://sports.ndtv.com/rss/all', name: 'NDTV Sports', cat: 'Sports' }
  ],
  entertainment: [
    { url: 'https://indianexpress.com/section/entertainment/feed/', name: 'Indian Express', cat: 'Entertainment' },
    { url: 'https://variety.com/feed/', name: 'Variety', cat: 'Entertainment' },
    { url: 'https://www.hollywoodreporter.com/feed/', name: 'Hollywood Reporter', cat: 'Entertainment' },
    { url: 'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms', name: 'Times of India', cat: 'Entertainment' },
    { url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', name: 'BBC Arts', cat: 'Entertainment' }
  ],
  science: [
    { url: 'https://www.sciencedaily.com/rss/top/science.xml', name: 'ScienceDaily', cat: 'Science & Health' },
    { url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', name: 'BBC Science', cat: 'Science & Health' },
    { url: 'https://feeds.bbci.co.uk/news/health/rss.xml', name: 'BBC Health', cat: 'Science & Health' },
    { url: 'https://www.thehindu.com/sci-tech/feeder/default.rss', name: 'The Hindu', cat: 'Science & Health' },
    { url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss', name: 'NASA', cat: 'Science & Health' }
  ]
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');

  const scope = req.query.scope === 'india' ? 'national' : (req.query.scope || 'local');

  if (scope === 'quick') {
    res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=300');
    const category = String(req.query.category || 'all').toLowerCase();
    const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
    const pageSize = Math.min(30, Math.max(10, parseInt(req.query.pageSize || '20', 10) || 20));

    let sources = [];
    if (category === 'all') {
      sources = [
        QUICK_CATEGORY_FEEDS.telangana[0], QUICK_CATEGORY_FEEDS.telangana[1], QUICK_CATEGORY_FEEDS.telangana[3],
        QUICK_CATEGORY_FEEDS.india[0], QUICK_CATEGORY_FEEDS.india[1], QUICK_CATEGORY_FEEDS.india[2],
        QUICK_CATEGORY_FEEDS.world[0], QUICK_CATEGORY_FEEDS.world[1], QUICK_CATEGORY_FEEDS.world[2], QUICK_CATEGORY_FEEDS.world[3],
        QUICK_CATEGORY_FEEDS.business[0], QUICK_CATEGORY_FEEDS.business[2], QUICK_CATEGORY_FEEDS.business[4],
        QUICK_CATEGORY_FEEDS.tech[0], QUICK_CATEGORY_FEEDS.tech[1], QUICK_CATEGORY_FEEDS.tech[4],
        QUICK_CATEGORY_FEEDS.sports[0], QUICK_CATEGORY_FEEDS.sports[1], QUICK_CATEGORY_FEEDS.sports[2],
        QUICK_CATEGORY_FEEDS.entertainment[0], QUICK_CATEGORY_FEEDS.entertainment[1],
        QUICK_CATEGORY_FEEDS.science[0], QUICK_CATEGORY_FEEDS.science[1]
      ];
    } else {
      sources = QUICK_CATEGORY_FEEDS[category] || QUICK_CATEGORY_FEEDS.india;
    }

    const perFeedLimit = category === 'all' ? 16 : 35;
    const results = await Promise.all(
      sources.map(async (s) => {
        const xml = await fetchRssWithTimeout(s.url, 5500);
        let parsed = parseFeedItems(xml, s.name, s.cat, perFeedLimit);
        if (category === 'telangana' || s.strict) parsed = filterItemsByScope(parsed, 'telangana');
        else if (category === 'india') parsed = filterItemsByScope(parsed, 'india');
        else if (category === 'world') parsed = filterItemsByScope(parsed, 'world');
        return parsed;
      })
    );

    const allMerged = mergeAndSortFeeds(results, 220);
    const start = (page - 1) * pageSize;
    const rawSlice = allMerged.slice(start, start + pageSize);

    let enrichBudget = 14;
    const enrichedSlice = await Promise.all(
      rawSlice.map(async (item) => {
        const wordCount = (item.description || '').split(/\s+/).filter(Boolean).length;
        if ((!item.image || wordCount < 45) && enrichBudget > 0) {
          enrichBudget--;
          await enrichArticleMeta(item, 2600);
        }
        return {
          title: item.title,
          link: item.link,
          pubDate: item.pubDate,
          ts: item.ts,
          summary: formatTo60Words(item.description || item.title),
          image: item.image || '',
          publisher: item.publisher,
          category: item.category
        };
      })
    );

    return res.status(200).json({
      ok: true,
      scope: 'quick',
      category,
      page,
      pageSize,
      totalAvailable: allMerged.length,
      hasMore: start + pageSize < allMerged.length,
      items: enrichedSlice
    });
  }

  // Standard Headlines XML RSS Feed (Verified Sources + Strict Whole-Telangana / India / World Separation)
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  const feedGroups = {
    local: [
      { url: 'https://www.thehindu.com/news/national/telangana/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.deccanchronicle.com/rss_feed/', name: 'Deccan Chronicle', strict: true },
      { url: 'https://www.thehindu.com/news/cities/Hyderabad/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://indianexpress.com/section/cities/hyderabad/feed/', name: 'Indian Express', strict: false },
      { url: 'https://www.siasat.com/feed/', name: 'Siasat Daily', strict: true },
      { url: 'https://telanganatribune.com/feed', name: 'Telangana Tribune', strict: true },
      { url: 'https://telanganatoday.com/feed', name: 'Telangana Today', strict: true },
      { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128816011.cms', name: 'Times of India', strict: false }
    ],
    national: [
      { url: 'https://www.thehindu.com/news/national/feeder/default.rss', name: 'The Hindu' },
      { url: 'https://indianexpress.com/section/india/feed/', name: 'Indian Express' },
      { url: 'https://feeds.feedburner.com/ndtvnews-india-news', name: 'NDTV' },
      { url: 'https://www.deccanherald.com/rss/india.rss', name: 'Deccan Herald' },
      { url: 'https://www.theguardian.com/world/india/rss', name: 'The Guardian' },
      { url: 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', name: 'BBC News' },
      { url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', name: 'Hindustan Times' },
      { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms', name: 'Times of India' }
    ],
    world: [
      { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', name: 'BBC News' },
      { url: 'https://rss.dw.com/xml/rss-en-world', name: 'DW News' },
      { url: 'https://www.france24.com/en/rss', name: 'France24' },
      { url: 'https://feeds.npr.org/1004/rss.xml', name: 'NPR World' },
      { url: 'https://feeds.skynews.com/feeds/rss/world.xml', name: 'Sky News' },
      { url: 'https://www.aljazeera.com/xml/rss/all.xml', name: 'Al Jazeera' }
    ]
  };

  const sources = feedGroups[scope] || feedGroups.local;
  const results = await Promise.all(
    sources.map(async (s) => {
      const xml = await fetchRssWithTimeout(s.url, 5500);
      let items = parseFeedItems(xml, s.name, scope, 35);
      if (scope === 'local' && s.strict) items = filterItemsByScope(items, 'local');
      else if (scope === 'national' || scope === 'world') items = filterItemsByScope(items, scope);
      return items;
    })
  );

  const finalItems = mergeAndSortFeeds(results, 45);
  if (finalItems.length === 0) {
    return res.status(502).json({ error: 'Failed to fetch news feed' });
  }

  const itemsXml = finalItems.map((it) => `    <item>
      <title>${escapeXml(it.title)}</title>
      <link>${escapeXml(it.link)}</link>
      <pubDate>${escapeXml(it.pubDate)}</pubDate>
      <source>${escapeXml(it.publisher)}</source>
      <description>${escapeXml(it.description)}</description>${it.image ? `\n      <enclosure url="${escapeXml(it.image)}" type="image/jpeg" />` : ''}
    </item>`).join('\n');

  const combinedRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>T&amp;C News Hub (${escapeXml(scope)})</title>
    <link>https://tastyandcomfort.github.io/news/</link>
    <description>Multi-Source Official RSS Feed</description>
${itemsXml}
  </channel>
</rss>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  return res.status(200).send(combinedRss);
}
