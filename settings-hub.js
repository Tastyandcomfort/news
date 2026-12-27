/* settings-hub.js — Smooth 60FPS Apple Settings (Alerts | Display | App) + Zero-Flicker Smart Lite */
(function () {
  const PREF_MODE_KEY = 'tc_pref_smart_lite_mode'; // 'auto' | 'on' | 'off'
  const PREF_LITE_LEGACY = 'tc_pref_data_saver';
  const PREF_AUTO_LEGACY = 'tc_pref_auto_lite';
  const PREF_FESTIVAL_KEY = 'tc_pref_festival';
  const PREF_TEXT_KEY = 'tc_pref_text_size';
  const PREF_SEPIA_KEY = 'tc_pref_sepia';
  const PREF_HOME_CARDS_KEY = 'tc_pref_home_cards';

  const TAB_ORDER = ['alerts', 'display', 'app'];
  let activeSettingsTab = 'display';
  let autoLiteReason = '';
  let lastAutoStateKey = null;
  let lastAppliedFestival = null;
  let lastIndicatorKey = null;
  let batteryRef = null;

  function injectSettingsStyles() {
    if (document.getElementById('tc-settings-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-settings-styles';
    style.textContent = `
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

      /* Crisp 8px Dot on Gear button (Blue = Auto-Lite Active, Green = Always On) */
      .tc-lite-gear-dot {
        position: absolute;
        top: 0px;
        right: 0px;
        width: 8px;
        height: 8px;
        border-radius: 9999px;
        background: #10b981;
        border: 1.5px solid #ffffff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
        pointer-events: none;
        z-index: 10;
      }
      html.dark .tc-lite-gear-dot {
        border-color: #1c1c1e;
      }
      .tc-lite-gear-dot.is-auto {
        background: #0071e3;
      }

      /* Smooth Modal Card Entrance */
      @keyframes tcSettingsModalIn {
        0%   { opacity: 0; transform: translate3d(0, 8px, 0) scale(0.98); }
        100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      #notification-prefs-modal:not(.hidden) .apple-card {
        animation: tcSettingsModalIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
      }

      .tc-settings-seg {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 4px;
        padding: 4px;
        border-radius: 14px;
        background: var(--bg-sub);
        border: 1px solid var(--border-color);
        margin-bottom: 10px;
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
        transition: background-color 0.2s ease, color 0.2s ease, transform 0.12s ease;
      }
      .tc-settings-seg-btn:active {
        transform: scale(0.97);
      }
      .tc-settings-seg-btn.active {
        background: #0071e3;
        color: #ffffff;
        box-shadow: 0 2px 8px rgba(0, 113, 227, 0.28);
      }

      #tc-settings-viewport {
        width: 100%;
        overflow: hidden;
        touch-action: pan-y;
        transition: height 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #tc-settings-track {
        display: flex;
        align-items: flex-start;
        width: 300%;
        will-change: transform;
        transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .tc-stab-slide {
        width: 33.333333%;
        flex: 0 0 33.333333%;
        box-sizing: border-box;
        max-height: 58vh;
        overflow-y: auto;
        overflow-x: hidden;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        scroll-behavior: smooth;
        scrollbar-width: thin;
        padding: 0 2px;
      }
      .tc-stab-slide::-webkit-scrollbar {
        width: 4px;
      }
      .tc-stab-slide::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.45);
        border-radius: 999px;
      }

      /* Unified Single-Line Apple Settings Rows (Shared by Alerts, Display & App) */
      .tc-set-card {
        background-color: var(--bg-sub);
        border: 1px solid var(--border-color);
        border-radius: 16px;
        padding: 2px 12px;
      }
      .tc-set-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 0;
        flex-wrap: nowrap;
        border-top: 1px solid rgba(148, 163, 184, 0.16);
      }
      .tc-set-row:first-child {
        border-top: none;
      }
      .tc-set-left {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .tc-set-ico {
        width: 28px;
        height: 28px;
        border-radius: 9px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        color: #ffffff;
        flex-shrink: 0;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
      }
      .tc-set-txt {
        min-width: 0;
        flex: 1;
      }
      .tc-set-title {
        font-size: 12px;
        font-weight: 700;
        line-height: 1.25;
        color: var(--text-main);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tc-set-sub {
        font-size: 10px;
        line-height: 1.25;
        color: var(--text-sub);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 1px;
      }

      /* Compact Segmented Pills, Inline Chips & Action Pills */
      .tc-mini-seg {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border-radius: 10px;
        background: var(--bg-card, rgba(255, 255, 255, 0.72));
        border: 1px solid var(--border-color);
        flex-shrink: 0;
      }
      .tc-mini-seg-btn {
        padding: 4px 9px;
        border-radius: 8px;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1.15;
        color: var(--text-sub);
        background: transparent;
        border: none;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.16s ease, color 0.16s ease, transform 0.12s ease;
      }
      .tc-mini-seg-btn:active {
        transform: scale(0.96);
      }
      .tc-mini-seg-btn.selected {
        background: #0071e3;
        color: #ffffff;
        box-shadow: 0 1px 5px rgba(0, 113, 227, 0.3);
      }

      .tc-mini-chips {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .tc-mini-chip {
        padding: 4px 8px;
        border-radius: 8px;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1.15;
        color: var(--text-sub);
        background: var(--bg-card, rgba(255, 255, 255, 0.72));
        border: 1px solid var(--border-color);
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
      }
      .tc-mini-chip:active {
        transform: scale(0.96);
      }
      .tc-mini-chip.selected {
        background: #0071e3;
        border-color: #0071e3;
        color: #ffffff;
        box-shadow: 0 1px 5px rgba(0, 113, 227, 0.28);
      }
      .tc-app-action-btn {
        padding: 5px 10px;
        border-radius: 9px;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1.15;
        background: var(--bg-card, rgba(255, 255, 255, 0.8));
        color: var(--text-main);
        border: 1px solid var(--border-color);
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
        flex-shrink: 0;
        cursor: pointer;
        transition: background-color 0.15s ease, transform 0.12s ease;
      }
      .tc-app-action-btn:active {
        transform: scale(0.96);
      }

      /* ---------- Neat Alerts Tab Harmonization (Preserves All Native IDs) ---------- */
      #tc-stab-panel-alerts {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      #tc-stab-panel-alerts .tc-alerts-select-all {
        margin: 0 !important;
        padding: 8px 12px !important;
        border-radius: 14px !important;
        background-color: var(--bg-sub) !important;
        border: 1px solid var(--border-color) !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card {
        background-color: var(--bg-sub) !important;
        border: 1px solid var(--border-color) !important;
        border-radius: 16px !important;
        padding: 2px 12px !important;
        margin: 0 !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card > div {
        margin: 0 !important;
        padding: 9px 0 !important;
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        border-top: 1px solid rgba(148, 163, 184, 0.16) !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card > div:first-child {
        border-top: none !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card .w-8.h-8 {
        width: 28px !important;
        height: 28px !important;
        border-radius: 9px !important;
        font-size: 11px !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card h5,
      #tc-stab-panel-alerts .tc-alerts-select-all h5 {
        font-size: 12px !important;
        line-height: 1.25 !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card p,
      #tc-stab-panel-alerts .tc-alerts-select-all p {
        font-size: 10px !important;
        line-height: 1.25 !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card .pt-2,
      #tc-stab-panel-alerts .tc-alerts-card .mt-2 {
        margin-top: 6px !important;
        padding-top: 6px !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card .flex.flex-wrap {
        gap: 4px !important;
      }
      #tc-stab-panel-alerts .tc-alerts-card .choice-pill {
        padding: 3.5px 8px !important;
        border-radius: 8px !important;
        font-size: 10px !important;
        font-weight: 700 !important;
        line-height: 1.15 !important;
        margin: 0 !important;
        transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease !important;
      }

      @media (max-width: 420px) {
        .tc-set-card,
        #tc-stab-panel-alerts .tc-alerts-card { padding: 2px 10px !important; }
        .tc-set-row,
        #tc-stab-panel-alerts .tc-alerts-card > div { gap: 7px !important; padding: 8px 0 !important; }
        .tc-set-left { gap: 7px; }
        .tc-set-ico,
        #tc-stab-panel-alerts .tc-alerts-card .w-8.h-8 { width: 25px !important; height: 25px !important; border-radius: 8px !important; font-size: 10px !important; }
        .tc-set-title,
        #tc-stab-panel-alerts .tc-alerts-card h5 { font-size: 11.5px !important; }
        .tc-set-sub,
        #tc-stab-panel-alerts .tc-alerts-card p { font-size: 9.5px !important; }
        .tc-mini-seg-btn { padding: 4px 7px; font-size: 10px; }
        .tc-mini-chips { gap: 3px; }
        .tc-mini-chip,
        #tc-stab-panel-alerts .tc-alerts-card .choice-pill { padding: 3.5px 6px !important; font-size: 9.5px !important; }
        .tc-app-action-btn { padding: 4px 8px; font-size: 10px; }
      }
    `;
    document.head.appendChild(style);
  }

  function getSmartLiteMode() {
    const saved = localStorage.getItem(PREF_MODE_KEY);
    if (saved === 'auto' || saved === 'on' || saved === 'off') return saved;
    localStorage.setItem(PREF_MODE_KEY, 'auto');
    localStorage.removeItem(PREF_LITE_LEGACY);
    localStorage.removeItem(PREF_AUTO_LEGACY);
    return 'auto';
  }

  function isManualLiteOn() {
    return getSmartLiteMode() === 'on';
  }

  function isAutoLiteActive() {
    return getSmartLiteMode() === 'auto' && Boolean(autoLiteReason);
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

  /* Evaluates Normal / Slow / Offline / Low Battery quietly and only updates DOM on change */
  function evaluateAutoLiteConditions(forceApply = false) {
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

    const mode = getSmartLiteMode();
    const stateKey = `${mode}|${reason}|${lblText}|${document.documentElement.classList.contains('dark') ? 1 : 0}`;
    if (!forceApply && stateKey === lastAutoStateKey) return;

    lastAutoStateKey = stateKey;
    autoLiteReason = reason;
    applyDisplayPrefs();
  }

  function setupSmartAutoLiteMonitors() {
    if ('getBattery' in navigator && typeof navigator.getBattery === 'function') {
      navigator.getBattery().then((bat) => {
        batteryRef = bat;
        bat.addEventListener('levelchange', () => evaluateAutoLiteConditions());
        bat.addEventListener('chargingchange', () => evaluateAutoLiteConditions());
        evaluateAutoLiteConditions();
      }).catch(() => {});
    }

    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', () => evaluateAutoLiteConditions());
    }

    window.addEventListener('online', () => evaluateAutoLiteConditions());
    window.addEventListener('offline', () => evaluateAutoLiteConditions());

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => evaluateAutoLiteConditions()).observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
      const speedLabel = document.getElementById('net-speed-label');
      if (speedLabel) {
        new MutationObserver(() => evaluateAutoLiteConditions()).observe(speedLabel, {
          childList: true,
          characterData: true,
          subtree: true
        });
      }
    }

    setInterval(() => {
      if (document.visibilityState === 'visible') evaluateAutoLiteConditions();
    }, 3000);
  }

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

  function applyFestivalToggle() {
    const enabled = isFestivalOn() && !isManualLiteOn();
    if (lastAppliedFestival === enabled) return;
    lastAppliedFestival = enabled;

    document.documentElement.classList.toggle('tc-festival-off', !enabled);
    const targetMedia = enabled ? 'all' : 'not all';

    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      const href = link.getAttribute('href') || '';
      if (/festival\.css|christmas\.css/i.test(href)) {
        if (!link.dataset.tcFestBound) {
          link.dataset.tcFestBound = '1';
          link.addEventListener('load', () => {
            lastAppliedFestival = null;
            applyFestivalToggle();
          });
        }
        if (link.disabled) link.disabled = false;
        if (link.media !== targetMedia) link.media = targetMedia;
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
        ? 'Disabled in Always On'
        : 'Seasonal header decor';
    }
  }

  function syncSmartLiteModeUI() {
    const mode = getSmartLiteMode();
    const autoActive = isAutoLiteActive();

    ['auto', 'on', 'off'].forEach((m) => {
      const btn = document.getElementById(`tc-set-smartlite-${m}`);
      if (btn) btn.classList.toggle('selected', mode === m);
    });

    const desc = document.getElementById('tc-set-autolite-desc');
    if (desc) {
      if (mode === 'on') {
        desc.textContent = 'Always ON • 60FPS mode';
        desc.style.color = '#10b981';
      } else if (mode === 'off') {
        desc.textContent = 'OFF • Full blur & animations';
        desc.style.color = 'var(--text-sub)';
      } else if (autoActive) {
        desc.textContent = `Active (${autoLiteReason})`;
        desc.style.color = '#0071e3';
      } else {
        desc.textContent = 'Auto armed • Speed OK';
        desc.style.color = 'var(--text-sub)';
      }
    }
  }

  function updateLiteIndicators() {
    const manualLite = isManualLiteOn();
    const autoActive = isAutoLiteActive();
    const lite = manualLite || autoActive;
    const key = `${manualLite}|${autoActive}|${autoLiteReason}`;
    if (key === lastIndicatorKey) return;
    lastIndicatorKey = key;

    const gearBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (gearBtn) {
      gearBtn.style.position = 'relative';
      gearBtn.style.overflow = 'visible';
      const icon = gearBtn.querySelector('i');
      if (icon) {
        icon.className = `fa-solid fa-gear text-xs ${manualLite ? 'text-emerald-500' : 'text-blue-500'}`;
      }
      gearBtn.title = manualLite
        ? 'Settings (Smart Lite: Always On)'
        : (autoActive ? `Settings (Smart Auto-Lite ACTIVE • ${autoLiteReason})` : 'Settings & Preferences');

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
        modalPill.textContent = `⚡ Auto (${autoLiteReason})`;
      } else {
        modalPill.className = `${lite ? '' : 'hidden '}ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[9.5px] font-black align-middle`;
        modalPill.textContent = '⚡ Lite ON';
      }
    }

    const statusBadge = document.getElementById('tc-set-lite-status-chip');
    if (statusBadge) {
      statusBadge.classList.toggle('hidden', !lite);
      if (autoActive) {
        statusBadge.className = 'px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-blue-500/15 text-blue-500 border border-blue-500/30';
        statusBadge.textContent = '⚡ Auto';
      } else {
        statusBadge.className = `${lite ? '' : 'hidden '}px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30`;
        statusBadge.textContent = '⚡ Lite';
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

  function syncViewportHeight(instant = false) {
    const vp = document.getElementById('tc-settings-viewport');
    const activeSlide = document.getElementById(`tc-stab-panel-${activeSettingsTab}`);
    if (!vp || !activeSlide) return;
    const h = activeSlide.offsetHeight;
    if (!h) return;

    if (instant) {
      const old = vp.style.transition;
      vp.style.transition = 'none';
      vp.style.height = `${h}px`;
      void vp.offsetHeight;
      vp.style.transition = old;
    } else {
      vp.style.height = `${h}px`;
    }
  }

  function applyDisplayPrefs() {
    const lite = isLiteModeOn();
    if (document.body.classList.contains('tc-lite-mode') !== lite) {
      document.body.classList.toggle('tc-lite-mode', lite);
    }
    const large = getTextSizePref() === 'large';
    if (document.documentElement.classList.contains('tc-text-large') !== large) {
      document.documentElement.classList.toggle('tc-text-large', large);
    }
    const sepia = isSepiaOn();
    if (document.documentElement.classList.contains('tc-sepia-mode') !== sepia) {
      document.documentElement.classList.toggle('tc-sepia-mode', sepia);
    }

    applyFestivalToggle();
    syncFestivalToggleUI();
    syncSmartLiteModeUI();
    updateLiteIndicators();
    syncThemePillsUI();
    applyHomeCardsVisibility();
    refreshAppStatusBadges();
  }

  window.tcSwitchSettingsTab = function (tab, instant = false) {
    if (!TAB_ORDER.includes(tab)) tab = 'display';
    activeSettingsTab = tab;
    const idx = TAB_ORDER.indexOf(tab);

    document.querySelectorAll('#tc-settings-tabs .tc-settings-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stab === activeSettingsTab);
    });

    const track = document.getElementById('tc-settings-track');
    if (track) {
      track.style.transition = instant ? 'none' : 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)';
      track.style.transform = `translate3d(-${(idx * 100) / 3}%, 0, 0)`;
      if (instant) {
        void track.offsetWidth;
        track.style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)';
      }
    }

    const saveWrap = document.getElementById('tc-settings-save-wrap');
    const doneWrap = document.getElementById('tc-settings-done-wrap');
    if (saveWrap) saveWrap.classList.toggle('hidden', activeSettingsTab !== 'alerts');
    if (doneWrap) doneWrap.classList.toggle('hidden', activeSettingsTab === 'alerts');

    if (activeSettingsTab === 'display') {
      syncThemePillsUI();
      syncFestivalToggleUI();
      syncSmartLiteModeUI();
      applyHomeCardsVisibility();
    }
    if (activeSettingsTab === 'app') refreshAppStatusBadges();

    requestAnimationFrame(() => syncViewportHeight(instant));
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
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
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
  window.tcSetSmartLiteMode = function (mode) {
    if (!['auto', 'on', 'off'].includes(mode)) mode = 'auto';
    localStorage.setItem(PREF_MODE_KEY, mode);
    localStorage.removeItem(PREF_LITE_LEGACY);
    localStorage.removeItem(PREF_AUTO_LEGACY);
    evaluateAutoLiteConditions(true);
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
    lastAppliedFestival = null;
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
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Checking...</span>';
    }
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }
      const res = await fetch(`/news/index.html?vcheck=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      if (statusEl) {
        statusEl.textContent = res.ok
          ? `Up to date (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
          : 'Could not verify update';
      }
      if (btnEl) {
        btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-500"></i><span>Up to date</span>';
        setTimeout(() => { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }, 2000);
      }
    } catch {
      if (statusEl) statusEl.textContent = 'Offline — connect to check';
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }
    }
  };

  window.tcClearAppCacheSafe = async function (btnEl) {
    const statusEl = document.getElementById('tc-set-cache-msg');
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Clearing...</span>';
    }
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      sessionStorage.clear();
      if (statusEl) statusEl.textContent = 'Cache cleared • Reloading...';
      setTimeout(() => window.location.reload(), 650);
    } catch {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = '<i class="fa-solid fa-broom text-amber-500"></i><span>Clear Cache</span>';
      }
    }
  };

  function refreshAppStatusBadges() {
    const modeEl = document.getElementById('tc-set-mode-badge');
    const netEl = document.getElementById('tc-set-net-badge');
    const iceEl = document.getElementById('tc-set-ice-badge');
    if (modeEl) {
      const isPwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
      modeEl.textContent = isPwa ? 'PWA App' : 'Web';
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
      iceEl.textContent = `${count}/3 ICE`;
    }
    updateLiteIndicators();
  }

  function syncSettingsBeforeOpen() {
    evaluateAutoLiteConditions(true);
    const sepiaBox = document.getElementById('tc-set-sepia-toggle');
    if (sepiaBox) sepiaBox.checked = isSepiaOn();
    syncSmartLiteModeUI();
    syncFestivalToggleUI();
    window.tcSetTextSize(getTextSizePref());
    syncThemePillsUI();
    applyHomeCardsVisibility();
    window.tcSwitchSettingsTab('display', true);
  }

  function upgradeBellToSettings() {
    const bellBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (bellBtn && !bellBtn.dataset.tcSettingsReady) {
      bellBtn.dataset.tcSettingsReady = '1';
      bellBtn.addEventListener('click', () => {
        activeSettingsTab = 'display';
        requestAnimationFrame(syncSettingsBeforeOpen);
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
    if (headerSub) headerSub.textContent = '• Alerts | Display | App';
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

    if (selectAllBox) {
      selectAllBox.classList.add('tc-alerts-select-all');
      alertsSlide.appendChild(selectAllBox);
    }
    scrollBody.classList.add('tc-alerts-card');
    alertsSlide.appendChild(scrollBody);

    track.insertAdjacentHTML('beforeend', `
      <div id="tc-stab-panel-display" class="tc-stab-slide">
        <div class="tc-set-card">

          <!-- 1. Smart Lite Mode -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-blue-600"><i class="fa-solid fa-bolt"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Smart Lite</div>
                <div id="tc-set-autolite-desc" class="tc-set-sub">Auto armed</div>
              </div>
            </div>
            <div class="tc-mini-seg" role="group" aria-label="Smart Lite Mode">
              <button type="button" id="tc-set-smartlite-auto" onclick="tcSetSmartLiteMode('auto')" class="tc-mini-seg-btn selected">Auto</button>
              <button type="button" id="tc-set-smartlite-on" onclick="tcSetSmartLiteMode('on')" class="tc-mini-seg-btn">On</button>
              <button type="button" id="tc-set-smartlite-off" onclick="tcSetSmartLiteMode('off')" class="tc-mini-seg-btn">Off</button>
            </div>
          </div>

          <!-- 2. Warm Sepia Eye-Comfort -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-amber-600"><i class="fa-solid fa-book-open-reader"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Warm Sepia</div>
                <div class="tc-set-sub">Gentle paper tone</div>
              </div>
            </div>
            <label class="apple-switch flex-shrink-0"><input type="checkbox" id="tc-set-sepia-toggle" onchange="tcToggleSepiaMode(this.checked)"><span class="apple-slider"></span></label>
          </div>

          <!-- 3. Theme Appearance -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-slate-700"><i class="fa-solid fa-circle-half-stroke"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Appearance</div>
                <div class="tc-set-sub">Light or Dark mode</div>
              </div>
            </div>
            <div class="tc-mini-seg" role="group" aria-label="Theme Appearance">
              <button type="button" id="tc-set-theme-light" onclick="tcSetAppTheme('light')" class="tc-mini-seg-btn">Light</button>
              <button type="button" id="tc-set-theme-dark" onclick="tcSetAppTheme('dark')" class="tc-mini-seg-btn">Dark</button>
            </div>
          </div>

          <!-- 4. Festival Theme -->
          <div id="tc-set-fest-row" class="tc-set-row transition-opacity">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-rose-500"><i class="fa-solid fa-snowflake"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Festival Theme</div>
                <div id="tc-set-fest-desc" class="tc-set-sub">Seasonal header decor</div>
              </div>
            </div>
            <label class="apple-switch flex-shrink-0"><input type="checkbox" id="tc-set-fest-toggle" checked onchange="tcToggleFestivalMode(this.checked)"><span class="apple-slider"></span></label>
          </div>

          <!-- 5. Reading Text Size -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-indigo-600"><i class="fa-solid fa-text-height"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Text Size</div>
                <div class="tc-set-sub">Enlarge reading text</div>
              </div>
            </div>
            <div class="tc-mini-seg" role="group" aria-label="Reading Text Size">
              <button type="button" id="tc-set-txt-normal" onclick="tcSetTextSize('normal')" class="tc-mini-seg-btn selected">Normal</button>
              <button type="button" id="tc-set-txt-large" onclick="tcSetTextSize('large')" class="tc-mini-seg-btn">A+</button>
            </div>
          </div>

          <!-- 6. Customize Home (3 Chips Inline on Right) -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-emerald-600"><i class="fa-solid fa-layer-group"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Home Cards</div>
                <div class="tc-set-sub">Show / hide</div>
              </div>
            </div>
            <div class="tc-mini-chips" role="group" aria-label="Customize Home Cards">
              <button type="button" id="tc-set-home-world" onclick="tcToggleHomeCard('world')" class="tc-mini-chip selected">Highlights</button>
              <button type="button" id="tc-set-home-bulletins" onclick="tcToggleHomeCard('bulletins')" class="tc-mini-chip selected">Bulletins</button>
              <button type="button" id="tc-set-home-wanted" onclick="tcToggleHomeCard('wanted')" class="tc-mini-chip selected">Wanted</button>
            </div>
          </div>

        </div>
      </div>

      <div id="tc-stab-panel-app" class="tc-stab-slide">
        <div class="tc-set-card">

          <!-- 1. App Status -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-blue-600"><i class="fa-solid fa-mobile-screen-button"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">App Status</div>
                <div class="tc-set-sub">Mode, Net &amp; ICE</div>
              </div>
            </div>
            <div class="tc-mini-chips">
              <span id="tc-set-mode-badge" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-blue-500/15 text-blue-500 border border-blue-500/25">Web</span>
              <span id="tc-set-net-badge" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/25">Norm</span>
              <span id="tc-set-ice-badge" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-red-500/15 text-red-500 border border-red-500/25">0/3 ICE</span>
              <span id="tc-set-lite-status-chip" class="hidden"></span>
            </div>
          </div>

          <!-- 2. Check App Update -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-indigo-600"><i class="fa-solid fa-arrows-rotate"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">App Update</div>
                <div id="tc-set-app-msg" class="tc-set-sub">Verify latest build</div>
              </div>
            </div>
            <button type="button" onclick="tcCheckAppUpdate(this)" class="tc-app-action-btn">
              <i class="fa-solid fa-arrows-rotate text-blue-500 text-[10px]"></i><span>Check Update</span>
            </button>
          </div>

          <!-- 3. Clear Storage Cache -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-amber-600"><i class="fa-solid fa-broom"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Storage Cache</div>
                <div id="tc-set-cache-msg" class="tc-set-sub">Keeps ICE &amp; prefs safe</div>
              </div>
            </div>
            <button type="button" onclick="tcClearAppCacheSafe(this)" class="tc-app-action-btn">
              <i class="fa-solid fa-broom text-amber-500 text-[10px]"></i><span>Clear Cache</span>
            </button>
          </div>

         <!-- Advertise With Us -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-emerald-600"><i class="fa-solid fa-rectangle-ad"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Advertise on T&amp;C</div>
                <div class="tc-set-sub">Preview ad &amp; check rates</div>
              </div>
            </div>
            <a href="./ads/advertise.html" target="_blank" rel="noopener" class="tc-app-action-btn text-blue-500">
              <i class="fa-solid fa-eye text-[10px]"></i><span>Open Studio</span>
            </a>
          </div>

        
          <!-- 4. About & Legal -->
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-slate-700"><i class="fa-solid fa-circle-info"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">T&amp;C News Hub</div>
                <div class="tc-set-sub">2026 Edition</div>
              </div>
            </div>
            <div class="tc-mini-chips">
              <a href="./privacy.html" class="tc-app-action-btn">Privacy</a>
              <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Feedback" class="tc-app-action-btn text-blue-500">Contact</a>
            </div>
          </div>

        </div>
      </div>
    `);

    if (saveWrap) {
      saveWrap.insertAdjacentHTML('afterend', `
        <div id="tc-settings-done-wrap" class="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
          <button type="button" onclick="closeNotificationPreferences()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg transition-colors flex items-center justify-center gap-2">
            <i class="fa-solid fa-check text-xs"></i> Done
          </button>
        </div>
      `);
    }

    setupSettingsSwipePager();
    refreshAppStatusBadges();
    syncSettingsBeforeOpen();

    // Sync height whenever modal visibility toggles
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => {
        if (!modal.classList.contains('hidden')) {
          requestAnimationFrame(() => syncViewportHeight(true));
        }
      }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function observeDynamicHomeCards() {
    const viewNews = document.getElementById('view-news');
    if (!viewNews || typeof MutationObserver === 'undefined') return;
    let rafId = null;
    new MutationObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyHomeCardsVisibility);
    }).observe(viewNews, { childList: true });
  }

  function init() {
    injectSettingsStyles();
    upgradeBellToSettings();
    setupSmartAutoLiteMonitors();
    evaluateAutoLiteConditions(true);
    observeDynamicHomeCards();
    window.addEventListener('load', () => {
      lastAppliedFestival = null;
      applyFestivalToggle();
      evaluateAutoLiteConditions(true);
    });
    window.addEventListener('resize', () => {
      const modal = document.getElementById('notification-prefs-modal');
      if (modal && !modal.classList.contains('hidden')) {
        syncViewportHeight(true);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
