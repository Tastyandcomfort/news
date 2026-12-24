/* auto-repair.js — Silent Runtime Self-Heal & Telemetry Collector */
(function () {
  'use strict';

  const CFG = {
    storeKey: 'tc_auto_repair_reports_v1',
    snapPrefix: 'tc_auto_repair_snap_',
    healKey: 'tc_auto_repair_last_heal',
    maxDays: 14,
    maxSnapBytes: 250000,
    healCooldownMs: 300000
  };

  const FALLBACK_PAYLOADS = {
    'api.open-notify.org/astros.json': JSON.stringify({
      message: 'success',
      number: 7,
      people: []
    })
  };

  const istDay = (ms = Date.now()) =>
    new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

  function readStore() {
    try { return JSON.parse(localStorage.getItem(CFG.storeKey) || '{}'); }
    catch { return {}; }
  }

  function writeStore(store) {
    try {
      const days = Object.keys(store).sort();
      while (days.length > CFG.maxDays) delete store[days.shift()];
      localStorage.setItem(CFG.storeKey, JSON.stringify(store));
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

    store[day].push({
      time: new Date().toISOString(),
      type,
      target,
      issue,
      resolution,
      status
    });
    writeStore(store);
  }

  function snapKey(url) {
    return CFG.snapPrefix + btoa(unescape(encodeURIComponent(url))).slice(0, 60);
  }

  function putSnap(url, text) {
    try {
      if (!text || text.length > CFG.maxSnapBytes || text.trim().startsWith('<')) return;
      localStorage.setItem(snapKey(url), text);
    } catch {}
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

  // 1. FETCH TRANSPORT GUARD
  const rawFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = (init && init.method ? init.method : 'GET').toUpperCase();
    const guarded =
      (url.includes('.json') || url.includes('/api/') || url.includes('news-lemon-two.vercel.app')) &&
      !url.includes('repair-status.json');

    if (method !== 'GET' || !guarded) {
      return rawFetch(input, init);
    }

    try {
      const res = await rawFetch(input, init);
      if (res.ok) {
        const text = await res.clone().text();
        if (url.includes('.json') && !validJsonPayload(text)) {
          const snap = getSnap(url);
          if (snap) {
            emitTelemetry('JSON_SNAP_RESTORE', url, 'ERR_EMPTY_OR_MALFORMED_JSON', 'HYDRATED_FROM_LS_SNAP');
            return new Response(snap, { status: 200, headers: { 'Content-Type': 'application/json' } });
          }
        } else {
          putSnap(url, text);
        }
        return res;
      }
      throw new Error(`HTTP_${res.status}`);
    } catch (err) {
      if (url.includes('news-lemon-two.vercel.app')) {
        try {
          const retry = await rawFetch(input, init);
          if (retry.ok) {
            emitTelemetry('API_FALLBACK_SYNC', url, `TX_FAIL_${err.message}`, 'RETRY_HANDSHAKE_OK');
            return retry;
          }
        } catch {}
      }

      const snap = getSnap(url);
      if (snap) {
        emitTelemetry('API_FALLBACK_SYNC', url, `TX_FAIL_${err.message}`, 'SERVED_LS_SNAP');
        return new Response(snap, { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      const fbKey = Object.keys(FALLBACK_PAYLOADS).find((k) => url.includes(k));
      if (fbKey) {
        emitTelemetry('API_FALLBACK_SYNC', url, `UPSTREAM_DOWN_${err.message}`, 'SYNTH_FALLBACK_INJECTED');
        return new Response(FALLBACK_PAYLOADS[fbKey], { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      emitTelemetry('API_FALLBACK_SYNC', url, `TX_ABORT_${err.message}`, 'NO_CACHE_VECTOR_FOUND', 'UNRESOLVED');
      throw err;
    }
  };

  // 2. SW / CACHE & DOM INTEGRITY SHIELD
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
      emitTelemetry('SW_CACHE_PURGE', 'SW_RUNTIME_CACHE', reason, 'PURGED_CACHES_UNREG_SW');

      const playing = typeof window.isMediaCurrentlyPlaying === 'function' && window.isMediaCurrentlyPlaying();
      if (!playing) {
        if (typeof window.safeAppReload === 'function') window.safeAppReload();
        else window.location.reload();
      }
    } catch (e) {
      emitTelemetry('SW_CACHE_PURGE', 'SW_RUNTIME_CACHE', reason, `PURGE_ERR_${e.message}`, 'UNRESOLVED');
    }
  }

  window.addEventListener('error', (e) => {
    const t = e.target;

    if (t && t.tagName === 'IMG') {
      if (!t.dataset.tcFixed) {
        t.dataset.tcFixed = '1';
        const src = t.getAttribute('src') || 'NULL_ATTR_SRC';
        t.style.display = 'none';
        emitTelemetry('DOM_IMG_QUARANTINE', src, 'IMG_DECODE_OR_404', 'NODE_HIDDEN_ZERO_LAYOUT_SHIFT');
      }
      return;
    }

    if (t && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      const asset = t.src || t.href || 'UNK_ASSET';
      assetFaults += 1;
      emitTelemetry('SW_CACHE_PURGE', asset, 'ASSET_FETCH_FAULT', 'QUEUED_FOR_CACHE_RESET');
      if (assetFaults >= 2) purgeCacheAndRebind(`MULTI_ASSET_FAULT:${asset}`);
      return;
    }

    if (e.message) {
      emitTelemetry('EXC_ISOLATION', e.filename || 'INLINE_VM', e.message.slice(0, 120), 'TRAPPED_AT_WINDOW_ERR', 'MONITORED');
    }
  }, true);

  window.addEventListener('unhandledrejection', (e) => {
    const msg = e.reason && (e.reason.message || String(e.reason));
    if (msg) {
      emitTelemetry('EXC_ISOLATION', 'ASYNC_PROMISE', msg.slice(0, 120), 'TRAPPED_UNHANDLED_REJ', 'MONITORED');
    }
  });
})();
