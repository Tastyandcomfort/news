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

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

const CACHE_NAME = 'tc-news-cache-v7';
const CORE_ASSETS = [
  '/news/',
  '/news/index.html',
  '/news/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('ping') || url.searchParams.has('vcheck')) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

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
