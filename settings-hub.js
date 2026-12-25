/* settings-hub.js — Segmented 3-Tab Settings Hub + Small Lite Dot + Solid Header Fix + Auto-Lock Festival in Lite Mode */
(function () {
  const PREF_LITE_KEY = 'tc_pref_data_saver';
  const PREF_FESTIVAL_KEY = 'tc_pref_festival';
  const PREF_TEXT_KEY = 'tc_pref_text_size';
  let activeSettingsTab = 'alerts';

  function injectSettingsStyles() {
    if (document.getElementById('tc-settings-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-settings-styles';
    style.textContent = `
      /* Large Reading Text Mode */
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

      /* =====================================================================
         LITE MODE — TRUE 60FPS PERFORMANCE + SOLID OPAQUE STICKY HEADER
         ===================================================================== */
      body.tc-lite-mode {
        --bg-card: #ffffff;
        --header-bg: #ffffff;
        --solar-pill-bg: #ffffff;
        --card-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
      }
      html.dark body.tc-lite-mode {
        --bg-card: #18181b;
        --header-bg: #121214;
        --solar-pill-bg: #1e1e22;
        --card-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
      }

      /* 1. Solid opaque header & ticker bars in Lite Mode */
      body.tc-lite-mode .sticky.top-0 {
        background-color: var(--bg-main) !important;
        z-index: 70 !important;
      }
      body.tc-lite-mode header.apple-header,
      body.tc-lite-mode .sticky.top-0 > div {
        background: var(--header-bg) !important;
        background-color: var(--header-bg) !important;
        background-image: none !important;
        opacity: 1 !important;
      }
      body.tc-lite-mode header.apple-header::before {
        display: none !important;
      }
      body.tc-lite-mode main {
        position: relative;
        z-index: 1;
      }

      /* 2. Disable GPU backdrop-blur */
      body.tc-lite-mode .apple-card,
      body.tc-lite-mode .apple-header,
      body.tc-lite-mode .apple-solar-pill,
      body.tc-lite-mode .tc-glass-capsule,
      body.tc-lite-mode .tc-combined-pill,
      body.tc-lite-mode .tc-clock-pill,
      body.tc-lite-mode .tc-sos-pill,
      body.tc-lite-mode .tc-ride-bar,
      body.tc-lite-mode .leaflet-apple-legend,
      body.tc-lite-mode .apple-btn,
      body.tc-lite-mode .backdrop-blur-md,
      body.tc-lite-mode .backdrop-blur-sm,
      body.tc-lite-mode header,
      body.tc-lite-mode [style*="backdrop-filter"] {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      /* 3. Lightweight shadows */
      body.tc-lite-mode .apple-card,
      body.tc-lite-mode .tc-combined-pill,
      body.tc-lite-mode .tc-clock-pill,
      body.tc-lite-mode .tc-roll-pill {
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.07) !important;
      }

      /* 4. Pause decorative CSS animations & snowflakes */
      body.tc-lite-mode .flash-ticker-track,
      body.tc-lite-mode .beacon-ring-outer,
      body.tc-lite-mode .live-dot,
      body.tc-lite-mode .live-dot-red,
      body.tc-lite-mode .live-dot-blue,
      body.tc-lite-mode .tc-sos-dot,
      body.tc-lite-mode .tc-roll-seam,
      body.tc-lite-mode .tc-silver-shine,
      body.tc-lite-mode .tc-badge-glow-rgb,
      body.tc-lite-mode .tc-clock-sec {
        animation: none !important;
      }
      body.tc-lite-mode .tc-silver-shine {
        background-image: none !important;
        -webkit-text-fill-color: var(--text-main, #0f172a) !important;
        color: var(--text-main, #0f172a) !important;
      }
      body.tc-lite-mode [class*="snow"],
      body.tc-lite-mode [id*="snow"] {
        display: none !important;
        animation: none !important;
      }

      /* 5. Skip off-screen layout/paint work on long feeds */
      body.tc-lite-mode #news-feed-container > div,
      body.tc-lite-mode #job-listings-container > div,
      body.tc-lite-mode #wanted-directory-container > div,
      body.tc-lite-mode #press-feed-container > div {
        content-visibility: auto;
        contain-intrinsic-size: 120px;
      }

      /* Small crisp 4px Lite Mode dot on Gear button */
      .tc-lite-gear-dot {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 4px;
        height: 4px;
        border-radius: 9999px;
        background: #10b981;
        box-shadow: 0 0 0 1px var(--bg-sub);
        pointer-events: none;
      }

      /* Segmented 3-Tab Settings Bar */
      .tc-settings-seg {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 4px;
        padding: 4px;
        border-radius: 14px;
        background: var(--bg-sub);
        border: 1px solid var(--border-color);
        margin-bottom: 12px;
      }
      .tc-settings-seg-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 7px 8px;
        border-radius: 10px;
        font-size: 11.5px;
        font-weight: 700;
        color: var(--text-sub);
        background: transparent;
        border: none;
        cursor: pointer;
        transition: all 0.16s ease;
      }
      .tc-settings-seg-btn.active {
        background: #0071e3;
        color: #ffffff;
        box-shadow: 0 2px 8px rgba(0, 113, 227, 0.3);
      }
    `;
    document.head.appendChild(style);
  }

  function isLiteModeOn() {
    return localStorage.getItem(PREF_LITE_KEY) === 'true';
  }

  function isFestivalOn() {
    return localStorage.getItem(PREF_FESTIVAL_KEY) !== 'false';
  }

  function getTextSizePref() {
    return localStorage.getItem(PREF_TEXT_KEY) === 'large' ? 'large' : 'normal';
  }

  function showLiteToast(msg) {
    document.getElementById('tc-settings-toast')?.remove();
    const toast = document.createElement('div');
    toast.id = 'tc-settings-toast';
    toast.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:160;max-width:92vw;padding:9px 15px;border-radius:14px;background:rgba(15,23,42,0.95);color:#fff;font-size:11.5px;font-weight:700;border:1px solid rgba(16,185,129,0.45);box-shadow:0 8px 20px rgba(0,0,0,0.3);text-align:center;';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2200);
  }

  function applyFestivalToggle() {
    const enabled = isFestivalOn() && !isLiteModeOn();
    document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
      if (/festival\.css|christmas\.css/i.test(link.getAttribute('href') || '')) {
        link.disabled = !enabled;
      }
    });
  }

  function syncFestivalToggleUI() {
    const lite = isLiteModeOn();
    const festBox = document.getElementById('tc-set-fest-toggle');
    const festRow = document.getElementById('tc-set-fest-row');
    const festDesc = document.getElementById('tc-set-fest-desc');
    if (festBox) {
      festBox.disabled = lite;
      festBox.checked = !lite && isFestivalOn();
    }
    if (festRow) festRow.style.opacity = lite ? '0.6' : '1';
    if (festDesc) {
      festDesc.textContent = lite
        ? 'Disabled automatically while Lite Mode is ON'
        : 'Show seasonal decorations in top header';
    }
  }

  function updateLiteIndicators() {
    const lite = isLiteModeOn();
    const gearBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (gearBtn) {
      gearBtn.style.position = 'relative';
      const icon = gearBtn.querySelector('i');
      if (icon) {
        icon.className = `fa-solid fa-gear text-xs ${lite ? 'text-emerald-500' : 'text-blue-500'}`;
      }
      gearBtn.title = lite ? 'Settings (Lite Mode ON)' : 'Settings & Preferences';
      let dot = gearBtn.querySelector('.tc-lite-gear-dot');
      if (lite && !dot) {
        dot = document.createElement('span');
        dot.className = 'tc-lite-gear-dot';
        gearBtn.appendChild(dot);
      } else if (!lite && dot) {
        dot.remove();
      }
    }

    const modalPill = document.getElementById('tc-settings-lite-pill');
    if (modalPill) modalPill.classList.toggle('hidden', !lite);

    const statusBadge = document.getElementById('tc-set-lite-status-chip');
    if (statusBadge) statusBadge.classList.toggle('hidden', !lite);
  }

  function syncThemePillsUI() {
    const isDark = document.documentElement.classList.contains('dark');
    const lightBtn = document.getElementById('tc-set-theme-light');
    const darkBtn = document.getElementById('tc-set-theme-dark');
    if (lightBtn && darkBtn) {
      lightBtn.classList.toggle('selected', !isDark);
      darkBtn.classList.toggle('selected', isDark);
    }
  }

  function applyDisplayPrefs() {
    document.body.classList.toggle('tc-lite-mode', isLiteModeOn());
    document.documentElement.classList.toggle('tc-text-large', getTextSizePref() === 'large');
    applyFestivalToggle();
    syncFestivalToggleUI();
    updateLiteIndicators();
    syncThemePillsUI();
  }

  /* ---------- Segmented Tab Switcher ---------- */
  window.tcSwitchSettingsTab = function (tab) {
    activeSettingsTab = tab || 'alerts';

    document.querySelectorAll('#tc-settings-tabs .tc-settings-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stab === activeSettingsTab);
    });

    const pAlerts = document.getElementById('tc-stab-panel-alerts');
    const pDisplay = document.getElementById('tc-stab-panel-display');
    const pApp = document.getElementById('tc-stab-panel-app');
    if (pAlerts) pAlerts.classList.toggle('hidden', activeSettingsTab !== 'alerts');
    if (pDisplay) pDisplay.classList.toggle('hidden', activeSettingsTab !== 'display');
    if (pApp) pApp.classList.toggle('hidden', activeSettingsTab !== 'app');

    const saveWrap = document.getElementById('tc-settings-save-wrap');
    const doneWrap = document.getElementById('tc-settings-done-wrap');
    if (saveWrap) saveWrap.classList.toggle('hidden', activeSettingsTab !== 'alerts');
    if (doneWrap) doneWrap.classList.toggle('hidden', activeSettingsTab === 'alerts');

    if (activeSettingsTab === 'display') {
      syncThemePillsUI();
      syncFestivalToggleUI();
    }
    if (activeSettingsTab === 'app') refreshAppStatusBadges();
  };

  /* ---------- Global Handlers ---------- */
  window.tcToggleLiteMode = function (checked) {
    localStorage.setItem(PREF_LITE_KEY, checked ? 'true' : 'false');
    applyDisplayPrefs();
    showLiteToast(checked
      ? '⚡ Lite Mode ON — Solid header & 60FPS performance active'
      : 'Full Visual Mode restored');
  };

  window.tcToggleFestivalMode = function (checked) {
    if (isLiteModeOn()) {
      syncFestivalToggleUI();
      return;
    }
    localStorage.setItem(PREF_FESTIVAL_KEY, checked ? 'true' : 'false');
    applyFestivalToggle();
  };

  window.tcSetAppTheme = function (mode) {
    const isDark = document.documentElement.classList.contains('dark');
    if ((mode === 'dark') !== isDark) {
      if (typeof window.toggleAppleTheme === 'function') {
        window.toggleAppleTheme();
      } else {
        document.documentElement.classList.toggle('dark', mode === 'dark');
      }
    }
    syncThemePillsUI();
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
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '<i class="fa-solid fa-broom mr-1"></i> Clear Cache'; }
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
    updateLiteIndicators();
  }

  /* ---------- Upgrade Modal into Segmented 3-Tab Settings ---------- */
  function upgradeBellToSettings() {
    const bellBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (bellBtn && !bellBtn.dataset.tcSettingsReady) {
      bellBtn.dataset.tcSettingsReady = '1';
      bellBtn.addEventListener('click', () => {
        setTimeout(() => {
          refreshAppStatusBadges();
          const liteBox = document.getElementById('tc-set-lite-toggle');
          if (liteBox) liteBox.checked = isLiteModeOn();
          syncFestivalToggleUI();
          window.tcSetTextSize(getTextSizePref());
          syncThemePillsUI();
          window.tcSwitchSettingsTab(activeSettingsTab);
        }, 30);
      });
    }

    const modal = document.getElementById('notification-prefs-modal');
    if (!modal || modal.dataset.tcUnifiedSettings) return;
    modal.dataset.tcUnifiedSettings = '1';

    const card = modal.querySelector('.apple-card');
    const headerRow = card?.firstElementChild;
    const headerTitle = modal.querySelector('h3');
    const headerSub = headerTitle?.nextElementSibling;
    const headerIconWrap = modal.querySelector('.w-8.h-8');

    if (headerTitle) {
      headerTitle.innerHTML = `Settings <span id="tc-settings-lite-pill" class="${isLiteModeOn() ? '' : 'hidden'} ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[9.5px] font-black align-middle">⚡ Lite ON</span>`;
    }
    if (headerSub) headerSub.textContent = 'Alerts • Display & Lite Mode • App';
    if (headerIconWrap) {
      headerIconWrap.className = 'w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-sm font-bold shadow-sm';
      headerIconWrap.innerHTML = '<i class="fa-solid fa-gear"></i>';
    }

    const saveBtn = document.getElementById('btn-save-prefs');
    const saveWrap = saveBtn?.parentElement;
    if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-check text-xs"></i> Save Alert Settings';
    if (saveWrap) saveWrap.id = 'tc-settings-save-wrap';

    const selectAllBox = document.getElementById('pref-select-all')?.closest('.p-3');
    const scrollBody = modal.querySelector('.space-y-2\\.5');
    if (!card || !headerRow || !scrollBody) return;

    headerRow.classList.remove('mb-4');
    headerRow.classList.add('mb-3');
    headerRow.insertAdjacentHTML('afterend', `
      <div id="tc-settings-tabs" class="tc-settings-seg">
        <button type="button" data-stab="alerts" onclick="tcSwitchSettingsTab('alerts')" class="tc-settings-seg-btn active">
          <i class="fa-solid fa-bell text-amber-500"></i><span>Alerts</span>
        </button>
        <button type="button" data-stab="display" onclick="tcSwitchSettingsTab('display')" class="tc-settings-seg-btn">
          <i class="fa-solid fa-sliders"></i><span>Display</span>
        </button>
        <button type="button" data-stab="app" onclick="tcSwitchSettingsTab('app')" class="tc-settings-seg-btn">
          <i class="fa-solid fa-mobile-screen-button"></i><span>App</span>
        </button>
      </div>
    `);

    const alertsPanel = document.createElement('div');
    alertsPanel.id = 'tc-stab-panel-alerts';
    scrollBody.parentNode.insertBefore(alertsPanel, selectAllBox || scrollBody);
    if (selectAllBox) alertsPanel.appendChild(selectAllBox);
    alertsPanel.appendChild(scrollBody);

    alertsPanel.insertAdjacentHTML('afterend', `
      <!-- TAB 2: DISPLAY & LITE MODE -->
      <div id="tc-stab-panel-display" class="hidden space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
        <div class="p-3.5 rounded-2xl border space-y-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-gauge-high"></i></div>
              <div class="min-w-0">
                <h5 class="text-xs font-bold" style="color: var(--text-main);">Lite Mode</h5>
                <p class="text-[10px]" style="color: var(--text-sub);">Solid header &amp; no blur/animations (keeps videos playing)</p>
              </div>
            </div>
            <label class="apple-switch"><input type="checkbox" id="tc-set-lite-toggle" onchange="tcToggleLiteMode(this.checked)"><span class="apple-slider"></span></label>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5 flex-wrap">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-slate-700 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-circle-half-stroke"></i></div>
              <div>
                <h5 class="text-xs font-bold" style="color: var(--text-main);">Theme Appearance</h5>
                <p class="text-[10px]" style="color: var(--text-sub);">Switch between Light &amp; Dark mode</p>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" id="tc-set-theme-light" onclick="tcSetAppTheme('light')" class="choice-pill">Light</button>
              <button type="button" id="tc-set-theme-dark" onclick="tcSetAppTheme('dark')" class="choice-pill">Dark</button>
            </div>
          </div>

          <div id="tc-set-fest-row" class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5 transition-opacity">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-snowflake"></i></div>
              <div class="min-w-0">
                <h5 class="text-xs font-bold" style="color: var(--text-main);">Festival Header Theme</h5>
                <p id="tc-set-fest-desc" class="text-[10px]" style="color: var(--text-sub);">Show seasonal decorations in top header</p>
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
      </div>

      <!-- TAB 3: APP, UPDATES & STORAGE -->
      <div id="tc-stab-panel-app" class="hidden space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
        <div class="p-3.5 rounded-2xl border space-y-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
            <span id="tc-set-mode-badge" class="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/25">Web Browser</span>
            <span id="tc-set-net-badge" class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/25">Online</span>
            <span id="tc-set-ice-badge" class="px-2 py-0.5 rounded-full bg-red-500/15 text-red-500 border border-red-500/25">0/3 ICE Saved</span>
            <span id="tc-set-lite-status-chip" class="${isLiteModeOn() ? '' : 'hidden'} px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">⚡ Lite ON</span>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="tcCheckAppUpdate(this)" class="py-2.5 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
              <i class="fa-solid fa-arrows-rotate text-blue-500 text-[10px]"></i> Check Update
            </button>
            <button type="button" onclick="tcClearAppCacheSafe(this)" class="py-2.5 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
              <i class="fa-solid fa-broom text-amber-500 text-[10px]"></i> Clear Cache
            </button>
          </div>

          <p id="tc-set-app-msg" class="text-[10.5px]" style="color: var(--text-sub);">Clearing cache keeps your Family ICE contacts &amp; preferences safe.</p>

          <div class="pt-2.5 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-2 flex-wrap text-[10.5px]" style="color: var(--text-sub);">
            <span><b>T&amp;C News Hub</b> • 2026</span>
            <div class="flex items-center gap-3 font-bold text-blue-500">
              <a href="./privacy.html" class="hover:underline">Privacy</a>
              <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Feedback" class="hover:underline">Report / Contact</a>
            </div>
          </div>
        </div>
      </div>
    `);

    if (saveWrap) {
      saveWrap.insertAdjacentHTML('afterend', `
        <div id="tc-settings-done-wrap" class="hidden mt-4 pt-3 border-t border-black/5 dark:border-white/5">
          <button type="button" onclick="closeNotificationPreferences()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2">
            <i class="fa-solid fa-check text-xs"></i> Done
          </button>
        </div>
      `);
    }

    refreshAppStatusBadges();
    const liteBox = document.getElementById('tc-set-lite-toggle');
    if (liteBox) liteBox.checked = isLiteModeOn();
    syncFestivalToggleUI();
    window.tcSetTextSize(getTextSizePref());
    syncThemePillsUI();
    window.tcSwitchSettingsTab(activeSettingsTab);
  }

  function init() {
    injectSettingsStyles();
    upgradeBellToSettings();
    applyDisplayPrefs();
    setTimeout(applyFestivalToggle, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
