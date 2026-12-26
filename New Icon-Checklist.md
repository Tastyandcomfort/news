# T&C News Hub — PWA, Icon & Notification Checklist

Use this checklist whenever you update the app icon, `manifest.json`, `firebase-messaging-sw.js`.

---

## 1. Updating the App & Notification Icon

### Recommended Method (Keep Same Filenames)
Keep `android-chrome.v1-192x192.png` and `android-chrome.v1-512x512.png`, replace the image files, and bump the `?v=` query parameter (for example `?v=5` → `?v=6`) in all **4** places below:

- [ ] **Repo Root Images**
  - Upload valid PNGs (`192×192` and `512×512`) to the repository root.
  - Test both URLs directly in a browser tab (must load image, not 404):
    - `https://tastyandcomfort.github.io/news/android-chrome.v1-192x192.png?v=6`
    - `https://tastyandcomfort.github.io/news/android-chrome.v1-512x512.png?v=6`


- [ ] **`manifest.json`**
  - Update `?v=` on all `icons` (`any` and `maskable` for 192×192 and 512×512) and `shortcuts`.


- [ ] **`firebase-messaging-sw.js`**
  - Update `?v=` on both `icon` and `badge` inside `messaging.onBackgroundMessage(...)`.
  - Bump `CACHE_NAME` (e.g. `'tc-news-cache-v6'` → `'tc-news-cache-v7'`) so phones update the service worker immediately.








- [ ] **`index.html`**
  - Update `?v=` on `<link rel="icon">`, `<link rel="apple-touch-icon">`, and any meta/logo references using those files.
- [ ] **Backend / Push Sender**
  - If your push script sends `webpush.notification.icon`, update `?v=` there too.

### If You Rename the Icon Files
- [ ] Search the entire repo and backend for the old filename so nothing points to a 404.
- [ ] Keep the old icon files in the repo for a few days so devices with cached service workers don't show a fallback letter (e.g. `T`) instead of your logo.

---

## 2. Keeping "Install App" Working

Chrome/Edge only fires `beforeinstallprompt` (which shows your bottom Install App banner) when **all** of these pass:

- [ ] `<link rel="manifest" href="/news/manifest.json">` is in `<head>` of `index.html`.
- [ ] Every icon URL in `manifest.json` returns **HTTP 200** (no 404s) and matches the file's actual `type` (`image/png`).
- [ ] `manifest.json` has `"display": "standalone"`, `"start_url": "/news/"`, `"scope": "/news/"`, and `"prefer_related_applications": false`.
- [ ] `/news/firebase-messaging-sw.js` is registered and includes `install`, `activate`, and a `fetch` event handler.
- [ ] The `beforeinstallprompt` listener is attached early in `<head>` (so it never misses the event before page scripts finish loading).
- [ ] The install banner stays hidden when already running in standalone mode (`display-mode: standalone` or `navigator.standalone === true`).

> **Testing tip:** If you previously dismissed the install prompt, Chrome temporarily hides it. Test in an **Incognito / Guest window** or run **DevTools → Application → Storage → Clear site data**.

---

## 3. Push Notification Logo Check (FCM)

- [ ] Verify the notification `icon` URL in `firebase-messaging-sw.js` loads cleanly in a mobile browser.
- [ ] Note on Firebase SDK `10.12.0`:
  - `messaging.onBackgroundMessage(...)` runs for **`data`-only** messages.
  - If your backend sends a top-level `notification` key, include `webpush.notification.icon` on the backend as well; otherwise Firebase skips `onBackgroundMessage` and Android falls back to the title initial (grey circle).

---

## 4. Header & UI Script Checks (`mobile-header-test.js` & `ticker-hub.js`)

- [ ] Do not remove or rename IDs used by header scripts (`#apple-solar-pill`, `#global-refresh-btn`, `#lang-menu-wrapper`, `#live-flash-track`) without updating `ticker-hub.js` and `mobile-header-test.js`.
- [ ] When modifying mobile header buttons inside Row 2, keep `tc-mh-hide-native` protecting against duplicate dividers between `SOS` and `☰`.
- [ ] Test both **Desktop (`>= 768px`)** and **Mobile (`< 768px`)** in Chrome DevTools after any UI change.

---

## 5. Final Verification Before Finishing a Release

- [ ] Open `https://tastyandcomfort.github.io/news/` in Chrome → **F12 → Application → Manifest**: confirm **0 errors/warnings** under *Installability* and verify icon previews load.
- [ ] Check **F12 → Application → Service Workers**: confirm `firebase-messaging-sw.js` is **activated and running**.
- [ ] Check **F12 → Console**: confirm **0 red errors** on both desktop and mobile viewports.
- [ ] Test on a real phone: verify bottom **Install App** banner in browser (when uninstalled) and confirm push notification shows the logo on both left and right.
