importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyAOn8eFL_CMGuYVeEa9hfpdkHRxZpjacqU",
  authDomain: "news-61e62.firebaseapp.com",
  projectId: "news-61e62",
  storageBucket: "news-61e62.firebasestorage.app",
  messagingSenderId: "1054060055660",
  appId: "1:1054060055660:web:e192c256c82facb9af1c49"
};

let messaging = null;
try {
  firebase.initializeApp(firebaseConfig);
  messaging = firebase.messaging();
} catch {}

const CACHE_NAME = 'tc-news-cache-v10';
const RUNTIME_CACHE = 'tc-news-runtime-v10';

const CORE_ASSETS = [
  '/news/',
  '/news/index.html',
  '/news/manifest.json',
  '/news/404.html',
  '/news/privacy.html',
  '/news/festival.css',
  '/news/auto-repair.js',
  '/news/epaper-hub.js',
  '/news/tc-addons.js',
  '/news/corporate/corporate.js',
  '/news/sos.js',
  '/news/tc-research-hub.js?v=15',
  '/news/solar-hub.js',
  '/news/ticker-hub.js',
  '/news/ads/ads-hub.js',
  '/news/brand-clock.js',
  '/news/settings-hub.js',
  '/news/live-extras.js',
  '/news/mobile-header-test.js',
  '/news/android-chrome.v1-192x192.png',
  '/news/android-chrome.v1-512x512.png',
  '/news/icon-v2-192.png'
];

const CDN_PRECACHE = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore-compat.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap'
];

const CACHEABLE_CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'www.gstatic.com'
];

function fetchWithTimeout(request, ms = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) =>
        Promise.allSettled(
          CORE_ASSETS.map((url) =>
            fetch(new Request(url, { cache: 'reload' })).then((res) => {
              if (res.ok) return cache.put(url, res);
            })
          )
        )
      ),
      caches.open(RUNTIME_CACHE).then((cache) =>
        Promise.allSettled(
          CDN_PRECACHE.map((url) =>
            fetch(new Request(url, { mode: 'no-cors' })).then((res) => {
              if (res && (res.ok || res.type === 'opaque')) return cache.put(url, res);
            })
          )
        )
      )
    ])
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') return;

  const url = new URL(event.request.url);

  // Keep live connection & build-check pings untouched
  if (url.searchParams.has('ping') || url.searchParams.has('vcheck')) return;

  const isSameOrigin = url.origin === self.location.origin;
  const isCacheableCdn = CACHEABLE_CDN_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith('.' + h));

  // 1. Page / PWA launch -> Network (3s timeout) -> Cached index.html
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(event.request, 3000)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/news/index.html', clone));
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(event.request, { ignoreSearch: true })) ||
            (await caches.match('/news/index.html', { ignoreSearch: true })) ||
            (await caches.match('/news/', { ignoreSearch: true })) ||
            new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
          );
        })
    );
    return;
  }

  // 2. External UI CDNs (Tailwind, Font Awesome, Leaflet, Fonts, Firebase SDKs)
  if (isCacheableCdn) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cached) => {
        const net = fetchWithTimeout(event.request, 5000)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              const clone = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(event.request, clone));
            }
            return response;
          })
          .catch(() => cached);
        return cached || net.then((r) => r || new Response('', { status: 503 }));
      })
    );
    return;
  }

  // 3. Static same-origin UI/code files only (excludes .json & live external APIs)
  if (isSameOrigin && !url.pathname.endsWith('.json')) {
    event.respondWith(
      fetchWithTimeout(new Request(event.request, { cache: 'no-cache' }), 2500)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(event.request, { ignoreSearch: true })) ||
            new Response('', { status: 503 })
          );
        })
    );
  }
});

// --- Firebase Messaging & Notification Click ---
if (messaging) {
  messaging.onBackgroundMessage((payload) => {
    const notificationTitle = payload.notification?.title || payload.data?.title || "T&C News";
    const targetUrl =
      payload.data?.url ||
      payload.fcmOptions?.link ||
      "https://tastyandcomfort.github.io/news/";

    const storyImage = (
      payload.data?.image ||
      payload.notification?.image ||
      payload.data?.photo ||
      payload.data?.thumbnail ||
      ""
    ).trim();

    const notificationOptions = {
      body: payload.notification?.body || payload.data?.body || "New breaking story available.",
      icon: "https://tastyandcomfort.github.io/news/android-chrome.v1-192x192.png?v=5",
      badge: "https://tastyandcomfort.github.io/news/android-chrome.v1-192x192.png?v=5",
      ...( /^https:\/\//i.test(storyImage) ? { image: storyImage } : {} ),
      tag: payload.notification?.tag || payload.data?.tag || "tc-alert",
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: [300, 150, 300],
      data: { url: targetUrl }
    };

    return self.registration.showNotification(notificationTitle, notificationOptions);
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const d = event.notification?.data || {};
  const targetUrl =
    d.url ||
    d.FCM_MSG?.data?.url ||
    d.FCM_MSG?.fcmOptions?.link ||
    d.link ||
    'https://tastyandcomfort.github.io/news/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      const matching = windowClients.find((c) => c.url && c.url.includes('/news/'));
      if (matching) {
        try {
          if (matching.url === targetUrl) {
            matching.postMessage({ type: 'TC_OPEN_URL', url: targetUrl });
            if ('focus' in matching) return matching.focus();
          }
          if ('navigate' in matching) {
            const navigated = await matching.navigate(targetUrl);
            if (navigated && 'focus' in navigated) return navigated.focus();
          }
          matching.postMessage({ type: 'TC_OPEN_URL', url: targetUrl });
          if ('focus' in matching) return matching.focus();
        } catch {}
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
