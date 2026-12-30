/* ============================================================================
 * T&C News Hub — Offline-Ready Waving India Flag + Origin/Security Notice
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

  /* 1. Inject 100% self-contained CSS (works offline even without Tailwind CDN) */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${WRAP_ID} {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 45;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        transition: opacity 0.2s ease;
      }

      #${BTN_ID} {
        appearance: none;
        -webkit-appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px 8px;
        border-radius: 9999px;
        background: var(--bg-sub, rgba(255, 255, 255, 0.85));
        border: 1px solid var(--border-color, rgba(15, 23, 42, 0.1));
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        cursor: pointer;
        line-height: 1;
        transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
        -webkit-tap-highlight-color: transparent;
      }

      html.dark #${BTN_ID} {
        background: var(--bg-sub, rgba(30, 41, 59, 0.88));
        border-color: var(--border-color, rgba(255, 255, 255, 0.12));
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
      }

      #${BTN_ID}:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
      }

      #${BTN_ID}:active {
        transform: scale(0.94);
      }

      .tc-flag-rig {
        display: inline-flex;
        align-items: flex-start;
        gap: 1.5px;
      }

      .tc-flag-pole {
        width: 2px;
        height: 21px;
        border-radius: 2px;
        background: linear-gradient(180deg, #cbd5e1 0%, #475569 100%);
        position: relative;
        flex-shrink: 0;
      }

      .tc-flag-pole::before {
        content: "";
        position: absolute;
        top: -2px;
        left: -1px;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: #f59e0b;
      }

      .tc-flag-cloth {
        position: relative;
        width: 26px;
        height: 17px;
        border-radius: 2px;
        overflow: hidden;
        border: 0.5px solid rgba(15, 23, 42, 0.18);
        transform-origin: left center;
        animation: tcFlagWave 2.6s ease-in-out infinite;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
        flex-shrink: 0;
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
          transform: perspective(120px) rotateY(-9deg) skewY(2.4deg) scaleX(0.97);
        }
        50% {
          transform: perspective(120px) rotateY(6deg) skewY(-1.8deg) scaleX(0.99);
        }
        75% {
          transform: perspective(120px) rotateY(-5deg) skewY(1.6deg) scaleX(0.98);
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
        padding: 16px;
        background: rgba(2, 6, 23, 0.52);
        -webkit-backdrop-filter: blur(6px);
        backdrop-filter: blur(6px);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      }

      #${MODAL_ID}.tc-open {
        display: flex;
      }

      .tc-origin-card {
        width: 100%;
        max-width: 390px;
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
        font-size: 14px;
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
        margin-top: 14px;
        font-size: 12.5px;
        line-height: 1.55;
        color: var(--text-sub, #334155);
      }

      html.dark .tc-origin-body {
        color: var(--text-sub, #cbd5e1);
      }

      .tc-origin-body p {
        margin: 0 0 9px;
      }

      .tc-origin-body p:last-child {
        margin-bottom: 0;
      }

      .tc-origin-foot {
        margin-top: 14px;
        padding-top: 12px;
        border-top: 1px solid var(--border-color, rgba(15, 23, 42, 0.1));
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      html.dark .tc-origin-foot {
        border-top-color: var(--border-color, rgba(255, 255, 255, 0.12));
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
      }

      .tc-origin-ok:hover {
        background: #0062c4;
      }
    `;
    document.head.appendChild(style);
  }

  /* 2. Inline SVG Tiranga markup (zero network requests) */
  function getFlagSvgHtml() {
    return `
      <svg viewBox="0 0 27 18" class="tc-flag-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="27" height="6" y="0" fill="#FF9933"/>
        <rect width="27" height="6" y="6" fill="#FFFFFF"/>
        <rect width="27" height="6" y="12" fill="#138808"/>
        <g transform="translate(13.5, 9)" stroke="#000080" fill="none">
          <circle r="2.35" stroke-width="0.45"/>
          <circle r="0.38" fill="#000080" stroke="none"/>
          <g stroke-width="0.22">
            <line x1="0" y1="-2.35" x2="0" y2="2.35"/>
            <line x1="-2.35" y1="0" x2="2.35" y2="0"/>
            <line x1="-1.66" y1="-1.66" x2="1.66" y2="1.66"/>
            <line x1="-1.66" y1="1.66" x2="1.66" y2="-1.66"/>
            <line x1="-0.9" y1="-2.17" x2="0.9" y2="2.17"/>
            <line x1="-2.17" y1="-0.9" x2="2.17" y2="0.9"/>
            <line x1="-2.17" y1="0.9" x2="2.17" y2="-0.9"/>
            <line x1="-0.9" y1="2.17" x2="0.9" y2="-2.17"/>
          </g>
        </g>
      </svg>
    `;
  }

  /* 3. Build Modal DOM once */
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
              <p class="tc-origin-sub">T&amp;C News Hub &bull; Global Respect &amp; Security</p>
            </div>
          </div>
          <button type="button" class="tc-origin-close" id="tc-india-origin-close" aria-label="Close notice">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div class="tc-origin-body">
          <p>
            Proudly built and developed by an Indian developer, with deep respect for all nations, cultures, and international laws.
          </p>
          <p>
            T&amp;C News Hub aggregates publicly available news and open-source feeds strictly for public awareness. In the interest of public safety and national or international security, we are committed to cooperating with lawful authorities and restricting or suspending specific feeds or services whenever legitimately required.
          </p>
        </div>
        <div class="tc-origin-foot">
          <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Security%20%2F%20Compliance" class="tc-origin-contact">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <span>Official Contact</span>
          </a>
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
  }

  function openModal() {
    ensureModal();
    const modal = document.getElementById(MODAL_ID);
    if (modal) modal.classList.add("tc-open");
  }

  function closeModal() {
    const modal = document.getElementById(MODAL_ID);
    if (modal) modal.classList.remove("tc-open");
  }

  window.openIndiaOriginModal = openModal;
  window.closeIndiaOriginModal = closeModal;

  /* 4. Locate Header Top Row & Brand Pill accurately on Desktop & Mobile */
  function findBrandPill() {
    const header = document.querySelector("header") || document.body;
    const i18nNode = header.querySelector('[data-i18n="newsHub"]');
    if (i18nNode) {
      let el = i18nNode;
      for (let i = 0; i < 4 && el && el !== header; i++) {
        const txt = (el.textContent || "").trim();
        if (txt.includes("T&C") && el.getBoundingClientRect().width > 80) return el;
        el = el.parentElement;
      }
    }

    const candidates = header.querySelectorAll("div, a, span");
    for (const node of candidates) {
      const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
      if (
        txt.startsWith("T&C") &&
        (txt.includes("NEWS HUB") || txt.includes("CAFE")) &&
        txt.length < 36
      ) {
        const r = node.getBoundingClientRect();
        if (r.width >= 100 && r.width <= 320 && r.height >= 24 && r.height <= 64) {
          return node;
        }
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
      if (r.width >= window.innerWidth * 0.72) {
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
          title="Built in India • Tap for info"
        >
          <span class="tc-flag-rig">
            <span class="tc-flag-pole"></span>
            <span class="tc-flag-cloth">${getFlagSvgHtml()}</span>
          </span>
        </button>
      `;
      wrap.querySelector("#" + BTN_ID).addEventListener("click", (e) => {
        e.stopPropagation();
        openModal();
      });
    }
    return wrap;
  }

  /* 5. Position Flag: Center gap on Desktop, Right of Brand Pill on Mobile */
  function positionFlag() {
    const brandPill = findBrandPill();
    const row = findHeaderRow(brandPill);
    if (!row) return;

    const wrap = ensureFlagButton();
    if (wrap.parentElement !== row) {
      if (getComputedStyle(row).position === "static") {
        row.style.position = "relative";
      }
      row.appendChild(wrap);
    }

    const rowRect = row.getBoundingClientRect();
    if (rowRect.width === 0 || rowRect.height === 0) return;

    const isMobile = window.innerWidth < 768;

    if (isMobile && brandPill) {
      const bRect = brandPill.getBoundingClientRect();
      const wrapWidth = wrap.offsetWidth || 46;
      const centerTop = (bRect.top - rowRect.top) + bRect.height / 2;
      let leftPos = (bRect.right - rowRect.left) + 10;

      // Clamp inside the right edge cleanly
      const maxLeft = rowRect.width - wrapWidth - 8;
      if (leftPos > maxLeft) leftPos = maxLeft;

      wrap.style.left = Math.max(8, Math.round(leftPos)) + "px";
      wrap.style.top = Math.round(centerTop) + "px";
      wrap.style.transform = "translateY(-50%)";
      return;
    }

    // Desktop: place in center open gap of the top header row
    const children = Array.from(row.children).filter(
      (c) => c !== wrap && c.offsetParent !== null && c.getBoundingClientRect().width > 0
    );

    const midX = rowRect.left + rowRect.width / 2;
    let leftGroupEnd = rowRect.left + 12;
    let rightGroupStart = rowRect.right - 12;

    for (const child of children) {
      const cr = child.getBoundingClientRect();
      const cCenter = cr.left + cr.width / 2;
      if (cCenter < midX) {
        if (cr.right > leftGroupEnd) leftGroupEnd = cr.right;
      } else {
        if (cr.left < rightGroupStart) rightGroupStart = cr.left;
      }
    }

    const wrapW = wrap.offsetWidth || 46;
    const gapWidth = rightGroupStart - leftGroupEnd;

    let targetCenterX = midX;
    if (gapWidth > wrapW + 16) {
      const minCenter = leftGroupEnd + wrapW / 2 + 10;
      const maxCenter = rightGroupStart - wrapW / 2 - 10;
      targetCenterX = Math.max(minCenter, Math.min(midX, maxCenter));
    } else if (brandPill) {
      const bRect = brandPill.getBoundingClientRect();
      targetCenterX = bRect.right + wrapW / 2 + 10;
    }

    const topY = brandPill
      ? (brandPill.getBoundingClientRect().top - rowRect.top) + brandPill.getBoundingClientRect().height / 2
      : rowRect.height / 2;

    wrap.style.left = Math.round(targetCenterX - rowRect.left) + "px";
    wrap.style.top = Math.round(topY) + "px";
    wrap.style.transform = "translate(-50%, -50%)";
  }

  /* 6. Initialize & Keep Aligned across Dynamic Header Scripts */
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

    // Re-check after other scripts (mobile-header-test.js / brand-clock.js) finish updating
    setTimeout(schedulePosition, 200);
    setTimeout(schedulePosition, 800);
    setTimeout(schedulePosition, 1800);

    window.addEventListener("resize", schedulePosition, { passive: true });
    window.addEventListener("orientationchange", schedulePosition, { passive: true });

    const header = document.querySelector("header");
    if (header && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          const wrap = document.getElementById(WRAP_ID);
          if (wrap && (m.target === wrap || wrap.contains(m.target))) continue;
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
