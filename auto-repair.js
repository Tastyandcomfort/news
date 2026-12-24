/* auto-repair.js — Smoothness-Tuned Self-Healing, Failover & Lazy Media Guard */
(function () {
  'use strict';

  const CFG = {
    storeKey: 'tc_auto_repair_reports_v1',
    snapPrefix: 'tc_auto_repair_snap_',
    healKey: 'tc_auto_repair_last_heal',
    fsSentKey: 'tc_sh_fs_sent_cnt',
    maxDays: 14,
    maxSnapBytes: 250000,
    healCooldownMs: 300000,
    fsBase: 'https://firestore.googleapis.com/v1/projects/news-61e62/databases/(default)/documents',
    fsKey: 'AIzaSyAOn8eFL_CMGuYVeEa9hfpdkHRxZpjacqU',
    maxFsPerSession: 3
  };

  const MIRROR_RULES = [
    { from: 'https://news-lemon-two.vercel.app/api/news', to: 'https://tc-news.vercel.app/api/news' },
    { from: 'https://tc-news.vercel.app/api/news', to: 'https://news-lemon-two.vercel.app/api/news' },
    { from: 'https://news-39tq.vercel.app/api/flights', to: 'https://news-lemon-two.vercel.app/api/flights' },
    { from: 'https://news-lemon-two.vercel.app/api/flights', to: 'https://news-39tq.vercel.app/api/flights' }
  ];

  const FALLBACK_PAYLOADS = {
    'api.open-notify.org/astros.json': JSON.stringify({ message: 'success', number: 7, people: [] })
  };

  const runIdle = (fn) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(fn, { timeout: 2000 });
    } else {
      setTimeout(fn, 80);
    }
  };

  const istDay = (ms = Date.now()) =>
    new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

  function readStore() {
    try { return JSON.parse(localStorage.getItem(CFG.storeKey) || '{}'); }
    catch { return {}; }
  }

  function writeStore(store) {
    runIdle(() => {
      try {
        const days = Object.keys(store).sort();
        while (days.length > CFG.maxDays) delete store[days.shift()];
        localStorage.setItem(CFG.storeKey, JSON.stringify(store));
      } catch {}
    });
  }

  const rawFetch = window.fetch.bind(window);

  function pushFleetTelemetry(day, entry) {
    try {
      const important =
        entry.status === 'UNRESOLVED' ||
        entry.type === 'Old Cache Cleared' ||
        entry.type === 'Backup Server / Saved Copy' ||
        entry.type === 'Corrupted Data Restored' ||
        entry.type === 'Video Stream Problem';
      if (!important) return;

      const sent = Number(sessionStorage.getItem(CFG.fsSentKey) || 0);
      if (sent >= CFG.maxFsPerSession) return;
      sessionStorage.setItem(CFG.fsSentKey, String(sent + 1));

      runIdle(() => {
        rawFetch(`${CFG.fsBase}/self_heal_events?key=${CFG.fsKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              dayKey: { stringValue: day },
              timeIso: { stringValue: entry.time },
              tsMs: { integerValue: String(Date.now()) },
              type: { stringValue: entry.type },
              target: { stringValue: String(entry.target).slice(0, 220) },
              issue: { stringValue: String(entry.issue).slice(0, 220) },
              resolution: { stringValue: String(entry.resolution).slice(0, 220) },
              status: { stringValue: entry.status },
              ua: { stringValue: (navigator.userAgent || '').slice(0, 90) }
            }
          })
        }).catch(() => {});
      });
    } catch {}
  }

  function emitTelemetry(type, target, issue, resolution, status = 'RESOLVED') {
    const day = istDay();
    const store = readStore();
    if (!store[day]) store[day] = [];

    const dup = store[day].slice(-5).find(
      (e) => e.target === target && e.issue === issue && Date.now() - new Date(e.time).getTime() < 60000
    );
    if (dup) return;

    const entry = { time: new Date().toISOString(), type, target, issue, resolution, status };
    store[day].push(entry);
    writeStore(store);
    pushFleetTelemetry(day, entry);
  }

  function snapKey(url) {
    return CFG.snapPrefix + btoa(unescape(encodeURIComponent(url))).slice(0, 60);
  }

  function putSnap(url, text) {
    if (!text || text.length > CFG.maxSnapBytes || text.trim().startsWith('<')) return;
    runIdle(() => {
      try { localStorage.setItem(snapKey(url), text); } catch {}
    });
  }

  function getSnap(url) {
    try { return localStorage.getItem(snapKey(url)); }
    catch { return null; }
  }

  function validJsonPayload(text) {
    try {
      const d = JSON.parse(text);
      if (Array.isArray(d)) return d.length > 0;
      if (d && typeof d === 'object') {
        if (Array.isArray(d.items)) return d.items.length > 0;
        if (Array.isArray(d.results)) return d.results.length > 0;
        return Object.keys(d).length > 0;
      }
      return Boolean(d);
    } catch {
      return false;
    }
  }

  function getMirrorUrl(url) {
    const rule = MIRROR_RULES.find((r) => url.startsWith(r.from));
    return rule ? url.replace(rule.from, rule.to) : null;
  }

  // 1. Non-Blocking Fetch Guard + Multi-Mirror Failover + Fast-Timeout on Slow 3rd-Party APIs
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = (init && init.method ? init.method : 'GET').toUpperCase();
    const guarded =
      (url.includes('.json') || url.includes('/api/') || url.includes('vercel.app') || url.includes('open-notify.org')) &&
      !url.includes('repair-status.json') &&
      !url.includes('firestore.googleapis.com');

    if (method !== 'GET' || !guarded) {
      return rawFetch(input, init);
    }

    // Prevent flaky open-notify.org from hanging browser connections for 12+ seconds
    let reqInit = init;
    if (url.includes('open-notify.org') && (!init || !init.signal) && typeof AbortSignal !== 'undefined' && AbortSignal.timeout) {
      reqInit = Object.assign({}, init || {}, { signal: AbortSignal.timeout(4500) });
    }

    try {
      const res = await rawFetch(input, reqInit);
      if (res.ok) {
        const clone = res.clone();
        runIdle(() => {
          clone.text().then((text) => {
            if (url.includes('.json') && validJsonPayload(text)) {
              putSnap(url, text);
            } else if (!url.includes('.json')) {
              putSnap(url, text);
            }
          }).catch(() => {});
        });
        return res;
      }
      throw new Error(`HTTP_${res.status}`);
    } catch (err) {
      const mirror = getMirrorUrl(url);
      if (mirror) {
        try {
          const mRes = await rawFetch(mirror, init);
          if (mRes.ok) {
            mRes.clone().text().then((t) => putSnap(url, t)).catch(() => {});
            emitTelemetry('Backup Server / Saved Copy', url, `Main server failed (${err.message})`, `Switched automatically to backup server (${new URL(mirror).hostname})`);
            return mRes;
          }
        } catch {}
      }

      if (url.includes('vercel.app')) {
        try {
          const retry = await rawFetch(input, init);
          if (retry.ok) {
            emitTelemetry('Backup Server / Saved Copy', url, `Temporary connection issue (${err.message})`, 'Retry worked automatically');
            return retry;
          }
        } catch {}
      }

      const snap = getSnap(url);
      if (snap) {
        emitTelemetry('Backup Server / Saved Copy', url, `Could not reach server (${err.message})`, 'Loaded saved backup copy');
        return new Response(snap, { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      const fbKey = Object.keys(FALLBACK_PAYLOADS).find((k) => url.includes(k));
      if (fbKey) {
        emitTelemetry('Backup Server / Saved Copy', url, `Outside API offline (${err.message})`, 'Used safe fallback data so page stays working');
        return new Response(FALLBACK_PAYLOADS[fbKey], { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      emitTelemetry('Backup Server / Saved Copy', url, `Failed to load (${err.message})`, 'No backup copy saved yet — please check this API', 'UNRESOLVED');
      throw err;
    }
  };

  // 2. Auto-apply lazy image decoding for smooth 60fps scrolling
  function wireSmoothImages() {
    const applyLazy = (root) => {
      const imgs = root.querySelectorAll ? root.querySelectorAll('img:not([loading])') : [];
      imgs.forEach((img) => {
        img.setAttribute('loading', 'lazy');
        img.setAttribute('decoding', 'async');
      });
    };
    applyLazy(document);
    if (typeof MutationObserver === 'function' && document.body) {
      const obs = new MutationObserver((muts) => {
        muts.forEach((m) => m.addedNodes.forEach((n) => {
          if (n.nodeType === 1) {
            if (n.tagName === 'IMG') {
              if (!n.hasAttribute('loading')) n.setAttribute('loading', 'lazy');
              if (!n.hasAttribute('decoding')) n.setAttribute('decoding', 'async');
            } else {
              applyLazy(n);
            }
          }
        }));
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireSmoothImages);
  else wireSmoothImages();

  // 3. Cache, Broken Image (Modal-Safe) & Stream Error Protection
  let assetFaults = 0;

  async function purgeCacheAndRebind(reason) {
    const last = Number(sessionStorage.getItem(CFG.healKey) || 0);
    if (Date.now() - last < CFG.healCooldownMs) return;
    sessionStorage.setItem(CFG.healKey, String(Date.now()));

    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      emitTelemetry('Old Cache Cleared', 'Website Cache', reason, 'Cleared old cache and refreshed app');

      const playing = typeof window.isMediaCurrentlyPlaying === 'function' && window.isMediaCurrentlyPlaying();
      if (!playing) {
        if (typeof window.safeAppReload === 'function') window.safeAppReload();
        else window.location.reload();
      }
    } catch (e) {
      emitTelemetry('Old Cache Cleared', 'Website Cache', reason, `Could not clear cache: ${e.message}`, 'UNRESOLVED');
    }
  }

  window.addEventListener('error', (e) => {
    const t = e.target;

    if (t && t.tagName === 'IMG') {
      const rawSrc = (t.getAttribute('src') || '').trim();
      if (!rawSrc || rawSrc === '#' || rawSrc === 'about:blank' || t.src === window.location.href) return;
      if (t.dataset.tcLastBadSrc !== rawSrc) {
        t.dataset.tcLastBadSrc = rawSrc;
        t.style.display = 'none';
        if (!t.dataset.tcUnhideWired) {
          t.dataset.tcUnhideWired = '1';
          t.addEventListener('load', () => { t.style.display = ''; });
        }
        emitTelemetry('Broken Image Hidden', rawSrc, 'Image failed to load', 'Automatically hid broken image');
      }
      return;
    }

    if (t && (t.tagName === 'VIDEO' || t.tagName === 'AUDIO' || t.tagName === 'SOURCE')) {
      const mSrc = t.currentSrc || t.src || '';
      if (!mSrc || mSrc.includes('/videos/sample')) return;
      emitTelemetry('Video Stream Problem', mSrc, 'Stream failed to play in visitor browser', 'Please check this stream link', 'UNRESOLVED');
      return;
    }

    if (t && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      const asset = t.src || t.href || 'Page File';
      assetFaults += 1;
      emitTelemetry('Old Cache Cleared', asset, 'Page file failed to load', 'Scheduled automatic cache refresh');
      if (assetFaults >= 2) purgeCacheAndRebind(`Multiple files failed (${asset})`);
      return;
    }

    if (e.message) {
      emitTelemetry('Script Error Caught', e.filename || 'Page Script', e.message.slice(0, 120), 'Error trapped safely without crashing page', 'MONITORED');
    }
  }, true);

  window.addEventListener('unhandledrejection', (e) => {
    const msg = e.reason && (e.reason.message || String(e.reason));
    if (msg) {
      emitTelemetry('Script Error Caught', 'Background Task', msg.slice(0, 120), 'Caught background error safely', 'MONITORED');
    }
  });
})();
