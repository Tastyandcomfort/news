/* settings-hub.js — Unified Settings Hub (Notifications + Data-Saver & Display + App Cache & Updates) */
(function () {
  const PREF_LITE_KEY = 'tc_pref_data_saver';
  const PREF_FESTIVAL_KEY = 'tc_pref_festival';
  const PREF_TEXT_KEY = 'tc_pref_text_size';

  function injectSettingsStyles() {
    if (document.getElementById('tc-settings-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-settings-styles';
    style.textContent = `
      /* Large Reading Text Mode (scales content cards without distorting top header) */
      html.tc-text-large #news-feed-container,
      html.tc-text-large #job-listings-container,
      html.tc-text-large #wanted-directory-container,
      html.tc-text-large #press-feed-container,
      html.tc-text-large #bulletin-modal-body,
      html.tc-text-large #tc-epaper-reader-modal {
        font-size: 114%;
      }
      html.tc-text-large #news-feed-container .text-xs,
      html.tc-text-large #job-listings-container .text-xs,
      html.tc-text-large #press-feed-container .text-xs {
        font-size: 0.86rem !important;
        line-height: 1.45 !important;
      }
      html.tc-text-large #news-feed-container .text-\\[11px\\],
      html.tc-text-large #job-listings-container .text-\\[11px\\] {
        font-size: 0.80rem !important;
        line-height: 1.45 !important;
      }

      /* Data-Saver / Lite Mode (pauses decorative animations & auto-playing ad videos) */
      body.tc-lite-mode .flash-ticker-track,
      body.tc-lite-mode .beacon-ring-outer,
      body.tc-lite-mode .live-dot,
      body.tc-lite-mode .live-dot-red,
      body.tc-lite-mode .live-dot-blue,
      body.tc-lite-mode .tc-sos-dot {
        animation: none !important;
      }
      body.tc-lite-mode .tc-vid-loader {
        display: none !important;
      }
      body.tc-lite-mode .tc-vid-poster {
        opacity: 1 !important;
      }

      .tc-settings-sec-title {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 10.5px;
        font-weight: 900;
        letter-spacing: 0.5px;
        text-transform: uppercase;
        padding-top: 6px;
        margin-top: 4px;
      }
    `;
    document.head.appendChild(style);
  }

  function isLiteModeOn() {
    return localStorage.getItem(PREF_LITE_KEY) === 'true';
  }

  function isFestivalOn() {
    return localStorage.getItem(PREF_FESTIVAL_KEY) !== 'false'; // On by default
  }

  function getTextSizePref() {
    return localStorage.getItem(PREF_TEXT_KEY) === 'large' ? 'large' : 'normal';
  }

  /* ---------- Apply Display & Data-Saver Preferences Live ---------- */
  function pauseAllAdVideosForLite() {
    if (!isLiteModeOn()) return;
    document.querySelectorAll('video.tc-ad-video').forEach(v => {
      try {
        v.preload = 'none';
        v.pause();
      } catch {}
    });
  }

  function applyFestivalToggle() {
    const enabled = isFestivalOn();
    document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
      if (/festival\.css|christmas\.css/i.test(link.getAttribute('href') || '')) {
        link.disabled = !enabled;
      }
    });
  }

  function applyDisplayPrefs() {
    const lite = isLiteModeOn();
    document.body.classList.toggle('tc-lite-mode', lite);
    if (lite) pauseAllAdVideosForLite();

    document.documentElement.classList.toggle('tc-text-large', getTextSizePref() === 'large');
    applyFestivalToggle();
  }

  function startLiteVideoGuard() {
    if (window._tcLiteObs || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => {
      if (isLiteModeOn()) pauseAllAdVideosForLite();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    window._tcLiteObs = obs;
  }

  /* ---------- Global Handlers for Section 2 & 3 ---------- */
  window.tcToggleLiteMode = function (checked) {
    localStorage.setItem(PREF_LITE_KEY, checked ? 'true' : 'false');
    applyDisplayPrefs();
  };

  window.tcToggleFestivalMode = function (checked) {
    localStorage.setItem(PREF_FESTIVAL_KEY, checked ? 'true' : 'false');
    applyFestivalToggle();
  };

  window.tcSetTextSize = function (size) {
    localStorage.setItem(PREF_TEXT_KEY, size === 'large' ? 'large' : 'normal');
    applyDisplayPrefs();
    const normBtn = document.getElementById('tc-set-txt-normal');
    const lgBtn = document.getElementById('tc-set-txt-large');
    if (normBtn && lgBtn) {
      normBtn.classList.toggle('selected', size !== 'large');
      lgBtn.classList.toggle('selected', size === 'large');
    }
  };

  window.tcCheckAppUpdate = async function (btnEl) {
    const statusEl = document.getElementById('tc-set-app-msg');
    const oldHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Checking...';
    }
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }
      const res = await fetch(`/news/index.html?vcheck=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      if (statusEl) {
        statusEl.textContent = res.ok
          ? `Checked just now • Latest version active (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).`
          : 'Could not verify update right now.';
      }
      if (btnEl) {
        btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-500 mr-1"></i> Up to date';
        setTimeout(() => { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }, 2000);
      }
    } catch {
      if (statusEl) statusEl.textContent = 'Offline — connect to internet to check updates.';
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }
    }
  };

  window.tcClearAppCacheSafe = async function (btnEl) {
    const statusEl = document.getElementById('tc-set-app-msg');
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Clearing...';
    }
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      sessionStorage.clear();
      if (statusEl) statusEl.textContent = 'Cache cleared (ICE contacts kept safe). Reloading...';
      setTimeout(() => window.location.reload(), 650);
    } catch {
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '<i class="fa-solid fa-broom mr-1"></i> Clear App Cache'; }
    }
  };

  function refreshAppStatusBadges() {
    const modeEl = document.getElementById('tc-set-mode-badge');
    const netEl = document.getElementById('tc-set-net-badge');
    const iceEl = document.getElementById('tc-set-ice-badge');
    if (modeEl) {
      const isPwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
      modeEl.textContent = isPwa ? 'Installed App (PWA)' : 'Web Browser';
    }
    if (netEl) {
      const cls = document.body.className;
      netEl.textContent = cls.includes('net-offline') ? 'Offline' : (cls.includes('net-slow') ? 'Slow' : 'Online');
    }
    if (iceEl) {
      let count = 0;
      try {
        const raw = JSON.parse(localStorage.getItem('tc_ice_contacts_v1') || 'null');
        if (raw && Array.isArray(raw.contacts)) count = raw.contacts.length;
        else if (raw && raw.phone) count = 1;
      } catch {}
      iceEl.textContent = `${count}/3 ICE Saved`;
    }
  }

  /* ---------- Swap Bell Icon -> Gear & Upgrade Modal ---------- */
  function upgradeBellToSettings() {
    const bellBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (bellBtn && !bellBtn.dataset.tcSettingsReady) {
      bellBtn.dataset.tcSettingsReady = '1';
      bellBtn.title = 'Settings & Preferences';
      const icon = bellBtn.querySelector('i');
      if (icon) {
        icon.className = 'fa-solid fa-gear text-xs text-blue-500';
      }
      bellBtn.addEventListener('click', () => {
        setTimeout(() => {
          refreshAppStatusBadges();
          const liteBox = document.getElementById('tc-set-lite-toggle');
          const festBox = document.getElementById('tc-set-fest-toggle');
          if (liteBox) liteBox.checked = isLiteModeOn();
          if (festBox) festBox.checked = isFestivalOn();
          window.tcSetTextSize(getTextSizePref());
        }, 30);
      });
    }

    const modal = document.getElementById('notification-prefs-modal');
    if (!modal || modal.dataset.tcUnifiedSettings) return;
    modal.dataset.tcUnifiedSettings = '1';

    // Update Modal Header (Bell -> Settings Gear)
    const headerTitle = modal.querySelector('h3');
    const headerSub = headerTitle?.nextElementSibling;
    const headerIconWrap = modal.querySelector('.w-8.h-8');
    if (headerTitle) headerTitle.textContent = 'Settings';
    if (headerSub) headerSub.textContent = 'Notifications • Display & Data-Saver • App & Cache';
    if (headerIconWrap) {
      headerIconWrap.className = 'w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-sm font-bold shadow-sm';
      headerIconWrap.innerHTML = '<i class="fa-solid fa-gear"></i>';
    }

    // Update Save Button Text
    const saveBtn = document.getElementById('btn-save-prefs');
    if (saveBtn) {
      saveBtn.innerHTML = '<i class="fa-solid fa-check text-xs"></i> Save Settings';
    }

    const scrollBody = modal.querySelector('.space-y-2\\.5');
    if (!scrollBody) return;
    scrollBody.classList.remove('max-h-[58vh]');
    scrollBody.classList.add('max-h-[62vh]');

    // Add Section 1 Label above Notifications
    scrollBody.insertAdjacentHTML('afterbegin', `
      <div class="tc-settings-sec-title text-amber-500">
        <i class="fa-solid fa-bell"></i><span>1. Notifications &amp; Alerts</span>
      </div>
    `);

    // Append Section 2 (Display & Data-Saver) & Section 3 (App, Updates & Storage)
    scrollBody.insertAdjacentHTML('beforeend', `
      <!-- SECTION 2: DISPLAY & DATA-SAVER -->
      <div class="tc-settings-sec-title text-blue-500 pt-2">
        <i class="fa-solid fa-sliders"></i><span>2. Display &amp; Data-Saver</span>
      </div>

      <div class="p-3.5 rounded-2xl border space-y-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-gauge-high"></i></div>
            <div class="min-w-0">
              <h5 class="text-xs font-bold" style="color: var(--text-main);">Data-Saver / Lite Mode</h5>
              <p class="text-[10px]" style="color: var(--text-sub);">Skips auto-playing video ads &amp; pauses decorative animations</p>
            </div>
          </div>
          <label class="apple-switch"><input type="checkbox" id="tc-set-lite-toggle" onchange="tcToggleLiteMode(this.checked)"><span class="apple-slider"></span></label>
        </div>

        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-snowflake"></i></div>
            <div class="min-w-0">
              <h5 class="text-xs font-bold" style="color: var(--text-main);">Festival Header Theme</h5>
              <p class="text-[10px]" style="color: var(--text-sub);">Show seasonal decorations &amp; snow in top header</p>
            </div>
          </div>
          <label class="apple-switch"><input type="checkbox" id="tc-set-fest-toggle" checked onchange="tcToggleFestivalMode(this.checked)"><span class="apple-slider"></span></label>
        </div>

        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5 flex-wrap">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-text-height"></i></div>
            <div>
              <h5 class="text-xs font-bold" style="color: var(--text-main);">Reading Text Size</h5>
              <p class="text-[10px]" style="color: var(--text-sub);">Enlarges headlines, jobs &amp; reader text</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" id="tc-set-txt-normal" onclick="tcSetTextSize('normal')" class="choice-pill selected">Normal</button>
            <button type="button" id="tc-set-txt-large" onclick="tcSetTextSize('large')" class="choice-pill">Large A+</button>
          </div>
        </div>
      </div>

      <!-- SECTION 3: APP, UPDATES & STORAGE -->
      <div class="tc-settings-sec-title text-purple-500 pt-2">
        <i class="fa-solid fa-mobile-screen-button"></i><span>3. App, Updates &amp; Storage</span>
      </div>

      <div class="p-3.5 rounded-2xl border space-y-2.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
          <span id="tc-set-mode-badge" class="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/25">Web Browser</span>
          <span id="tc-set-net-badge" class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/25">Online</span>
          <span id="tc-set-ice-badge" class="px-2 py-0.5 rounded-full bg-red-500/15 text-red-500 border border-red-500/25">0/3 ICE Saved</span>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="tcCheckAppUpdate(this)" class="py-2 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
            <i class="fa-solid fa-arrows-rotate text-blue-500 text-[10px]"></i> Check Update
          </button>
          <button type="button" onclick="tcClearAppCacheSafe(this)" class="py-2 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
            <i class="fa-solid fa-broom text-amber-500 text-[10px]"></i> Clear Cache
          </button>
        </div>

        <p id="tc-set-app-msg" class="text-[10.5px]" style="color: var(--text-sub);">Clearing cache keeps your Family ICE contacts &amp; preferences safe.</p>

        <div class="pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-2 flex-wrap text-[10.5px]" style="color: var(--text-sub);">
          <span><b>T&amp;C News Hub</b> • 2026</span>
          <div class="flex items-center gap-3 font-bold text-blue-500">
            <a href="./privacy.html" class="hover:underline">Privacy</a>
            <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Feedback" class="hover:underline">Report / Contact</a>
          </div>
        </div>
      </div>
    `);

    refreshAppStatusBadges();
    const liteBox = document.getElementById('tc-set-lite-toggle');
    const festBox = document.getElementById('tc-set-fest-toggle');
    if (liteBox) liteBox.checked = isLiteModeOn();
    if (festBox) festBox.checked = isFestivalOn();
    window.tcSetTextSize(getTextSizePref());
  }

  function init() {
    injectSettingsStyles();
    applyDisplayPrefs();
    startLiteVideoGuard();
    upgradeBellToSettings();
    setTimeout(applyFestivalToggle, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
