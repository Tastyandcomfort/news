/* ============================================================================
 * T&C News Hub — Offline-Ready Waving India Flag + Worldwide Greetings System
 * (No Pole, No Box, Stable Positioning, Global Respect & Security Notice)
 * Drop in root folder as `india-flag.js` and link once before </body>.
 * ============================================================================ */
(function () {
  "use strict";
  if (window.__tcIndiaFlagLoaded) return;
  window.__tcIndiaFlagLoaded = true;

  const STYLE_ID = "tc-india-flag-styles";
  const WRAP_ID = "tc-india-flag-wrap";
  const BTN_ID = "tc-india-flag-btn";
  const MODAL_ID = "tc-india-origin-modal";

  /* 0. Global National & Independence Days (MM-DD) */
  const GLOBAL_NATIONAL_DAYS = {
    "01-01": [{ country: "Haiti", event: "Independence Day" }, { country: "Sudan", event: "Independence Day" }, { country: "Cuba", event: "Liberation Day" }],
    "01-04": [{ country: "Myanmar", event: "Independence Day" }],
    "01-26": [{ country: "India", event: "Republic Day" }, { country: "Australia", event: "Australia Day" }],
    "02-04": [{ country: "Sri Lanka", event: "Independence Day" }],
    "02-06": [{ country: "New Zealand", event: "Waitangi Day" }],
    "02-11": [{ country: "Japan", event: "National Foundation Day" }, { country: "Iran", event: "National Day" }],
    "02-16": [{ country: "Lithuania", event: "Independence Day" }],
    "02-24": [{ country: "Estonia", event: "Independence Day" }],
    "02-25": [{ country: "Kuwait", event: "National Day" }],
    "02-27": [{ country: "Dominican Republic", event: "Independence Day" }],
    "03-03": [{ country: "Bulgaria", event: "Liberation Day" }],
    "03-06": [{ country: "Ghana", event: "Independence Day" }],
    "03-12": [{ country: "Mauritius", event: "Independence Day" }],
    "03-17": [{ country: "Ireland", event: "St. Patrick's Day" }],
    "03-20": [{ country: "Tunisia", event: "Independence Day" }],
    "03-21": [{ country: "Namibia", event: "Independence Day" }],
    "03-23": [{ country: "Pakistan", event: "Pakistan Day" }],
    "03-25": [{ country: "Greece", event: "Independence Day" }],
    "03-26": [{ country: "Bangladesh", event: "Independence Day" }],
    "04-17": [{ country: "Syria", event: "Independence Day" }],
    "04-18": [{ country: "Zimbabwe", event: "Independence Day" }],
    "04-27": [{ country: "South Africa", event: "Freedom Day" }, { country: "Netherlands", event: "King's Day" }],
    "05-03": [{ country: "Poland", event: "Constitution Day" }],
    "05-14": [{ country: "Paraguay", event: "Independence Day" }],
    "05-17": [{ country: "Norway", event: "Constitution Day" }],
    "05-25": [{ country: "Argentina", event: "May Revolution Day" }, { country: "Jordan", event: "Independence Day" }],
    "05-26": [{ country: "Georgia", event: "Independence Day" }],
    "05-28": [{ country: "Azerbaijan", event: "Independence Day" }, { country: "Ethiopia", event: "National Day" }],
    "06-02": [{ country: "Italy", event: "Republic Day" }],
    "06-06": [{ country: "Sweden", event: "National Day" }],
    "06-10": [{ country: "Portugal", event: "Portugal Day" }],
    "06-12": [{ country: "Philippines", event: "Independence Day" }, { country: "Russia", event: "Russia Day" }],
    "06-17": [{ country: "Iceland", event: "National Day" }],
    "06-23": [{ country: "Luxembourg", event: "National Day" }],
    "06-25": [{ country: "Croatia", event: "Statehood Day" }, { country: "Mozambique", event: "Independence Day" }],
    "06-30": [{ country: "DR Congo", event: "Independence Day" }],
    "07-01": [{ country: "Canada", event: "Canada Day" }, { country: "Rwanda", event: "Independence Day" }, { country: "Somalia", event: "Independence Day" }],
    "07-04": [{ country: "United States", event: "Independence Day" }],
    "07-05": [{ country: "Venezuela", event: "Independence Day" }, { country: "Algeria", event: "Independence Day" }],
    "07-09": [{ country: "Argentina", event: "Independence Day" }, { country: "South Sudan", event: "Independence Day" }],
    "07-11": [{ country: "Mongolia", event: "National Day" }],
    "07-14": [{ country: "France", event: "Bastille Day" }],
    "07-20": [{ country: "Colombia", event: "Independence Day" }],
    "07-21": [{ country: "Belgium", event: "National Day" }],
    "07-23": [{ country: "Egypt", event: "Revolution Day" }, { country: "Oman", event: "Renaissance Day" }],
    "07-28": [{ country: "Peru", event: "Independence Day" }],
    "07-30": [{ country: "Morocco", event: "Throne Day" }],
    "08-01": [{ country: "Switzerland", event: "Swiss National Day" }],
    "08-06": [{ country: "Jamaica", event: "Independence Day" }, { country: "Bolivia", event: "Independence Day" }],
    "08-09": [{ country: "Singapore", event: "National Day" }],
    "08-14": [{ country: "Pakistan", event: "Independence Day" }],
    "08-15": [{ country: "India", event: "Independence Day" }, { country: "South Korea", event: "Liberation Day" }],
    "08-17": [{ country: "Indonesia", event: "Independence Day" }],
    "08-19": [{ country: "Afghanistan", event: "Independence Day" }],
    "08-20": [{ country: "Hungary", event: "St. Stephen's Day" }],
    "08-24": [{ country: "Ukraine", event: "Independence Day" }],
    "08-25": [{ country: "Uruguay", event: "Independence Day" }],
    "08-27": [{ country: "Moldova", event: "Independence Day" }],
    "08-31": [{ country: "Malaysia", event: "Hari Merdeka (National Day)" }, { country: "Trinidad & Tobago", event: "Independence Day" }],
    "09-01": [{ country: "Uzbekistan", event: "Independence Day" }],
    "09-02": [{ country: "Vietnam", event: "National Day" }],
    "09-07": [{ country: "Brazil", event: "Independence Day" }],
    "09-09": [{ country: "Tajikistan", event: "Independence Day" }],
    "09-15": [{ country: "Costa Rica, Guatemala, Honduras, El Salvador & Nicaragua", event: "Independence Day" }],
    "09-16": [{ country: "Mexico", event: "Independence Day" }, { country: "Papua New Guinea", event: "Independence Day" }],
    "09-18": [{ country: "Chile", event: "National Day" }],
    "09-21": [{ country: "Armenia", event: "Independence Day" }, { country: "Malta", event: "Independence Day" }],
    "09-23": [{ country: "Saudi Arabia", event: "National Day" }],
    "10-01": [{ country: "Nigeria", event: "Independence Day" }, { country: "China", event: "National Day" }, { country: "Cyprus", event: "Independence Day" }],
    "10-02": [{ country: "India", event: "Gandhi Jayanti" }, { country: "Guinea", event: "Independence Day" }],
    "10-03": [{ country: "Germany", event: "German Unity Day" }, { country: "Iraq", event: "National Day" }],
    "10-09": [{ country: "Uganda", event: "Independence Day" }],
    "10-10": [{ country: "Fiji", event: "Fiji Day" }],
    "10-12": [{ country: "Spain", event: "National Day" }],
    "10-24": [{ country: "Zambia", event: "Independence Day" }],
    "10-26": [{ country: "Austria", event: "National Day" }],
    "10-28": [{ country: "Czechia", event: "Independent State Day" }],
    "10-29": [{ country: "Turkey", event: "Republic Day" }],
    "11-01": [{ country: "Algeria", event: "Revolution Day" }],
    "11-03": [{ country: "Panama", event: "Independence Day" }],
    "11-09": [{ country: "Cambodia", event: "Independence Day" }],
    "11-11": [{ country: "Poland", event: "Independence Day" }, { country: "Angola", event: "Independence Day" }],
    "11-18": [{ country: "Oman", event: "National Day" }, { country: "Latvia", event: "Independence Day" }],
    "11-22": [{ country: "Lebanon", event: "Independence Day" }],
    "11-28": [{ country: "Albania", event: "Independence Day" }],
    "11-30": [{ country: "Barbados", event: "Independence Day" }],
    "12-01": [{ country: "Romania", event: "Great Union Day" }],
    "12-02": [{ country: "UAE", event: "National Day" }, { country: "Laos", event: "National Day" }],
    "12-05": [{ country: "Thailand", event: "National Day" }],
    "12-06": [{ country: "Finland", event: "Independence Day" }],
    "12-12": [{ country: "Kenya", event: "Jamhuri (Independence Day)" }],
    "12-16": [{ country: "Bangladesh", event: "Victory Day" }, { country: "Bahrain", event: "National Day" }, { country: "Kazakhstan", event: "Independence Day" }],
    "12-18": [{ country: "Qatar", event: "National Day" }],
    "12-30": [{ country: "Philippines", event: "Rizal Day (National Day)" }]
  };

  const TZ_TO_COUNTRY = {
    "Asia/Kolkata": "India", "Asia/Calcutta": "India",
    "Asia/Dubai": "UAE", "Asia/Riyadh": "Saudi Arabia", "Asia/Qatar": "Qatar",
    "Asia/Kuwait": "Kuwait", "Asia/Muscat": "Oman", "Asia/Bahrain": "Bahrain",
    "Asia/Singapore": "Singapore", "Asia/Tokyo": "Japan", "Asia/Seoul": "South Korea",
    "Asia/Manila": "Philippines", "Asia/Jakarta": "Indonesia", "Asia/Kuala_Lumpur": "Malaysia",
    "Asia/Dhaka": "Bangladesh", "Asia/Colombo": "Sri Lanka", "Asia/Karachi": "Pakistan",
    "Asia/Bangkok": "Thailand", "Asia/Ho_Chi_Minh": "Vietnam",
    "Europe/London": "United Kingdom", "Europe/Paris": "France", "Europe/Berlin": "Germany",
    "Europe/Rome": "Italy", "Europe/Madrid": "Spain", "Europe/Amsterdam": "Netherlands",
    "Europe/Zurich": "Switzerland", "Europe/Warsaw": "Poland", "Europe/Stockholm": "Sweden",
    "Europe/Oslo": "Norway", "Europe/Dublin": "Ireland", "Europe/Lisbon": "Portugal",
    "Europe/Istanbul": "Turkey", "Europe/Kiev": "Ukraine", "Europe/Kyiv": "Ukraine",
    "Australia/Sydney": "Australia", "Australia/Melbourne": "Australia", "Pacific/Auckland": "New Zealand",
    "Africa/Johannesburg": "South Africa", "Africa/Lagos": "Nigeria", "Africa/Nairobi": "Kenya",
    "Africa/Cairo": "Egypt", "America/Toronto": "Canada", "America/Vancouver": "Canada",
    "America/Sao_Paulo": "Brazil", "America/Mexico_City": "Mexico", "America/Argentina/Buenos_Aires": "Argentina"
  };

  const LOCALE_TO_COUNTRY = {
    IN: "India", US: "United States", GB: "United Kingdom", AE: "UAE", SA: "Saudi Arabia",
    AU: "Australia", CA: "Canada", SG: "Singapore", PH: "Philippines", MY: "Malaysia",
    JP: "Japan", KR: "South Korea", DE: "Germany", FR: "France", IT: "Italy", ES: "Spain",
    BR: "Brazil", MX: "Mexico", ZA: "South Africa", NG: "Nigeria", KE: "Kenya", BD: "Bangladesh",
    LK: "Sri Lanka", PK: "Pakistan", ID: "Indonesia", QA: "Qatar", KW: "Kuwait", OM: "Oman"
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function detectVisitorCountry() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (TZ_TO_COUNTRY[tz]) return TZ_TO_COUNTRY[tz];
      if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit)/i.test(tz)) {
        return "United States";
      }
    } catch (_) {}
    const langParts = (navigator.language || "").split("-");
    const region = langParts[1] ? langParts[1].toUpperCase() : "";
    return LOCALE_TO_COUNTRY[region] || "";
  }

  function getTodayKey() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return mm + "-" + dd;
  }

  function getTodayEvents() {
    return GLOBAL_NATIONAL_DAYS[getTodayKey()] || [];
  }

  /* 1. Self-contained CSS (100% offline-ready) */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${WRAP_ID} {
        position: absolute;
        z-index: 45;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
      }

      #${BTN_ID} {
        appearance: none;
        -webkit-appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px;
        margin: 0;
        background: transparent;
        border: none;
        box-shadow: none;
        outline: none;
        cursor: pointer;
        line-height: 1;
        transition: transform 0.2s ease;
        -webkit-tap-highlight-color: transparent;
      }

      #${BTN_ID}:hover {
        transform: scale(1.08);
      }

      #${BTN_ID}:active {
        transform: scale(0.94);
      }

      .tc-flag-cloth {
        position: relative;
        width: 28px;
        height: 19px;
        border-radius: 2px;
        overflow: hidden;
        border: 0.5px solid rgba(15, 23, 42, 0.16);
        transform-origin: left center;
        animation: tcFlagWave 2.6s ease-in-out infinite;
        filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.14));
        flex-shrink: 0;
      }

      html.dark .tc-flag-cloth {
        border-color: rgba(255, 255, 255, 0.18);
        filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.45));
      }

      /* Subtle golden glow on National/Independence Days */
      .tc-flag-cloth.tc-flag-festive {
        border-color: rgba(245, 158, 11, 0.65);
        filter: drop-shadow(0 0 6px rgba(245, 158, 11, 0.65)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.14));
      }

      html.dark .tc-flag-cloth.tc-flag-festive {
        border-color: rgba(251, 191, 36, 0.72);
        filter: drop-shadow(0 0 7px rgba(251, 191, 36, 0.58)) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.45));
      }

      .tc-flag-cloth::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(
          105deg,
          rgba(255, 255, 255, 0) 15%,
          rgba(255, 255, 255, 0.34) 35%,
          rgba(0, 0, 0, 0.12) 52%,
          rgba(255, 255, 255, 0.22) 70%,
          rgba(255, 255, 255, 0) 88%
        );
        background-size: 200% 100%;
        animation: tcFlagSheen 2.6s linear infinite;
        pointer-events: none;
      }

      .tc-flag-svg {
        width: 100%;
        height: 100%;
        display: block;
      }

      @keyframes tcFlagWave {
        0%, 100% {
          transform: perspective(120px) rotateY(0deg) skewY(0deg) scaleX(1);
        }
        25% {
          transform: perspective(120px) rotateY(-9deg) skewY(2.3deg) scaleX(0.97);
        }
        50% {
          transform: perspective(120px) rotateY(6deg) skewY(-1.8deg) scaleX(0.99);
        }
        75% {
          transform: perspective(120px) rotateY(-5deg) skewY(1.5deg) scaleX(0.98);
        }
      }

      @keyframes tcFlagSheen {
        0% { background-position: 150% 0; }
        100% { background-position: -50% 0; }
      }

      @media (prefers-reduced-motion: reduce) {
        .tc-flag-cloth,
        .tc-flag-cloth::after {
          animation: none;
        }
      }

      /* Offline-ready Modal Styles */
      #${MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        background: rgba(2, 6, 23, 0.56);
        -webkit-backdrop-filter: blur(6px);
        backdrop-filter: blur(6px);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      }

      #${MODAL_ID}.tc-open {
        display: flex;
      }

      .tc-origin-card {
        width: 100%;
        max-width: 430px;
        max-height: calc(100vh - 28px);
        overflow-y: auto;
        border-radius: 18px;
        padding: 18px;
        background: var(--bg-card, #ffffff);
        color: var(--text-main, #0f172a);
        border: 1px solid var(--border-color, rgba(15, 23, 42, 0.12));
        box-shadow: 0 22px 45px rgba(0, 0, 0, 0.25);
        animation: tcOriginPop 0.18s ease-out;
      }

      html.dark .tc-origin-card {
        background: var(--bg-card, #111827);
        color: var(--text-main, #f8fafc);
        border-color: var(--border-color, rgba(255, 255, 255, 0.14));
      }

      @keyframes tcOriginPop {
        from { opacity: 0; transform: scale(0.95) translateY(6px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }

      .tc-origin-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--border-color, rgba(15, 23, 42, 0.1));
      }

      html.dark .tc-origin-head {
        border-bottom-color: var(--border-color, rgba(255, 255, 255, 0.12));
      }

      .tc-origin-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .tc-origin-badge-flag {
        width: 36px;
        height: 24px;
        border-radius: 4px;
        overflow: hidden;
        border: 1px solid rgba(15, 23, 42, 0.15);
        flex-shrink: 0;
      }

      .tc-origin-title {
        margin: 0;
        font-size: 14.5px;
        font-weight: 800;
        line-height: 1.25;
        color: var(--text-main, #0f172a);
      }

      html.dark .tc-origin-title {
        color: var(--text-main, #f8fafc);
      }

      .tc-origin-sub {
        margin: 2px 0 0;
        font-size: 11px;
        font-weight: 600;
        color: var(--text-sub, #64748b);
      }

      .tc-origin-close {
        width: 28px;
        height: 28px;
        border-radius: 9999px;
        border: 1px solid var(--border-color, rgba(15, 23, 42, 0.12));
        background: var(--bg-sub, #f1f5f9);
        color: var(--text-sub, #475569);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
      }

      html.dark .tc-origin-close {
        background: var(--bg-sub, #1e293b);
        color: var(--text-sub, #cbd5e1);
        border-color: var(--border-color, rgba(255, 255, 255, 0.14));
      }

      .tc-origin-body {
        margin-top: 12px;
        font-size: 12.5px;
        line-height: 1.55;
        color: var(--text-main, #1e293b);
      }

      html.dark .tc-origin-body {
        color: var(--text-main, #e2e8f0);
      }

      .tc-origin-intro {
        margin: 0;
      }

      .tc-origin-banner {
        margin-bottom: 11px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid rgba(245, 158, 11, 0.45);
        background: rgba(245, 158, 11, 0.1);
      }

      .tc-origin-banner-title {
        font-size: 12px;
        font-weight: 800;
        color: #b45309;
      }

      html.dark .tc-origin-banner-title {
        color: #fbbf24;
      }

      .tc-origin-banner-sub {
        margin-top: 3px;
        font-size: 11.5px;
        line-height: 1.45;
        color: var(--text-main, #1e293b);
      }

      html.dark .tc-origin-banner-sub {
        color: var(--text-main, #f1f5f9);
      }

      .tc-origin-box {
        margin-top: 10px;
        padding: 11px 12px;
        border-radius: 12px;
        border: 1px solid var(--border-color, rgba(15, 23, 42, 0.1));
        background: var(--bg-sub, #f8fafc);
      }

      html.dark .tc-origin-box {
        background: var(--bg-sub, #1e293b);
        border-color: var(--border-color, rgba(255, 255, 255, 0.12));
      }

      .tc-origin-box-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 5px;
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }

      .tc-origin-box-label {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .tc-origin-blue {
        color: #0071e3;
      }

      html.dark .tc-origin-blue {
        color: #60a5fa;
      }

      .tc-origin-emerald {
        color: #059669;
      }

      html.dark .tc-origin-emerald {
        color: #34d399;
      }

      .tc-origin-date {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: none;
        letter-spacing: normal;
        opacity: 0.85;
      }

      .tc-origin-box-text {
        margin: 0;
        font-size: 11.5px;
        line-height: 1.5;
        color: var(--text-sub, #475569);
      }

      html.dark .tc-origin-box-text {
        color: var(--text-sub, #cbd5e1);
      }

      .tc-origin-events {
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 11.5px;
        line-height: 1.5;
        color: var(--text-main, #1e293b);
      }

      html.dark .tc-origin-events {
        color: var(--text-main, #e2e8f0);
      }

      .tc-origin-events li + li {
        margin-top: 4px;
      }

      .tc-origin-foot {
        margin-top: 14px;
        padding-top: 12px;
        border-top: 1px solid var(--border-color, rgba(15, 23, 42, 0.1));
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
      }

      html.dark .tc-origin-foot {
        border-top-color: var(--border-color, rgba(255, 255, 255, 0.12));
      }

      .tc-origin-meta {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }





      

      .tc-origin-credit {
        display: none;
        font-size: 11px;
        color: var(--text-sub, #64748b);
      }

      html.dark .tc-origin-credit {
        color: var(--text-sub, #94a3b8);
      }






      .tc-origin-contact {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11.5px;
        font-weight: 700;
        color: #0071e3;
        text-decoration: none;
      }

      html.dark .tc-origin-contact {
        color: #60a5fa;
      }

      .tc-origin-contact:hover {
        text-decoration: underline;
      }

      .tc-origin-ok {
        border: none;
        border-radius: 10px;
        padding: 7px 14px;
        font-size: 12px;
        font-weight: 700;
        background: #0071e3;
        color: #ffffff;
        cursor: pointer;
        flex-shrink: 0;
      }

      .tc-origin-ok:hover {
        background: #0062c4;
      }
    `;
    document.head.appendChild(style);
  }

  /* 2. Inline SVG Tiranga with Accurate 24-Spoke Ashoka Chakra */
  function buildChakraSpokesSvg() {
    let spokes = "";
    for (let i = 0; i < 24; i++) {
      const rad = (i * 15 * Math.PI) / 180;
      const x2 = (2.35 * Math.cos(rad)).toFixed(2);
      const y2 = (2.35 * Math.sin(rad)).toFixed(2);
      spokes += `<line x1="0" y1="0" x2="${x2}" y2="${y2}"/>`;
    }
    return spokes;
  }

  function getFlagSvgHtml() {
    return `
      <svg viewBox="0 0 27 18" class="tc-flag-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="27" height="6" y="0" fill="#FF9933"/>
        <rect width="27" height="6" y="6" fill="#FFFFFF"/>
        <rect width="27" height="6" y="12" fill="#138808"/>
        <g transform="translate(13.5, 9)" stroke="#000080" fill="none">
          <circle r="2.35" stroke-width="0.45"/>
          <circle r="0.38" fill="#000080" stroke="none"/>
          <g stroke-width="0.24">
            ${buildChakraSpokesSvg()}
          </g>
        </g>
      </svg>
    `;
  }

  /* 3. Modal DOM & Worldwide Greetings Content */
  function renderModalDynamicBody() {
    const bodyEl = document.getElementById("tc-india-origin-dynamic");
    if (!bodyEl) return;

    const todayEvents = getTodayEvents();
    const visitorCountry = detectVisitorCountry();
    const visitorMatch = visitorCountry
      ? todayEvents.find((ev) => ev.country.toLowerCase().includes(visitorCountry.toLowerCase()))
      : null;

    const dateLabel = new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    const bannerHtml = visitorMatch
      ? `
        <div class="tc-origin-banner">
          <div class="tc-origin-banner-title">Warm Wishes on ${esc(visitorMatch.country)}'s ${esc(visitorMatch.event)}!</div>
          <div class="tc-origin-banner-sub">
            T&amp;C News Hub wishes peace, safety, and prosperity to everyone celebrating today (${esc(dateLabel)}).
          </div>
        </div>
      `
      : "";

    const worldEventsHtml = todayEvents.length > 0
      ? `
        <ul class="tc-origin-events">
          ${todayEvents
            .map((ev) => `<li>&bull; Respectful greetings to <strong>${esc(ev.country)}</strong> on <strong>${esc(ev.event)}</strong>.</li>`)
            .join("")}
        </ul>
      `
      : `
        <p class="tc-origin-box-text">
          Every country's National &amp; Independence Day is automatically recognized and respected here on its calendar day${visitorCountry ? ` (Detected region: <strong>${esc(visitorCountry)}</strong>)` : ""}.
        </p>
      `;

    bodyEl.innerHTML = `
      ${bannerHtml}
      <p class="tc-origin-intro">
        <strong>T&amp;C News Hub</strong> is independently built and developed by an Indian with deep respect for all nations, cultures, and global communities.
      </p>

      <div class="tc-origin-box">
        <div class="tc-origin-box-head tc-origin-blue">
          <span class="tc-origin-box-label">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <span>Security &amp; Sovereignty Commitment</span>
          </span>
        </div>
        <p class="tc-origin-box-text">
          We prioritize public safety, cybersecurity, and lawful compliance. Upon verified official security advisories or lawful directives regarding national or international security from India or any respected country's authorities, we remain open to promptly restricting or suspending affected feeds or services.
        </p>
      </div>

      <div class="tc-origin-box">
        <div class="tc-origin-box-head tc-origin-emerald">
          <span class="tc-origin-box-label">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
            <span>Today Around the World</span>
          </span>
          <span class="tc-origin-date">${esc(dateLabel)}</span>
        </div>
        ${worldEventsHtml}
      </div>
    `;
  }

  function ensureModal() {
    if (document.getElementById(MODAL_ID)) return;
    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "tc-india-origin-title");
    modal.innerHTML = `
      <div class="tc-origin-card">
        <div class="tc-origin-head">
          <div class="tc-origin-title-wrap">
            <div class="tc-origin-badge-flag">${getFlagSvgHtml()}</div>
            <div>
              <h3 id="tc-india-origin-title" class="tc-origin-title">Built &amp; Developed in India</h3>
              <p class="tc-origin-sub">With Equal Respect for Every Nation</p>
            </div>
          </div>
          <button type="button" class="tc-origin-close" id="tc-india-origin-close" aria-label="Close notice">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="tc-origin-body" id="tc-india-origin-dynamic"></div>

        <div class="tc-origin-foot">
          <div class="tc-origin-meta">
            
  <div class="tc-origin-credit">By <strong>Murali</strong> &bull; New Modern Mission</div> 
          
            <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Security%20%2F%20Official%20Notice" class="tc-origin-contact">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              <span>Official Contact &nearr;</span>
            </a>
          </div>
          <button type="button" class="tc-origin-ok" id="tc-india-origin-ok">Understood</button>
        </div>
      </div>
    `;

    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.body.appendChild(modal);

    document.getElementById("tc-india-origin-close").addEventListener("click", closeModal);
    document.getElementById("tc-india-origin-ok").addEventListener("click", closeModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    renderModalDynamicBody();
  }

  function updateFlagState() {
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;
    const cloth = btn.querySelector(".tc-flag-cloth");
    const todayEvents = getTodayEvents();

    if (cloth) {
      cloth.classList.toggle("tc-flag-festive", todayEvents.length > 0);
    }

    if (todayEvents.length > 0) {
      const summary = todayEvents.map((ev) => `${ev.country} (${ev.event})`).join(", ");
      btn.title = `Built in India • Today: ${summary} • Tap for info`;
      btn.setAttribute("aria-label", `Built in India — Today: ${summary}. Tap for Global Respect and Security Notice`);
    } else {
      btn.title = "Built in India • Respecting All Nations (Tap for info)";
      btn.setAttribute("aria-label", "Built in India — Tap for Global Respect and Security Notice");
    }
  }

  function openModal() {
    ensureModal();
    renderModalDynamicBody();
    updateFlagState();
    const modal = document.getElementById(MODAL_ID);
    if (modal) modal.classList.add("tc-open");
  }

  function closeModal() {
    const modal = document.getElementById(MODAL_ID);
    if (modal) modal.classList.remove("tc-open");
  }

  window.openIndiaOriginModal = openModal;
  window.closeIndiaOriginModal = closeModal;
  window.openIndiaFlagModal = openModal;
  window.closeIndiaFlagModal = closeModal;

  /* 4. Lock onto the T&C Brand Pill permanently (even when brand text rotates!) */
  function findBrandPill() {
    const header = document.querySelector("header") || document.body;

    // 1) Return previously locked brand pill if still visible in DOM
    const cached = header.querySelector('[data-tc-brand-pill="1"]');
    if (cached && cached.getBoundingClientRect().width > 0) {
      return cached;
    }

    // 2) Locate via [data-i18n="newsHub"] OR the static "T&C" badge inside header
    let seed = header.querySelector('[data-i18n="newsHub"]');
    if (!seed) {
      const nodes = header.querySelectorAll("span, div, b, strong");
      for (const n of nodes) {
        if ((n.textContent || "").trim() === "T&C" && n.getBoundingClientRect().width > 0) {
          seed = n;
          break;
        }
      }
    }

    if (seed) {
      let el = seed;
      for (let i = 0; i < 5 && el && el !== header; i++) {
        const r = el.getBoundingClientRect();
        const txt = (el.textContent || "").trim();
        if (txt.includes("T&C") && r.width >= 100 && r.width <= 320 && r.height >= 24 && r.height <= 64) {
          el.setAttribute("data-tc-brand-pill", "1");
          return el;
        }
        el = el.parentElement;
      }
    }

    return null;
  }

  function findHeaderRow(brandPill) {
    const header = document.querySelector("header");
    if (!brandPill) return header;

    let row = brandPill.parentElement;
    while (row && row !== header && row !== document.body) {
      const r = row.getBoundingClientRect();
      // Pick the top bar row (not the full multi-row header!)
      if (r.width >= window.innerWidth * 0.72 && r.height <= 90) {
        return row;
      }
      row = row.parentElement;
    }
    return header || brandPill.parentElement;
  }

  function ensureFlagButton() {
    let wrap = document.getElementById(WRAP_ID);
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = WRAP_ID;
      wrap.innerHTML = `
        <button
          type="button"
          id="${BTN_ID}"
          aria-label="Built in India — Tap for Global Respect and Security Notice"
          title="Built in India • Respecting All Nations (Tap for info)"
        >
          <span class="tc-flag-cloth">${getFlagSvgHtml()}</span>
        </button>
      `;
      wrap.querySelector("#" + BTN_ID).addEventListener("click", (e) => {
        e.stopPropagation();
        openModal();
      });
    }
    return wrap;
  }

  /* 5. Position Flag cleanly (no jumping!) */
  function positionFlag() {
    const brandPill = findBrandPill();
    const row = findHeaderRow(brandPill);
    if (!row || !brandPill) return;

    const wrap = ensureFlagButton();
    if (wrap.parentElement !== row) {
      if (getComputedStyle(row).position === "static") {
        row.style.position = "relative";
      }
      row.appendChild(wrap);
    }
    updateFlagState();

    const rowRect = row.getBoundingClientRect();
    const bRect = brandPill.getBoundingClientRect();
    if (rowRect.width === 0 || bRect.width === 0) return;

    const topY = (bRect.top - rowRect.top) + bRect.height / 2;
    const isMobile = window.innerWidth < 768;

    if (isMobile) {
      const wrapW = wrap.offsetWidth || 32;
      let leftPos = (bRect.right - rowRect.left) + 10;
      const maxLeft = rowRect.width - wrapW - 8;
      if (leftPos > maxLeft) leftPos = maxLeft;

      wrap.style.left = Math.max(8, Math.round(leftPos)) + "px";
      wrap.style.top = Math.round(topY) + "px";
      wrap.style.transform = "translateY(-50%)";
      return;
    }

    // Desktop: place inside the center open gap of the top row, locked vertically to T&C pill
    const children = Array.from(row.children).filter(
      (c) => c !== wrap && c.offsetParent !== null && c.getBoundingClientRect().width > 0
    );

    const midX = rowRect.left + rowRect.width / 2;
    let leftGroupEnd = bRect.right;
    let rightGroupStart = rowRect.right - 12;

    for (const child of children) {
      const cr = child.getBoundingClientRect();
      // Ignore rows below the top bar if row happened to be <header>
      if (cr.top > bRect.bottom + 8) continue;

      const cCenter = cr.left + cr.width / 2;
      if (cCenter < midX) {
        if (cr.right > leftGroupEnd) leftGroupEnd = cr.right;
      } else {
        if (cr.left < rightGroupStart) rightGroupStart = cr.left;
      }
    }

    const wrapW = wrap.offsetWidth || 32;
    const gapWidth = rightGroupStart - leftGroupEnd;

    let targetCenterX = midX;
    if (gapWidth > wrapW + 16) {
      const minCenter = leftGroupEnd + wrapW / 2 + 12;
      const maxCenter = rightGroupStart - wrapW / 2 - 12;
      targetCenterX = Math.max(minCenter, Math.min(midX, maxCenter));
    } else {
      targetCenterX = bRect.right + wrapW / 2 + 10;
    }

    wrap.style.left = Math.round(targetCenterX - rowRect.left) + "px";
    wrap.style.top = Math.round(topY) + "px";
    wrap.style.transform = "translate(-50%, -50%)";
  }

  /* 6. Init & Keep Aligned */
  let rafPending = false;
  function schedulePosition() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      positionFlag();
    });
  }

  function init() {
    injectStyles();
    ensureModal();
    positionFlag();
    updateFlagState();

    setTimeout(schedulePosition, 150);
    setTimeout(schedulePosition, 600);
    setTimeout(schedulePosition, 1500);

    window.addEventListener("resize", schedulePosition, { passive: true });
    window.addEventListener("orientationchange", schedulePosition, { passive: true });

    const header = document.querySelector("header");
    if (header && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          const wrap = document.getElementById(WRAP_ID);
          if (wrap && (m.target === wrap || wrap.contains(m.target))) continue;
          // Ignore text-only flips inside the brand pill (no need to re-layout)
          const brand = header.querySelector('[data-tc-brand-pill="1"]');
          if (brand && brand.contains(m.target) && m.type === "characterData") continue;
          schedulePosition();
          break;
        }
      });
      observer.observe(header, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
