/* mobile-header-test.js — Standalone Non-Destructive Apple-Style Mobile Header Test (Desktop Untouched) */
(function () {
  function injectMobileHeaderStyles() {
    if (document.getElementById('tc-mobile-header-test-css')) return;
    const style = document.createElement('style');
    style.id = 'tc-mobile-header-test-css';
    style.textContent = `
      @media (max-width: 767px) {
        header.tc-mh-header {
          padding-left: 10px !important;
          padding-right: 10px !important;
          padding-bottom: 8px !important;
        }

        header.tc-mh-header > .tc-mh-outer {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          gap: 7px !important;
          width: 100% !important;
        }

        /* ROW 1: T&C NEWS HUB (Top-Left) + Date & Time (Top-Right) */
        .tc-mh-row1 {
          display: flex !important;
          flex-direction: row !important;
          align-items: center !important;
          justify-content: space-between !important;
          width: 100% !important;
          gap: 6px !important;
          flex-wrap: nowrap !important;
        }
        .tc-mh-brand {
          gap: 6px !important;
          flex-shrink: 0 !important;
        }
        .tc-mh-brand > div:last-child {
          padding: 4px 8px !important;
        }
        .tc-mh-brand span {
          font-size: 10.5px !important;
        }
        .tc-mh-clock {
          margin-left: auto !important;
          height: 30px !important;
          padding: 0 9px !important;
          font-size: 10px !important;
          flex-shrink: 0 !important;
          white-space: nowrap !important;
        }
        .tc-mh-clock .tc-clock-sec {
          display: none !important;
        }

        /* ROW 2 (Way 1 Compact Fit): Combined Pill (Left) + SOS/Controls (Right) */
        .tc-mh-row2 {
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: nowrap !important;
          align-items: center !important;
          justify-content: space-between !important;
          width: 100% !important;
          gap: 5px !important;
        }

        #tc-combined-hub-solar {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          height: 32px !important;
          padding: 0 2px !important;
          justify-content: space-between !important;
        }
        #tc-combined-hub-solar #tc-hub-capsule.tc-pill-fixed,
        #tc-combined-hub-solar [data-tc-tick-key="update"].tc-pill-fixed {
          width: 86px !important;
          min-width: 80px !important;
          max-width: 96px !important;
          height: 30px !important;
          padding: 0 5px !important;
          font-size: 10px !important;
        }
        #tc-combined-hub-solar #apple-solar-pill {
          flex: 1 1 auto !important;
          min-width: 0 !important;
          height: 30px !important;
          padding: 0 5px !important;
          gap: 4px !important;
          overflow: hidden !important;
          justify-content: center !important;
        }
        #tc-combined-hub-solar #apple-solar-pill .solar-time,
        #tc-combined-hub-solar #apple-solar-pill span {
          font-size: 9.5px !important;
        }
        #tc-combined-hub-solar #apple-solar-pill .sf-solar-icon {
          width: 13px !important;
          height: 13px !important;
        }
        #tc-combined-hub-solar .tc-combined-div {
          height: 11px !important;
        }

        /* Fallback before ticker-hub wraps #apple-solar-pill */
        .tc-mh-row2 > #apple-solar-pill {
          height: 32px !important;
          padding: 0 8px !important;
          gap: 6px !important;
          min-width: 0 !important;
          flex: 1 1 auto !important;
        }
        .tc-mh-row2 > #apple-solar-pill .solar-time {
          font-size: 10px !important;
        }

        /* Controls Pill (SOS | Speed | EN | Gear | Moon) */
        .tc-mh-controls {
          flex-shrink: 0 !important;
          height: 32px !important;
          padding: 2px 5px !important;
          gap: 3px !important;
          flex-wrap: nowrap !important;
        }
        .tc-mh-controls .h-3\\.5 {
          height: 11px !important;
        }
        .tc-mh-controls button,
        .tc-mh-controls a {
          padding-left: 4px !important;
          padding-right: 4px !important;
          font-size: 9.5px !important;
          gap: 3px !important;
        }
        .tc-mh-controls #net-speed-label,
        .tc-mh-controls #current-lang-code {
          font-size: 9.5px !important;
        }
        .tc-mh-controls button[onclick*="openNotificationPreferences"],
        .tc-mh-controls button[onclick*="toggleAppleTheme"] {
          width: 22px !important;
          height: 22px !important;
          padding: 0 !important;
        }
        .tc-mh-controls .tc-sos-pill,
        .tc-mh-controls [onclick*="openSos"] {
          padding: 2px 5px !important;
          font-size: 9.5px !important;
        }

        /* ROW 3: Nav Bar Spacing */
        header.tc-mh-header > .tc-mh-nav-wrap {
          margin-top: 7px !important;
          padding-left: 0 !important;
          padding-right: 0 !important;
          max-width: 100% !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function tagMobileHeaderElements() {
    const header = document.querySelector('header.apple-header');
    if (!header) return;
    header.classList.add('tc-mh-header');

    const outer = header.firstElementChild;
    const navWrap = header.children[1];
    if (outer) outer.classList.add('tc-mh-outer');
    if (navWrap) navWrap.classList.add('tc-mh-nav-wrap');

    const row1 = outer?.children?.[0];
    const row2 = outer?.children?.[1];

    if (row1) {
      row1.classList.add('tc-mh-row1');
      const brand = row1.querySelector('[onclick*="switchMainTab"]');
      if (brand) brand.classList.add('tc-mh-brand');
      const clock = row1.querySelector('.tc-clock-pill') ||
        Array.from(row1.children).find((el) => el !== brand && el.id !== 'dynamic-island-wrapper' && /\d{1,2}:\d{2}/.test(el.textContent || ''));
      if (clock) clock.classList.add('tc-mh-clock');
    }

    if (row2) {
      row2.classList.add('tc-mh-row2');
      const refreshBtn = document.getElementById('global-refresh-btn');
      const controlsBar = refreshBtn ? refreshBtn.parentElement : null;
      if (controlsBar && controlsBar !== row2) {
        controlsBar.classList.add('tc-mh-controls');
      }
    }
  }

  function init() {
    injectMobileHeaderStyles();
    tagMobileHeaderElements();

    const header = document.querySelector('header.apple-header');
    if (header && typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => tagMobileHeaderElements()).observe(header, {
        childList: true,
        subtree: true
      });
    }

    [250, 700, 1200].forEach((ms) => setTimeout(tagMobileHeaderElements, ms));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
