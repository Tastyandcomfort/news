/* mobile-header-test.js — Centered Brand Pill (Cycles Brand -> Date -> Time) + Equal 50/50 [Update | Solar] + [SOS | ☰] (Desktop Untouched) */
(function () {
  const LANGS = [
    { code: 'en', label: 'EN' },
    { code: 'te', label: 'TE' },
    { code: 'hi', label: 'HI' },
    { code: 'kn', label: 'KN' },
    { code: 'ta', label: 'TA' },
    { code: 'ml', label: 'ML' }
  ];

  let brandCycleTimer = null;
  let brandPhase = 0; // 0 = native (NEWS HUB / SPACE HUB / FARMER), 1 = date, 2 = time

  function injectMobileHeaderStyles() {
    if (document.getElementById('tc-mobile-header-test-css')) return;
    const style = document.createElement('style');
    style.id = 'tc-mobile-header-test-css';
    style.textContent = `
      @keyframes tcSolarAutoScroll {
        0%, 18%   { transform: translateX(0); }
        82%, 100% { transform: translateX(var(--tc-solar-scroll, 0px)); }
      }
      @keyframes tcBrandSlotIn {
        0%   { opacity: 0; transform: translateY(5px); }
        100% { opacity: 1; transform: translateY(0); }
      }

      /* Hide mobile-only elements completely on Desktop */
      #tc-mh-burger-btn,
      .tc-mh-burger-div,
      #tc-mh-menu,
      #tc-mh-brand-alt {
        display: none;
      }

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

        /* Shared Apple-Glass Capsule Style for Row 1 & Row 2 Pills */
        .tc-mh-brand,
        #tc-combined-hub-solar,
        .tc-mh-controls {
          height: 32px !important;
          border-radius: 9999px !important;
          background: var(--bg-card, rgba(255, 255, 255, 0.85)) !important;
          backdrop-filter: blur(18px) !important;
          -webkit-backdrop-filter: blur(18px) !important;
          border: 1px solid var(--border-color, rgba(148, 163, 184, 0.35)) !important;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08) !important;
          box-sizing: border-box !important;
        }

        /* ROW 1: Centered [T&C | NEWS HUB / Date / Time] Pill (Clock pill hidden on small screens) */
        .tc-mh-row1 {
          display: flex !important;
          flex-direction: row !important;
          align-items: center !important;
          justify-content: center !important;
          width: 100% !important;
          gap: 0 !important;
          flex-wrap: nowrap !important;
        }
        .tc-mh-clock {
          display: none !important;
        }
        .tc-mh-brand {
          display: inline-flex !important;
          align-items: center !important;
          margin: 0 auto !important;
          padding: 2px !important;
          gap: 0 !important;
          flex-shrink: 0 !important;
          overflow: hidden !important;
        }
        .tc-mh-brand > div:first-child {
          height: 26px !important;
          padding: 0 10px !important;
          border-radius: 9999px !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .tc-mh-brand > div:last-child {
          height: 26px !important;
          padding: 0 11px 0 8px !important;
          border-radius: 9999px !important;
          background: transparent !important;
          background-image: none !important;
          border: none !important;
          box-shadow: none !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          min-width: 78px !important;
        }
        .tc-mh-brand span {
          font-size: 10.5px !important;
          line-height: 1 !important;
          white-space: nowrap !important;
        }
        .tc-mh-brand-slot-hidden {
          display: none !important;
        }
        #tc-mh-brand-alt {
          display: none;
          font-weight: 800 !important;
          letter-spacing: 0.25px !important;
          color: var(--text-main, #0f172a) !important;
          animation: tcBrandSlotIn 0.28s ease both;
        }
        #tc-mh-brand-alt.active {
          display: inline-flex !important;
          align-items: center !important;
          gap: 4px !important;
        }
        .tc-mh-brand-native-anim {
          animation: tcBrandSlotIn 0.28s ease both;
        }

        /* ROW 2: Equal 50/50 [Update | Solar] Pill (Left) + Matching [SOS | ☰] Pill (Right) */
        .tc-mh-row2 {
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: nowrap !important;
          align-items: center !important;
          justify-content: space-between !important;
          width: 100% !important;
          gap: 8px !important;
        }

        #tc-combined-hub-solar,
        .tc-mh-controls {
          padding: 0 4px !important;
        }

        #tc-combined-hub-solar {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          justify-content: space-between !important;
          overflow: hidden !important;
        }

        /* 50/50 Equal Split inside Combined Pill */
        #tc-combined-hub-solar #tc-hub-capsule.tc-pill-fixed,
        #tc-combined-hub-solar [data-tc-tick-key="update"].tc-pill-fixed {
          flex: 1 1 0% !important;
          width: auto !important;
          min-width: 0 !important;
          max-width: none !important;
          height: 30px !important;
          padding: 0 6px !important;
          font-size: 10.5px !important;
          gap: 4px !important;
          justify-content: center !important;
        }

        #tc-combined-hub-solar #apple-solar-pill {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          height: 30px !important;
          padding: 0 6px !important;
          gap: 5px !important;
          overflow: hidden !important;
          justify-content: center !important;
        }

        #tc-combined-hub-solar #apple-solar-pill .tc-solar-slot.active {
          display: inline-flex !important;
          white-space: nowrap !important;
          gap: 5px !important;
          will-change: transform;
        }
        #tc-combined-hub-solar #apple-solar-pill .tc-solar-slot.active.tc-solar-is-marquee {
          animation: tcSolarAutoScroll 4.4s linear infinite alternate !important;
        }
        #tc-combined-hub-solar #apple-solar-pill .solar-time,
        #tc-combined-hub-solar #apple-solar-pill span {
          font-size: 10.5px !important;
        }
        #tc-combined-hub-solar #apple-solar-pill .sf-solar-icon {
          width: 13px !important;
          height: 13px !important;
        }

        .tc-mh-row2 > #apple-solar-pill {
          height: 32px !important;
          padding: 0 10px !important;
          min-width: 0 !important;
          flex: 1 1 0% !important;
          overflow: hidden !important;
        }

        /* Controls Capsule: Matching [SOS | ☰] */
        .tc-mh-controls {
          flex: 0 0 auto !important;
          gap: 2px !important;
          flex-wrap: nowrap !important;
          align-items: center !important;
        }

        .tc-mh-controls .tc-mh-sos-btn {
          height: 30px !important;
          padding: 0 8px !important;
          border-radius: 9999px !important;
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
          font-size: 10.5px !important;
          display: inline-flex !important;
          align-items: center !important;
          gap: 4px !important;
          flex-shrink: 0 !important;
        }

        /* Hide all other native controls & duplicate dividers */
        .tc-mh-hide-native,
        .tc-mh-controls #global-refresh-btn,
        .tc-mh-controls #lang-menu-wrapper,
        .tc-mh-controls button[onclick*="openNotificationPreferences"],
        .tc-mh-controls button[onclick*="toggleAppleTheme"],
        .tc-mh-controls .h-3\\.5 {
          display: none !important;
        }

        .tc-mh-burger-div {
          display: inline-block !important;
          width: 1px !important;
          height: 14px !important;
          background: var(--border-color, rgba(148, 163, 184, 0.4)) !important;
          flex-shrink: 0 !important;
        }

        #tc-mh-burger-btn {
          position: relative !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          width: 28px !important;
          height: 28px !important;
          border-radius: 9999px !important;
          color: var(--text-main) !important;
          font-size: 12.5px !important;
          cursor: pointer !important;
          flex-shrink: 0 !important;
          transition: transform 0.15s ease !important;
        }
        #tc-mh-burger-btn:active {
          transform: scale(0.9);
        }
        .tc-mh-burger-dot {
          position: absolute;
          top: 4px;
          right: 3px;
          width: 5px;
          height: 5px;
          border-radius: 9999px;
          background: #0071e3;
          box-shadow: 0 0 0 1px var(--bg-card, #ffffff);
          pointer-events: none;
        }

        /* Mobile Quick-Tools Popover */
        #tc-mh-menu {
          display: block;
          position: fixed;
          z-index: 99995;
          width: min(268px, calc(100vw - 20px));
          right: 10px;
          padding: 10px;
          border-radius: 18px;
          box-shadow: 0 18px 48px rgba(0, 0, 0, 0.32);
          transition: opacity 0.18s ease, transform 0.18s ease;
        }
        #tc-mh-menu.tc-mh-menu-hidden {
          display: none !important;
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

  function readFormattedDateAndTime() {
    const clockEl = document.querySelector('.tc-mh-clock');
    const raw = (clockEl?.textContent || '').replace(/\s+/g, ' ').trim();

    const dateMatch = raw.match(/([A-Za-z]{3},\s*\d{1,2}\s+[A-Za-z]{3})/);
    const timeMatch = raw.match(/(\d{1,2}:\d{2})(?:\s*:\s*\d{2})?\s*(AM|PM)/i);

    const now = new Date();
    const dateStr = dateMatch
      ? dateMatch[1]
      : now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
    const timeStr = timeMatch
      ? `${timeMatch[1]} ${timeMatch[2].toUpperCase()}`
      : now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    return { dateStr, timeStr };
  }

  function applyBrandPhase() {
    const brandRight = document.querySelector('.tc-mh-brand > div:last-child');
    const altEl = document.getElementById('tc-mh-brand-alt');
    if (!brandRight || !altEl) return;

    const nativeChildren = Array.from(brandRight.children).filter((ch) => ch !== altEl);

    if (window.innerWidth >= 768 || brandPhase === 0) {
      altEl.classList.remove('active');
      nativeChildren.forEach((ch) => {
        ch.classList.remove('tc-mh-brand-slot-hidden');
        if (window.innerWidth < 768) {
          ch.classList.remove('tc-mh-brand-native-anim');
          void ch.offsetWidth;
          ch.classList.add('tc-mh-brand-native-anim');
        }
      });
      return;
    }

    const { dateStr, timeStr } = readFormattedDateAndTime();
    nativeChildren.forEach((ch) => ch.classList.add('tc-mh-brand-slot-hidden'));

    altEl.classList.remove('active');
    void altEl.offsetWidth;
    if (brandPhase === 1) {
      altEl.innerHTML = `<i class="fa-regular fa-calendar text-blue-500 text-[9.5px]"></i><span>${dateStr}</span>`;
    } else {
      altEl.innerHTML = `<i class="fa-regular fa-clock text-blue-500 text-[9.5px]"></i><span>${timeStr}</span>`;
    }
    altEl.classList.add('active');
  }

  function scheduleBrandCycle() {
    if (brandCycleTimer) clearTimeout(brandCycleTimer);

    const step = () => {
      if (!document.hidden && window.innerWidth < 768) {
        brandPhase = (brandPhase + 1) % 3; // 0 (Brand) -> 1 (Date) -> 2 (Time)
        applyBrandPhase();
      } else if (window.innerWidth >= 768 && brandPhase !== 0) {
        brandPhase = 0;
        applyBrandPhase();
      }
      const nextDelay = brandPhase === 0 ? 6000 : 3000;
      brandCycleTimer = setTimeout(step, nextDelay);
    };

    brandCycleTimer = setTimeout(step, 6000);
  }

  function ensureMobileMenuPopover() {
    if (document.getElementById('tc-mh-menu')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-mh-menu" class="tc-mh-menu-hidden apple-card border" style="background-color: var(--bg-card); border-color: var(--border-color);">
        <div class="space-y-2 text-xs">
          <!-- 1. Speed & Refresh -->
          <button type="button" id="tc-mh-menu-refresh" class="w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-all active:scale-[0.98]" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
            <span class="flex items-center gap-2 font-bold">
              <i id="tc-mh-menu-refresh-icon" class="fa-solid fa-arrows-rotate text-blue-500"></i>
              <span>Refresh &amp; Network</span>
            </span>
            <span id="tc-mh-menu-net" class="text-[10.5px] font-extrabold text-blue-500">Syncing</span>
          </button>

          <!-- 2. Language Selector -->
          <div class="p-2.5 rounded-xl border space-y-1.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div class="flex items-center justify-between text-[10.5px] font-bold" style="color: var(--text-sub);">
              <span><i class="fa-solid fa-globe text-blue-500 mr-1.5"></i>Language</span>
              <span id="tc-mh-menu-lang-cur" class="font-extrabold text-blue-500">EN</span>
            </div>
            <div id="tc-mh-menu-langs" class="grid grid-cols-6 gap-1">
              ${LANGS.map((l) => `
                <button type="button" data-mh-lang="${l.code}" class="py-1.5 rounded-lg text-[10.5px] font-bold border text-center transition-all" style="background-color: var(--bg-card); border-color: var(--border-color); color: var(--text-main);">${l.label}</button>
              `).join('')}
            </div>
          </div>

          <!-- 3. Settings & Theme -->
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="tc-mh-menu-settings" class="p-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold transition-all active:scale-95" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
              <i class="fa-solid fa-gear text-blue-500"></i>
              <span>Settings</span>
            </button>
            <button type="button" id="tc-mh-menu-theme" class="p-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold transition-all active:scale-95" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
              <i id="tc-mh-menu-theme-icon" class="fa-solid fa-moon text-blue-500"></i>
              <span id="tc-mh-menu-theme-lbl">Dark</span>
            </button>
          </div>
        </div>
      </div>
    `);

    const menu = document.getElementById('tc-mh-menu');
    document.getElementById('tc-mh-menu-refresh')?.addEventListener('click', async () => {
      const ic = document.getElementById('tc-mh-menu-refresh-icon');
      if (ic) ic.classList.add('fa-spin');
      if (typeof window.manualHubRefresh === 'function') await window.manualHubRefresh();
      if (ic) ic.classList.remove('fa-spin');
      syncMobileMenuState();
    });

    document.getElementById('tc-mh-menu-langs')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mh-lang]');
      if (!b) return;
      const code = b.getAttribute('data-mh-lang');
      if (typeof window.changeLanguage === 'function') window.changeLanguage(code);
      syncMobileMenuState();
      closeMobileMenu();
    });

    document.getElementById('tc-mh-menu-settings')?.addEventListener('click', () => {
      closeMobileMenu();
      if (typeof window.openNotificationPreferences === 'function') window.openNotificationPreferences();
    });

    document.getElementById('tc-mh-menu-theme')?.addEventListener('click', () => {
      if (typeof window.toggleAppleTheme === 'function') window.toggleAppleTheme();
      syncMobileMenuState();
    });

    document.addEventListener('click', (e) => {
      if (!menu || menu.classList.contains('tc-mh-menu-hidden')) return;
      if (menu.contains(e.target) || e.target.closest('#tc-mh-burger-btn')) return;
      closeMobileMenu();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMobileMenu();
    });
  }

  function syncMobileMenuState() {
    const netEl = document.getElementById('tc-mh-menu-net');
    const srcNet = document.getElementById('net-speed-label');
    if (netEl && srcNet) {
      netEl.textContent = srcNet.textContent || 'Online';
      netEl.className = `text-[10.5px] font-extrabold ${srcNet.className.match(/text-[a-z]+-\d+/)?.[0] || 'text-blue-500'}`;
    }

    const curLang = (document.getElementById('current-lang-code')?.textContent || 'EN').trim().toLowerCase();
    const curLangLbl = document.getElementById('tc-mh-menu-lang-cur');
    if (curLangLbl) curLangLbl.textContent = curLang.toUpperCase();
    document.querySelectorAll('#tc-mh-menu-langs [data-mh-lang]').forEach((b) => {
      const active = b.getAttribute('data-mh-lang') === curLang;
      b.style.backgroundColor = active ? '#0071e3' : 'var(--bg-card)';
      b.style.borderColor = active ? '#0071e3' : 'var(--border-color)';
      b.style.color = active ? '#ffffff' : 'var(--text-main)';
    });

    const isDark = document.documentElement.classList.contains('dark');
    const tIcon = document.getElementById('tc-mh-menu-theme-icon');
    const tLbl = document.getElementById('tc-mh-menu-theme-lbl');
    if (tIcon) tIcon.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-blue-500';
    if (tLbl) tLbl.textContent = isDark ? 'Light' : 'Dark';

    /* Sync status dot on [☰] button */
    const dot = document.querySelector('#tc-mh-burger-btn .tc-mh-burger-dot');
    if (dot) {
      const bodyCls = document.body.className;
      if (bodyCls.includes('net-offline')) dot.style.background = '#ef4444';
      else if (bodyCls.includes('net-slow')) dot.style.background = '#f59e0b';
      else if (bodyCls.includes('tc-lite-mode')) dot.style.background = '#10b981';
      else dot.style.background = '#0071e3';
    }
  }

  function closeMobileMenu() {
    document.getElementById('tc-mh-menu')?.classList.add('tc-mh-menu-hidden');
  }

  function toggleMobileMenu(e) {
    if (e) e.stopPropagation();
    ensureMobileMenuPopover();
    const menu = document.getElementById('tc-mh-menu');
    const btn = document.getElementById('tc-mh-burger-btn');
    if (!menu || !btn) return;

    const isOpen = !menu.classList.contains('tc-mh-menu-hidden');
    if (isOpen) {
      closeMobileMenu();
      return;
    }

    syncMobileMenuState();
    const rect = btn.getBoundingClientRect();
    menu.style.top = `${Math.round(rect.bottom + 8)}px`;
    menu.classList.remove('tc-mh-menu-hidden');
  }

  function updateSolarPillScroll() {
    if (window.innerWidth >= 768) return;
    const solarPill = document.getElementById('apple-solar-pill');
    if (!solarPill) return;
    const activeSlot = solarPill.querySelector('.tc-solar-slot.active');
    if (!activeSlot) return;

    activeSlot.classList.remove('tc-solar-is-marquee');
    activeSlot.style.removeProperty('--tc-solar-scroll');

    requestAnimationFrame(() => {
      const overflow = activeSlot.scrollWidth - solarPill.clientWidth;
      if (overflow > 3) {
        activeSlot.style.setProperty('--tc-solar-scroll', `-${overflow + 8}px`);
        activeSlot.classList.add('tc-solar-is-marquee');
      }
    });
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
      if (brand) {
        brand.classList.add('tc-mh-brand');
        const brandRight = brand.querySelector('div:last-child');
        if (brandRight && !document.getElementById('tc-mh-brand-alt')) {
          const altSpan = document.createElement('span');
          altSpan.id = 'tc-mh-brand-alt';
          brandRight.appendChild(altSpan);
        }
      }
      const clock = row1.querySelector('.tc-clock-pill') ||
        Array.from(row1.children).find((el) => el !== brand && el.id !== 'dynamic-island-wrapper' && /\d{1,2}:\d{2}/.test(el.textContent || ''));
      if (clock) clock.classList.add('tc-mh-clock');
    }

    if (row2) {
      row2.classList.add('tc-mh-row2');
      const refreshBtn = document.getElementById('global-refresh-btn');
      const controlsPill = refreshBtn
        ? Array.from(row2.children).find((ch) => ch === refreshBtn || ch.contains(refreshBtn))
        : null;

      if (controlsPill) {
        controlsPill.classList.add('tc-mh-controls');
        const innerContainer = refreshBtn.parentElement;
        if (innerContainer) {
          Array.from(innerContainer.children).forEach((ch) => {
            if (ch.id === 'tc-mh-burger-btn' || ch.classList.contains('tc-mh-burger-div')) return;
            const isSos = /sos/i.test((ch.textContent || '') + ' ' + ch.id + ' ' + (ch.getAttribute('onclick') || ''));
            if (isSos) {
              ch.classList.add('tc-mh-sos-btn');
            } else {
              ch.classList.add('tc-mh-hide-native');
            }
          });

          if (!document.getElementById('tc-mh-burger-btn')) {
            const div = document.createElement('span');
            div.className = 'tc-mh-burger-div';
            div.setAttribute('aria-hidden', 'true');

            const burger = document.createElement('button');
            burger.type = 'button';
            burger.id = 'tc-mh-burger-btn';
            burger.title = 'Menu: Speed, Language, Settings & Theme';
            burger.innerHTML = '<i class="fa-solid fa-bars"></i><span class="tc-mh-burger-dot"></span>';
            burger.addEventListener('click', toggleMobileMenu);

            innerContainer.appendChild(div);
            innerContainer.appendChild(burger);
          }
        }
      }
    }

    syncMobileMenuState();
    updateSolarPillScroll();
  }

  function init() {
    injectMobileHeaderStyles();
    ensureMobileMenuPopover();
    tagMobileHeaderElements();
    scheduleBrandCycle();

    const header = document.querySelector('header.apple-header');
    if (header && typeof MutationObserver !== 'undefined') {
      let t = null;
      new MutationObserver(() => {
        if (t) clearTimeout(t);
        t = setTimeout(tagMobileHeaderElements, 40);
      }).observe(header, {
        childList: true,
        subtree: true
      });
    }

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(syncMobileMenuState).observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
    }

    [250, 700, 1200].forEach((ms) => setTimeout(tagMobileHeaderElements, ms));
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 768) {
        closeMobileMenu();
        brandPhase = 0;
        applyBrandPhase();
      }
      updateSolarPillScroll();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
