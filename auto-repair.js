/* auto-repair.js — Complete Self-Healing & Daily Report Tool for T&C News Hub */
(function () {
  'use strict';

  const CONFIG = {
    // OPTIONAL: Paste a Discord/Webhook/Telegram endpoint URL if you want daily browser reports auto-sent
    dailyWebhookUrl: '',
    maxDaysToKeep: 14,
    maxCacheBytes: 250000, // 250 KB cap per cached JSON snapshot
    healCooldownMs: 300000 // 5 min cooldown between auto-reloads
  };

  const STORAGE_KEY = 'tc_auto_repair_reports_v1';
  const SNAP_PREFIX = 'tc_auto_repair_snap_';
  const LAST_SENT_KEY = 'tc_auto_repair_last_sent_day';
  const LAST_HEAL_KEY = 'tc_auto_repair_last_heal';

  // IST (UTC+5:30) helpers so browser report dates match your GitHub Actions reports
  const istDateStr = (ms = Date.now()) =>
    new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

  const istTimeStr = (isoStr) =>
    new Date(new Date(isoStr).getTime() + 5.5 * 3600 * 1000).toISOString().slice(11, 19);

  function loadStore() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveStore(store) {
    try {
      const days = Object.keys(store).sort();
      while (days.length > CONFIG.maxDaysToKeep) {
        delete store[days.shift()];
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors safely
    }
  }

  function logRepair(type, target, issue, resolution, status = 'RESOLVED') {
    const day = istDateStr();
    const store = loadStore();
    if (!store[day]) store[day] = [];

    // Avoid duplicate logs for the exact same issue within 60 seconds
    const recent = store[day].slice(-5).find(
      (e) => e.target === target && e.issue === issue && Date.now() - new Date(e.time).getTime() < 60000
    );
    if (recent) return;

    store[day].push({
      time: new Date().toISOString(),
      type,       // 'API_FALLBACK' | 'JSON_REPAIR' | 'CACHE_HEAL' | 'IMAGE_FIX' | 'JS_ERROR'
      target,
      issue,
      resolution,
      status
    });
    saveStore(store);
  }

  function getSnapKey(url) {
    return SNAP_PREFIX + btoa(unescape(encodeURIComponent(url))).slice(0, 60);
  }

  function saveSnapshot(url, text) {
    try {
      if (!text || text.length > CONFIG.maxCacheBytes) return;
      if (text.trim().startsWith('<')) return; // Do not cache HTML error pages
      localStorage.setItem(getSnapKey(url), text);
    } catch {}
  }

  function getSnapshot(url) {
    try {
      return localStorage.getItem(getSnapKey(url));
    } catch {
      return null;
    }
  }

  function isValidNonEmptyJson(text) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.length > 0;
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.items)) return parsed.items.length > 0;
        if (Array.isArray(parsed.results)) return parsed.results.length > 0;
        return Object.keys(parsed).length > 0;
      }
      return Boolean(parsed);
    } catch {
      return false;
    }
  }

  // 1. FETCH INTERCEPTOR: Auto-backup healthy JSONs & auto-recover failed/corrupted requests
  const originalFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = (init && init.method ? init.method : 'GET').toUpperCase();
    const isJsonTarget =
      (url.includes('.json') || url.includes('/api/') || url.includes('news-lemon-two.vercel.app')) &&
      !url.includes('repair-status.json');

    if (method !== 'GET' || !isJsonTarget) {
      return originalFetch(input, init);
    }

    try {
      const res = await originalFetch(input, init);

      if (res.ok) {
        const clone = res.clone();
        const text = await clone.text();

        // If a .json feed came back empty or corrupted, restore last known-good snapshot
        if (url.includes('.json') && !isValidNonEmptyJson(text)) {
          const backup = getSnapshot(url);
          if (backup) {
            logRepair('JSON_REPAIR', url, 'Fetched JSON was empty or malformed', 'Served last healthy cached snapshot');
            return new Response(backup, {
              status: 200,
              headers: { 'Content-Type': 'application/json', 'X-Auto-Repaired': 'snapshot' }
            });
          }
        } else {
          saveSnapshot(url, text);
        }
        return res;
      }

      throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      // Fallback 1: Retry Vercel proxy once
      if (url.includes('news-lemon-two.vercel.app')) {
        try {
          const retryRes = await originalFetch(input, init);
          if (retryRes.ok) {
            logRepair('API_FALLBACK', url, `Primary request failed (${err.message})`, 'Auto-retry succeeded');
            return retryRes;
          }
        } catch {}
      }

      // Fallback 2: Serve last known-good snapshot from localStorage
      const backup = getSnapshot(url);
      if (backup) {
        logRepair('API_FALLBACK', url, `Request failed (${err.message})`, 'Restored from local healthy snapshot');
        return new Response(backup, {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'X-Auto-Repaired': 'offline-snapshot' }
        });
      }

      logRepair('API_FALLBACK', url, `Request failed (${err.message})`, 'No cached snapshot available yet', 'UNRESOLVED');
      throw err;
    }
  };

  // 2. SERVICE WORKER & BROKEN ASSET SELF-HEALING
  let assetErrorCount = 0;

  async function healServiceWorkerAndCache(reason) {
    const lastHeal = Number(sessionStorage.getItem(LAST_HEAL_KEY) || 0);
    if (Date.now() - lastHeal < CONFIG.healCooldownMs) return;
    sessionStorage.setItem(LAST_HEAL_KEY, String(Date.now()));

    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      logRepair('CACHE_HEAL', 'ServiceWorker/Caches', reason, 'Cleared stale caches & reset Service Worker');

      const playing = typeof window.isMediaCurrentlyPlaying === 'function' && window.isMediaCurrentlyPlaying();
      if (!playing) {
        if (typeof window.safeAppReload === 'function') window.safeAppReload();
        else window.location.reload();
      }
    } catch (e) {
      logRepair('CACHE_HEAL', 'ServiceWorker/Caches', reason, `Cleanup failed: ${e.message}`, 'UNRESOLVED');
    }
  }

  window.addEventListener('error', (e) => {
    const target = e.target;

    // Auto-fix broken images silently
    if (target && target.tagName === 'IMG') {
      if (!target.dataset.tcFixed) {
        target.dataset.tcFixed = '1';
        const src = target.src || 'unknown-img';
        target.style.display = 'none';
        logRepair('IMAGE_FIX', src, 'Broken image failed to load', 'Hid broken image to preserve layout');
      }
      return;
    }

    // Detect broken JS/CSS bundles (often caused by stale Service Worker cache)
    if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
      const assetUrl = target.src || target.href || 'asset';
      assetErrorCount += 1;
      logRepair('CACHE_HEAL', assetUrl, 'Critical asset failed to load', 'Counted toward cache self-heal');
      if (assetErrorCount >= 2) {
        healServiceWorkerAndCache(`Multiple asset load failures (${assetUrl})`);
      }
      return;
    }

    // Runtime JS errors
    if (e.message) {
      logRepair('JS_ERROR', e.filename || 'inline', e.message, 'Captured & isolated error', 'MONITORED');
    }
  }, true);

  window.addEventListener('unhandledrejection', (e) => {
    const msg = e.reason && (e.reason.message || String(e.reason));
    if (msg) {
      logRepair('JS_ERROR', 'AsyncPromise', msg.slice(0, 140), 'Intercepted unhandled promise rejection', 'MONITORED');
    }
  });

  // 3. DAILY REPORT GENERATOR & OPTIONAL AUTO-SEND
  function buildMarkdownReport(day, entries) {
    const resolved = entries.filter((e) => e.status === 'RESOLVED').length;
    const unresolved = entries.filter((e) => e.status === 'UNRESOLVED').length;
    const lines = [
      `Date: ${day}`,
      `- Total Browser Issues Detected: ${entries.length}`,
      `- Auto-Resolved: ${resolved}`,
      `- Needs Attention: ${unresolved}`,
      ''
    ];
    if (!entries.length) {
      lines.push('No browser conflicts or API errors occurred on this day.');
    } else {
      lines.push('| Time (IST) | Type | Target | Issue | Resolution | Status |');
      lines.push('|---|---|---|---|---|---|');
      entries.forEach((e) => {
        lines.push(`| ${istTimeStr(e.time)} | ${e.type} | ${e.target} | ${e.issue} | ${e.resolution} | ${e.status} |`);
      });
    }
    return lines.join('\n');
  }

  async function maybeSendYesterdaysReport() {
    if (!CONFIG.dailyWebhookUrl) return;
    const yesterday = istDateStr(Date.now() - 86400000);
    if (localStorage.getItem(LAST_SENT_KEY) === yesterday) return;

    const store = loadStore();
    const entries = store[yesterday] || [];
    const md = buildMarkdownReport(yesterday, entries);

    try {
      await originalFetch(CONFIG.dailyWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: yesterday, text: md, content: md })
      });
      localStorage.setItem(LAST_SENT_KEY, yesterday);
    } catch {}
  }

  // 4. HIDDEN ADMIN REPORT VIEWER (?repair-report or #repair-report)
  async function renderReportModal() {
    if (document.getElementById('tc-repair-modal')) return;

    const store = loadStore();
    const days = Object.keys(store).sort().reverse();
    const selectedDay = days[0] || istDateStr();

    let repoJson = null;
    let repoStatusText = 'Loading repair-status.json...';
    try {
      const res = await originalFetch(`./repair-status.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        repoJson = await res.json();
        const epLines = Object.entries(repoJson.endpoints || {}).map(
          ([k, v]) => `- ${k}: ${v.ok ? 'UP' : 'DOWN'} (${v.status}, ${v.latencyMs ?? '-'} ms)`
        );
        repoStatusText = [`Last GitHub Check: ${repoJson.lastRunIst || 'Unknown'}`, ...epLines].join('\n');
      } else {
        repoStatusText = 'No repair-status.json found yet (run Git & Repo Auto-Repair workflow once).';
      }
    } catch {
      repoStatusText = 'Could not fetch repair-status.json.';
    }

    const overlay = document.createElement('div');
    overlay.id = 'tc-repair-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;';
    overlay.innerHTML = `
      <div style="background:#0f172a;color:#f8fafc;max-width:880px;width:100%;max-height:88vh;border-radius:12px;border:1px solid #334155;display:flex;flex-direction:column;overflow:hidden;">
        <div style="padding:14px 18px;border-bottom:1px solid #334155;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <strong style="font-size:16px;">T&amp;C Auto-Repair Daily Report</strong>
          <div style="display:flex;gap:8px;align-items:center;">
            <select id="tc-repair-day" style="background:#1e293b;color:#fff;border:1px solid #475569;padding:6px 10px;border-radius:6px;">
              ${(days.length ? days : [istDateStr()]).map((d) => `<option value="${d}" ${d === selectedDay ? 'selected' : ''}>${d} (${(store[d] || []).length})</option>`).join('')}
            </select>
            <button id="tc-repair-dl" style="background:#2563eb;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;">Download .md</button>
            <button id="tc-repair-close" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;">Close</button>
          </div>
        </div>
        <pre id="tc-repair-body" style="padding:16px;margin:0;overflow:auto;font-size:12.5px;line-height:1.5;white-space:pre-wrap;"></pre>
      </div>
    `;
    document.body.appendChild(overlay);

    const selectEl = overlay.querySelector('#tc-repair-day');
    const bodyEl = overlay.querySelector('#tc-repair-body');

    const updateBody = () => {
      const d = selectEl.value;
      let repoDaySection = repoStatusText;
      if (repoJson && repoJson.history) {
        const repoEvents = repoJson.history[d] || [];
        repoDaySection += `\nRepo Repairs (${d}): ${repoEvents.length}`;
        if (repoEvents.length) {
          repoDaySection += '\n' + repoEvents.map(
            (e) => `  - [${e.timeIst}] ${e.type} | ${e.target}: ${e.issue} -> ${e.resolution} (${e.result})`
          ).join('\n');
        }
      }

      bodyEl.textContent =
        `=== SERVER / GITHUB REPO STATUS ===\n${repoDaySection}\n\n` +
        `=== LIVE BROWSER REPAIRS ===\n` +
        buildMarkdownReport(d, store[d] || []);
    };
    updateBody();

    selectEl.onchange = updateBody;
    overlay.querySelector('#tc-repair-close').onclick = () => overlay.remove();
    overlay.querySelector('#tc-repair-dl').onclick = () => {
      const d = selectEl.value;
      const blob = new Blob([bodyEl.textContent], { type: 'text/markdown' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `repair-report-${d}.md`;
      a.click();
    };
  }

  function checkAndBootReport() {
    maybeSendYesterdaysReport();
    const fullUrl = window.location.search + window.location.hash;
    if (fullUrl.includes('repair-report')) {
      renderReportModal();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkAndBootReport);
  } else {
    checkAndBootReport();
  }
  window.addEventListener('hashchange', checkAndBootReport);

  window.TCAutoRepair = {
    openReport: renderReportModal,
    getReports: loadStore,
    healCacheNow: () => healServiceWorkerAndCache('Manual trigger')
  };
})();
