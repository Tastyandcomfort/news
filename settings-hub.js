/* settings-hub.js — Smooth Swipeable 3-Tab Settings + Visible Blue Dot Auto-Lite (Norm / Slow / Offli) */
(function () {
  const PREF_LITE_KEY = 'tc_pref_data_saver';
  const PREF_AUTO_LITE_KEY = 'tc_pref_auto_lite';
  const PREF_FESTIVAL_KEY = 'tc_pref_festival';
  const PREF_TEXT_KEY = 'tc_pref_text_size';
  const PREF_SEPIA_KEY = 'tc_pref_sepia';
  const PREF_HOME_CARDS_KEY = 'tc_pref_home_cards';

  const TAB_ORDER = ['alerts', 'display', 'app'];
  let activeSettingsTab = 'display';
  let autoLiteReason = '';
  let lastToastedReason = null;
  let batteryRef = null;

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

      /* Eye-Comfort Warm Sepia Mode */
      html.tc-sepia-mode:not(.dark) {
        --bg-main: #f3ead8;
        --bg-card: rgba(251, 245, 232, 0.90);
        --bg-sub: #e9dec7;
        --bg-pill-active: #fbf5e8;
        --text-main: #2c2219;
        --text-sub: #6b5b49;
        --border-color: rgba(120, 95, 65, 0.22);
        --header-bg: rgba(247, 240, 224, 0.92);
        --solar-pill-bg: rgba(251, 245, 232, 0.78);
      }
      html.tc-sepia-mode.dark {
        --bg-main: #110f0d;
        --bg-card: rgba(28, 24, 20, 0.86);
        --bg-sub: #221d18;
        --bg-pill-active: #302821;
        --text-main: #f4ebd9;
        --text-sub: #b8a994;
        --border-color: rgba(245, 215, 160, 0.14);
        --header-bg: rgba(22, 19, 16, 0.92);
        --solar-pill-bg: rgba(34, 29, 24, 0.78);
      }

      /* LITE MODE — TRUE 60FPS PERFORMANCE + SOLID OPAQUE STICKY HEADER */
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
      html.tc-sepia-mode:not(.dark) body.tc-lite-mode {
        --bg-card: #fbf5e8;
        --header-bg: #f7f0e0;
        --solar-pill-bg: #fbf5e8;
      }
      html.tc-sepia-mode.dark body.tc-lite-mode {
        --bg-card: #1c1814;
        --header-bg: #161310;
        --solar-pill-bg: #221d18;
      }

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

      body.tc-lite-mode .apple-card,
      body.tc-lite-mode .tc-combined-pill,
      body.tc-lite-mode .tc-clock-pill,
      body.tc-lite-mode .tc-roll-pill {
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.07) !important;
      }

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
      body.tc-lite-mode [id*="snow"],
      html.tc-festival-off [class*="snow"],
      html.tc-festival-off [id*="snow"],
      html.tc-festival-off [class*="festival"],
      html.tc-festival-off [id*="festival"] {
        display: none !important;
        animation: none !important;
      }

      body.tc-lite-mode #news-feed-container > div,
      body.tc-lite-mode #job-listings-container > div,
      body.tc-lite-mode #wanted-directory-container > div,
      body.tc-lite-mode #press-feed-container > div {
        content-visibility: auto;
        contain-intrinsic-size: 120px;
      }

      .tc-home-card-hidden { display: none !important; }

      /* Crisp 7px Dot on Gear button (Green = Manual Lite, Bright Blue = Smart Auto-Lite) */
      .tc-lite-gear-dot {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: #10b981;
        border: 1.5px solid #ffffff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
        pointer-events: none;
        z-index: 5;
      }
      html.dark .tc-lite-gear-dot {
        border-color: #1c1c1e;
      }
      .tc-lite-gear-dot.is-auto {
        background: #0071e3;
      }

      /* Blue slider tint when Lite Mode switch is active automatically via Smart Auto-Lite */
      input.tc-auto-slider:checked + .apple-slider {
        background-color: #0071e3 !important;
      }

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

      #tc-settings-viewport {
        width: 100%;
        overflow: hidden;
        touch-action: pan-y;
      }
      #tc-settings-track {
        display: flex;
        width: 300%;
        will-change: transform;
        transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .tc-stab-slide {
        width: 33.333333%;
        flex: 0 0 33.333333%;
        box-sizing: border-box;
        max-height: 56vh;
        overflow-y: auto;
        overflow-x: hidden;
        overscroll-behavior: contain;
        padding: 0 2px;
      }
    `;
    document.head.appendChild(style);
  }

  function isManualLiteOn() {
    return localStorage.getItem(PREF_LITE_KEY) === 'true';
  }

  function isAutoLiteEnabled() {
    return localStorage.getItem(PREF_AUTO_LITE_KEY) !== 'false';
  }

  function isAutoLiteActive() {
    return !isManualLiteOn() && isAutoLiteEnabled() && Boolean(autoLiteReason);
  }

  function isLiteModeOn() {
    return isManualLiteOn() || isAutoLiteActive();
  }

  function isFestivalOn() {
    return localStorage.getItem(PREF_FESTIVAL_KEY) !== 'false';
  }

  function isSepiaOn() {
    return localStorage.getItem(PREF_SEPIA_KEY) === 'true';
  }

  function getTextSizePref() {
    return localStorage.getItem(PREF_TEXT_KEY) === 'large' ? 'large' : 'normal';
  }

  function getHomeCardsPref() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PREF_HOME_CARDS_KEY) || '{}');
      return {
        world: parsed.world !== false,
        bulletins: parsed.bulletins !== false,
        wanted: parsed.wanted !== false
      };
    } catch {
      return { world: true, bulletins: true, wanted: true };
    }
  }

  function showLiteToast(msg, isAuto = false) {
    document.getElementById('tc-settings-toast')?.remove();
    const toast = document.createElement('div');
    toast.id = 'tc-settings-toast';
    const borderCol = isAuto ? 'rgba(0, 113, 227, 0.55)' : 'rgba(16, 185, 129, 0.45)';
    toast.style.cssText = `position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:160;max-width:92vw;padding:9px 15px;border-radius:14px;background:rgba(15,23,42,0.95);color:#fff;font-size:11.5px;font-weight:700;border:1px solid ${borderCol};box-shadow:0 8px 20px rgba(0,0,0,0.3);text-align:center;`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2200);
  }

  /* ---------- 1. Smart Auto-Lite (Triggers on Norm / Norma / Slow / Offli / Low Battery) ---------- */
  function evaluateAutoLiteConditions() {
    let reason = '';

    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const body = document.body;
    const lblText = (document.getElementById('net-speed-label')?.textContent || '').trim().toLowerCase();

    const isFastSpeed = body.classList.contains('net-fast') || lblText === 'speed';
    const isNormal = body.classList.contains('net-normal') || /^norm/.test(lblText);
    const isSlow = body.classList.contains('net-slow') || /slow/.test(lblText);
    const isOffline = !navigator.onLine || body.classList.contains('net-offline') || /offli/.test(lblText);

    if (batteryRef && !batteryRef.charging && batteryRef.level <= 0.20) {
      reason = `Battery ${Math.round(batteryRef.level * 100)}%`;
    } else if (isOffline) {
      reason = 'Offline';
    } else if (
      conn?.saveData ||
      conn?.effectiveType === '2g' ||
      conn?.effectiveType === 'slow-2g' ||
      conn?.effectiveType === '3g' ||
      isSlow
    ) {
      reason = 'Slow';
    } else if (isNormal && !isFastSpeed) {
      reason = 'Normal';
    }

    autoLiteReason = reason;

    if (!isManualLiteOn() && isAutoLiteEnabled()) {
      if (lastToastedReason !== null && reason !== lastToastedReason) {
        if (reason) showLiteToast(`⚡ Smart Auto-Lite ON (${reason})`, true);
        else if (isFastSpeed) showLiteToast('⚡ High Speed — Full Visual Mode', true);
      } else if (lastToastedReason === null && reason) {
        showLiteToast(`⚡ Smart Auto-Lite ON (${reason})`, true);
      }
      lastToastedReason = reason;
    }

    applyDisplayPrefs();
  }

  function setupSmartAutoLiteMonitors() {
    if ('getBattery' in navigator && typeof navigator.getBattery === 'function') {
      navigator.getBattery().then((bat) => {
        batteryRef = bat;
        bat.addEventListener('levelchange', evaluateAutoLiteConditions);
        bat.addEventListener('chargingchange', evaluateAutoLiteConditions);
        evaluateAutoLiteConditions();
      }).catch(() => {});
    }

    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', evaluateAutoLiteConditions);
    }

    window.addEventListener('online', evaluateAutoLiteConditions);
    window.addEventListener('offline', evaluateAutoLiteConditions);

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(evaluateAutoLiteConditions).observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
      const speedLabel = document.getElementById('net-speed-label');
      if (speedLabel) {
        new MutationObserver(evaluateAutoLiteConditions).observe(speedLabel, {
          childList: true,
          characterData: true,
          subtree: true
        });
      }
    }

    // Periodic safety sync every 3s in case speed label changes without mutation
    setInterval(() => {
      if (document.visibilityState === 'visible') evaluateAutoLiteConditions();
    }, 3000);
  }

  /* ---------- 2. Home Cards Visibility ---------- */
  function applyHomeCardsVisibility() {
    const prefs = getHomeCardsPref();
    const worldCard = document.getElementById('pinned-world-news')?.closest('.apple-card');
    const bulletinsCard = document.getElementById('bulletin-home-section');
    const wantedCard = document.getElementById('wanted-home-strip')?.closest('.apple-card');

    if (worldCard) worldCard.classList.toggle('tc-home-card-hidden', !prefs.world);
    if (bulletinsCard) bulletinsCard.classList.toggle('tc-home-card-hidden', !prefs.bulletins);
    if (wantedCard) wantedCard.classList.toggle('tc-home-card-hidden', !prefs.wanted);

    ['world', 'bulletins', 'wanted'].forEach((k) => {
      const btn = document.getElementById(`tc-set-home-${k}`);
      if (btn) btn.classList.toggle('selected', prefs[k]);
    });
  }

  /* ---------- 3. Reliable Festival Stylesheet Toggle ---------- */
  function applyFestivalToggle() {
    const enabled = isFestivalOn() && !isManualLiteOn();
    document.documentElement.classList.toggle('tc-festival-off', !enabled);

    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      const href = link.getAttribute('href') || '';
      if (/festival\.css|christmas\.css/i.test(href)) {
        if (!link.dataset.tcFestBound) {
          link.dataset.tcFestBound = '1';
          link.addEventListener('load', applyFestivalToggle);
        }
        link.disabled = false;
        link.media = enabled ? 'all' : 'not all';
      }
    });
  }

  function syncFestivalToggleUI() {
    const manualLite = isManualLiteOn();
    const festBox = document.getElementById('tc-set-fest-toggle');
    const festRow = document.getElementById('tc-set-fest-row');
    const festDesc = document.getElementById('tc-set-fest-desc');
    if (festBox) {
      festBox.disabled = manualLite;
      festBox.checked = !manualLite && isFestivalOn();
    }
    if (festRow) festRow.style.opacity = manualLite ? '0.6' : '1';
    if (festDesc) {
      festDesc.textContent = manualLite
        ? 'Disabled automatically while Manual Lite Mode is ON'
        : 'Show seasonal decorations in top header';
    }
  }

  function syncAutoLiteUI() {
    const manualLite = isManualLiteOn();
    const autoActive = isAutoLiteActive();

    const liteBox = document.getElementById('tc-set-lite-toggle');
    const liteDesc = document.getElementById('tc-set-lite-desc');
    const autoBox = document.getElementById('tc-set-autolite-toggle');
    const autoDesc = document.getElementById('tc-set-autolite-desc');

    if (liteBox) {
      liteBox.checked = manualLite || autoActive;
      liteBox.classList.toggle('tc-auto-slider', autoActive && !manualLite);
    }
    if (liteDesc) {
      liteDesc.textContent = autoActive
        ? `Auto-enabled (${autoLiteReason}) — turns off when Speed returns`
        : 'Solid header & no blur/animations (keeps videos playing)';
      liteDesc.style.color = autoActive ? '#0071e3' : 'var(--text-sub)';
    }

    if (autoBox) autoBox.checked = isAutoLiteEnabled();
    if (autoDesc) {
      autoDesc.textContent = autoActive
        ? `Active right now (${autoLiteReason})`
        : 'Auto-enables on Norm / Slow / Offline or Battery ≤ 20%';
      autoDesc.style.color = autoActive ? '#0071e3' : 'var(--text-sub)';
    }
  }

  function updateLiteIndicators() {
    const manualLite = isManualLiteOn();
    const autoActive = isAutoLiteActive();
    const lite = manualLite || autoActive;

    const gearBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (gearBtn) {
      gearBtn.style.position = 'relative';
      const icon = gearBtn.querySelector('i');
      if (icon) {
        // Keep gear icon neutral slate so the blue/green dot pops out visibly!
        icon.className = `fa-solid fa-gear text-xs ${manualLite ? 'text-emerald-500' : (autoActive ? 'text-slate-600 dark:text-slate-300' : 'text-amber-500')}`;
      }
      gearBtn.title = manualLite
        ? 'Settings (Manual Lite ON)'
        : (autoActive ? `Settings (Smart Auto-Lite ON • ${autoLiteReason})` : 'Settings & Preferences');

      let dot = gearBtn.querySelector('.tc-lite-gear-dot');
      if (lite) {
        if (!dot) {
          dot = document.createElement('span');
          gearBtn.appendChild(dot);
        }
        dot.className = `tc-lite-gear-dot ${autoActive ? 'is-auto' : ''}`;
      } else if (dot) {
        dot.remove();
      }
    }

    const modalPill = document.getElementById('tc-settings-lite-pill');
    if (modalPill) {
      modalPill.classList.toggle('hidden', !lite);
      if (autoActive) {
        modalPill.className = 'ml-1.5 px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/30 text-[9.5px] font-black align-middle';
        modalPill.textContent = `⚡ Auto-Lite (${autoLiteReason})`;
      } else {
        modalPill.className = `${lite ? '' : 'hidden '}ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[9.5px] font-black align-middle`;
        modalPill.textContent = '⚡ Lite ON';
      }
    }

    const statusBadge = document.getElementById('tc-set-lite-status-chip');
    if (statusBadge) {
      statusBadge.classList.toggle('hidden', !lite);
      if (autoActive) {
        statusBadge.className = 'px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/30';
        statusBadge.textContent = `⚡ Auto-Lite (${autoLiteReason})`;
      } else {
        statusBadge.className = `${lite ? '' : 'hidden '}px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30`;
        statusBadge.textContent = '⚡ Lite ON';
      }
    }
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
    document.documentElement.classList.toggle('tc-sepia-mode', isSepiaOn());
    applyFestivalToggle();
    syncFestivalToggleUI();
    syncAutoLiteUI();
    updateLiteIndicators();
    syncThemePillsUI();
    applyHomeCardsVisibility();
    refreshAppStatusBadges();
  }

  /* ---------- Smooth Sliding Tab Switcher + Live 1:1 Touch Swipe ---------- */
  window.tcSwitchSettingsTab = function (tab, instant = false) {
    if (!TAB_ORDER.includes(tab)) tab = 'display';
    activeSettingsTab = tab;
    const idx = TAB_ORDER.indexOf(tab);

    document.querySelectorAll('#tc-settings-tabs .tc-settings-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stab === activeSettingsTab);
    });

    const track = document.getElementById('tc-settings-track');
    if (track) {
      track.style.transition = instant ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      track.style.transform = `translate3d(-${(idx * 100) / 3}%, 0, 0)`;
      if (instant) {
        void track.offsetWidth;
        track.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      }
    }

    const saveWrap = document.getElementById('tc-settings-save-wrap');
    const doneWrap = document.getElementById('tc-settings-done-wrap');
    if (saveWrap) saveWrap.classList.toggle('hidden', activeSettingsTab !== 'alerts');
    if (doneWrap) doneWrap.classList.toggle('hidden', activeSettingsTab === 'alerts');

    if (activeSettingsTab === 'display') {
      syncThemePillsUI();
      syncFestivalToggleUI();
      syncAutoLiteUI();
      applyHomeCardsVisibility();
    }
    if (activeSettingsTab === 'app') refreshAppStatusBadges();
  };

  function setupSettingsSwipePager() {
    const vp = document.getElementById('tc-settings-viewport');
    const track = document.getElementById('tc-settings-track');
    if (!vp || !track || vp.dataset.tcSwipeReady === '1') return;
    vp.dataset.tcSwipeReady = '1';

    let dragging = false;
    let lockedAxis = '';
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastDx = 0;
    let vpW = 1;
    let startIdx = 1;

    vp.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { dragging = false; return; }
      dragging = true;
      lockedAxis = '';
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
      lastDx = 0;
      vpW = Math.max(1, vp.clientWidth);
      startIdx = Math.max(0, TAB_ORDER.indexOf(activeSettingsTab));
    }, { passive: true });

    vp.addEventListener('touchmove', (e) => {
      if (!dragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!lockedAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      }
      if (lockedAxis === 'y') {
        dragging = false;
        return;
      }

      e.preventDefault();
      lastDx = dx;

      let effectiveDx = dx;
      if ((startIdx === 0 && dx > 0) || (startIdx === TAB_ORDER.length - 1 && dx < 0)) {
        effectiveDx = dx * 0.25;
      }

      track.style.transition = 'none';
      const basePx = -startIdx * vpW;
      track.style.transform = `translate3d(${basePx + effectiveDx}px, 0, 0)`;
    }, { passive: false });

    const finishSwipe = () => {
      if (!dragging) return;
      dragging = false;
      if (lockedAxis !== 'x') return;

      const dt = Math.max(1, Date.now() - startTime);
      const velocity = Math.abs(lastDx) / dt;
      let targetIdx = startIdx;

      if (Math.abs(lastDx) > 42 || (Math.abs(lastDx) > 18 && velocity > 0.35)) {
        if (lastDx < 0 && startIdx < TAB_ORDER.length - 1) targetIdx = startIdx + 1;
        else if (lastDx > 0 && startIdx > 0) targetIdx = startIdx - 1;
      }

      window.tcSwitchSettingsTab(TAB_ORDER[targetIdx], false);
    };

    vp.addEventListener('touchend', finishSwipe, { passive: true });
    vp.addEventListener('touchcancel', finishSwipe, { passive: true });
  }

  /* ---------- Global Handlers ---------- */
  window.tcToggleLiteMode = function (checked) {
    // If Smart Auto-Lite was holding it ON and user switches it OFF, pause Auto-Lite too so their tap works immediately
    if (!checked && isAutoLiteActive()) {
      localStorage.setItem(PREF_LITE_KEY, 'false');
      localStorage.setItem(PREF_AUTO_LITE_KEY, 'false');
      evaluateAutoLiteConditions();
      showLiteToast('Lite Mode & Smart Auto-Lite turned OFF');
      return;
    }
    localStorage.setItem(PREF_LITE_KEY, checked ? 'true' : 'false');
    applyDisplayPrefs();
    showLiteToast(checked
      ? '⚡ Lite Mode ON — Solid header & 60FPS performance active'
      : 'Full Visual Mode restored');
  };

  window.tcToggleAutoLite = function (checked) {
    localStorage.setItem(PREF_AUTO_LITE_KEY, checked ? 'true' : 'false');
    lastToastedReason = null;
    evaluateAutoLiteConditions();
    showLiteToast(checked ? 'Smart Auto-Lite enabled' : 'Smart Auto-Lite disabled', true);
  };

  window.tcToggleSepiaMode = function (checked) {
    localStorage.setItem(PREF_SEPIA_KEY, checked ? 'true' : 'false');
    applyDisplayPrefs();
  };

  window.tcToggleHomeCard = function (cardKey) {
    const prefs = getHomeCardsPref();
    prefs[cardKey] = !prefs[cardKey];
    localStorage.setItem(PREF_HOME_CARDS_KEY, JSON.stringify(prefs));
    applyHomeCardsVisibility();
  };

  window.tcToggleFestivalMode = function (checked) {
    if (isManualLiteOn()) {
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
      netEl.textContent = !navigator.onLine || cls.includes('net-offline') ? 'Offline' : (cls.includes('net-slow') ? 'Slow' : (cls.includes('net-fast') ? 'Speed' : 'Norm'));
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

  function upgradeBellToSettings() {
    const bellBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (bellBtn && !bellBtn.dataset.tcSettingsReady) {
      bellBtn.dataset.tcSettingsReady = '1';
      bellBtn.addEventListener('click', () => {
        activeSettingsTab = 'display';
        setTimeout(() => {
          evaluateAutoLiteConditions();
          const sepiaBox = document.getElementById('tc-set-sepia-toggle');
          if (sepiaBox) sepiaBox.checked = isSepiaOn();
          syncAutoLiteUI();
          syncFestivalToggleUI();
          window.tcSetTextSize(getTextSizePref());
          syncThemePillsUI();
          applyHomeCardsVisibility();
          window.tcSwitchSettingsTab('display', true);
        }, 20);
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
      headerTitle.innerHTML = `Settings <span id="tc-settings-lite-pill" class="hidden ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[9.5px] font-black align-middle">⚡ Lite ON</span>`;
    }
    if (headerSub) headerSub.textContent = 'Swipe left/right • Display, Alerts & App';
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

    scrollBody.classList.remove('max-h-[58vh]', 'overflow-y-auto', 'pr-1');

    headerRow.classList.remove('mb-4');
    headerRow.classList.add('mb-3');
    headerRow.insertAdjacentHTML('afterend', `
      <div id="tc-settings-tabs" class="tc-settings-seg">
        <button type="button" data-stab="alerts" onclick="tcSwitchSettingsTab('alerts')" class="tc-settings-seg-btn">
          <i class="fa-solid fa-bell text-amber-500"></i><span>Alerts</span>
        </button>
        <button type="button" data-stab="display" onclick="tcSwitchSettingsTab('display')" class="tc-settings-seg-btn active">
          <i class="fa-solid fa-sliders"></i><span>Display</span>
        </button>
        <button type="button" data-stab="app" onclick="tcSwitchSettingsTab('app')" class="tc-settings-seg-btn">
          <i class="fa-solid fa-mobile-screen-button"></i><span>App</span>
        </button>
      </div>
    `);

    const viewport = document.createElement('div');
    viewport.id = 'tc-settings-viewport';
    const track = document.createElement('div');
    track.id = 'tc-settings-track';

    const alertsSlide = document.createElement('div');
    alertsSlide.id = 'tc-stab-panel-alerts';
    alertsSlide.className = 'tc-stab-slide';

    scrollBody.parentNode.insertBefore(viewport, selectAllBox || scrollBody);
    viewport.appendChild(track);
    track.appendChild(alertsSlide);

    if (selectAllBox) alertsSlide.appendChild(selectAllBox);
    alertsSlide.appendChild(scrollBody);

    track.insertAdjacentHTML('beforeend', `
      <div id="tc-stab-panel-display" class="tc-stab-slide space-y-2.5">
        <div class="p-3.5 rounded-2xl border space-y-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-gauge-high"></i></div>
              <div class="min-w-0">
                <h5 class="text-xs font-bold" style="color: var(--text-main);">Lite Mode</h5>
                <p id="tc-set-lite-desc" class="text-[10px]" style="color: var(--text-sub);">Solid header &amp; no blur/animations (keeps videos playing)</p>
              </div>
            </div>
            <label class="apple-switch"><input type="checkbox" id="tc-set-lite-toggle" onchange="tcToggleLiteMode(this.checked)"><span class="apple-slider"></span></label>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-bolt"></i></div>
              <div class="min-w-0">
                <h5 class="text-xs font-bold" style="color: var(--text-main);">Smart Auto-Lite</h5>
                <p id="tc-set-autolite-desc" class="text-[10px]" style="color: var(--text-sub);">Auto-enables on Norm / Slow / Offline or Battery ≤ 20%</p>
              </div>
            </div>
            <label class="apple-switch"><input type="checkbox" id="tc-set-autolite-toggle" checked onchange="tcToggleAutoLite(this.checked)"><span class="apple-slider"></span></label>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-book-open-reader"></i></div>
              <div class="min-w-0">
                <h5 class="text-xs font-bold" style="color: var(--text-main);">Warm Sepia Eye-Comfort</h5>
                <p class="text-[10px]" style="color: var(--text-sub);">Gentle paper tone for comfortable reading</p>
              </div>
            </div>
            <label class="apple-switch"><input type="checkbox" id="tc-set-sepia-toggle" onchange="tcToggleSepiaMode(this.checked)"><span class="apple-slider"></span></label>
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

          <div class="pt-2.5 border-t border-black/5 dark:border-white/5 space-y-2">
            <div>
              <h5 class="text-xs font-bold" style="color: var(--text-main);">Customize Home Cards</h5>
              <p class="text-[10px]" style="color: var(--text-sub);">Tap to show or hide cards on Headlines</p>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" id="tc-set-home-world" onclick="tcToggleHomeCard('world')" class="choice-pill selected">World Highlights</button>
              <button type="button" id="tc-set-home-bulletins" onclick="tcToggleHomeCard('bulletins')" class="choice-pill selected">T&amp;C Bulletins</button>
              <button type="button" id="tc-set-home-wanted" onclick="tcToggleHomeCard('wanted')" class="choice-pill selected">Most Wanted Strip</button>
            </div>
          </div>
        </div>
      </div>

      <div id="tc-stab-panel-app" class="tc-stab-slide space-y-2.5">
        <div class="p-3.5 rounded-2xl border space-y-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
            <span id="tc-set-mode-badge" class="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/25">Web Browser</span>
            <span id="tc-set-net-badge" class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/25">Online</span>
            <span id="tc-set-ice-badge" class="px-2 py-0.5 rounded-full bg-red-500/15 text-red-500 border border-red-500/25">0/3 ICE Saved</span>
            <span id="tc-set-lite-status-chip" class="hidden px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">⚡ Lite ON</span>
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
        <div id="tc-settings-done-wrap" class="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
          <button type="button" onclick="closeNotificationPreferences()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2">
            <i class="fa-solid fa-check text-xs"></i> Done
          </button>
        </div>
      `);
    }

    setupSettingsSwipePager();
    refreshAppStatusBadges();

    const sepiaBox = document.getElementById('tc-set-sepia-toggle');
    if (sepiaBox) sepiaBox.checked = isSepiaOn();
    syncAutoLiteUI();
    syncFestivalToggleUI();
    window.tcSetTextSize(getTextSizePref());
    syncThemePillsUI();
    applyHomeCardsVisibility();
    window.tcSwitchSettingsTab('display', true);
  }

  function observeDynamicHomeCards() {
    const viewNews = document.getElementById('view-news');
    if (!viewNews || typeof MutationObserver === 'undefined') return;
    new MutationObserver(() => applyHomeCardsVisibility()).observe(viewNews, { childList: true });
  }

  function init() {
    injectSettingsStyles();
    upgradeBellToSettings();
    setupSmartAutoLiteMonitors();
    evaluateAutoLiteConditions();
    observeDynamicHomeCards();
    window.addEventListener('load', () => {
      applyFestivalToggle();
      evaluateAutoLiteConditions();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
