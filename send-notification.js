const admin = require('firebase-admin');

if (!admin.apps.length) {
  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!serviceAccountRaw) {
    console.error('Missing FIREBASE_SERVICE_ACCOUNT secret in environment.');
    process.exit(1);
  }
  try {
    const serviceAccount = JSON.parse(serviceAccountRaw);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (err) {
    console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT JSON secret:', err);
    process.exit(1);
  }
}

const db = admin.firestore();

const ICON_URL = 'https://tastyandcomfort.github.io/news/android-chrome.v1-192x192.png?v=5';

function getDynamicTitle() {
  const now = new Date();
  const istTime = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
  const hours = istTime.getUTCHours();

  if (hours >= 3 && hours < 5) return "T&C News • Early Morning";
  if (hours >= 5 && hours < 11) return "T&C News • Morning Briefing ☀️";
  if (hours >= 11 && hours < 15) return "T&C News • Afternoon Express ⚡";
  if (hours >= 15 && hours < 19) return "T&C News • Evening Digest";
  if (hours >= 19 && hours < 21) return "T&C News • Night Bulletin 🌙";
  return "T&C News • Midnight Wrap-Up";
}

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

function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function encodeStoryToken(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function normalizeImageUrl(raw) {
  let url = decodeHtml(raw).trim();
  if (!url) return '';
  if (url.startsWith('//')) url = 'https:' + url;
  if (/^http:\/\//i.test(url)) url = url.replace(/^http:\/\//i, 'https://');
  if (!/^https:\/\//i.test(url)) return '';
  if (/\.(svg|mp3|mp4|wav|m4a)(\?|$)/i.test(url)) return '';
  return url;
}

async function fetchTopLiveStory() {
  const scopes = ['local', 'national', 'world'];
  const allArticles = [];

  const fetchTasks = scopes.map(async (scope) => {
    try {
      const res = await fetch(`https://news-lemon-two.vercel.app/api/news?scope=${scope}`, {
        signal: AbortSignal.timeout(4500)
      });
      if (!res.ok) return;
      const xml = await res.text();

      const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      for (const item of items) {
        const titleRaw = item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
        const linkRaw = item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '';
        const dateRaw = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
        const descRaw = item.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';
        const sourceRaw = item.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '';

        const cleanTitle = stripTags(titleRaw).replace(/^\[\d+\]\s*/, '');
        const cleanLink = decodeHtml(linkRaw).replace(/<[^>]+>/g, '').trim() || 'https://tastyandcomfort.github.io/news/';
        const cleanDesc = stripTags(descRaw);
        const cleanSource = stripTags(sourceRaw) || 'T&C News Hub';

        const decodedDesc = decodeHtml(descRaw);
        const imgMatch =
          item.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
          item.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
          item.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ||
          decodedDesc.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ||
          '';
        const image = normalizeImageUrl(imgMatch);

        let pubTime = 0;
        if (dateRaw) {
          const parsed = new Date(dateRaw).getTime();
          if (!isNaN(parsed)) pubTime = parsed;
        }

        if (cleanTitle.length > 10) {
          allArticles.push({
            title: cleanTitle,
            link: cleanLink,
            summary: cleanDesc,
            source: cleanSource,
            pubDate: dateRaw.trim(),
            image,
            time: pubTime,
            scope
          });
        }
      }
    } catch (e) {
      console.warn(`Fast-fetch skipped scope=${scope}:`, e.message);
    }
  });

  await Promise.allSettled(fetchTasks);

  if (allArticles.length === 0) {
    return {
      title: "Check out the latest breaking news and live updates!",
      targetUrl: "https://tastyandcomfort.github.io/news/",
      image: ""
    };
  }

  allArticles.sort((a, b) => b.time - a.time);

  let sentHistory = [];
  try {
    const historyDoc = await db.collection('system_state').doc('history').get();
    if (historyDoc.exists) {
      sentHistory = historyDoc.data().recentTitles || [];
    }
  } catch (err) {
    console.warn('Could not read history doc:', err.message);
  }

  function isAlreadySent(candidateTitle) {
    const normCand = candidateTitle.toLowerCase().replace(/[^a-z0-9]/g, '');
    return sentHistory.some(prev => {
      const normPrev = prev.toLowerCase().replace(/[^a-z0-9]/g, '');
      return (
        normCand === normPrev ||
        (normCand.length > 20 && normPrev.includes(normCand)) ||
        (normPrev.length > 20 && normCand.includes(normPrev))
      );
    });
  }

  let chosen = allArticles.find(art => !isAlreadySent(art.title));
  if (!chosen) chosen = allArticles[0];

  try {
    const updatedHistory = [chosen.title, ...sentHistory.filter(t => t !== chosen.title)].slice(0, 25);
    await db.collection('system_state').doc('history').set({
      recentTitles: updatedHistory,
      lastSentAt: new Date(),
      lastScope: chosen.scope
    });
  } catch (err) {
    console.warn('History write skipped:', err.message);
  }

  const token = encodeStoryToken({
    t: chosen.title.slice(0, 140),
    d: (chosen.summary || chosen.title).slice(0, 220),
    u: chosen.link,
    s: chosen.source,
    c: chosen.scope.toUpperCase(),
    p: chosen.pubDate || 'Live Feed',
    i: chosen.image.slice(0, 240)
  });

  return {
    title: chosen.title,
    targetUrl: `https://tastyandcomfort.github.io/news/?story=${token}`,
    image: chosen.image || ''
  };
}

async function runNotificationTask() {
  try {
    const dynamicTitle = getDynamicTitle();
    const story = await fetchTopLiveStory();

    const tokensSnapshot = await db.collection('fcm_tokens').get();
    if (tokensSnapshot.empty) {
      console.log('No registered tokens found in Firestore.');
      return;
    }

    const tokenMap = new Map();
    tokensSnapshot.docs.forEach(doc => {
      const data = doc.data() || {};
      const actualToken = data.token || doc.id;
      const wantsNews = data.topics ? data.topics.news !== false : true;
      if (wantsNews && actualToken && typeof actualToken === 'string' && actualToken.length > 20) {
        tokenMap.set(actualToken, doc.id);
      }
    });

    const uniqueTokens = Array.from(tokenMap.keys());
    if (uniqueTokens.length === 0) {
      console.log('No devices currently subscribed to the News topic.');
      return;
    }

    console.log(`[${dynamicTitle}] Broadcasting to ${uniqueTokens.length} device(s)...`);
    console.log(`Headline: "${story.title}"`);
    console.log(`Target URL: ${story.targetUrl}`);
    if (story.image) console.log(`Image: ${story.image}`);

    const response = await admin.messaging().sendEachForMulticast({
      tokens: uniqueTokens,
      data: {
        title: dynamicTitle,
        body: story.title,
        tag: "tc-daily-news",
        url: story.targetUrl,
        ...(story.image ? { image: story.image } : {})
      },
      android: { priority: "high" },
      webpush: {
        headers: { Urgency: "high", TTL: "86400" },
        notification: {
          title: dynamicTitle,
          body: story.title,
          icon: ICON_URL,
          badge: ICON_URL,
          ...(story.image ? { image: story.image } : {}),
          tag: "tc-daily-news",
          renotify: true,
          requireInteraction: true,
          silent: false,
          vibrate: [300, 150, 300],
          data: { url: story.targetUrl }
        },
        fcmOptions: { link: story.targetUrl }
      }
    });

    console.log(`[${dynamicTitle}] Delivered: ${response.successCount}, Failed: ${response.failureCount}`);

    const deadDocDeletions = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const errCode = resp.error?.code;
        if (errCode === 'messaging/registration-token-not-registered' || errCode === 'messaging/invalid-registration-token') {
          const docId = tokenMap.get(uniqueTokens[idx]);
          if (docId) deadDocDeletions.push(db.collection('fcm_tokens').doc(docId).delete());
        }
      }
    });

    if (deadDocDeletions.length > 0) {
      await Promise.allSettled(deadDocDeletions);
      console.log(`Pruned ${deadDocDeletions.length} dead token(s).`);
    }
  } catch (error) {
    console.error('Execution error:', error);
    process.exit(1);
  }
}

runNotificationTask();
