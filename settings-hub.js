/* settings-hub.js — Smooth 60FPS Apple Settings (Alerts | Display | App | About) + Zero-Flicker Smart Lite + 24h Optional Ads Control + Built in India & Nation Greetings */
(function () {
  const PREF_MODE_KEY = 'tc_pref_smart_lite_mode'; // 'auto' | 'on' | 'off'
  const PREF_LITE_LEGACY = 'tc_pref_data_saver';
  const PREF_AUTO_LEGACY = 'tc_pref_auto_lite';
  const PREF_FESTIVAL_KEY = 'tc_pref_festival';
  const PREF_TEXT_KEY = 'tc_pref_text_size';
  const PREF_SEPIA_KEY = 'tc_pref_sepia';
  const PREF_HOME_CARDS_KEY = 'tc_pref_home_cards';
  const ADS_PAUSED_UNTIL_KEY = 'tc_ads_paused_until_v1';

  const TAB_ORDER = ['alerts', 'display', 'app', 'about'];
  let activeSettingsTab = 'display';
  let autoLiteReason = '';
  let lastAutoStateKey = null;
  let lastAppliedFestival = null;
  let lastIndicatorKey = null;
  let batteryRef = null;

  /* In-memory fallback so Ads toggle still works even if localStorage is full/blocked */
  let memoryAdsPauseUntil = 0;
  try {
    memoryAdsPauseUntil = Number(localStorage.getItem(ADS_PAUSED_UNTIL_KEY) || 0) || 0;
  } catch {}

  let adsDispatchTimer = null;
  let heavyDisplayTimer = null;
  let openSyncQueued = false;

  /* ---------- Global National & Independence Days (MM-DD) ---------- */
  const GLOBAL_NATIONAL_DAYS = {
    '01-01': [{ country: 'Haiti', event: 'Independence Day' }, { country: 'Sudan', event: 'Independence Day' }, { country: 'Cuba', event: 'Liberation Day' }],
    '01-04': [{ country: 'Myanmar', event: 'Independence Day' }],
    '01-26': [{ country: 'India', event: 'Republic Day' }, { country: 'Australia', event: 'Australia Day' }],
    '02-04': [{ country: 'Sri Lanka', event: 'Independence Day' }],
    '02-06': [{ country: 'New Zealand', event: 'Waitangi Day' }],
    '02-11': [{ country: 'Japan', event: 'National Foundation Day' }, { country: 'Iran', event: 'National Day' }],
    '02-16': [{ country: 'Lithuania', event: 'Independence Day' }],
    '02-24': [{ country: 'Estonia', event: 'Independence Day' }],
    '02-25': [{ country: 'Kuwait', event: 'National Day' }],
    '02-27': [{ country: 'Dominican Republic', event: 'Independence Day' }],
    '03-03': [{ country: 'Bulgaria', event: 'Liberation Day' }],
    '03-06': [{ country: 'Ghana', event: 'Independence Day' }],
    '03-12': [{ country: 'Mauritius', event: 'Independence Day' }],
    '03-17': [{ country: 'Ireland', event: "St. Patrick's Day" }],
    '03-20': [{ country: 'Tunisia', event: 'Independence Day' }],
    '03-21': [{ country: 'Namibia', event: 'Independence Day' }],
    '03-23': [{ country: 'Pakistan', event: 'Pakistan Day' }],
    '03-25': [{ country: 'Greece', event: 'Independence Day' }],
    '03-26': [{ country: 'Bangladesh', event: 'Independence Day' }],
    '04-17': [{ country: 'Syria', event: 'Independence Day' }],
    '04-18': [{ country: 'Zimbabwe', event: 'Independence Day' }],
    '04-27': [{ country: 'South Africa', event: 'Freedom Day' }, { country: 'Netherlands', event: "King's Day" }],
    '05-03': [{ country: 'Poland', event: 'Constitution Day' }],
    '05-14': [{ country: 'Paraguay', event: 'Independence Day' }],
    '05-17': [{ country: 'Norway', event: 'Constitution Day' }],
    '05-25': [{ country: 'Argentina', event: 'May Revolution Day' }, { country: 'Jordan', event: 'Independence Day' }],
    '05-26': [{ country: 'Georgia', event: 'Independence Day' }],
    '05-28': [{ country: 'Azerbaijan', event: 'Independence Day' }, { country: 'Ethiopia', event: 'National Day' }],
    '06-02': [{ country: 'Italy', event: 'Republic Day' }],
    '06-06': [{ country: 'Sweden', event: 'National Day' }],
    '06-10': [{ country: 'Portugal', event: 'Portugal Day' }],
    '06-12': [{ country: 'Philippines', event: 'Independence Day' }, { country: 'Russia', event: 'Russia Day' }],
    '06-17': [{ country: 'Iceland', event: 'National Day' }],
    '06-23': [{ country: 'Luxembourg', event: 'National Day' }],
    '06-25': [{ country: 'Croatia', event: 'Statehood Day' }, { country: 'Mozambique', event: 'Independence Day' }],
    '06-30': [{ country: 'DR Congo', event: 'Independence Day' }],
    '07-01': [{ country: 'Canada', event: 'Canada Day' }, { country: 'Rwanda', event: 'Independence Day' }, { country: 'Somalia', event: 'Independence Day' }],
    '07-04': [{ country: 'United States', event: 'Independence Day' }],
    '07-05': [{ country: 'Venezuela', event: 'Independence Day' }, { country: 'Algeria', event: 'Independence Day' }],
    '07-09': [{ country: 'Argentina', event: 'Independence Day' }, { country: 'South Sudan', event: 'Independence Day' }],
    '07-11': [{ country: 'Mongolia', event: 'National Day' }],
    '07-14': [{ country: 'France', event: 'Bastille Day' }],
    '07-20': [{ country: 'Colombia', event: 'Independence Day' }],
    '07-21': [{ country: 'Belgium', event: 'National Day' }],
    '07-23': [{ country: 'Egypt', event: 'Revolution Day' }, { country: 'Oman', event: 'Renaissance Day' }],
    '07-28': [{ country: 'Peru', event: 'Independence Day' }],
    '07-30': [{ country: 'Morocco', event: 'Throne Day' }],
    '08-01': [{ country: 'Switzerland', event: 'Swiss National Day' }],
    '08-06': [{ country: 'Jamaica', event: 'Independence Day' }, { country: 'Bolivia', event: 'Independence Day' }],
    '08-09': [{ country: 'Singapore', event: 'National Day' }],
    '08-14': [{ country: 'Pakistan', event: 'Independence Day' }],
    '08-15': [{ country: 'India', event: 'Independence Day' }, { country: 'South Korea', event: 'Liberation Day' }],
    '08-17': [{ country: 'Indonesia', event: 'Independence Day' }],
    '08-19': [{ country: 'Afghanistan', event: 'Independence Day' }],
    '08-20': [{ country: 'Hungary', event: "St. Stephen's Day" }],
    '08-24': [{ country: 'Ukraine', event: 'Independence Day' }],
    '08-25': [{ country: 'Uruguay', event: 'Independence Day' }],
    '08-27': [{ country: 'Moldova', event: 'Independence Day' }],
    '08-31': [{ country: 'Malaysia', event: 'Hari Merdeka (National Day)' }, { country: 'Trinidad & Tobago', event: 'Independence Day' }],
    '09-01': [{ country: 'Uzbekistan', event: 'Independence Day' }],
    '09-02': [{ country: 'Vietnam', event: 'National Day' }],
    '09-07': [{ country: 'Brazil', event: 'Independence Day' }],
    '09-09': [{ country: 'Tajikistan', event: 'Independence Day' }],
    '09-15': [{ country: 'Costa Rica, Guatemala, Honduras, El Salvador & Nicaragua', event: 'Independence Day' }],
    '09-16': [{ country: 'Mexico', event: 'Independence Day' }, { country: 'Papua New Guinea', event: 'Independence Day' }],
    '09-18': [{ country: 'Chile', event: 'National Day' }],
    '09-21': [{ country: 'Armenia', event: 'Independence Day' }, { country: 'Malta', event: 'Independence Day' }],
    '09-23': [{ country: 'Saudi Arabia', event: 'National Day' }],
    '10-01': [{ country: 'Nigeria', event: 'Independence Day' }, { country: 'China', event: 'National Day' }, { country: 'Cyprus', event: 'Independence Day' }],
    '10-02': [{ country: 'India', event: 'Gandhi Jayanti' }, { country: 'Guinea', event: 'Independence Day' }],
    '10-03': [{ country: 'Germany', event: 'German Unity Day' }, { country: 'Iraq', event: 'National Day' }],
    '10-09': [{ country: 'Uganda', event: 'Independence Day' }],
    '10-10': [{ country: 'Fiji', event: 'Fiji Day' }],
    '10-12': [{ country: 'Spain', event: 'National Day' }],
    '10-24': [{ country: 'Zambia', event: 'Independence Day' }],
    '10-26': [{ country: 'Austria', event: 'National Day' }],
    '10-28': [{ country: 'Czechia', event: 'Independent State Day' }],
    '10-29': [{ country: 'Turkey', event: 'Republic Day' }],
    '11-01': [{ country: 'Algeria', event: 'Revolution Day' }],
    '11-03': [{ country: 'Panama', event: 'Independence Day' }],
    '11-09': [{ country: 'Cambodia', event: 'Independence Day' }],
    '11-11': [{ country: 'Poland', event: 'Independence Day' }, { country: 'Angola', event: 'Independence Day' }],
    '11-18': [{ country: 'Oman', event: 'National Day' }, { country: 'Latvia', event: 'Independence Day' }],
    '11-22': [{ country: 'Lebanon', event: 'Independence Day' }],
    '11-28': [{ country: 'Albania', event: 'Independence Day' }],
    '11-30': [{ country: 'Barbados', event: 'Independence Day' }],
    '12-01': [{ country: 'Romania', event: 'Great Union Day' }],
    '12-02': [{ country: 'UAE', event: 'National Day' }, { country: 'Laos', event: 'National Day' }],
    '12-05': [{ country: 'Thailand', event: 'National Day' }],
    '12-06': [{ country: 'Finland', event: 'Independence Day' }],
    '12-12': [{ country: 'Kenya', event: 'Jamhuri (Independence Day)' }],
    '12-16': [{ country: 'Bangladesh', event: 'Victory Day' }, { country: 'Bahrain', event: 'National Day' }, { country: 'Kazakhstan', event: 'Independence Day' }],
    '12-18': [{ country: 'Qatar', event: 'National Day' }],
    '12-30': [{ country: 'Philippines', event: 'Rizal Day (National Day)' }]
  };

  const TZ_TO_COUNTRY = {
    'Asia/Kolkata': 'India', 'Asia/Calcutta': 'India',
    'Asia/Dubai': 'UAE', 'Asia/Riyadh': 'Saudi Arabia', 'Asia/Qatar': 'Qatar',
    'Asia/Kuwait': 'Kuwait', 'Asia/Muscat': 'Oman', 'Asia/Bahrain': 'Bahrain',
    'Asia/Singapore': 'Singapore', 'Asia/Tokyo': 'Japan', 'Asia/Seoul': 'South Korea',
    'Asia/Manila': 'Philippines', 'Asia/Jakarta': 'Indonesia', 'Asia/Kuala_Lumpur': 'Malaysia',
    'Asia/Dhaka': 'Bangladesh', 'Asia/Colombo': 'Sri Lanka', 'Asia/Karachi': 'Pakistan',
    'Asia/Bangkok': 'Thailand', 'Asia/Ho_Chi_Minh': 'Vietnam',
    'Europe/London': 'United Kingdom', 'Europe/Paris': 'France', 'Europe/Berlin': 'Germany',
    'Europe/Rome': 'Italy', 'Europe/Madrid': 'Spain', 'Europe/Amsterdam': 'Netherlands',
    'Europe/Zurich': 'Switzerland', 'Europe/Warsaw': 'Poland', 'Europe/Stockholm': 'Sweden',
    'Europe/Oslo': 'Norway', 'Europe/Dublin': 'Ireland', 'Europe/Lisbon': 'Portugal',
    'Europe/Istanbul': 'Turkey', 'Europe/Kiev': 'Ukraine', 'Europe/Kyiv': 'Ukraine',
    'Australia/Sydney': 'Australia', 'Australia/Melbourne': 'Australia', 'Pacific/Auckland': 'New Zealand',
    'Africa/Johannesburg': 'South Africa', 'Africa/Lagos': 'Nigeria', 'Africa/Nairobi': 'Kenya',
    'Africa/Cairo': 'Egypt', 'America/Toronto': 'Canada', 'America/Vancouver': 'Canada',
    'America/Sao_Paulo': 'Brazil', 'America/Mexico_City': 'Mexico', 'America/Argentina/Buenos_Aires': 'Argentina'
  };

  const LOCALE_TO_COUNTRY = {
    IN: 'India', US: 'United States', GB: 'United Kingdom', AE: 'UAE', SA: 'Saudi Arabia',
    AU: 'Australia', CA: 'Canada', SG: 'Singapore', PH: 'Philippines', MY: 'Malaysia',
    JP: 'Japan', KR: 'South Korea', DE: 'Germany', FR: 'France', IT: 'Italy', ES: 'Spain',
    BR: 'Brazil', MX: 'Mexico', ZA: 'South Africa', NG: 'Nigeria', KE: 'Kenya', BD: 'Bangladesh',
    LK: 'Sri Lanka', PK: 'Pakistan', ID: 'Indonesia', QA: 'Qatar', KW: 'Kuwait', OM: 'Oman'
  };

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function detectVisitorCountry() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (TZ_TO_COUNTRY[tz]) return TZ_TO_COUNTRY[tz];
      if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit)/i.test(tz)) return 'United States';
    } catch {}
    const langParts = (navigator.language || '').split('-');
    const region = langParts[1] ? langParts[1].toUpperCase() : '';
    return LOCALE_TO_COUNTRY[region] || '';
  }

  function getTodayKey() {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getTodayEvents() {
    return GLOBAL_NATIONAL_DAYS[getTodayKey()] || [];
  }

  function buildChakraSpokesSvg() {
    let spokes = '';
    for (let i = 0; i < 24; i++) {
      const rad = (i * 15 * Math.PI) / 180;
      const x2 = (2.35 * Math.cos(rad)).toFixed(2);
      const y2 = (2.35 * Math.sin(rad)).toFixed(2);
      spokes += `<line x1="0" y1="0" x2="${x2}" y2="${y2}"/>`;
    }
    return spokes;
  }

  function getAboutFlagHtml(festive) {
    return `
      <span class="tc-about-flag-cloth${festive ? ' tc-flag-festive' : ''}">
        <svg viewBox="0 0 27 18" class="w-full h-full block" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect width="27" height="6" y="0" fill="#FF9933"/>
          <rect width="27" height="6" y="6" fill="#FFFFFF"/>
          <rect width="27" height="6" y="12" fill="#138808"/>
          <g transform="translate(13.5, 9)" stroke="#000080" fill="none">
            <circle r="2.35" stroke-width="0.45"/>
            <circle r="0.38" fill="#000080" stroke="none"/>
            <g stroke-width="0.24">${buildChakraSpokesSvg()}</g>
          </g>
        </svg>
      </span>
    `;
  }

  /* ---------- Shared 24-Hour Optional Ads Helpers ---------- */
  window.tcGetAdsPauseUntil = function () {
    let stored = 0;
    try { stored = Number(localStorage.getItem(ADS_PAUSED_UNTIL_KEY) || 0) || 0; } catch {}
    const until = Math.max(stored, memoryAdsPauseUntil);
    if (until > Date.now()) return until;
    if (until > 0) {
      memoryAdsPauseUntil = 0;
      try { localStorage.removeItem(ADS_PAUSED_UNTIL_KEY); } catch {}
    }
    return 0;
  };

  window.tcAreAdsAllowed = function () {
    return window.tcGetAdsPauseUntil() <= Date.now();
  };

  window.tcFormatAdsPauseRemaining = function () {
    const until = window.tcGetAdsPauseUntil();
    if (!until) return '';
    const totalMins = Math.max(1, Math.ceil((until - Date.now()) / 60000));
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return hrs > 0 ? `${hrs}h ${String(mins).padStart(2, '0')}m` : `${mins}m`;
  };

  function injectSettingsStyles() {
    if (document.getElementById('tc-settings-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-settings-styles';
    style.textContent = `
      html.tc-text-large #news-feed-container, html.tc-text-large #job-listings-container,
      html.tc-text-large #wanted-directory-container, html.tc-text-large #press-feed-container,
      html.tc-text-large #bulletin-modal-body, html.tc-text-large #tc-epaper-reader-modal { font-size: 114%; }
      html.tc-text-large #news-feed-container .text-xs, html.tc-text-large #job-listings-container .text-xs,
      html.tc-text-large #press-feed-container .text-xs { font-size: 0.86rem !important; line-height: 1.45 !important; }
      html.tc-text-large #news-feed-container .text-\\[11px\\], html.tc-text-large #job-listings-container .text-\\[11px\\] { font-size: 0.80rem !important; line-height: 1.45 !important; }

      html.tc-sepia-mode:not(.dark) {
        --bg-main: #f3ead8; --bg-card: rgba(251, 245, 232, 0.90); --bg-sub: #e9dec7; --bg-pill-active: #fbf5e8;
        --text-main: #2c2219; --text-sub: #6b5b49; --border-color: rgba(120, 95, 65, 0.22);
        --header-bg: rgba(247, 240, 224, 0.92); --solar-pill-bg: rgba(251, 245, 232, 0.78);
      }
      html.tc-sepia-mode.dark {
        --bg-main: #110f0d; --bg-card: rgba(28, 24, 20, 0.86); --bg-sub: #221d18; --bg-pill-active: #302821;
        --text-main: #f4ebd9; --text-sub: #b8a994; --border-color: rgba(245, 215, 160, 0.14);
        --header-bg: rgba(22, 19, 16, 0.92); --solar-pill-bg: rgba(34, 29, 24, 0.78);
      }

      body.tc-lite-mode { --bg-card: #ffffff; --header-bg: #ffffff; --solar-pill-bg: #ffffff; --card-shadow: 0 2px 8px rgba(0, 0, 0, 0.05); }
      html.dark body.tc-lite-mode { --bg-card: #18181b; --header-bg: #121214; --solar-pill-bg: #1e1e22; --card-shadow: 0 2px 10px rgba(0, 0, 0, 0.35); }
      html.tc-sepia-mode:not(.dark) body.tc-lite-mode { --bg-card: #fbf5e8; --header-bg: #f7f0e0; --solar-pill-bg: #fbf5e8; }
      html.tc-sepia-mode.dark body.tc-lite-mode { --bg-card: #1c1814; --header-bg: #161310; --solar-pill-bg: #221d18; }

      body.tc-lite-mode .sticky.top-0 { background-color: var(--bg-main) !important; z-index: 70 !important; }
      body.tc-lite-mode header.apple-header, body.tc-lite-mode .sticky.top-0 > div { background: var(--header-bg) !important; background-color: var(--header-bg) !important; background-image: none !important; opacity: 1 !important; }
      body.tc-lite-mode header.apple-header::before { display: none !important; }
      body.tc-lite-mode main { position: relative; z-index: 1; }
      body.tc-lite-mode .apple-card, body.tc-lite-mode .apple-header, body.tc-lite-mode .apple-solar-pill,
      body.tc-lite-mode .tc-glass-capsule, body.tc-lite-mode .tc-combined-pill, body.tc-lite-mode .tc-clock-pill,
      body.tc-lite-mode .tc-sos-pill, body.tc-lite-mode .tc-ride-bar, body.tc-lite-mode .leaflet-apple-legend,
      body.tc-lite-mode .apple-btn, body.tc-lite-mode .backdrop-blur-md, body.tc-lite-mode .backdrop-blur-sm,
      body.tc-lite-mode header, body.tc-lite-mode [style*="backdrop-filter"] { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
      body.tc-lite-mode .apple-card, body.tc-lite-mode .tc-combined-pill, body.tc-lite-mode .tc-clock-pill, body.tc-lite-mode .tc-roll-pill { box-shadow: 0 1px 6px rgba(0, 0, 0, 0.07) !important; }
      body.tc-lite-mode .flash-ticker-track, body.tc-lite-mode .beacon-ring-outer, body.tc-lite-mode .live-dot,
      body.tc-lite-mode .live-dot-red, body.tc-lite-mode .live-dot-blue, body.tc-lite-mode .tc-sos-dot,
      body.tc-lite-mode .tc-roll-seam, body.tc-lite-mode .tc-silver-shine, body.tc-lite-mode .tc-badge-glow-rgb,
      body.tc-lite-mode .tc-clock-sec, body.tc-lite-mode .tc-about-flag-cloth { animation: none !important; }
      body.tc-lite-mode .tc-silver-shine { background-image: none !important; -webkit-text-fill-color: var(--text-main, #0f172a) !important; color: var(--text-main, #0f172a) !important; }
      body.tc-lite-mode [class*="snow"], body.tc-lite-mode [id*="snow"],
      html.tc-festival-off [class*="snow"], html.tc-festival-off [id*="snow"],
      html.tc-festival-off [class*="festival"], html.tc-festival-off [id*="festival"] { display: none !important; animation: none !important; }
      body.tc-lite-mode #news-feed-container > div, body.tc-lite-mode #job-listings-container > div,
      body.tc-lite-mode #wanted-directory-container > div, body.tc-lite-mode #press-feed-container > div { content-visibility: auto; contain-intrinsic-size: 120px; }

      .tc-home-card-hidden { display: none !important; }
      .tc-lite-gear-dot { position: absolute; top: 0; right: 0; width: 8px; height: 8px; border-radius: 9999px; background: #10b981; border: 1.5px solid #ffffff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35); pointer-events: none; z-index: 10; }
      html.dark .tc-lite-gear-dot { border-color: #1c1c1e; }
      .tc-lite-gear-dot.is-auto { background: #0071e3; }

      @keyframes tcSettingsModalIn { 0% { opacity: 0; transform: translate3d(0, 8px, 0) scale(0.98); } 100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); } }
      #notification-prefs-modal:not(.hidden) .apple-card { animation: tcSettingsModalIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) both; }

      /* Keep all switches inside Settings snappy (60FPS) and 100% clickable */
      #notification-prefs-modal .apple-switch { position: relative; cursor: pointer; touch-action: manipulation; user-select: none; -webkit-tap-highlight-color: transparent; contain: layout style; }
      #notification-prefs-modal .apple-switch input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; margin: 0; cursor: pointer; z-index: 3; }
      #notification-prefs-modal .apple-slider { transition: background-color 0.16s ease !important; pointer-events: none; }
      #notification-prefs-modal .apple-slider::before { transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1) !important; will-change: transform; }

      .tc-settings-seg { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; padding: 4px; border-radius: 14px; background: var(--bg-sub); border: 1px solid var(--border-color); margin-bottom: 10px; }
      .tc-settings-seg-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 6.5px 4px; border-radius: 10px; font-size: 11px; font-weight: 700; color: var(--text-sub); background: transparent; border: none; cursor: pointer; white-space: nowrap; transition: background-color 0.18s ease, color 0.18s ease, transform 0.12s ease; }
      .tc-settings-seg-btn:active { transform: scale(0.97); }
      .tc-settings-seg-btn.active { background: #0071e3; color: #ffffff; box-shadow: 0 2px 8px rgba(0, 113, 227, 0.28); }
      .tc-about-tab-dot { width: 6px; height: 6px; border-radius: 9999px; background: #f59e0b; box-shadow: 0 0 6px rgba(245, 158, 11, 0.8); flex-shrink: 0; }
      .tc-settings-seg-btn.active .tc-about-tab-dot { background: #fde047; }

      #tc-settings-viewport { width: 100%; overflow: hidden; touch-action: pan-y; transition: height 0.2s cubic-bezier(0.22, 1, 0.36, 1); }
      #tc-settings-track { display: flex; align-items: flex-start; width: 400%; transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
      .tc-stab-slide { width: 25%; flex: 0 0 25%; box-sizing: border-box; max-height: 58vh; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; scrollbar-width: thin; padding: 0 2px; }
      .tc-stab-slide::-webkit-scrollbar { width: 4px; }
      .tc-stab-slide::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.45); border-radius: 999px; }

      .tc-set-card { background-color: var(--bg-sub); border: 1px solid var(--border-color); border-radius: 16px; padding: 2px 12px; }
      .tc-set-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 0; flex-wrap: nowrap; border-top: 1px solid rgba(148, 163, 184, 0.16); }
      .tc-set-row:first-child { border-top: none; }
      .tc-set-left { display: flex; align-items: center; gap: 9px; min-width: 0; flex: 1 1 auto; }
      .tc-set-ico { width: 28px; height: 28px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #ffffff; flex-shrink: 0; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12); }
      .tc-set-txt { min-width: 0; flex: 1; }
      .tc-set-title { font-size: 12px; font-weight: 700; line-height: 1.25; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .tc-set-sub { font-size: 10px; line-height: 1.25; color: var(--text-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }

      .tc-ads-msg-box { margin: 2px 0 10px; padding: 9px 10px; border-radius: 12px; background: var(--bg-card, rgba(255,255,255,0.72)); border: 1px solid var(--border-color); font-size: 10.5px; line-height: 1.45; color: var(--text-sub); }
      .tc-mini-seg { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 10px; background: var(--bg-card, rgba(255, 255, 255, 0.72)); border: 1px solid var(--border-color); flex-shrink: 0; }
      .tc-mini-seg-btn { padding: 4px 9px; border-radius: 8px; font-size: 10.5px; font-weight: 700; line-height: 1.15; color: var(--text-sub); background: transparent; border: none; cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease, transform 0.1s ease; }
      .tc-mini-seg-btn:active { transform: scale(0.96); }
      .tc-mini-seg-btn.selected { background: #0071e3; color: #ffffff; box-shadow: 0 1px 5px rgba(0, 113, 227, 0.3); }
      .tc-mini-chips { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .tc-mini-chip { padding: 4px 8px; border-radius: 8px; font-size: 10.5px; font-weight: 700; line-height: 1.15; color: var(--text-sub); background: var(--bg-card, rgba(255, 255, 255, 0.72)); border: 1px solid var(--border-color); cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.1s ease; }
      .tc-mini-chip:active { transform: scale(0.96); }
      .tc-mini-chip.selected { background: #0071e3; border-color: #0071e3; color: #ffffff; box-shadow: 0 1px 5px rgba(0, 113, 227, 0.28); }
      .tc-app-action-btn { padding: 5px 10px; border-radius: 9px; font-size: 10.5px; font-weight: 700; line-height: 1.15; background: var(--bg-card, rgba(255, 255, 255, 0.8)); color: var(--text-main); border: 1px solid var(--border-color); display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; flex-shrink: 0; cursor: pointer; text-decoration: none; transition: background-color 0.15s ease, transform 0.1s ease; }
      .tc-app-action-btn:active { transform: scale(0.96); }

      /* About / Built in India, Nation Greetings, Disclaimer & Credit inside Settings */
      .tc-about-hero { display: flex; align-items: center; gap: 10px; padding: 10px 0; }
      .tc-about-flag-cloth { position: relative; display: inline-block; width: 34px; height: 23px; border-radius: 3px; overflow: hidden; border: 0.5px solid rgba(15, 23, 42, 0.18); transform-origin: left center; animation: tcAboutFlagWave 2.6s ease-in-out infinite; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.14)); flex-shrink: 0; }
      html.dark .tc-about-flag-cloth { border-color: rgba(255, 255, 255, 0.2); }
      .tc-about-flag-cloth.tc-flag-festive { border-color: rgba(245, 158, 11, 0.7); filter: drop-shadow(0 0 6px rgba(245, 158, 11, 0.55)); }
      @keyframes tcAboutFlagWave {
        0%, 100% { transform: perspective(120px) rotateY(0deg) skewY(0deg) scaleX(1); }
        25% { transform: perspective(120px) rotateY(-8deg) skewY(2deg) scaleX(0.97); }
        50% { transform: perspective(120px) rotateY(6deg) skewY(-1.6deg) scaleX(0.99); }
        75% { transform: perspective(120px) rotateY(-4deg) skewY(1.2deg) scaleX(0.98); }
      }
      @media (prefers-reduced-motion: reduce) { .tc-about-flag-cloth { animation: none; } }
      .tc-about-banner { margin: 2px 0 8px; padding: 9px 10px; border-radius: 12px; border: 1px solid rgba(245, 158, 11, 0.45); background: rgba(245, 158, 11, 0.11); }
      .tc-about-banner-title { font-size: 11.5px; font-weight: 800; color: #b45309; }
      html.dark .tc-about-banner-title { color: #fbbf24; }
      .tc-about-banner-sub { margin-top: 2px; font-size: 10.5px; line-height: 1.4; color: var(--text-main); }
      .tc-about-box { margin: 8px 0; padding: 9px 10px; border-radius: 12px; background: var(--bg-card, rgba(255, 255, 255, 0.72)); border: 1px solid var(--border-color); }
      .tc-about-box-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 4px; font-size: 10px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
      .tc-about-box-text { font-size: 10.5px; line-height: 1.45; color: var(--text-sub); margin: 0; }
      .tc-about-events { margin: 0; padding: 0; list-style: none; font-size: 10.5px; line-height: 1.45; color: var(--text-main); }
      .tc-about-events li + li { margin-top: 3px; }
      .tc-eco-system-row { flex-wrap: wrap !important; }
      .tc-eco-system-row .tc-set-sub { white-space: normal; overflow: visible; text-overflow: clip; }
      .tc-about-credit-row { flex-wrap: wrap !important; }
      .tc-about-credit-row .tc-set-sub { white-space: normal; overflow: visible; text-overflow: clip; }

      #tc-stab-panel-alerts { display: flex; flex-direction: column; gap: 8px; }
      #tc-stab-panel-alerts .tc-alerts-select-all { margin: 0 !important; padding: 8px 12px !important; border-radius: 14px !important; background-color: var(--bg-sub) !important; border: 1px solid var(--border-color) !important; }
      #tc-stab-panel-alerts .tc-alerts-card { background-color: var(--bg-sub) !important; border: 1px solid var(--border-color) !important; border-radius: 16px !important; padding: 2px 12px !important; margin: 0 !important; }
      #tc-stab-panel-alerts .tc-alerts-card > div { margin: 0 !important; padding: 9px 0 !important; background: transparent !important; border: none !important; border-top: 1px solid rgba(148, 163, 184, 0.16) !important; border-radius: 0 !important; box-shadow: none !important; }
      #tc-stab-panel-alerts .tc-alerts-card > div:first-child { border-top: none !important; }
      #tc-stab-panel-alerts .tc-alerts-card .w-8.h-8 { width: 28px !important; height: 28px !important; border-radius: 9px !important; font-size: 11px !important; }
      #tc-stab-panel-alerts .tc-alerts-card h5, #tc-stab-panel-alerts .tc-alerts-select-all h5 { font-size: 12px !important; line-height: 1.25 !important; }
      #tc-stab-panel-alerts .tc-alerts-card p, #tc-stab-panel-alerts .tc-alerts-select-all p { font-size: 10px !important; line-height: 1.25 !important; }
      #tc-stab-panel-alerts .tc-alerts-card .pt-2, #tc-stab-panel-alerts .tc-alerts-card .mt-2 { margin-top: 6px !important; padding-top: 6px !important; }
      #tc-stab-panel-alerts .tc-alerts-card .flex.flex-wrap { gap: 4px !important; }
      #tc-stab-panel-alerts .tc-alerts-card .choice-pill { padding: 3.5px 8px !important; border-radius: 8px !important; font-size: 10px !important; font-weight: 700 !important; line-height: 1.15 !important; margin: 0 !important; }

      @media (max-width: 420px) {
        .tc-settings-seg { gap: 2px; padding: 3px; }
        .tc-settings-seg-btn { padding: 6px 3px; font-size: 10.2px; gap: 3px; }
        .tc-set-card, #tc-stab-panel-alerts .tc-alerts-card { padding: 2px 10px !important; }
        .tc-set-row, #tc-stab-panel-alerts .tc-alerts-card > div { gap: 7px !important; padding: 8px 0 !important; }
        .tc-set-left { gap: 7px; }
        .tc-set-ico, #tc-stab-panel-alerts .tc-alerts-card .w-8.h-8 { width: 25px !important; height: 25px !important; border-radius: 8px !important; font-size: 10px !important; }
        .tc-set-title, #tc-stab-panel-alerts .tc-alerts-card h5 { font-size: 11.5px !important; }
        .tc-set-sub, #tc-stab-panel-alerts .tc-alerts-card p { font-size: 9.5px !important; }
        .tc-mini-seg-btn { padding: 4px 7px; font-size: 10px; }
        .tc-mini-chips { gap: 3px; }
        .tc-mini-chip, #tc-stab-panel-alerts .tc-alerts-card .choice-pill { padding: 3.5px 6px !important; font-size: 9.5px !important; }
        .tc-app-action-btn { padding: 4px 8px; font-size: 10px; }
      }
    `;
    document.head.appendChild(style);
  }

  function renderAboutTabContent() {
    const panel = document.getElementById('tc-stab-panel-about');
    const dot = document.getElementById('tc-about-tab-dot');
    const todayEvents = getTodayEvents();
    if (dot) dot.classList.toggle('hidden', todayEvents.length === 0);
    if (!panel) return;

    const visitorCountry = detectVisitorCountry();
    const visitorMatch = visitorCountry
      ? todayEvents.find((ev) => ev.country.toLowerCase().includes(visitorCountry.toLowerCase()))
      : null;

    const dateLabel = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const bannerHtml = visitorMatch
      ? `
        <div class="tc-about-banner">
          <div class="tc-about-banner-title">Warm Wishes on ${escHtml(visitorMatch.country)}'s ${escHtml(visitorMatch.event)}!</div>
          <div class="tc-about-banner-sub">T&amp;C News Hub wishes peace, safety, and prosperity to everyone celebrating today (${escHtml(dateLabel)}).</div>
        </div>
      `
      : '';

    const worldHtml = todayEvents.length > 0
      ? `
        <ul class="tc-about-events">
          ${todayEvents.map((ev) => `<li>&bull; Respectful greetings to <strong>${escHtml(ev.country)}</strong> on <strong>${escHtml(ev.event)}</strong>.</li>`).join('')}
        </ul>
      `
      : `
        <p class="tc-about-box-text">
          Every country's National &amp; Independence Day is automatically recognized and respected here on its calendar day${visitorCountry ? ` (Detected region: <strong>${escHtml(visitorCountry)}</strong>)` : ''}.
        </p>
      `;

    panel.innerHTML = `
      <div class="tc-set-card">
        <div class="tc-about-hero">
          ${getAboutFlagHtml(todayEvents.length > 0)}
          <div class="tc-set-txt">
            <div class="tc-set-title">Built &amp; Developed in India</div>
            <div class="tc-set-sub">With Equal Respect for Every Nation</div>
          </div>
        </div>

        ${bannerHtml}

        <p class="tc-about-box-text" style="color: var(--text-main);">
          <strong>T&amp;C News Hub</strong> is an independent, lightweight, public news, bulletin, job, and safety-awareness hub—built by an Indian developer with deep respect for all nations, cultures, and global communities.
        </p>

        <div class="tc-about-box">
          <div class="tc-about-box-head text-emerald-600 dark:text-emerald-400">
            <span><i class="fa-solid fa-earth-asia mr-1"></i> Today Around the World</span>
            <span class="font-bold opacity-85" style="text-transform:none;letter-spacing:normal;">${escHtml(dateLabel)}</span>
          </div>
          ${worldHtml}
        </div>

        <div class="tc-about-box">
          <div class="tc-about-box-head text-indigo-600 dark:text-indigo-400">
            <span><i class="fa-solid fa-newspaper mr-1"></i> Content &amp; Privacy Notice</span>
          </div>
          <p class="tc-about-box-text">
            News headlines, bulletins, and source feeds are aggregated from publicly available sources strictly for public awareness, with full credit to their respective publishers. The (ICE) emergency contacts stay stored locally on your device, for more information please check privacy policy.
          </p>
        </div>

        <div class="tc-about-box">
          <div class="tc-about-box-head text-blue-600 dark:text-blue-400">
            <span><i class="fa-solid fa-shield-halved mr-1"></i> Security &amp; Sovereignty Commitment</span>
          </div>
          <p class="tc-about-box-text">
            We prioritize public safety, cybersecurity, and lawful compliance. Upon verified official security advisories or lawful directives regarding national or international security from India or any respected country's authorities, we remain open to promptly restricting or suspending affected feeds or services.
          </p>
        </div>



       <div class="tc-set-row tc-eco-system-row">
          <div class="tc-set-left">
            <div class="tc-set-ico bg-slate-700"><i class="fa-solid fa-circle-info"></i></div>
            <div class="tc-set-txt">
              <div class="tc-set-title">T&amp;C &bull; Eco System</div>
            </div>
          </div>
          <div class="tc-mini-chips">
            <a href="https://tastyandcomfort.github.io/T-C-Space-Hub/" class="tc-app-action-btn">Space</a>
            <a href="https://tastyandcomfort.github.io/T-C/" class="tc-app-action-btn">Cafe</a>
            <a href="https://tastyandcomfort.github.io/Farmer/" class="tc-app-action-btn">Farmer</a>
            <a href="https://carehospitalsportal.github.io/Care-portal/" class="tc-app-action-btn">Life Line</a>
          </div>


        
        
        <div class="tc-set-row tc-about-credit-row">
          <div class="tc-set-left">
            <div class="tc-set-ico bg-slate-700"><i class="fa-solid fa-circle-info"></i></div>
            <div class="tc-set-txt">
              <div class="tc-set-title">T&amp;C News Hub &bull; V1.9</div>
              <div class="tc-set-sub">Built by <strong>Murali Manohar</strong> &bull; New Modern Mission</div>
            </div>
          </div>
          <div class="tc-mini-chips">
            <a href="./privacy.html" class="tc-app-action-btn">Privacy</a>
            <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Feedback%20%2F%20Official%20Notice" class="tc-app-action-btn text-blue-500">Contact</a>
          </div>
        </div>
      </div>
    `;
  }

  function getSmartLiteMode() {
    let saved = null;
    try { saved = localStorage.getItem(PREF_MODE_KEY); } catch {}
    if (saved === 'auto' || saved === 'on' || saved === 'off') return saved;
    try {
      localStorage.setItem(PREF_MODE_KEY, 'auto');
      localStorage.removeItem(PREF_LITE_LEGACY);
      localStorage.removeItem(PREF_AUTO_LEGACY);
    } catch {}
    return 'auto';
  }
  function isManualLiteOn() { return getSmartLiteMode() === 'on'; }
  function isAutoLiteActive() { return getSmartLiteMode() === 'auto' && Boolean(autoLiteReason); }
  function isLiteModeOn() { return isManualLiteOn() || isAutoLiteActive(); }
  function isFestivalOn() { try { return localStorage.getItem(PREF_FESTIVAL_KEY) !== 'false'; } catch { return true; } }
  function isSepiaOn() { try { return localStorage.getItem(PREF_SEPIA_KEY) === 'true'; } catch { return false; } }
  function getTextSizePref() { try { return localStorage.getItem(PREF_TEXT_KEY) === 'large' ? 'large' : 'normal'; } catch { return 'normal'; } }
  function getHomeCardsPref() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PREF_HOME_CARDS_KEY) || '{}');
      return { world: parsed.world !== false, bulletins: parsed.bulletins !== false, wanted: parsed.wanted !== false };
    } catch { return { world: true, bulletins: true, wanted: true }; }
  }

  function evaluateAutoLiteConditions(forceApply = false) {
    let reason = '';
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const body = document.body;
    const lblText = (document.getElementById('net-speed-label')?.textContent || '').trim().toLowerCase();
    const isFastSpeed = body.classList.contains('net-fast') || lblText === 'speed';
    const isNormal = body.classList.contains('net-normal') || /^norm/.test(lblText);
    const isSlow = body.classList.contains('net-slow') || /slow/.test(lblText);
    const isOffline = !navigator.onLine || body.classList.contains('net-offline') || /offli/.test(lblText);

    if (batteryRef && !batteryRef.charging && batteryRef.level <= 0.20) reason = `Battery ${Math.round(batteryRef.level * 100)}%`;
    else if (isOffline) reason = 'Offline';
    else if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '3g' || isSlow) reason = 'Slow';
    else if (isNormal && !isFastSpeed) reason = 'Normal';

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
    if (conn && typeof conn.addEventListener === 'function') conn.addEventListener('change', () => evaluateAutoLiteConditions());
    window.addEventListener('online', () => evaluateAutoLiteConditions());
    window.addEventListener('offline', () => evaluateAutoLiteConditions());

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => evaluateAutoLiteConditions()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      const speedLabel = document.getElementById('net-speed-label');
      if (speedLabel) new MutationObserver(() => evaluateAutoLiteConditions()).observe(speedLabel, { childList: true, characterData: true, subtree: true });
    }
    setInterval(() => { if (document.visibilityState === 'visible') evaluateAutoLiteConditions(); }, 4000);
  }

  function applyHomeCardsVisibility() {
    const prefs = getHomeCardsPref();
    const worldCard = document.getElementById('pinned-world-news')?.closest('.apple-card');
    const bulletinsCard = document.getElementById('bulletin-home-section');
    const wantedCard = document.getElementById('wanted-home-strip')?.closest('.apple-card');
    if (worldCard) worldCard.classList.toggle('tc-home-card-hidden', !prefs.world);
    if (bulletinsCard) bulletinsCard.classList.toggle('tc-home-card-hidden', !prefs.bulletins);
    if (wantedCard) wantedCard.classList.toggle('tc-home-card-hidden', !prefs.wanted);
    ['world', 'bulletins', 'wanted'].forEach((k) => document.getElementById(`tc-set-home-${k}`)?.classList.toggle('selected', prefs[k]));
  }

  function applyFestivalToggle() {
    const enabled = isFestivalOn() && !isManualLiteOn();
    if (lastAppliedFestival === enabled) return;
    lastAppliedFestival = enabled;
    document.documentElement.classList.toggle('tc-festival-off', !enabled);
    const targetMedia = enabled ? 'all' : 'not all';
    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      if (/festival\.css|christmas\.css/i.test(link.getAttribute('href') || '')) {
        if (!link.dataset.tcFestBound) {
          link.dataset.tcFestBound = '1';
          link.addEventListener('load', () => { lastAppliedFestival = null; applyFestivalToggle(); });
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
    const targetChecked = !manualLite && isFestivalOn();
    if (festBox) {
      festBox.disabled = manualLite;
      if (festBox.checked !== targetChecked) festBox.checked = targetChecked;
    }
    if (festRow) festRow.style.opacity = manualLite ? '0.6' : '1';
    if (festDesc) festDesc.textContent = manualLite ? 'Disabled in Always On' : 'Seasonal header decor';
  }

  function syncSmartLiteModeUI() {
    const mode = getSmartLiteMode(), autoActive = isAutoLiteActive();
    ['auto', 'on', 'off'].forEach((m) => document.getElementById(`tc-set-smartlite-${m}`)?.classList.toggle('selected', mode === m));
    const desc = document.getElementById('tc-set-autolite-desc');
    if (desc) {
      if (mode === 'on') { desc.textContent = 'Always ON • 60FPS mode'; desc.style.color = '#10b981'; }
      else if (mode === 'off') { desc.textContent = 'OFF • Full blur & animations'; desc.style.color = 'var(--text-sub)'; }
      else if (autoActive) { desc.textContent = `Active (${autoLiteReason})`; desc.style.color = '#0071e3'; }
      else { desc.textContent = 'Auto armed • Speed OK'; desc.style.color = 'var(--text-sub)'; }
    }
  }

  function updateLiteIndicators() {
    const manualLite = isManualLiteOn(), autoActive = isAutoLiteActive(), lite = manualLite || autoActive;
    const key = `${manualLite}|${autoActive}|${autoLiteReason}`;
    if (key === lastIndicatorKey) return;
    lastIndicatorKey = key;

    const gearBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (gearBtn) {
      gearBtn.style.position = 'relative'; gearBtn.style.overflow = 'visible';
      const icon = gearBtn.querySelector('i');
      if (icon) icon.className = `fa-solid fa-gear text-xs ${manualLite ? 'text-emerald-500' : 'text-blue-500'}`;
      gearBtn.title = manualLite ? 'Settings (Smart Lite: Always On)' : (autoActive ? `Settings (Smart Auto-Lite ACTIVE • ${autoLiteReason})` : 'Settings & Preferences');
      let dot = gearBtn.querySelector('.tc-lite-gear-dot');
      if (lite) {
        if (!dot) { dot = document.createElement('span'); gearBtn.appendChild(dot); }
        dot.className = `tc-lite-gear-dot ${autoActive ? 'is-auto' : ''}`;
      } else if (dot) dot.remove();
    }

    const modalPill = document.getElementById('tc-settings-lite-pill');
    if (modalPill) {
      modalPill.classList.toggle('hidden', !lite);
      if (autoActive) { modalPill.className = 'ml-1.5 px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/30 text-[9.5px] font-black align-middle'; modalPill.textContent = `⚡ Auto (${autoLiteReason})`; }
      else { modalPill.className = `${lite ? '' : 'hidden '}ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[9.5px] font-black align-middle`; modalPill.textContent = '⚡ Lite ON'; }
    }
    const statusBadge = document.getElementById('tc-set-lite-status-chip');
    if (statusBadge) {
      statusBadge.classList.toggle('hidden', !lite);
      if (autoActive) { statusBadge.className = 'px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-blue-500/15 text-blue-500 border border-blue-500/30'; statusBadge.textContent = '⚡ Auto'; }
      else { statusBadge.className = `${lite ? '' : 'hidden '}px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30`; statusBadge.textContent = '⚡ Lite'; }
    }
  }

  function syncThemePillsUI() {
    const isDark = document.documentElement.classList.contains('dark');
    document.getElementById('tc-set-theme-light')?.classList.toggle('selected', !isDark);
    document.getElementById('tc-set-theme-dark')?.classList.toggle('selected', isDark);
  }

  function syncTextSizeUI() {
    const large = getTextSizePref() === 'large';
    document.getElementById('tc-set-txt-normal')?.classList.toggle('selected', !large);
    document.getElementById('tc-set-txt-large')?.classList.toggle('selected', large);
  }

  function refreshAdsConsentUI() {
    const allowed = window.tcAreAdsAllowed();
    const toggle = document.getElementById('tc-set-ads-toggle');
    const status = document.getElementById('tc-set-ads-status');
    if (toggle && toggle.checked !== allowed) toggle.checked = allowed;
    if (status) {
      if (allowed) {
        status.textContent = 'Active — Thank you for supporting us!';
        status.style.color = '#10b981';
      } else {
        const rem = window.tcFormatAdsPauseRemaining();
        status.textContent = `Paused for ${rem} — turn ON anytime`;
        status.style.color = '#f59e0b';
      }
    }
  }

  /* Set time for ad pause
  12 hours: 12 * 60 * 60 * 1000
  6 hours: 6 * 60 * 60 * 1000
  48 hours (2 days): 48 * 60 * 60 * 1000
  30 minutes: 30 * 60 * 1000 */
  
  window.tcToggleSupportAds = function (enabled) {
    const allow = Boolean(enabled);
    if (allow) {
      
      memoryAdsPauseUntil = 0;
      try { localStorage.removeItem(ADS_PAUSED_UNTIL_KEY); } catch {}
    } else {
      memoryAdsPauseUntil = Date.now() + 24 * 60 * 60 * 1000;
      try { localStorage.setItem(ADS_PAUSED_UNTIL_KEY, String(memoryAdsPauseUntil)); } catch {}
    }

    refreshAdsConsentUI();



    
    /* Defer toast + external ad scripts slightly so the switch knob glides at 60FPS */
    clearTimeout(adsDispatchTimer);
    adsDispatchTimer = setTimeout(() => {
      try {
        if (typeof window.tcDynamicPillNotify === 'function') {
          if (allow) {
            window.tcDynamicPillNotify({
              iconClass: 'fa-solid fa-heart text-emerald-500',
              text: 'Support Ads ON — Thank you for supporting T&C!',
              durationMs: 8000
            });
          } else {
            window.tcDynamicPillNotify({
              iconClass: 'fa-solid fa-pause-circle text-amber-500',
              text: `Paused for ${window.tcFormatAdsPauseRemaining()} — turn ON anytime`,
              durationMs: 14000,
              onTap: () => window.tcOpenAdsSetting()
            });
          }
        }
      } catch {}
      try {
        window.dispatchEvent(new CustomEvent('tc-ads-consent-changed', { detail: { allowed: allow } }));
      } catch {}
      requestAnimationFrame(() => syncViewportHeight(true));
    }, 160);
  };

  window.tcOpenAdsSetting = function () {
    activeSettingsTab = 'display';
    if (typeof window.openNotificationPreferences === 'function') window.openNotificationPreferences();
    scheduleOpenSync('display', () => {
      setTimeout(() => {
        document.getElementById('tc-set-ads-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 90);
    });
  };

  window.tcOpenAboutSettings = function () {
    activeSettingsTab = 'about';
    if (typeof window.openNotificationPreferences === 'function') window.openNotificationPreferences();
    scheduleOpenSync('about');
  };
  window.openIndiaOriginModal = window.tcOpenAboutSettings;
  window.openIndiaFlagModal = window.tcOpenAboutSettings;

  function syncViewportHeight(instant = false) {
    const modal = document.getElementById('notification-prefs-modal');
    if (modal && modal.classList.contains('hidden')) return;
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

  /* Run heavy page-wide class/DOM updates after the 160ms switch slide finishes */
  function deferDisplayWork(fn) {
    clearTimeout(heavyDisplayTimer);
    heavyDisplayTimer = setTimeout(() => {
      requestAnimationFrame(() => {
        fn();
        syncViewportHeight(true);
      });
    }, 150);
  }

  function applyDisplayPrefs() {
    const lite = isLiteModeOn();
    if (document.body.classList.contains('tc-lite-mode') !== lite) document.body.classList.toggle('tc-lite-mode', lite);
    const large = getTextSizePref() === 'large';
    if (document.documentElement.classList.contains('tc-text-large') !== large) document.documentElement.classList.toggle('tc-text-large', large);
    const sepia = isSepiaOn();
    if (document.documentElement.classList.contains('tc-sepia-mode') !== sepia) document.documentElement.classList.toggle('tc-sepia-mode', sepia);
    applyFestivalToggle(); syncFestivalToggleUI(); syncSmartLiteModeUI(); updateLiteIndicators();
    syncThemePillsUI(); syncTextSizeUI(); applyHomeCardsVisibility(); refreshAppStatusBadges(); refreshAdsConsentUI();
  }

  window.tcSwitchSettingsTab = function (tab, instant = false) {
    if (!TAB_ORDER.includes(tab)) tab = 'display';
    activeSettingsTab = tab;
    const idx = TAB_ORDER.indexOf(tab);
    document.querySelectorAll('#tc-settings-tabs .tc-settings-seg-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.stab === activeSettingsTab));
    const track = document.getElementById('tc-settings-track');
    if (track) {
      track.style.transition = instant ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      track.style.transform = `translate3d(-${(idx * 100) / TAB_ORDER.length}%, 0, 0)`;
      if (instant) { void track.offsetWidth; track.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)'; }
    }
    document.getElementById('tc-settings-save-wrap')?.classList.toggle('hidden', activeSettingsTab !== 'alerts');
    document.getElementById('tc-settings-done-wrap')?.classList.toggle('hidden', activeSettingsTab === 'alerts');
    if (activeSettingsTab === 'display') { syncThemePillsUI(); syncTextSizeUI(); syncFestivalToggleUI(); syncSmartLiteModeUI(); applyHomeCardsVisibility(); refreshAdsConsentUI(); }
    if (activeSettingsTab === 'app') refreshAppStatusBadges();
    if (activeSettingsTab === 'about') renderAboutTabContent();
    requestAnimationFrame(() => syncViewportHeight(instant));
  };

  function setupSettingsSwipePager() {
    const vp = document.getElementById('tc-settings-viewport'), track = document.getElementById('tc-settings-track');
    if (!vp || !track || vp.dataset.tcSwipeReady === '1') return;
    vp.dataset.tcSwipeReady = '1';
    let dragging = false, lockedAxis = '', startX = 0, startY = 0, startTime = 0, lastDx = 0, vpW = 1, startIdx = 1;
    vp.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { dragging = false; return; }
      dragging = true; lockedAxis = ''; startX = e.touches[0].clientX; startY = e.touches[0].clientY;
      startTime = Date.now(); lastDx = 0; vpW = Math.max(1, vp.clientWidth); startIdx = Math.max(0, TAB_ORDER.indexOf(activeSettingsTab));
    }, { passive: true });
    vp.addEventListener('touchmove', (e) => {
      if (!dragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY;
      if (!lockedAxis) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y'; }
      if (lockedAxis === 'y') { dragging = false; return; }
      e.preventDefault(); lastDx = dx;
      let effectiveDx = dx;
      if ((startIdx === 0 && dx > 0) || (startIdx === TAB_ORDER.length - 1 && dx < 0)) effectiveDx = dx * 0.25;
      track.style.transition = 'none';
      track.style.transform = `translate3d(${-startIdx * vpW + effectiveDx}px, 0, 0)`;
    }, { passive: false });
    const finishSwipe = () => {
      if (!dragging) return; dragging = false; if (lockedAxis !== 'x') return;
      const velocity = Math.abs(lastDx) / Math.max(1, Date.now() - startTime);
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

  window.tcSetSmartLiteMode = function (mode) {
    if (!['auto', 'on', 'off'].includes(mode)) mode = 'auto';
    try {
      localStorage.setItem(PREF_MODE_KEY, mode);
      localStorage.removeItem(PREF_LITE_LEGACY);
      localStorage.removeItem(PREF_AUTO_LEGACY);
    } catch {}
    ['auto', 'on', 'off'].forEach((m) => document.getElementById(`tc-set-smartlite-${m}`)?.classList.toggle('selected', mode === m));
    syncFestivalToggleUI();
    deferDisplayWork(() => evaluateAutoLiteConditions(true));
  };

  window.tcToggleSepiaMode = function (checked) {
    try { localStorage.setItem(PREF_SEPIA_KEY, checked ? 'true' : 'false'); } catch {}
    deferDisplayWork(() => {
      document.documentElement.classList.toggle('tc-sepia-mode', Boolean(checked));
    });
  };

  window.tcToggleHomeCard = function (cardKey) {
    const prefs = getHomeCardsPref();
    prefs[cardKey] = !prefs[cardKey];
    try { localStorage.setItem(PREF_HOME_CARDS_KEY, JSON.stringify(prefs)); } catch {}
    document.getElementById(`tc-set-home-${cardKey}`)?.classList.toggle('selected', prefs[cardKey]);
    deferDisplayWork(applyHomeCardsVisibility);
  };

  window.tcToggleFestivalMode = function (checked) {
    if (isManualLiteOn()) { syncFestivalToggleUI(); return; }
    try { localStorage.setItem(PREF_FESTIVAL_KEY, checked ? 'true' : 'false'); } catch {}
    lastAppliedFestival = null;
    deferDisplayWork(applyFestivalToggle);
  };

  window.tcSetAppTheme = function (mode) {
    document.getElementById('tc-set-theme-light')?.classList.toggle('selected', mode !== 'dark');
    document.getElementById('tc-set-theme-dark')?.classList.toggle('selected', mode === 'dark');
    deferDisplayWork(() => {
      const isDark = document.documentElement.classList.contains('dark');
      if ((mode === 'dark') !== isDark) {
        if (typeof window.toggleAppleTheme === 'function') window.toggleAppleTheme();
        else document.documentElement.classList.toggle('dark', mode === 'dark');
      }
      syncThemePillsUI();
    });
  };

  window.tcSetTextSize = function (size) {
    const isLarge = size === 'large';
    try { localStorage.setItem(PREF_TEXT_KEY, isLarge ? 'large' : 'normal'); } catch {}
    syncTextSizeUI();
    deferDisplayWork(() => {
      document.documentElement.classList.toggle('tc-text-large', isLarge);
    });
  };

  window.tcCheckAppUpdate = async function (btnEl) {
    const statusEl = document.getElementById('tc-set-app-msg'), oldHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Checking...</span>'; }
    try {
      if ('serviceWorker' in navigator) { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); }
      const res = await fetch(`/news/index.html?vcheck=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      if (statusEl) statusEl.textContent = res.ok ? `Up to date (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : 'Could not verify update';
      if (btnEl) { btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-500"></i><span>Up to date</span>'; setTimeout(() => { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }, 2000); }
    } catch {
      if (statusEl) statusEl.textContent = 'Offline — connect to check';
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }
    }
  };
  window.tcClearAppCacheSafe = async function (btnEl) {
    const statusEl = document.getElementById('tc-set-cache-msg');
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Clearing...</span>'; }
    try {
      if ('caches' in window) { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); }
      sessionStorage.clear();
      if (statusEl) statusEl.textContent = 'Cache cleared • Reloading...';
      setTimeout(() => window.location.reload(), 650);
    } catch {
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '<i class="fa-solid fa-broom text-amber-500"></i><span>Clear Cache</span>'; }
    }
  };

  function refreshAppStatusBadges() {
    const modeEl = document.getElementById('tc-set-mode-badge'), netEl = document.getElementById('tc-set-net-badge'), iceEl = document.getElementById('tc-set-ice-badge');
    if (modeEl) modeEl.textContent = (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) ? 'PWA App' : 'Web';
    if (netEl) { const cls = document.body.className; netEl.textContent = !navigator.onLine || cls.includes('net-offline') ? 'Offline' : (cls.includes('net-slow') ? 'Slow' : (cls.includes('net-fast') ? 'Speed' : 'Norm')); }
    if (iceEl) {
      let count = 0;
      try { const raw = JSON.parse(localStorage.getItem('tc_ice_contacts_v1') || 'null'); if (raw && Array.isArray(raw.contacts)) count = raw.contacts.length; else if (raw && raw.phone) count = 1; } catch {}
      iceEl.textContent = `${count}/3 ICE`;
    }
    updateLiteIndicators();
  }

  function syncSettingsBeforeOpen(tabOverride) {
    const targetTab = TAB_ORDER.includes(tabOverride) ? tabOverride : (activeSettingsTab || 'display');
    const sepiaBox = document.getElementById('tc-set-sepia-toggle');
    const sepiaOn = isSepiaOn();
    if (sepiaBox && sepiaBox.checked !== sepiaOn) sepiaBox.checked = sepiaOn;
    syncSmartLiteModeUI();
    syncFestivalToggleUI();
    syncTextSizeUI();
    syncThemePillsUI();
    applyHomeCardsVisibility();
    refreshAdsConsentUI();
    renderAboutTabContent();
    window.tcSwitchSettingsTab(targetTab, true);
  }

  function scheduleOpenSync(tabOverride, afterFn) {
    if (openSyncQueued) return;
    openSyncQueued = true;
    requestAnimationFrame(() => {
      openSyncQueued = false;
      syncSettingsBeforeOpen(tabOverride);
      if (typeof afterFn === 'function') afterFn();
    });
  }

  function bindSettingsControlListeners() {
    const sepiaToggle = document.getElementById('tc-set-sepia-toggle');
    if (sepiaToggle && !sepiaToggle.dataset.tcBound) {
      sepiaToggle.dataset.tcBound = '1';
      sepiaToggle.addEventListener('change', (e) => window.tcToggleSepiaMode(e.target.checked));
    }

    const festToggle = document.getElementById('tc-set-fest-toggle');
    if (festToggle && !festToggle.dataset.tcBound) {
      festToggle.dataset.tcBound = '1';
      festToggle.addEventListener('change', (e) => window.tcToggleFestivalMode(e.target.checked));
    }

    const adsToggle = document.getElementById('tc-set-ads-toggle');
    if (adsToggle && !adsToggle.dataset.tcBound) {
      adsToggle.dataset.tcBound = '1';
      adsToggle.addEventListener('change', (e) => window.tcToggleSupportAds(e.target.checked));
    }
  }

  function upgradeBellToSettings() {
    const bellBtn = document.querySelector('button[onclick*="openNotificationPreferences"]');
    if (bellBtn && !bellBtn.dataset.tcSettingsReady) {
      bellBtn.dataset.tcSettingsReady = '1';
      bellBtn.addEventListener('click', () => {
        activeSettingsTab = 'display';
        scheduleOpenSync('display');
      });
    }
    const modal = document.getElementById('notification-prefs-modal');
    if (!modal || modal.dataset.tcUnifiedSettings) return;
    modal.dataset.tcUnifiedSettings = '1';

    const card = modal.querySelector('.apple-card'), headerRow = card?.firstElementChild, headerTitle = modal.querySelector('h3');
    const headerSub = headerTitle?.nextElementSibling, headerIconWrap = modal.querySelector('.w-8.h-8');
    if (headerTitle) headerTitle.innerHTML = `Settings <span id="tc-settings-lite-pill" class="hidden ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[9.5px] font-black align-middle">⚡ Lite ON</span>`;
    if (headerSub) headerSub.textContent = '• Alerts | Display | App | About';
    if (headerIconWrap) { headerIconWrap.className = 'w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-sm font-bold shadow-sm'; headerIconWrap.innerHTML = '<i class="fa-solid fa-gear"></i>'; }

    const saveBtn = document.getElementById('btn-save-prefs'), saveWrap = saveBtn?.parentElement;
    if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-check text-xs"></i> Save Alert Settings';
    if (saveWrap) saveWrap.id = 'tc-settings-save-wrap';

    const selectAllBox = document.getElementById('pref-select-all')?.closest('.p-3'), scrollBody = modal.querySelector('.space-y-2\\.5');
    if (!card || !headerRow || !scrollBody) return;
    scrollBody.classList.remove('max-h-[58vh]', 'overflow-y-auto', 'pr-1');
    headerRow.classList.remove('mb-4'); headerRow.classList.add('mb-3');
    headerRow.insertAdjacentHTML('afterend', `
      <div id="tc-settings-tabs" class="tc-settings-seg">
        <button type="button" data-stab="alerts" onclick="tcSwitchSettingsTab('alerts')" class="tc-settings-seg-btn"><i class="fa-solid fa-bell text-amber-500"></i><span>Alerts</span></button>
        <button type="button" data-stab="display" onclick="tcSwitchSettingsTab('display')" class="tc-settings-seg-btn active"><i class="fa-solid fa-sliders"></i><span>Display</span></button>
        <button type="button" data-stab="app" onclick="tcSwitchSettingsTab('app')" class="tc-settings-seg-btn"><i class="fa-solid fa-mobile-screen-button"></i><span>App</span></button>
        <button type="button" data-stab="about" onclick="tcSwitchSettingsTab('about')" class="tc-settings-seg-btn"><i class="fa-solid fa-circle-info"></i><span>About</span><span id="tc-about-tab-dot" class="tc-about-tab-dot hidden"></span></button>
      </div>
    `);

    const viewport = document.createElement('div'); viewport.id = 'tc-settings-viewport';
    const track = document.createElement('div'); track.id = 'tc-settings-track';
    const alertsSlide = document.createElement('div'); alertsSlide.id = 'tc-stab-panel-alerts'; alertsSlide.className = 'tc-stab-slide';
    scrollBody.parentNode.insertBefore(viewport, selectAllBox || scrollBody);
    viewport.appendChild(track); track.appendChild(alertsSlide);
    if (selectAllBox) { selectAllBox.classList.add('tc-alerts-select-all'); alertsSlide.appendChild(selectAllBox); }
    scrollBody.classList.add('tc-alerts-card'); alertsSlide.appendChild(scrollBody);

    track.insertAdjacentHTML('beforeend', `
      <div id="tc-stab-panel-display" class="tc-stab-slide">
        <div class="tc-set-card">
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-blue-600"><i class="fa-solid fa-bolt"></i></div><div class="tc-set-txt"><div class="tc-set-title">Smart Lite</div><div id="tc-set-autolite-desc" class="tc-set-sub">Auto armed</div></div></div>
            <div class="tc-mini-seg" role="group" aria-label="Smart Lite Mode">
              <button type="button" id="tc-set-smartlite-auto" onclick="tcSetSmartLiteMode('auto')" class="tc-mini-seg-btn selected">Auto</button>
              <button type="button" id="tc-set-smartlite-on" onclick="tcSetSmartLiteMode('on')" class="tc-mini-seg-btn">On</button>
              <button type="button" id="tc-set-smartlite-off" onclick="tcSetSmartLiteMode('off')" class="tc-mini-seg-btn">Off</button>
            </div>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-amber-600"><i class="fa-solid fa-book-open-reader"></i></div><div class="tc-set-txt"><div class="tc-set-title">Warm Sepia</div><div class="tc-set-sub">Gentle paper tone</div></div></div>
            <label class="apple-switch flex-shrink-0"><input type="checkbox" id="tc-set-sepia-toggle"><span class="apple-slider"></span></label>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-slate-700"><i class="fa-solid fa-circle-half-stroke"></i></div><div class="tc-set-txt"><div class="tc-set-title">Appearance</div><div class="tc-set-sub">Light or Dark mode</div></div></div>
            <div class="tc-mini-seg" role="group" aria-label="Theme Appearance">
              <button type="button" id="tc-set-theme-light" onclick="tcSetAppTheme('light')" class="tc-mini-seg-btn">Light</button>
              <button type="button" id="tc-set-theme-dark" onclick="tcSetAppTheme('dark')" class="tc-mini-seg-btn">Dark</button>
            </div>
          </div>
          <div id="tc-set-fest-row" class="tc-set-row transition-opacity">
            <div class="tc-set-left"><div class="tc-set-ico bg-rose-500"><i class="fa-solid fa-snowflake"></i></div><div class="tc-set-txt"><div class="tc-set-title">Festival Theme</div><div id="tc-set-fest-desc" class="tc-set-sub">Seasonal header decor</div></div></div>
            <label class="apple-switch flex-shrink-0"><input type="checkbox" id="tc-set-fest-toggle" checked><span class="apple-slider"></span></label>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-indigo-600"><i class="fa-solid fa-text-height"></i></div><div class="tc-set-txt"><div class="tc-set-title">Text Size</div><div class="tc-set-sub">Enlarge reading text</div></div></div>
            <div class="tc-mini-seg" role="group" aria-label="Reading Text Size">
              <button type="button" id="tc-set-txt-normal" onclick="tcSetTextSize('normal')" class="tc-mini-seg-btn selected">Normal</button>
              <button type="button" id="tc-set-txt-large" onclick="tcSetTextSize('large')" class="tc-mini-seg-btn">A+</button>
            </div>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-emerald-600"><i class="fa-solid fa-layer-group"></i></div><div class="tc-set-txt"><div class="tc-set-title">Home Cards</div><div class="tc-set-sub">Show / hide</div></div></div>
            <div class="tc-mini-chips" role="group" aria-label="Customize Home Cards">
              <button type="button" id="tc-set-home-world" onclick="tcToggleHomeCard('world')" class="tc-mini-chip selected">Highlights</button>
              <button type="button" id="tc-set-home-bulletins" onclick="tcToggleHomeCard('bulletins')" class="tc-mini-chip selected">Bulletins</button>
              <button type="button" id="tc-set-home-wanted" onclick="tcToggleHomeCard('wanted')" class="tc-mini-chip selected">Wanted</button>
            </div>
          </div>
        </div>

        <!-- Optional Support Ads (24-Hour Pause) -->
        <div id="tc-set-ads-card" class="tc-set-card mt-2">
          <div class="tc-set-row">
            <div class="tc-set-left">
              <div class="tc-set-ico bg-rose-600"><i class="fa-solid fa-heart"></i></div>
              <div class="tc-set-txt">
                <div class="tc-set-title">Support T&amp;C News Hub (Ads)</div>
                <div id="tc-set-ads-status" class="tc-set-sub">Active — Thank you for supporting us!</div>
              </div>
            </div>
            <label class="apple-switch flex-shrink-0"><input type="checkbox" id="tc-set-ads-toggle" checked><span class="apple-slider"></span></label>
          </div>
          <div class="tc-ads-msg-box">
            We respect your choice. Showing clean, law-abiding ads under Indian guidelines helps us cover our server, live news feed, and infrastructure costs without charging readers. Keep ads ON to support us, or toggle OFF anytime to pause all ads for 24 hours.
          </div>
        </div>
      </div>

      <div id="tc-stab-panel-app" class="tc-stab-slide">
        <div class="tc-set-card">
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-blue-600"><i class="fa-solid fa-mobile-screen-button"></i></div><div class="tc-set-txt"><div class="tc-set-title">App Status</div><div class="tc-set-sub">Mode, Net &amp; ICE</div></div></div>
            <div class="tc-mini-chips">
              <span id="tc-set-mode-badge" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-blue-500/15 text-blue-500 border border-blue-500/25">Web</span>
              <span id="tc-set-net-badge" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/25">Norm</span>
              <span id="tc-set-ice-badge" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold bg-red-500/15 text-red-500 border border-red-500/25">0/3 ICE</span>
              <span id="tc-set-lite-status-chip" class="hidden"></span>
            </div>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-indigo-600"><i class="fa-solid fa-arrows-rotate"></i></div><div class="tc-set-txt"><div class="tc-set-title">App Update</div><div id="tc-set-app-msg" class="tc-set-sub">Verify latest build</div></div></div>
            <button type="button" onclick="tcCheckAppUpdate(this)" class="tc-app-action-btn"><i class="fa-solid fa-arrows-rotate text-blue-500 text-[10px]"></i><span>Check Update</span></button>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-amber-600"><i class="fa-solid fa-broom"></i></div><div class="tc-set-txt"><div class="tc-set-title">Storage Cache</div><div id="tc-set-cache-msg" class="tc-set-sub">Keeps ICE &amp; prefs safe</div></div></div>
            <button type="button" onclick="tcClearAppCacheSafe(this)" class="tc-app-action-btn"><i class="fa-solid fa-broom text-amber-500 text-[10px]"></i><span>Clear Cache</span></button>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-emerald-600"><i class="fa-solid fa-rectangle-ad"></i></div><div class="tc-set-txt"><div class="tc-set-title">Advertise on T&amp;C</div><div class="tc-set-sub">Preview ad &amp; check rates</div></div></div>
            <a href="./ads/advertise.html" target="_blank" rel="noopener" class="tc-app-action-btn text-blue-500"><i class="fa-solid fa-eye text-[10px]"></i><span>Open Studio</span></a>
          </div>
          <div class="tc-set-row">
            <div class="tc-set-left"><div class="tc-set-ico bg-slate-700"><i class="fa-solid fa-earth-asia"></i></div><div class="tc-set-txt"><div class="tc-set-title">Origin &amp; Nation Greetings</div><div class="tc-set-sub">Built in India &bull; Global Respect</div></div></div>
            <button type="button" onclick="tcSwitchSettingsTab('about')" class="tc-app-action-btn text-blue-500"><i class="fa-solid fa-circle-info text-[10px]"></i><span>Open About</span></button>
          </div>
        </div>
      </div>

      <div id="tc-stab-panel-about" class="tc-stab-slide"></div>
    `);

    if (saveWrap) {
      saveWrap.insertAdjacentHTML('afterend', `
        <div id="tc-settings-done-wrap" class="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
          <button type="button" onclick="closeNotificationPreferences()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg transition-colors flex items-center justify-center gap-2"><i class="fa-solid fa-check text-xs"></i> Done</button>
        </div>
      `);
    }

    bindSettingsControlListeners();
    setupSettingsSwipePager();
    refreshAppStatusBadges();
    renderAboutTabContent();
    syncSettingsBeforeOpen();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (!modal.classList.contains('hidden')) requestAnimationFrame(() => syncViewportHeight(true));
      });
      TAB_ORDER.forEach((t) => {
        const el = document.getElementById(`tc-stab-panel-${t}`);
        if (el) ro.observe(el);
      });
    }

    if (typeof MutationObserver !== 'undefined') {
      let wasHidden = modal.classList.contains('hidden');
      new MutationObserver(() => {
        const isHidden = modal.classList.contains('hidden');
        if (wasHidden && !isHidden) {
          scheduleOpenSync();
        }
        wasHidden = isHidden;
      }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }

    setInterval(() => {
      if (!modal.classList.contains('hidden') && activeSettingsTab === 'display') refreshAdsConsentUI();
    }, 30000);
  }

  function observeDynamicHomeCards() {
    const viewNews = document.getElementById('view-news');
    if (!viewNews || typeof MutationObserver === 'undefined') return;
    let rafId = null;
    new MutationObserver(() => { if (rafId) cancelAnimationFrame(rafId); rafId = requestAnimationFrame(applyHomeCardsVisibility); }).observe(viewNews, { childList: true });
  }

  function init() {
    injectSettingsStyles(); upgradeBellToSettings(); setupSmartAutoLiteMonitors();
    evaluateAutoLiteConditions(true); observeDynamicHomeCards();
    window.addEventListener('load', () => { lastAppliedFestival = null; applyFestivalToggle(); evaluateAutoLiteConditions(true); });
    window.addEventListener('resize', () => { const modal = document.getElementById('notification-prefs-modal'); if (modal && !modal.classList.contains('hidden')) syncViewportHeight(true); });
    window.addEventListener('tc-ads-consent-changed', refreshAdsConsentUI);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
