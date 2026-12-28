
/* epaper-hub.js — Multi-Page Broadsheet + Free-Draw Print Ads + Blended News Photos (PART 1 OF 2) */
(function () {
  const NEWS_API = 'https://news-lemon-two.vercel.app/api/news';
  const BASE_URL = 'https://tastyandcomfort.github.io/news/';
  const DESKTOP_BP = 1024;
  const ENABLE_TAB_SWIPE = true;
  const PRIMARY_KEYS = new Set(['news', 'shorts', 'wanted']);
  const BUILTIN_KEYS = new Set(['news', 'shorts', 'press', 'wanted', 'video', 'osint', 'jobs', 'epaper']);
  const BUILTIN_VIEW_GAP = {
    news: 'gap-6',
    shorts: 'gap-3',
    press: 'gap-6',
    wanted: 'gap-6',
    osint: 'gap-6',
    jobs: 'gap-6',
    epaper: 'gap-5'
  };

  let currentEditionDate = getTodayIstStr();
  let currentEditionData = null;
  let currentZoom = 100;
  let readerFontScale = 100;
  let readerPaperTone = 'paper';
  let activeReaderArticle = null;
  let epaperInitialized = false;
  let lastViewportIsDesktop = null;
  let activeIntentTab = 'news';

  // Free-Draw Ad Box Designer State
  let drawAdMode = false;
  let drawnAdRect = {
    page: 1,
    pdfX: 10,
    pdfY: 225,
    pdfWidthMm: 190,
    pdfHeightMm: 45,
    layoutMode: 'auto', // 'auto' | 'custom'
    textPos: 'right',   // 'right' | 'bottom' | 'overlay' | 'none'
    imgShare: 48,       // % of ad box occupied by photo
    imgZoom: 100,       // % zoom
    imgPanX: 0,         // -50 to +50
    imgPanY: 0          // -50 to +50
  };

  const MORE_TAB_LABELS = {
    epaper: 'E-Paper',
    research: 'Research',
    corporate: 'Corporate',
    press: 'Press Releases',
    video: 'TV & Media',
    osint: 'Radar',
    jobs: 'Find Jobs'
  };

  function getTodayIstStr() {
    const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
    return ist.toISOString().slice(0, 10);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function decodeHtml(str) {
    return String(str || '')
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#0*39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/gi, ' ');
  }

  function stripTags(html) {
    return decodeHtml(String(html || '').replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatDisplayDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return dt.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }

  function formatShortDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }

  function shiftDate(dateStr, deltaDays) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
    return dt.toISOString().slice(0, 10);
  }

  /* =========================================================================
     UNIVERSAL RESPONSIVE NAV CONTROLLER
     ========================================================================= */
  function extractCleanBtnLabel(btn) {
    if (!btn) return '';
    const clone = btn.cloneNode(true);
    clone.querySelectorAll('.tc-more-badge, .bg-blue-500\\/15').forEach((el) => el.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function getTabKeyForBtn(btn) {
    if (!btn) return '';
    if (btn.dataset.tcTabKey) return btn.dataset.tcTabKey;
    const id = btn.id || '';
    if (id === 'tab-btn-news') return 'news';
    if (id === 'tab-btn-shorts') return 'shorts';
    if (id === 'tab-btn-wanted') return 'wanted';
    if (id === 'tab-btn-epaper') return 'epaper';
    if (id === 'tab-btn-press') return 'press';
    if (id === 'tab-btn-video') return 'video';
    if (id === 'tab-btn-osint') return 'osint';
    if (id === 'tab-btn-jobs') return 'jobs';
    if (id === 'tab-btn-research' || /\bresearch\b/i.test(btn.textContent || '')) return 'research';
    if (id === 'tab-btn-corporate' || /\bcorporate\b/i.test(btn.textContent || '')) return 'corporate';
    if (id.startsWith('tab-btn-')) return id.slice(8);
    const txtSlug = extractCleanBtnLabel(btn).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return txtSlug || 'extra';
  }

  function getAllNavButtons() {
    const nav = document.getElementById('tc-main-nav');
    const menu = document.getElementById('tc-more-menu');
    const list = [];
    if (nav) list.push(...Array.from(nav.querySelectorAll('button')));
    if (menu) list.push(...Array.from(menu.querySelectorAll('button')));
    return list.filter((b) => b.id !== 'tab-btn-more');
  }

  function findBtnByKey(key) {
    return getAllNavButtons().find((b) => getTabKeyForBtn(b) === key) || null;
  }

  function getDynamicViewSections() {
    const mainCol = document.querySelector('main .lg\\:col-span-8');
    if (!mainCol) return [];
    const builtInIds = new Set([
      'view-news', 'view-shorts', 'view-press', 'view-wanted',
      'view-video', 'view-osint', 'view-jobs', 'view-epaper'
    ]);
    return Array.from(mainCol.children).filter((el) => !builtInIds.has(el.id));
  }

  function hideDynamicAddonViews(exceptKey = '') {
    getDynamicViewSections().forEach((el) => {
      if (exceptKey && el.id && el.id.toLowerCase().includes(exceptKey)) return;
      el.style.display = '';
      el.classList.add('hidden');
      el.classList.remove('flex');
    });
  }

  function restoreFlexGapOnBuiltinView(tab) {
    const gapCls = BUILTIN_VIEW_GAP[tab];
    const el = document.getElementById(`view-${tab}`);
    if (!el || !gapCls) return;
    el.style.display = '';
    el.classList.remove('hidden');
    el.classList.add('flex', 'flex-col', gapCls);
  }

  function ensureEpaperSection() {
    let sec = document.getElementById('view-epaper');
    if (!sec) {
      const col = document.querySelector('main .lg\\:col-span-8');
      if (col) {
        sec = document.createElement('section');
        sec.id = 'view-epaper';
        sec.className = 'hidden flex-col gap-5';
        col.appendChild(sec);
      }
    }
    return sec;
  }

  function applyBlueActiveStyle(btn) {
    if (!btn) return;
    btn.classList.add('tab-btn', 'active-tab');
    btn.classList.remove('active-tab-red');
    btn.style.backgroundColor = '#0071e3';
    btn.style.color = '#ffffff';
    btn.style.boxShadow = '0 2px 8px rgba(0, 113, 227, 0.35)';
  }

  function applyRedActiveStyle(btn) {
    if (!btn) return;
    btn.classList.add('tab-btn', 'active-tab-red');
    btn.classList.remove('active-tab');
    btn.style.backgroundColor = '#dc2626';
    btn.style.color = '#ffffff';
    btn.style.boxShadow = '0 2px 10px rgba(220, 38, 38, 0.35)';
  }

  function resetAllNonActiveButtons(exceptKey) {
    getAllNavButtons().forEach((b) => {
      if (getTabKeyForBtn(b) === exceptKey) return;
      b.classList.remove('active-tab', 'active-tab-red', 'bg-blue-600', 'text-white');
      b.style.backgroundColor = 'transparent';
      b.style.color = 'var(--text-sub)';
      b.style.boxShadow = 'none';
    });
  }

  function isBtnVisuallyActive(btn) {
    if (!btn) return false;
    if (btn.classList.contains('active-tab') || btn.classList.contains('active-tab-red')) return true;
    const inlineBg = (btn.style.backgroundColor || '').toLowerCase();
    if (inlineBg.includes('0, 113, 227') || inlineBg.includes('#0071e3') || inlineBg.includes('37, 99, 235')) return true;
    try {
      const compBg = window.getComputedStyle(btn).backgroundColor;
      if (compBg && compBg !== 'rgba(0, 0, 0, 0)' && compBg !== 'transparent') {
        return compBg.includes('0, 113, 227') || compBg.includes('37, 99, 235') || compBg.includes('59, 130, 246');
      }
    } catch {}
    return false;
  }

  function activateEpaperTabDirectly() {
    activeIntentTab = 'epaper';
    const viewEpaper = ensureEpaperSection();
    ['view-news', 'view-shorts', 'view-press', 'view-wanted', 'view-osint', 'view-jobs'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.classList.remove('flex'); el.style.display = ''; }
    });
    hideDynamicAddonViews();

    if (viewEpaper) {
      viewEpaper.style.display = '';
      viewEpaper.classList.remove('hidden');
      viewEpaper.classList.add('flex', 'flex-col', 'gap-5');
    }

    resetAllNonActiveButtons('epaper');
    applyBlueActiveStyle(document.getElementById('tab-btn-epaper'));
    window.syncMoreMenuUI('epaper');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.initOrRefreshEpaperTab();
  }

  function enforceBuiltinTabVisuals(tab) {
    hideDynamicAddonViews();
    const viewEp = document.getElementById('view-epaper');
    if (viewEp && tab !== 'epaper') {
      viewEp.classList.add('hidden');
      viewEp.classList.remove('flex');
    }

    restoreFlexGapOnBuiltinView(tab);
    ['news', 'shorts', 'press', 'wanted', 'osint', 'jobs', 'epaper'].forEach((k) => {
      if (k !== tab) {
        const other = document.getElementById(`view-${k}`);
        if (other) other.style.display = '';
      }
    });

    resetAllNonActiveButtons(tab);
    const activeBtn = findBtnByKey(tab);
    if (activeBtn) {
      if (tab === 'wanted') applyRedActiveStyle(activeBtn);
      else applyBlueActiveStyle(activeBtn);
    }
    window.syncMoreMenuUI(tab);
  }

  function installSwitchMainTabGuard() {
    if (typeof window.switchMainTab !== 'function' || window.switchMainTab._tcEpaperGuarded) return;
    const origSwitch = window.switchMainTab;
    const guarded = function (tab) {
      activeIntentTab = tab;

      if (tab === 'epaper') {
        try { origSwitch.apply(this, arguments); } catch {}
        activateEpaperTabDirectly();
        return;
      }

      if (BUILTIN_KEYS.has(tab)) {
        hideDynamicAddonViews();
      }

      try { origSwitch.apply(this, arguments); } catch {}

      if (BUILTIN_KEYS.has(tab)) {
        enforceBuiltinTabVisuals(tab);
      } else {
        const viewEp = document.getElementById('view-epaper');
        if (viewEp) { viewEp.classList.add('hidden'); viewEp.classList.remove('flex'); }

        const customView = document.getElementById(`view-${tab}`);
        const customBtn = findBtnByKey(tab);
        if (customView) {
          ['view-news', 'view-shorts', 'view-press', 'view-wanted', 'view-osint', 'view-jobs', 'view-epaper'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
          });
          hideDynamicAddonViews(tab);
          customView.style.display = '';
          customView.classList.remove('hidden');
          customView.classList.add('flex');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        if (customBtn) {
          resetAllNonActiveButtons(tab);
          applyBlueActiveStyle(customBtn);
          window.syncMoreMenuUI(tab, customBtn.dataset.tcTabLabel || extractCleanBtnLabel(customBtn));
        }
      }
    };
    guarded._tcEpaperGuarded = true;
    window.switchMainTab = guarded;
  }

  function wireTabButton(btn) {
    if (!btn || btn.id === 'tab-btn-more') return;
    const key = getTabKeyForBtn(btn);
    const cleanLabel = extractCleanBtnLabel(btn);
    btn.classList.add('tab-btn');
    if (cleanLabel) btn.dataset.tcTabLabel = cleanLabel;
    if (btn.dataset.tcNavWired === '1') return;

    btn.dataset.tcNavWired = '1';
    btn.dataset.tcTabKey = key;

    btn.addEventListener(
      'click',
      () => {
        activeIntentTab = key;
        window.closeMoreNavMenu();
        if (!BUILTIN_KEYS.has(key)) {
          const ep = document.getElementById('view-epaper');
          if (ep) { ep.classList.add('hidden'); ep.classList.remove('flex'); }

          const syncActive = () => {
            if (activeIntentTab !== key) return;
            resetAllNonActiveButtons(key);
            applyBlueActiveStyle(btn);
            window.syncMoreMenuUI(key, btn.dataset.tcTabLabel || cleanLabel);
          };
          setTimeout(syncActive, 20);
          setTimeout(syncActive, 100);
        } else {
          hideDynamicAddonViews();
          if (key !== 'epaper') {
            setTimeout(() => {
              if (activeIntentTab === key) enforceBuiltinTabVisuals(key);
            }, 20);
          }
        }
      },
      true
    );
  }

  function styleAsNavTab(btn) {
    if (!btn) return;
    btn.classList.remove('w-full', 'text-left', 'justify-start', 'px-3', 'py-2', 'rounded-xl', 'justify-between');
    btn.classList.add('tab-btn', 'flex-1', 'px-2', 'py-1.5', 'rounded-lg', 'text-center', 'inline-flex', 'items-center', 'justify-center', 'gap-1');
    btn.style.justifyContent = '';
    btn.style.textAlign = '';
    btn.style.width = '';
    const newBadge = btn.querySelector('.bg-blue-500\\/15');
    if (newBadge) newBadge.style.display = 'none';
  }

  function styleAsMoreItem(btn) {
    if (!btn) return;
    btn.classList.remove('sm:flex-1', 'flex-1', 'text-center', 'justify-center', 'px-2', 'py-1.5', 'rounded-lg');
    btn.classList.add('tab-btn', 'w-full', 'px-3', 'py-2', 'rounded-xl', 'text-left', 'inline-flex', 'items-center', 'justify-start');
    btn.style.justifyContent = 'flex-start';
    btn.style.textAlign = 'left';
    const newBadge = btn.querySelector('.bg-blue-500\\/15');
    if (newBadge) {
      newBadge.style.display = '';
      newBadge.style.marginLeft = 'auto';
    }
  }

  function syncResponsiveNavLayout() {
    const nav = document.getElementById('tc-main-nav');
    const menu = document.getElementById('tc-more-menu');
    const moreBtn = document.getElementById('tab-btn-more');
    if (!nav || !menu || !moreBtn) return;

    const navWrap = nav.parentElement;
    if (navWrap) {
      navWrap.classList.remove('max-w-5xl');
      navWrap.classList.add('max-w-6xl');
    }

    const allButtons = getAllNavButtons();
    allButtons.forEach(wireTabButton);

    const byKey = {};
    allButtons.forEach((b) => { byKey[getTabKeyForBtn(b)] = b; });

    const isDesktop = window.innerWidth >= DESKTOP_BP;

    if (isDesktop) {
      window.closeMoreNavMenu();
      moreBtn.style.display = 'none';

      const desktopOrder = ['news', 'shorts', 'research', 'corporate', 'epaper', 'press', 'wanted', 'video', 'osint', 'jobs'];
      desktopOrder.forEach((k) => {
        if (byKey[k]) {
          styleAsNavTab(byKey[k]);
          nav.insertBefore(byKey[k], moreBtn);
        }
      });
      allButtons.forEach((b) => {
        if (!desktopOrder.includes(getTabKeyForBtn(b))) {
          styleAsNavTab(b);
          nav.insertBefore(b, moreBtn);
        }
      });
    } else {
      moreBtn.style.display = '';

      const primaryOrder = ['news', 'shorts', 'wanted'];
      primaryOrder.forEach((k) => {
        if (byKey[k]) {
          styleAsNavTab(byKey[k]);
          nav.insertBefore(byKey[k], moreBtn);
        }
      });

      const moreOrder = ['epaper', 'research', 'corporate', 'press', 'video', 'osint', 'jobs'];
      moreOrder.forEach((k) => {
        if (byKey[k]) {
          styleAsMoreItem(byKey[k]);
          menu.appendChild(byKey[k]);
        }
      });
      allButtons.forEach((b) => {
        const k = getTabKeyForBtn(b);
        if (!primaryOrder.includes(k) && !moreOrder.includes(k)) {
          styleAsMoreItem(b);
          menu.appendChild(b);
        }
      });

      const activeMoreKey = Object.keys(byKey).find(
        (k) => !PRIMARY_KEYS.has(k) && isBtnVisuallyActive(byKey[k])
      );
      if (activeMoreKey) {
        window.syncMoreMenuUI(activeMoreKey, byKey[activeMoreKey]?.dataset?.tcTabLabel);
      }
    }

    lastViewportIsDesktop = isDesktop;
  }

  function positionMoreMenu() {
    const btn = document.getElementById('tab-btn-more');
    const menu = document.getElementById('tc-more-menu');
    if (!btn || !menu) return;
    const rect = btn.getBoundingClientRect();
    const menuW = Math.min(230, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8));
    const top = Math.min(rect.bottom + 8, window.innerHeight - 300);
    menu.style.width = `${menuW}px`;
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  window.toggleMoreNavMenu = function (e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('tc-more-menu');
    if (!menu) return;
    if (menu.classList.contains('hidden')) {
      positionMoreMenu();
      menu.classList.remove('hidden');
    } else {
      menu.classList.add('hidden');
    }
  };

  window.closeMoreNavMenu = function () {
    document.getElementById('tc-more-menu')?.classList.add('hidden');
  };

  window.syncMoreMenuUI = function (activeTab, explicitLabel) {
    window.closeMoreNavMenu();
    const moreBtn = document.getElementById('tab-btn-more');
    const moreLabel = document.getElementById('tab-more-label');
    if (!moreBtn || !moreLabel) return;

    const btnMatch = !PRIMARY_KEYS.has(activeTab) ? findBtnByKey(activeTab) : null;
    const label = !PRIMARY_KEYS.has(activeTab)
      ? (MORE_TAB_LABELS[activeTab] || explicitLabel || btnMatch?.dataset?.tcTabLabel || extractCleanBtnLabel(btnMatch))
      : '';

    if (label && window.innerWidth < DESKTOP_BP) {
      moreBtn.classList.add('active-tab');
      moreBtn.style.backgroundColor = '#0071e3';
      moreBtn.style.color = '#ffffff';
      moreBtn.style.boxShadow = '0 2px 8px rgba(0, 113, 227, 0.35)';
      moreLabel.textContent = label;
    } else {
      moreBtn.classList.remove('active-tab');
      moreBtn.style.backgroundColor = 'transparent';
      moreBtn.style.color = 'var(--text-sub)';
      moreBtn.style.boxShadow = 'none';
      moreLabel.textContent = 'More';
    }
  };

  function observeInjectedNavTabs() {
    const nav = document.getElementById('tc-main-nav');
    if (!nav || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver((mutations) => {
      let hasNewBtn = false;
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeType === 1 && node.tagName === 'BUTTON' && node.dataset.tcNavWired !== '1') {
            hasNewBtn = true;
          }
        });
      }
      if (hasNewBtn) syncResponsiveNavLayout();
    });
    obs.observe(nav, { childList: true });
  }

  /* =========================================================================
     CONFLICT-SAFE HORIZONTAL SWIPE TO SWITCH TABS
     ========================================================================= */
  function getOrderedTabKeys() {
    const order = ['news', 'shorts', 'research', 'corporate', 'epaper', 'press', 'wanted', 'video', 'osint', 'jobs'];
    const allBtns = getAllNavButtons();
    const availableKeys = allBtns.map((b) => getTabKeyForBtn(b));
    const ordered = order.filter((k) => availableKeys.includes(k));
    availableKeys.forEach((k) => {
      if (!ordered.includes(k)) ordered.push(k);
    });
    return ordered;
  }

  function isTargetInsideHorizontalScroller(target) {
    if (!target || target.nodeType !== 1) return false;
    if (drawAdMode && target.closest('#tc-epaper-paper-canvas')) return true;
    if (
      target.closest(
        '.channel-carousel, .wanted-strip-carousel, .desktop-scrollbar, .no-scrollbar, .leaflet-container, #osint-map, #radar-frame-weather, #radar-frame-flight, #active-video-container, #tc-more-menu, input, textarea, select, iframe, video'
      )
    ) {
      return true;
    }
    if (currentZoom > 100 && target.closest('#tc-epaper-zoom-wrap')) return true;

    let el = target;
    while (el && el !== document.body) {
      if (el.scrollWidth > el.clientWidth + 6) {
        const ox = window.getComputedStyle(el).overflowX;
        if (ox === 'auto' || ox === 'scroll') return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  function setupTabSwipeGesture() {
    if (!ENABLE_TAB_SWIPE) return;
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let blocked = false;

    mainEl.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) { blocked = true; return; }
        const anyModalOpen = document.querySelector(
          '#tc-epaper-reader-modal:not(.hidden), #tc-ticker-modal:not(.hidden), #tc-solar-modal:not(.hidden), #tc-sos-modal:not(.hidden), #wanted-dossier-modal:not(.hidden), #cricket-modal:not(.hidden), #notification-prefs-modal:not(.hidden), #tc-more-menu:not(.hidden)'
        );
        if (anyModalOpen || isTargetInsideHorizontalScroller(e.target)) {
          blocked = true;
          return;
        }
        blocked = false;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTime = Date.now();
      },
      { passive: true }
    );

    mainEl.addEventListener(
      'touchend',
      (e) => {
        if (blocked || !e.changedTouches || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        const dt = Date.now() - startTime;

        if (dt > 550 || Math.abs(dx) < 75 || Math.abs(dx) < Math.abs(dy) * 1.9) return;

        const keys = getOrderedTabKeys();
        if (keys.length < 2) return;

        const activeBtn = getAllNavButtons().find((b) => isBtnVisuallyActive(b));
        const currKey = activeBtn ? getTabKeyForBtn(activeBtn) : activeIntentTab;
        const currIdx = keys.indexOf(currKey);
        if (currIdx === -1) return;

        const nextIdx = dx < 0 ? currIdx + 1 : currIdx - 1;
        if (nextIdx < 0 || nextIdx >= keys.length) return;

        const targetKey = keys[nextIdx];
        if (BUILTIN_KEYS.has(targetKey) && typeof window.switchMainTab === 'function') {
          window.switchMainTab(targetKey);
        } else {
          const targetBtn = findBtnByKey(targetKey);
          if (targetBtn) targetBtn.click();
        }
      },
      { passive: true }
    );
  }

  /* =========================================================================
     ASTRONOMICAL SUN & MOON ALMANAC (EDITION CITY: HYDERABAD, TELANGANA)
     ========================================================================= */
  function getLunarInfo(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const targetMs = Date.UTC(y, m - 1, d, 6, 30, 0);
    const knownNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
    const synodicMonth = 29.53058867;
    const daysSince = (targetMs - knownNewMoonMs) / 86400000;
    let age = daysSince % synodicMonth;
    if (age < 0) age += synodicMonth;

    const ratio = age / synodicMonth;
    const illumination = Math.round(((1 - Math.cos(ratio * 2 * Math.PI)) / 2) * 100);

    let phaseName = 'New Moon';
    let icon = '🌑';
    if (age < 1.85 || age >= 27.68) { phaseName = 'New Moon'; icon = '🌑'; }
    else if (age < 5.54) { phaseName = 'Waxing Crescent'; icon = '🌒'; }
    else if (age < 9.23) { phaseName = 'First Quarter'; icon = '🌓'; }
    else if (age < 12.92) { phaseName = 'Waxing Gibbous'; icon = '🌔'; }
    else if (age < 16.61) { phaseName = 'Full Moon'; icon = '🌕'; }
    else if (age < 20.30) { phaseName = 'Waning Gibbous'; icon = '🌖'; }
    else if (age < 23.99) { phaseName = 'Last Quarter'; icon = '🌗'; }
    else { phaseName = 'Waning Crescent'; icon = '🌘'; }

    let daysToFull = (synodicMonth / 2) - age;
    if (daysToFull < -0.5) daysToFull += synodicMonth;
    const fullNote = Math.abs(daysToFull) < 0.7 ? 'Full Moon Today' : `Full Moon in ${Math.max(1, Math.round(daysToFull))}d`;

    const daysToNew = Math.max(0, Math.round(synodicMonth - age));
    const newNote = daysToNew === 0 ? 'New Moon Today' : `New Moon in ${daysToNew}d`;

    return { ageDays: age.toFixed(1), illumination, phaseName, icon, fullNote, newNote };
  }

  function weatherCodeText(code) {
    const map = {
      0: 'Clear Sky', 1: 'Mainly Clear', 2: 'Partly Cloudy', 3: 'Overcast',
      45: 'Foggy', 48: 'Rime Fog', 51: 'Light Drizzle', 53: 'Drizzle',
      61: 'Light Rain', 63: 'Moderate Rain', 65: 'Heavy Rain',
      80: 'Rain Showers', 95: 'Thunderstorm'
    };
    return map[code] || 'Fair Conditions';
  }

  async function fetchSunWeatherForDate(dateStr) {
    const lat = 17.3850;
    const lon = 78.4867;
    const city = 'Hyderabad';
    const moon = getLunarInfo(dateStr);

    const todayStr = getTodayIstStr();
    const diffDays = Math.round((new Date(todayStr) - new Date(dateStr)) / 86400000);
    const endpoint = diffDays > 5
      ? `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weathercode&start_date=${dateStr}&end_date=${dateStr}&timezone=Asia%2FKolkata`
      : `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weathercode,uv_index_max&current=temperature_2m,weathercode,windspeed_10m&start_date=${dateStr}&end_date=${dateStr}&timezone=Asia%2FKolkata`;
    

    let sun = {
      city,
      sunrise: '06:42 AM',
      sunset: '05:49 PM',
      daylight: '11h 07m',
      tempMax: '--',
      tempMin: '--',
      currentTemp: '--',
      condition: 'Clear / Fair',
      uv: '--',
      wind: '--'
    };

    try {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(7000) });
      if (res.ok) {
        const d = await res.json();
        const srIso = d?.daily?.sunrise?.[0];
        const ssIso = d?.daily?.sunset?.[0];
        if (srIso && ssIso) {
          const sr = new Date(srIso);
          const ss = new Date(ssIso);
          sun.sunrise = sr.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          sun.sunset = ss.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const mins = Math.max(0, Math.round((ss - sr) / 60000));
          sun.daylight = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
        }
        if (d?.daily?.temperature_2m_max?.[0] != null) sun.tempMax = `${Math.round(d.daily.temperature_2m_max[0])}°C`;
        if (d?.daily?.temperature_2m_min?.[0] != null) sun.tempMin = `${Math.round(d.daily.temperature_2m_min[0])}°C`;
        if (d?.daily?.weathercode?.[0] != null) sun.condition = weatherCodeText(d.daily.weathercode[0]);
        if (d?.daily?.uv_index_max?.[0] != null) sun.uv = String(Math.round(d.daily.uv_index_max[0]));
        if (d?.current?.temperature_2m != null) sun.currentTemp = `${Math.round(d.current.temperature_2m)}°C`;
        if (d?.current?.windspeed_10m != null) sun.wind = `${Math.round(d.current.windspeed_10m)} km/h`;
      }
    } catch {}

    return { sun, moon };
  }

  /* =========================================================================
     UNIVERSAL ANY-SIZE, FREE-DRAW & BORDERLESS PRINT AD SYSTEM
     ========================================================================= */
  const PDF_SIZE_PRESETS = {
    banner: { cols: 3, heightMm: 38 },
    palm: { cols: 2, heightMm: 74 },
    half: { cols: 3, heightMm: 98 },
    quarter: { cols: 2, heightMm: 94 },
    box: { cols: 1, heightMm: 52 },
    portrait: { cols: 1, heightMm: 112 }
  };

  function resolveSafeAdMedia(raw) {
    const s = String(raw || '').trim();
    if (!s || /^(javascript|data|vbscript):/i.test(s)) return '';
    if (/^\.?\/?ads-media\//i.test(s)) return `./ads/${s.replace(/^\.?\/?/, '')}`;
    if (/^ads\//i.test(s)) return `./${s}`;
    if (/^(https?:\/\/|\.\/|\/)/i.test(s)) return s;
    if (/^[a-z0-9_.\-\/]+\.(jpg|jpeg|png|webp|gif|mp4|webm|mov|m4v)$/i.test(s)) {
      return `./ads/ads-media/${s}`;
    }
    return '';
  }

  function isAdEligibleNow(ad) {
    if (!ad || ad.active !== true || !ad.title) return false;
    const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
    const todayIst = nowIst.toISOString().slice(0, 10);
    const hourIst = nowIst.getUTCHours();
    if (ad.startsAt && String(ad.startsAt) > todayIst) return false;
    if (ad.expiresAt && String(ad.expiresAt) < todayIst) return false;
    if (typeof ad.startHour === 'number' && hourIst < ad.startHour) return false;
    if (typeof ad.endHour === 'number' && hourIst > ad.endHour) return false;
    return true;
  }

  function parsePdfPlacement(rawSlot) {
    let s = String(rawSlot || '').trim().toLowerCase()
      .replace(/^epaper-/, '')
      .replace(/_/g, '-')
      .replace(/\s+/g, '-')
      .replace(/middel/g, 'middle')
      .replace(/corn[eo]r/g, '')
      .replace(/left-top/g, 'top-left')
      .replace(/right-top/g, 'top-right')
      .replace(/left-bottom/g, 'bottom-left')
      .replace(/right-bottom/g, 'bottom-right')
      .replace(/bottom-center/g, 'bottom-mid')
      .replace(/mid-left/g, 'left-mid')
      .replace(/mid-right/g, 'right-mid')
      .replace(/center-mid/g, 'center')
      .replace(/--+/g, '-')
      .replace(/^-|-$/g, '');

    if (!s) return { page: 1, pos: 'bottom' };

    let page = 1;
    let pos = s;
    if (/^(front|page1|p1)(-|$)/.test(s)) {
      page = 1;
      pos = s.replace(/^(front|page1|p1)-?/, '') || 'bottom';
    } else if (/^(page2|p2)(-|$)/.test(s)) {
      page = 2;
      pos = s.replace(/^(page2|p2)-?/, '') || 'middle';
    } else if (/^(page3|p3)(-|$)/.test(s)) {
      page = 3;
      pos = s.replace(/^(page3|p3)-?/, '') || 'bottom';
    } else if (/^(page|p)(\d+)(-|$)/.test(s)) {
      const m = s.match(/^(?:page|p)(\d+)-?(.*)$/);
      page = Math.max(1, Number(m?.[1] || 1));
      pos = m?.[2] || 'bottom';
    } else {
      return { page: 1, pos: 'bottom' };
    }

    if (pos === 'mid') pos = 'middle';
    return { page, pos };
  }

  function extractSlotRaw(ad) {
    if (ad.pdfSlot && String(ad.pdfSlot).trim()) return String(ad.pdfSlot).trim();
    const slots = Array.isArray(ad.slots) ? ad.slots.map((s) => String(s).trim()) : [];
    const customSlot = slots.find((s) => /^(epaper-|front-|page\d+-|p\d+-)/i.test(s));
    return customSlot || 'front-bottom';
  }

  function formatDisplayUrlHost(rawUrl) {
    try {
      const u = new URL(rawUrl);
      if (/wa\.me|whatsapp\.com/i.test(u.hostname)) {
        const digits = u.pathname.replace(/\D/g, '');
        if (digits.length >= 10) {
          return digits.startsWith('91') && digits.length === 12
            ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`
            : `+${digits}`;
        }
        return 'Chat on WhatsApp';
      }
      return u.hostname.replace(/^www\./i, '');
    } catch {
      return '';
    }
  }

  function preparePdfAdObject(ad) {
    if (!ad) return null;
    const mediaUrl =
      ad.resolvedPosterUrl ||
      (ad.resolvedMediaType === 'image' ? ad.resolvedMediaUrl : '') ||
      resolveSafeAdMedia(ad.poster || ad.image || ad.media || '');
    const isVideoFile = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(mediaUrl);

    const primaryUrl = ad.resolvedUrl && ad.resolvedUrl !== '#' ? ad.resolvedUrl : (ad.url || '');
    const secondaryUrl = ad.resolvedSecondaryUrl && ad.resolvedSecondaryUrl !== '#' ? ad.resolvedSecondaryUrl : (ad.secondaryUrl || '');

    const rawSlot = extractSlotRaw(ad);
    const placement = parsePdfPlacement(rawSlot);
    const pageNum = ad.pdfPage != null ? Math.max(1, Number(ad.pdfPage)) : placement.page;

    const sizeKey = String(ad.pdfSize || '').trim().toLowerCase()
      .replace(/plam/g, 'palm')
      .replace(/potr[ai]te?/g, 'portrait')
      .replace(/landscap$/g, 'landscape');
    const preset = PDF_SIZE_PRESETS[sizeKey] || null;

    const aspectHint = String(ad.aspect || sizeKey || 'auto').toLowerCase()
      .replace(/potr[ai]te?/g, 'portrait')
      .replace(/landscap$/g, 'landscape');

    let defaultCols = 3;
    let defaultH = 42;
    const pos = placement.pos;

    if (pos === 'top' || pos === 'bottom' || pos === 'middle') {
      defaultCols = aspectHint === 'portrait' ? 1 : 3;
      defaultH = pos === 'top' ? 34 : (aspectHint === 'portrait' ? 108 : 40);
    } else if (pos === 'center') {
      defaultCols = 1;
      defaultH = aspectHint === 'portrait' ? 108 : 64;
    } else if (pos === 'side' || pos === 'col' || pos.startsWith('top-') || pos.startsWith('bottom-')) {
      defaultCols = 1;
      defaultH = aspectHint === 'portrait' ? 104 : 52;
    } else if (pos === 'right-mid' || pos === 'left-mid') {
      defaultCols = aspectHint === 'portrait' ? 1 : 2;
      defaultH = aspectHint === 'portrait' ? 112 : 74;
    }

    const cols = Math.min(3, Math.max(1, Number(ad.pdfCols || preset?.cols || defaultCols)));
    const heightMm = Math.min(250, Math.max(20, Number(ad.pdfHeightMm || preset?.heightMm || defaultH)));
    const customX = ad.pdfX != null && Number.isFinite(Number(ad.pdfX)) ? Number(ad.pdfX) : null;
    const customY = ad.pdfY != null && Number.isFinite(Number(ad.pdfY)) ? Number(ad.pdfY) : null;
    const customW = ad.pdfWidthMm != null && Number.isFinite(Number(ad.pdfWidthMm)) ? Number(ad.pdfWidthMm) : null;
    const isFreeform = customX !== null && customY !== null && customW !== null;

    return {
      id: ad.id || ad.title,
      page: pageNum,
      pos: isFreeform ? 'freeform' : pos,
      slotKey: isFreeform ? `${pageNum}:freeform:${ad.id || Math.random()}` : `${pageNum}:${pos}`,
      isFreeform,
      customX,
      customY,
      customW,
      cols,
      heightMm,
      aspect: aspectHint,
      layoutMode: ad.layoutMode === 'custom' ? 'custom' : 'auto',
      textPos: ad.textPos || 'auto', // 'auto' | 'right' | 'bottom' | 'overlay' | 'none'
      imgShare: Math.min(100, Math.max(20, Number(ad.imgShare || 50))),
      imgZoom: Math.min(250, Math.max(50, Number(ad.imgZoom || 100))),
      imgPanX: Math.min(50, Math.max(-50, Number(ad.imgPanX || 0))),
      imgPanY: Math.min(50, Math.max(-50, Number(ad.imgPanY || 0))),
      title: ad.title || '',
      subtitle: ad.text || '',
      details: ad.backText || ad.text || '',
      badge: ad.badge || 'Sponsored',
      cta: ad.cta || 'Visit Website',
      url: /^https?:\/\//i.test(primaryUrl) ? primaryUrl : '',
      secondaryCta: ad.secondaryCta || '',
      secondaryUrl: /^https?:\/\//i.test(secondaryUrl) ? secondaryUrl : '',
      phone: ad.phone || '',
      promoCode: ad.promoCode || '',
      imageUrl: isVideoFile ? '' : mediaUrl,
      house: ad.house === true
    };
  }

  /* Loads Full-HD image with optional Zoom & Pan adjustments */
  function loadHdAdImage(url, aspectHint = 'auto', preferLandscapeWide = false, zoomPct = 100, panX = 0, panY = 0, timeoutMs = 4000) {
    return new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let done = false;
      const finish = (val) => { if (!done) { done = true; resolve(val); } };
      const timer = setTimeout(() => finish(null), timeoutMs);

      img.onload = () => {
        clearTimeout(timer);
        try {
          const natRatio = (img.naturalWidth || 16) / (img.naturalHeight || 9);
          let targetRatio = natRatio;

          if (aspectHint === 'portrait') {
            targetRatio = Math.min(0.95, Math.max(0.52, natRatio));
          } else if (aspectHint === 'landscape' || preferLandscapeWide) {
            targetRatio = Math.max(1.35, Math.min(2.35, natRatio));
          } else {
            targetRatio = Math.max(0.52, Math.min(2.35, natRatio));
          }

          const longSide = 1600;
          const w = targetRatio >= 1 ? longSide : Math.round(longSide * targetRatio);
          const h = targetRatio >= 1 ? Math.round(longSide / targetRatio) : longSide;

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');

          ctx.fillStyle = '#fcfaf4';
          ctx.fillRect(0, 0, w, h);

          let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
          if (natRatio > targetRatio) {
            sw = img.naturalHeight * targetRatio;
            sx = (img.naturalWidth - sw) / 2;
          } else {
            sh = img.naturalWidth / targetRatio;
            sy = (img.naturalHeight - sh) / 2;
          }

          // Apply custom Zoom & Pan if configured
          const z = Math.max(0.5, (zoomPct || 100) / 100);
          if (z > 1) {
            const zoomedW = sw / z;
            const zoomedH = sh / z;
            sx += (sw - zoomedW) / 2;
            sy += (sh - zoomedH) / 2;
            sw = zoomedW;
            sh = zoomedH;
          }
          const shiftX = ((panX || 0) / 100) * sw;
          const shiftY = ((panY || 0) / 100) * sh;
          sx = Math.max(0, Math.min(img.naturalWidth - sw, sx - shiftX));
          sy = Math.max(0, Math.min(img.naturalHeight - sh, sy - shiftY));

          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
          finish({ dataUrl: canvas.toDataURL('image/jpeg', 0.94), ratio: w / h, isPortrait: targetRatio < 1.0 });
        } catch {
          finish(null);
        }
      };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = url;
    });
  }

  /* Loads news story images to blend directly inside news paragraphs */
  function loadStoryPhoto(url, timeoutMs = 3000) {
    return new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let done = false;
      const finish = (val) => { if (!done) { done = true; resolve(val); } };
      const timer = setTimeout(() => finish(null), timeoutMs);

      img.onload = () => {
        clearTimeout(timer);
        try {
          if ((img.naturalWidth || 0) < 120 || (img.naturalHeight || 0) < 80) {
            finish(null);
            return;
          }
          const targetRatio = 16 / 9;
          const w = 960;
          const h = 540;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#f2efe6';
          ctx.fillRect(0, 0, w, h);

          const natRatio = img.naturalWidth / img.naturalHeight;
          let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
          if (natRatio > targetRatio) {
            sw = img.naturalHeight * targetRatio;
            sx = (img.naturalWidth - sw) / 2;
          } else {
            sh = img.naturalWidth / targetRatio;
            sy = (img.naturalHeight - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
          finish({ dataUrl: canvas.toDataURL('image/jpeg', 0.88), ratio: targetRatio });
        } catch {
          finish(null);
        }
      };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = url;
    });
  }

  async function resolveEpaperPdfAds() {
    let rawAds = [];
    try {
      const res = await fetch(`./ads/ads.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const raw = await res.json();
        rawAds = Array.isArray(raw) ? raw : (Array.isArray(raw?.ads) ? raw.ads : []);
      }
    } catch {}

    if (rawAds.length === 0 && typeof window.tcGetAdsForSlot === 'function') {
      try { rawAds = window.tcGetAdsForSlot('epaper') || []; } catch {}
    }

    const eligible = rawAds.filter((ad) => {
      if (!isAdEligibleNow(ad)) return false;
      const slots = Array.isArray(ad.slots)
        ? ad.slots.map((s) => String(s).trim().toLowerCase())
        : [String(ad.slot || '').trim().toLowerCase()];
      const hasPdfSlot = Boolean(ad.pdfSlot && String(ad.pdfSlot).trim()) || ad.pdfX != null;
      return hasPdfSlot || slots.includes('epaper') || slots.some((s) => /^(epaper-|front-|page\d+-|p\d+-)/.test(s));
    });

    const paid = eligible.filter((a) => a.house !== true);
    const pool = paid.length > 0 ? paid : eligible.filter((a) => a.house === true);

    const grouped = {};
    const preparedList = [];
    pool.forEach((raw) => {
      const prep = preparePdfAdObject(raw);
      if (!prep) return;
      if (!grouped[prep.slotKey]) grouped[prep.slotKey] = [];
      grouped[prep.slotKey].push({ raw, prep });
    });

    Object.keys(grouped).forEach((sKey) => {
      const arr = grouped[sKey];
      if (!arr || arr.length === 0) return;
      let chosen = arr[0];
      if (arr.length > 1) {
        const rotSec = Math.max(5, Number(arr[0].raw.rotateSeconds || 20));
        const idx = Math.floor(Date.now() / (rotSec * 1000)) % arr.length;
        chosen = arr[idx];
      }
      preparedList.push(chosen.prep);
    });

    await Promise.all(
      preparedList
        .filter((ad) => ad.imageUrl)
        .map(async (ad) => {
          const preferWide = (ad.customW ? ad.customW >= 130 : ad.cols === 3) && ad.heightMm <= 54 && ad.aspect !== 'portrait';
          ad.imagePack = await loadHdAdImage(
            ad.imageUrl,
            ad.aspect,
            preferWide,
            ad.imgZoom,
            ad.imgPanX,
            ad.imgPanY
          );
        })
    );

    return preparedList;
  }

  /* =========================================================================
     DATA COMPILER (LOCAL + NATIONAL + WORLD + BUSINESS + TECH + SPORTS + BULLETINS + JOBS)
     ========================================================================= */
  async function fetchNewsScope(scope) {
    try {
      const res = await fetch(`${NEWS_API}?scope=${scope}`, { signal: AbortSignal.timeout(6500) });
      if (!res.ok) return [];
      const xml = await res.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      return items.map((item, idx) => {
        const title = stripTags(item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/^\[\d+\]\s*/, '');
        const link = decodeHtml(item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '').trim();
        const descRaw = item.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';
        const cleanedSummary = stripTags(descRaw)
          .replace(/\s*The post .*? first appeared on .*?\.?\s*$/i, '')
          .trim();
        const summary = cleanedSummary || title;
        const source = stripTags(item.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '') || 'T&C Wire';
        const imgRaw =
          item.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
          item.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
          descRaw.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] || '';
        const image = imgRaw && /^https?:\/\//i.test(decodeHtml(imgRaw))
          ? decodeHtml(imgRaw).replace(/^http:\/\//i, 'https://')
          : '';
        let dateIso = '';
        if (pubDate) {
          const parsed = new Date(pubDate);
          if (!isNaN(parsed.getTime())) {
            dateIso = new Date(parsed.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
          }
        }
        return { id: `${scope}-${idx}`, scope, title, summary, link, source, pubDate, dateIso, image };
      }).filter(a => a.title.length > 8);
    } catch {
      return [];
    }
  }

  async function fetchQuickSection(category, limit = 10) {
    try {
      const res = await fetch(`${NEWS_API}?scope=quick&category=${encodeURIComponent(category)}&page=1&pageSize=${limit}`, {
        signal: AbortSignal.timeout(5500)
      });
      if (!res.ok) return [];
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      return items.map((x, i) => ({
        id: `${category}-${i}`,
        scope: category,
        title: stripTags(x.title || ''),
        summary: stripTags(x.summary || x.title || ''),
        link: x.link || '',
        source: x.publisher || category,
        pubDate: x.pubDate || '',
        image: x.image || ''
      })).filter(a => a.title.length > 8);
    } catch {
      return [];
    }
  }

  async function fetchBulletinsAndJobs() {
    const t = Date.now();
    const [bRes, jRes] = await Promise.allSettled([
      fetch(`./bulletins.json?t=${t}`, { cache: 'no-store' }),
      fetch(`./manual-jobs.json?t=${t}`, { cache: 'no-store' })
    ]);
    const bRaw = (bRes.status === 'fulfilled' && bRes.value.ok) ? await bRes.value.json() : [];
    const jRaw = (jRes.status === 'fulfilled' && jRes.value.ok) ? await jRes.value.json() : [];

    const bulletins = (Array.isArray(bRaw) ? bRaw : (Array.isArray(bRaw?.bulletins) ? bRaw.bulletins : []))
      .map((b, i) => ({
        id: `bul-${i}`,
        title: b.title || b.headline || 'T&C Bulletin',
        summary: b.summary || b.description || b.content || '',
        category: b.category || 'Official Bulletin',
        date: b.date || b.publishedAt || ''
      }));

    const todayIso = getTodayIstStr();
    const jobs = (Array.isArray(jRaw) ? jRaw : (Array.isArray(jRaw?.jobs) ? jRaw.jobs : []))
      .filter(j => j?.title && (!j.status || String(j.status).toLowerCase() === 'active') && (!j.expiresAt || String(j.expiresAt) >= todayIso))
      .map((j, i) => ({
        id: j.id || `job-${i}`,
        title: j.title,
        company: j.company || 'Verified Employer',
        location: j.location || 'Telangana / India',
        eligibility: j.eligibility || 'Check details',
        salary: j.salary || 'As per norms'
      }));

    return { bulletins, jobs };
  }

  function saveLocalEditionCache(dateStr, edition) {
    try {
      localStorage.setItem(`tc_epaper_v2_${dateStr}`, JSON.stringify(edition));
      const dates = JSON.parse(localStorage.getItem('tc_epaper_dates') || '[]');
      if (!dates.includes(dateStr)) {
        dates.unshift(dateStr);
        localStorage.setItem('tc_epaper_dates', JSON.stringify(dates.slice(0, 30)));
      }
    } catch {}
  }

  function getAvailableSavedDates() {
    try {
      return JSON.parse(localStorage.getItem('tc_epaper_dates') || '[]');
    } catch {
      return [];
    }
  }

  async function loadEditionForDate(dateStr) {
    const todayStr = getTodayIstStr();
    currentEditionDate = dateStr;

    if (dateStr !== todayStr) {
      try {
        const archRes = await fetch(`./epaper/${dateStr}.json?t=${Date.now()}`, { cache: 'no-store' });
        if (archRes.ok) {
          const arch = await archRes.json();
          if (arch && (arch.local?.length || arch.national?.length || arch.world?.length)) {
            if (!arch.almanac) arch.almanac = await fetchSunWeatherForDate(dateStr);
            if (arch.almanac?.sun) arch.almanac.sun.city = 'Hyderabad';
            arch.sourceMode = 'Archived Repo Edition';
            currentEditionData = arch;
            return arch;
          }
        }
      } catch {}

      try {
        const cachedRaw = localStorage.getItem(`tc_epaper_v2_${dateStr}`) || localStorage.getItem(`tc_epaper_v1_${dateStr}`);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (!cached.almanac) cached.almanac = await fetchSunWeatherForDate(dateStr);
          if (cached.almanac?.sun) cached.almanac.sun.city = 'Hyderabad';
          cached.sourceMode = 'Device Saved Edition';
          currentEditionData = cached;
          return cached;
        }
      } catch {}
    }

    const [localAll, natAll, worldAll, bizAll, techAll, sportsAll, bj, almanac] = await Promise.all([
      fetchNewsScope('local'),
      fetchNewsScope('national'),
      fetchNewsScope('world'),
      dateStr === todayStr ? fetchQuickSection('business', 10) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('tech', 10) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('sports', 10) : Promise.resolve([]),
      fetchBulletinsAndJobs(),
      fetchSunWeatherForDate(dateStr)
    ]);

    let local = localAll;
    let national = natAll;
    let world = worldAll;
    let sourceMode = dateStr === todayStr ? 'Live Daily Broadsheet' : 'Date-Filtered Feed';

    if (dateStr !== todayStr) {
      const fl = localAll.filter(a => a.dateIso === dateStr);
      const fn = natAll.filter(a => a.dateIso === dateStr);
      const fw = worldAll.filter(a => a.dateIso === dateStr);
      if (fl.length + fn.length + fw.length > 0) {
        local = fl;
        national = fn;
        world = fw;
      } else {
        local = [];
        national = [];
        world = [];
        sourceMode = 'No Archive Saved For This Date';
      }
    }

    const edition = {
      date: dateStr,
      generatedAt: new Date().toISOString(),
      sourceMode,
      almanac,
      local: local.slice(0, 22),
      national: national.slice(0, 25),
      world: world.slice(0, 25),
      business: bizAll.slice(0, 8),
      tech: techAll.slice(0, 8),
      sports: sportsAll.slice(0, 8),
      bulletins: bj.bulletins.slice(0, 8),
      jobs: bj.jobs.slice
Use code with caution.
(0, 8)
};
if (dateStr === todayStr && (edition.local.length || edition.national.length || edition.world.length)) {
saveLocalEditionCache(dateStr, edition);
}
currentEditionData = edition;
return edition;
}
/* =========================================================================
IN-APP STYLES + BROADSHEET RENDERER + INTERACTIVE FREE-DRAW AD BOX TOOL
========================================================================= */
function injectEpaperStyles() {
if (document.getElementById('tc-epaper-styles')) return;
const style = document.createElement('style');
style.id = 'tc-epaper-styles';
style.textContent = #tc-more-menu > button, #tc-more-menu > a { display: flex !important; width: 100% !important; justify-content: flex-start !important; align-items: center !important; text-align: left !important; padding: 8px 12px !important; border-radius: 12px !important; gap: 0 !important; } #tc-more-menu > button > i, #tc-more-menu > a > i { width: 16px !important; text-align: center !important; margin-right: 8px !important; flex-shrink: 0 !important; } #tc-main-nav .tab-btn.active-tab, #tc-main-nav .tab-btn.active-tab *, #tc-more-menu .tab-btn.active-tab, #tc-more-menu .tab-btn.active-tab * { color: #ffffff !important; } #tc-main-nav .tab-btn.active-tab-red, #tc-main-nav .tab-btn.active-tab-red * { color: #ffffff !important; } .tc-epaper-paper { background-color: #fcfaf4; color: #161616; border: 1px solid #d6d0c4; font-family: 'Georgia', 'Times New Roman', serif; box-shadow: 0 12px 36px rgba(15, 23, 42, 0.12); position: relative; } .dark .tc-epaper-paper { background-color: #13151a; color: #eceff4; border-color: rgba(255, 255, 255, 0.14); } .tc-epaper-masthead { border-top: 3px solid currentColor; border-bottom: 3px double currentColor; } .tc-epaper-rule { border-color: rgba(100, 116, 139, 0.35); } .tc-epaper-dropcap::first-letter { float: left; font-size: 2.5em; line-height: 0.85; font-weight: 800; padding-right: 6px; padding-top: 3px; } .tc-epaper-story { cursor: pointer; transition: background-color 0.15s ease; border-radius: 6px; padding: 6px; margin: -6px; } .tc-epaper-story:hover { background-color: rgba(0, 113, 227, 0.07); } .tc-draw-overlay { position: absolute; inset: 0; z-index: 35; cursor: crosshair; background: rgba(0, 113, 227, 0.04); touch-action: none; } .tc-drawn-ad-box { position: absolute; border: 2px dashed #0071e3; background: rgba(0, 113, 227, 0.14); border-radius: 4px; pointer-events: none; display: flex; align-items: center; justify-content: center; font-family: system-ui, -apple-system, sans-serif; font-size: 11px; font-weight: 800; color: #0052a5; text-shadow: 0 1px 0 rgba(255,255,255,0.85); };
document.head.appendChild(style);
}
function injectEpaperReaderModal() {
if (document.getElementById('tc-epaper-reader-modal')) return;
document.body.insertAdjacentHTML('beforeend', `
Broadsheet
T&C News E-Paper • Reader
A-
A+
Share
PDF
`);
}
function renderArticleCard(art, listIndex, showPhoto = false) {
return `
${esc(art.source)}
${esc(art.scope)}
${esc(art.title)}
${showPhoto && art.image ? <img src="${esc(art.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full h-32 object-cover rounded-md mb-2"> : ''}
${esc(art.summary)}
Read in E-Paper →
`;
}
function buildFlatStoriesList(edition) {
return [
...(edition.local || []),
...(edition.national || []),
...(edition.world || []),
...(edition.business || []),
...(edition.tech || []),
...(edition.sports || []),
...(edition.bulletins || []).map(b => ({
scope: 'bulletin',
source: b.category || 'T&C Bulletin',
title: b.title,
summary: b.summary,
pubDate: b.date,
link: '',
image: ''
}))
];
}
function getDrawnAdJsonSnippet() {
const r = drawnAdRect;
const obj = {
pdfPage: r.page,
pdfX: r.pdfX,
pdfY: r.pdfY,
pdfWidthMm: r.pdfWidthMm,
pdfHeightMm: r.pdfHeightMm,
layoutMode: r.layoutMode,
...(r.layoutMode === 'custom' ? {
textPos: r.textPos,
imgShare: r.imgShare,
imgZoom: r.imgZoom,
imgPanX: r.imgPanX,
imgPanY: r.imgPanY
} : {})
};
return JSON.stringify(obj, null, 2);
}
function renderDrawAdDesignerPanel() {
if (!drawAdMode) return '';
const r = drawnAdRect;
return `
Free-Draw Ad Box & Custom Layout Studio
Drag anywhere on the newspaper page below to draw your exact square/rectangle
Target Page
X Pos (mm)
Y Pos (mm)
Width (mm)
Height (mm)
Image & Text Fit:
Auto Fit
Custom Adjust
${r.layoutMode === 'custom' ? `
Text Position
Right of Photo
Below Photo
Overlay Bottom
Photo Only (100%)
Photo Share (${r.imgShare}%)
Photo Zoom (${r.imgZoom}%)
Pan X (${r.imgPanX}%)
Pan Y (${r.imgPanY}%)
` : ''}
${esc(getDrawnAdJsonSnippet())}
Copy Box JSON
`;
}
function renderBroadsheetHtml(edition) {
const allStories = buildFlatStoriesList(edition);
window._tcEpaperStories = allStories;
// Ensure at least 5 of the first 10 stories display blended photos in web broadsheet too
let photoShownCount = 0;
const shouldShowPhotoFor = (art, idx) => {
if (!art?.image) return false;
if (idx < 10 && photoShownCount < 6) {
photoShownCount++;
return true;
}
return false;
};
const lead = allStories [0] || null;
const leadHasPhoto = lead ? shouldShowPhotoFor(lead, 0) : false;
const localRest = (edition.local || []).filter(a => a !== lead);
const natList = (edition.national || []).filter(a => a !== lead);
const worldList = (edition.world || []).filter(a => a !== lead);
const findIdx = (item) => allStories.indexOf(item);
const { sun, moon } = edition.almanac || {
sun: { city: 'Hyderabad', sunrise: '--', sunset: '--', daylight: '--', tempMax: '--', tempMin: '--', currentTemp: '--', condition: 'Fair', uv: '--', wind: '--' },
moon: getLunarInfo(edition.date)
};
const hasStories = allStories.length > 0;
const r = drawnAdRect;
const boxStyle = left:\({(r.pdfX / 210) * 100}\%;top:\){(r.pdfY / 297) * 100}%;width:\({(r.pdfWidthMm / 210) * 100}\%;height:\){(r.pdfHeightMm / 297) * 100}%;;
return `
${drawAdMode ? `
Ad Box: Page ${r.page} • r.pdfWidthMm×{r.pdfHeightMm} mm (X:r.pdfX, Y:{r.pdfY})
` : ''}
HYDERABAD • TELANGANA • INDIA • WORLD
${esc(edition.sourceMode)}
${esc(formatDisplayDate(edition.date))}
T&C NEWS E-PAPER
☀️ Sunrise: ${esc(sun.sunrise)}
🌇 Sunset: ${esc(sun.sunset)}
🕒 Daylight: ${esc(sun.daylight)}
🌡️ ${esc(sun.city)}: esc(sun.currentTemp !== '--' ? sun.currentTemp : sun.tempMax) ({esc(sun.condition)})
moon.icon {esc(moon.phaseName)} (\({moon.illumination}\% Lit • \){esc(moon.fullNote)})
${!hasStories ? `
No Archived Newspaper Found for ${esc(formatShortDate(edition.date))}
Past editions load from /epaper/${esc(edition.date)}.json or editions you previously opened on this device. Sun & Moon Almanac for this date is shown below.
Open Today's Live E-Paper
:
${lead ? `
LEAD STORY • esc(lead.scope) • {esc(lead.source)}
${esc(lead.title)}
${leadHasPhoto && lead.image ? <img src="${esc(lead.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full max-h-60 object-cover rounded-lg mb-2.5"> : ''}
${esc(lead.summary)}
Tap to Read Full Story Inside App →
` : ''}
Telangana & Local
${localRest.length ? localRest.slice(0, 4).map(a => {
const idx = findIdx(a);
return renderArticleCard(a, idx, shouldShowPhotoFor(a, idx));
}).join('') : 'No extra local stories.'}
India & National
${natList.length ? natList.slice(0, 5).map(a => {
const idx = findIdx(a);
return renderArticleCard(a, idx, shouldShowPhotoFor(a, idx));
}).join('') : 'No national stories in this snapshot.'}
World Desk
${worldList.length ? worldList.slice(0, 5).map(a => {
const idx = findIdx(a);
return renderArticleCard(a, idx, shouldShowPhotoFor(a, idx));
}).join('') : 'No world stories in this snapshot.'}
`}
 T&C Bulletins
${(edition.bulletins || []).length ? edition.bulletins.slice(0, 4).map(b => {
const idx = allStories.findIndex(s => s.title === b.title && s.scope === 'bulletin');
return `
${esc(b.title)}
${esc(b.summary)}
`;
}).join('') : 'No bulletins listed.'}
 Jobs Classifieds
${(edition.jobs || []).length ? edition.jobs.slice(0, 4).map(j => `
${esc(j.title)}
esc(j.company) • {esc(j.location)}
\({esc(j.eligibility)} \vert{}\){esc(j.salary)}
`).join('') : 'No active job classifieds.'}
 Weather, Sun & Moon
Location:${esc(sun.city)}, Telangana
High / Low:esc(sun.tempMax) / {esc(sun.tempMin)}
Sunrise / Sunset:esc(sun.sunrise) / {esc(sun.sunset)}
Daylight Span:${esc(sun.daylight)}
moon.icon {esc(moon.phaseName)}
${moon.illumination}% Lit
Lunar Age:moon.ageDaysd • {esc(moon.fullNote)}
Next Cycle:${esc(moon.newNote)}
Advertisement Caution:
Advertisements in T&C News E-Paper are published in good faith as provided by third-party advertisers. Readers are advised to independently verify claims, offers, and credentials before making payments or commitments.
`;}

Here is Part 2 of 2 of epaper-hub.js—append this directly after Part 1 (right below the closing } of renderBroadsheetHtml). Together, Part 1 + Part 2 form the complete, valid epaper-hub.js file.

epaper-hub.js — Part 2 of 2 (Append Directly After Part 1)

javascript
  /* =========================================================================
     E-PAPER SHELL + FREE-DRAW AD BOX INTERACTION HANDLERS
     ========================================================================= */
  function renderEpaperShell(edition) {
    const container = ensureEpaperSection();
    if (!container) return;

    const todayStr = getTodayIstStr();
    const yesterdayStr = shiftDate(todayStr, -1);
    const savedDates = getAvailableSavedDates().filter(d => d !== todayStr && d !== yesterdayStr).slice(0, 4);

    container.innerHTML = `
      <div class="apple-card p-3.5 sm:p-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 mb-3.5 border-b" style="border-color: var(--border-color);">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center text-sm font-bold shadow-sm"><i class="fa-solid fa-newspaper"></i></div>
            <div>
              <h2 class="text-sm sm:text-base font-extrabold" style="color: var(--text-main);">T&amp;C News E-Paper</h2>
              <p class="text-[10.5px]" style="color: var(--text-sub);">Multi-Page Broadsheet • Blended Story Photos &amp; Free-Draw Print Ads</p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" onclick="selectEpaperDate('${shiftDate(edition.date, -1)}')" class="w-8 h-8 rounded-xl border flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);" title="Previous Day"><i class="fa-solid fa-chevron-left"></i></button>
            <input type="date" id="epaper-date-input" value="${esc(edition.date)}" max="${todayStr}" onchange="selectEpaperDate(this.value)" class="px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
            <button type="button" onclick="selectEpaperDate('${shiftDate(edition.date, 1)}')" ${edition.date >= todayStr ? 'disabled' : ''} class="w-8 h-8 rounded-xl border flex items-center justify-center text-xs disabled:opacity-40" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);" title="Next Day"><i class="fa-solid fa-chevron-right"></i></button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b" style="border-color: var(--border-color);">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button type="button" onclick="selectEpaperDate('${todayStr}')" class="choice-pill ${edition.date === todayStr ? 'selected' : ''}">Today</button>
            <button type="button" onclick="selectEpaperDate('${yesterdayStr}')" class="choice-pill ${edition.date === yesterdayStr ? 'selected' : ''}">Yesterday</button>
            ${savedDates.map(d => `<button type="button" onclick="selectEpaperDate('${d}')" class="choice-pill ${edition.date === d ? 'selected' : ''}">${esc(formatShortDate(d))}</button>`).join('')}
          </div>

          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" onclick="toggleDrawAdMode()" class="px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${drawAdMode ? 'bg-blue-600 text-white border-blue-600' : ''}" style="${drawAdMode ? '' : 'background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);'}">
              <i class="fa-solid fa-vector-square text-[11px]"></i> ${drawAdMode ? 'Exit Ad Box' : 'Draw Ad Box'}
            </button>
            <div class="hidden sm:inline-flex items-center rounded-xl border overflow-hidden" style="background-color: var(--bg-sub); border-color: var(--border-color);">
              <button type="button" onclick="setEpaperZoom(-10)" class="px-2 py-1 text-xs font-bold" style="color: var(--text-main);">-</button>
              <span id="epaper-zoom-label" class="px-2 text-[11px] font-bold" style="color: var(--text-sub);">${currentZoom}%</span>
              <button type="button" onclick="setEpaperZoom(10)" class="px-2 py-1 text-xs font-bold" style="color: var(--text-main);">+</button>
            </div>
            <button type="button" onclick="openEpaperBroadsheetReader()" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"><i class="fa-solid fa-book-open text-[11px]"></i> Read</button>
            <button type="button" onclick="shareEpaperEdition(this)" class="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);"><i class="fa-solid fa-share-nodes text-blue-500 text-[11px]"></i> Share</button>
            <button type="button" onclick="downloadEpaperPdf(this)" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"><i class="fa-solid fa-download text-[11px]"></i> Download</button>
          </div>
        </div>

        ${renderDrawAdDesignerPanel()}

        <div class="overflow-x-auto">
          <div id="tc-epaper-zoom-wrap" style="transform: scale(${currentZoom / 100}); transform-origin: top left; width: ${10000 / currentZoom}%;">
            ${renderBroadsheetHtml(edition)}
          </div>
        </div>
      </div>
    `;
  }

  window.toggleDrawAdMode = function () {
    drawAdMode = !drawAdMode;
    if (currentEditionData) renderEpaperShell(currentEditionData);
  };

  window.updateDrawnAdProp = function (key, val) {
    drawnAdRect[key] = val;
    if (currentEditionData) renderEpaperShell(currentEditionData);
  };

  window.copyDrawnAdJson = async function (btnEl) {
    try {
      await navigator.clipboard.writeText(getDrawnAdJsonSnippet());
      if (btnEl) {
        const old = btnEl.innerHTML;
        btnEl.innerHTML = '<i class="fa-solid fa-check mr-1"></i>Copied!';
        setTimeout(() => { btnEl.innerHTML = old; }, 1600);
      }
    } catch {}
  };

  window.startDrawingAdBox = function (e) {
    const overlay = document.getElementById('tc-draw-overlay');
    const boxEl = document.getElementById('tc-drawn-ad-box');
    if (!overlay || !boxEl) return;

    const rect = overlay.getBoundingClientRect();
    const startX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const startY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    const onMove = (ev) => {
      const curX = Math.max(0, Math.min(rect.width, ev.clientX - rect.left));
      const curY = Math.max(0, Math.min(rect.height, ev.clientY - rect.top));

      const leftPx = Math.min(startX, curX);
      const topPx = Math.min(startY, curY);
      const widthPx = Math.max(12, Math.abs(curX - startX));
      const heightPx = Math.max(12, Math.abs(curY - startY));

      const mmX = Math.round(Math.max(10, Math.min(185, (leftPx / rect.width) * 210)));
      const mmY = Math.round(Math.max(14, Math.min(272, (topPx / rect.height) * 297)));
      const mmW = Math.round(Math.max(20, Math.min(200 - mmX, (widthPx / rect.width) * 210)));
      const mmH = Math.round(Math.max(20, Math.min(284 - mmY, (heightPx / rect.height) * 297)));

      drawnAdRect.pdfX = mmX;
      drawnAdRect.pdfY = mmY;
      drawnAdRect.pdfWidthMm = mmW;
      drawnAdRect.pdfHeightMm = mmH;

      boxEl.style.left = `${(mmX / 210) * 100}%`;
      boxEl.style.top = `${(mmY / 297) * 100}%`;
      boxEl.style.width = `${(mmW / 210) * 100}%`;
      boxEl.style.height = `${(mmH / 297) * 100}%`;
      boxEl.textContent = `Ad Box: Page ${drawnAdRect.page} • ${mmW}×${mmH} mm (X:${mmX}, Y:${mmY})`;
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (currentEditionData) renderEpaperShell(currentEditionData);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  /* =========================================================================
     ACTIONS: DATE, ZOOM, READER, SHARE & MULTI-PAGE BROADSHEET PDF
     ========================================================================= */
  window.selectEpaperDate = async function (dateStr) {
    if (!dateStr) return;
    const todayStr = getTodayIstStr();
    if (dateStr > todayStr) dateStr = todayStr;

    const container = ensureEpaperSection();
    if (container) {
      container.innerHTML = `<div class="apple-card p-10 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2 text-blue-500"></i>Compiling T&amp;C News E-Paper (${esc(formatShortDate(dateStr))})...</div>`;
    }
    const edition = await loadEditionForDate(dateStr);
    renderEpaperShell(edition);
  };

  window.setEpaperZoom = function (delta) {
    currentZoom = Math.max(70, Math.min(140, currentZoom + delta));
    const wrap = document.getElementById('tc-epaper-zoom-wrap');
    const lbl = document.getElementById('epaper-zoom-label');
    if (wrap) {
      wrap.style.transform = `scale(${currentZoom / 100})`;
      wrap.style.width = `${10000 / currentZoom}%`;
    }
    if (lbl) lbl.textContent = `${currentZoom}%`;
  };

  function applyReaderAppearance() {
    const content = document.getElementById('ep-reader-content');
    if (!content) return;
    content.style.fontSize = `${readerFontScale}%`;
    const paper = content.querySelector('.tc-epaper-paper');
    if (paper) {
      if (readerPaperTone === 'dark') {
        paper.style.backgroundColor = '#111318';
        paper.style.color = '#f1f5f9';
        paper.style.borderColor = 'rgba(255,255,255,0.16)';
      } else {
        paper.style.backgroundColor = '#fcfaf4';
        paper.style.color = '#161616';
        paper.style.borderColor = '#d6d0c4';
      }
    }
  }

  window.openEpaperBroadsheetReader = function () {
    if (!currentEditionData) return;
    activeReaderArticle = null;
    document.getElementById('ep-reader-back-btn')?.classList.add('hidden');
    document.getElementById('ep-reader-title').textContent = `T&C News E-Paper • ${formatShortDate(currentEditionData.date)}`;
    document.getElementById('ep-reader-content').innerHTML = renderBroadsheetHtml(currentEditionData);
    applyReaderAppearance();
    document.getElementById('tc-epaper-reader-modal')?.classList.remove('hidden');
    document.getElementById('ep-reader-scroll').scrollTop = 0;
  };

  window.backToBroadsheetInReader = function () {
    window.openEpaperBroadsheetReader();
  };

  window.openEpaperStoryInReader = function (idx) {
    const stories = window._tcEpaperStories || [];
    const art = stories[idx];
    if (!art) return;
    activeReaderArticle = idx;

    document.getElementById('ep-reader-back-btn')?.classList.remove('hidden');
    document.getElementById('ep-reader-title').textContent = `${art.source} • E-Paper Reader`;

    const prevDisabled = idx <= 0 ? 'disabled' : '';
    const nextDisabled = idx >= stories.length - 1 ? 'disabled' : '';

    document.getElementById('ep-reader-content').innerHTML = `
      <div class="tc-epaper-paper p-5 sm:p-8 rounded-2xl max-w-2xl mx-auto">
        <div class="flex items-center justify-between gap-2 text-[11px] font-sans font-bold uppercase tracking-wider opacity-75 pb-3 mb-4 border-b tc-epaper-rule">
          <span>${esc(art.scope)} • ${esc(art.source)}</span>
          <span>${esc(formatShortDate(currentEditionDate))}</span>
        </div>

        <h1 class="text-xl sm:text-3xl font-black leading-tight mb-4">${esc(art.title)}</h1>

        ${art.image ? `<img src="${esc(art.image)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full max-h-80 object-cover rounded-xl mb-4 border tc-epaper-rule">` : ''}

        <p class="tc-epaper-dropcap text-sm sm:text-base leading-relaxed mb-6">${esc(art.summary)}</p>

        <div class="pt-4 border-t tc-epaper-rule flex flex-wrap items-center justify-between gap-2 font-sans">
          <div class="flex items-center gap-2">
            <button type="button" ${prevDisabled} onclick="openEpaperStoryInReader(${idx - 1})" class="px-3 py-1.5 rounded-xl border text-xs font-bold disabled:opacity-40 tc-epaper-rule"><i class="fa-solid fa-arrow-left mr-1"></i>Prev</button>
            <button type="button" ${nextDisabled} onclick="openEpaperStoryInReader(${idx + 1})" class="px-3 py-1.5 rounded-xl border text-xs font-bold disabled:opacity-40 tc-epaper-rule">Next<i class="fa-solid fa-arrow-right ml-1"></i></button>
          </div>
          ${art.link ? `<a href="${esc(art.link)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">Original Source ↗</a>` : ''}
        </div>
      </div>
    `;
    applyReaderAppearance();
    document.getElementById('tc-epaper-reader-modal')?.classList.remove('hidden');
    document.getElementById('ep-reader-scroll').scrollTop = 0;
  };

  window.closeEpaperReader = function () {
    document.getElementById('tc-epaper-reader-modal')?.classList.add('hidden');
  };

  window.adjustReaderFont = function (delta) {
    readerFontScale = Math.max(85, Math.min(135, readerFontScale + delta));
    applyReaderAppearance();
  };

  window.toggleReaderTone = function () {
    readerPaperTone = readerPaperTone === 'paper' ? 'dark' : 'paper';
    applyReaderAppearance();
  };

  window.shareEpaperEdition = async function (btnEl) {
    const dateStr = currentEditionDate || getTodayIstStr();
    const shortDate = formatShortDate(dateStr);
    const shareUrl = `${BASE_URL}?epaper=${encodeURIComponent(dateStr)}`;
    const shareTitle = `T&C News E-Paper (${shortDate})`;
    const shareText = `📰 T&C News E-Paper — ${shortDate}\nRead today's Telangana, India, World, Jobs & Sun/Moon broadsheet edition inside the app:`;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(`${shareTitle}\n${shareUrl}`);
      if (btnEl) {
        const old = btnEl.innerHTML;
        btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-500"></i> Copied Link!';
        setTimeout(() => { btnEl.innerHTML = old; }, 1600);
        return;
      }
    } catch {}

    window.open(`https://wa.me{encodeURIComponent(`${shareText} ${shareUrl}`)}`, '_blank', 'noopener');
  };

  function pdfSafeText(str) {
    return String(str || '')
      .replace(/₹/g, 'Rs. ')
      .replace(/[•·]/g, ' | ')
      .replace(/[“”„]/g, '"')
      .replace(/[‘’‚]/g, "'")
      .replace(/[—–]/g, '-')
      .replace(/…/g, '...')
      .replace(/\s*The post .*? first appeared on .*?\.?\s*$/i, '')
      .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  async function ensureJsPdfLoaded() {
    if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cloudflare.com';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return window.jspdf.jsPDF;
  }

  function buildAdActionsList(ad) {
    const actions = [];
    if (ad.url) {
      const host = formatDisplayUrlHost(ad.url);
      actions.push({
        label: host && !/wa\.me|whatsapp/i.test(ad.url) ? `Website: ${host}` : (ad.cta || 'Visit Link'),
        url: ad.url,
        color: [0, 82, 165]
      });
    }
    if (ad.secondaryUrl && ad.secondaryUrl !== ad.url) {
      const secHost = formatDisplayUrlHost(ad.secondaryUrl);
      const isWa = /wa\.me|whatsapp/i.test(ad.secondaryUrl);
      actions.push({
        label: isWa ? `WhatsApp: ${secHost}` : `${ad.secondaryCta || 'More'}: ${secHost}`,
        url: ad.secondaryUrl,
        color: isWa ? [5, 122, 85] : [0, 82, 165]
      });
    }
    if (ad.phone) {
      const tel = String(ad.phone).replace(/[^\d+]/g, '');
      actions.push({
        label: `Call: ${ad.phone}`,
        url: tel ? `tel:${tel}` : '',
        color: [185, 28, 28]
      });
    }
    if (ad.promoCode) {
      actions.push({
        label: `Promo: ${ad.promoCode}`,
        url: '',
        color: [146, 64, 14]
      });
    }
    return actions;
  }

  /* BORDERLESS REAL-NEWSPAPER PRINT AD WITH BREATHING SPACE & CUSTOM IMAGE/TEXT ADJUSTMENT */
  function drawSeamlessPrintDisplayAd(doc, ad, x, y, w, h) {
    // Clean newsprint breathing space (no heavy box border, subtle top micro-label)
    doc.setFillColor(250, 248, 241);
    doc.rect(x, y, w, h, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.3);
    doc.setTextColor(125, 120, 112);
    doc.text('ADVERTISEMENT', x + w / 2, y + 2.2, { align: 'center' });

    const topOffset = 3.2;
    const innerY = y + topOffset;
    const innerH = Math.max(14, h - topOffset);

    const isPortraitImg = Boolean(ad.imagePack?.isPortrait || ad.aspect === 'portrait');
    let mode = ad.layoutMode === 'custom' ? ad.textPos : 'auto';
    if (mode === 'auto') {
      mode = (w < 135 || (isPortraitImg && w < 150) || (h >= 72 && w < 150)) ? 'bottom' : 'right';
    }

    const actions = buildAdActionsList(ad);
    const imgRatioPct = ad.layoutMode === 'custom' ? (ad.imgShare / 100) : 0.48;

    // 1. FULL-BLEED PHOTO ONLY MODE
    if (mode === 'none' && ad.imagePack?.dataUrl) {
      try {
        doc.addImage(ad.imagePack.dataUrl, 'JPEG', x, innerY, w, innerH, undefined, 'FAST');
        if (ad.url) doc.link(x, innerY, w, innerH, { url: ad.url });
      } catch {}
      return;
    }

    // 2. OVERLAY MODE (Full image with crisp caption strip at bottom)
    if (mode === 'overlay' && ad.imagePack?.dataUrl) {
      try {
        doc.addImage(ad.imagePack.dataUrl, 'JPEG', x, innerY, w, innerH, undefined, 'FAST');
        if (ad.url) doc.link(x, innerY, w, innerH, { url: ad.url });
      } catch {}
      const stripH = Math.min(18, innerH * 0.34);
      const stripY = innerY + innerH - stripH;
      doc.setFillColor(252, 250, 244);
      doc.rect(x, stripY, w, stripH, 'F');
      doc.setFont('times', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 15, 15);
      doc.text(doc.splitTextToSize(pdfSafeText(ad.title), w - 6)[0], x + 3, stripY + 4.8);
      if (actions[0]) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(actions[0].color[0], actions[0].color[1], actions[0].color[2]);
        doc.text(pdfSafeText(actions[0].label), x + 3, stripY + stripH - 2.5);
      }
      return;
    }

    // 3. SIDE-BY-SIDE MODE (Photo Left, Copy & Links Right)
    if (mode === 'right') {
      let contentX = x + 2.5;
      if (ad.imagePack?.dataUrl) {
        const imgW = Math.min(w * imgRatioPct, Math.max(42, innerH * (ad.imagePack.ratio || 1.75)));
        try {
          doc.addImage(ad.imagePack.dataUrl, 'JPEG', x, innerY, imgW, innerH, undefined, 'FAST');
          if (ad.url) doc.link(x, innerY, imgW, innerH, { url: ad.url });
          contentX = x + imgW + 4.0;
        } catch {}
      }

      const textW = Math.max(24, x + w - contentX - 2.5);
      let ty = innerY + 3.5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.3);
      doc.setTextColor(180, 40, 28);
      doc.text(pdfSafeText(`${(ad.badge || 'SPONSORED').toUpperCase()}  |  T&C NEWS E-PAPER`), contentX, ty);
      ty += 4.8;

      const headlineStr = pdfSafeText(
        ad.subtitle && ad.subtitle !== ad.details ? `${ad.title} - ${ad.subtitle}` : ad.title
      );
      doc.setFont('times', 'bold');
      doc.setFontSize(innerH >= 58 ? 16 : (innerH >= 38 ? 14.5 : 12.2));
      doc.setTextColor(15, 15, 15);
      const hLines = doc.splitTextToSize(headlineStr, textW).slice(0, 2);
      doc.text(hLines, contentX, ty);
      ty += hLines.length * (innerH >= 58 ? 5.6 : (innerH >= 38 ? 5.0 : 4.3)) + 1.2;

      const offerBody = pdfSafeText(ad.details || ad.subtitle || '');
      const footerReserved = 7.5;
      const availBodyH = (innerY + innerH - footerReserved) - ty;
      if (offerBody && availBodyH > 3.2) {
        doc.setFont('times', 'normal');
        doc.setFontSize(innerH >= 58 ? 9.2 : 8.5);
        doc.setTextColor(40, 40, 40);
        const maxLines = Math.max(1, Math.min(8, Math.floor(availBodyH / 3.7)));
        doc.text(doc.splitTextToSize(offerBody, textW).slice(0, maxLines), contentX, ty);
      }

      const linksY = innerY + innerH - 2.4;
      let lx = contentX;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      actions.forEach((act, idx) => {
        if (lx > x + w - 14) return;
        const lbl = pdfSafeText(act.label);
        const tw = doc.getTextWidth(lbl);
        if (lx + tw > x + w - 2.5) return;

        doc.setTextColor(act.color[0], act.color[1], act.color[2]);
        doc.text(lbl, lx, linksY);
        if (act.url) {
          doc.setDrawColor(act.color[0], act.color[1], act.color[2]);
          doc.setLineWidth(0.18);
          doc.line(lx, linksY + 0.6, lx + tw, linksY + 0.6);
          doc.link(lx, linksY - 3.0, tw, 4.2, { url: act.url });
        }
        lx += tw;
        if (idx < actions.length - 1 && lx + 5 < x + w - 2.5) {
          doc.setTextColor(130, 130, 130);
          doc.text('  |  ', lx, linksY);
          lx += doc.getTextWidth('  |  ');
        }
      });
      return;
    }

    // 4. STACKED MODE (Photo Top, Details Below)
    let cy = innerY + 1.0;
    const padX = 2.0;
    const innerW = w - padX * 2;
    const footerSpace = actions.length > 1 && w < 85 ? 9.5 : 6.0;

    if (ad.imagePack?.dataUrl && innerH >= 36) {
      const ratio = ad.imagePack.ratio || 1.5;
      const share = ad.layoutMode === 'custom' ? imgRatioPct : (ratio < 1.05 ? 0.62 : 0.52);
      const maxImgH = Math.max(18, (innerH - footerSpace - 18) * share * 1.35);
      let imgW = w;
      let imgH = Math.min(innerH * share, maxImgH, imgW / ratio);

      if (imgH * ratio < imgW - 3) {
        imgW = imgH * ratio;
      }
      const imgX = x + (w - imgW) / 2;
      const imgY = innerY;

      try {
        doc.addImage(ad.imagePack.dataUrl, 'JPEG', imgX, imgY, imgW, imgH, undefined, 'FAST');
        if (ad.url) doc.link(imgX, imgY, imgW, imgH, { url: ad.url });
        cy = imgY + imgH + 3.8;
      } catch {}
    } else {
      cy = innerY + 4.0;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(w >= 100 ? 6.4 : 5.7);
    doc.setTextColor(180, 40, 28);
    doc.text(pdfSafeText(`${(ad.badge || 'SPONSORED').toUpperCase()}  |  T&C NEWS E-PAPER`), x + padX, cy);
    cy += 4.1;

    const headlineStr = pdfSafeText(
      ad.subtitle && ad.subtitle !== ad.details ? `${ad.title} - ${ad.subtitle}` : ad.title
    );
    doc.setFont('times', 'bold');
    doc.setFontSize(w >= 100 ? 12.5 : 10.2);
    doc.setTextColor(15, 15, 15);
    const hLines = doc.splitTextToSize(headlineStr, innerW).slice(0, 2);
    doc.text(hLines, x + padX, cy);
    cy += hLines.length * (w >= 100 ? 4.4 : 3.7) + 1.0;

    const offerBody = pdfSafeText(ad.details || ad.subtitle || '');
    const footerLimit = innerY + innerH - footerSpace;
    if (offerBody && cy + 3 < footerLimit) {
      doc.setFont('times', 'normal');
      doc.setFontSize(w >= 100 ? 8.3 : 7.4);
      doc.setTextColor(40, 40, 40);
      const maxL = Math.max(1, Math.floor((footerLimit - cy) / 3.3));
      doc.text(doc.splitTextToSize(offerBody, innerW).slice(0, maxL), x + padX, cy);
    }

    const lineStartY = innerY + innerH - (footerSpace - 2.2);
    let lx = x + padX;
    let ly = lineStartY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(w >= 100 ? 7.0 : 6.2);
    actions.forEach((act, idx) => {
      const lbl = pdfSafeText(act.label);
      const tw = doc.getTextWidth(lbl);
      if (lx > x + padX && lx + tw > x + w - padX) {
        lx = x + padX;
        ly += 3.6;
      }
      if (ly > innerY + innerH - 1.0 || tw > innerW + 2) return;

      doc.setTextColor(act.color[0], act.color[1], act.color[2]);
      doc.text(lbl, lx, ly);
      if (act.url) {
        doc.setDrawColor(act.color[0], act.color[1], act.color[2]);
        doc.setLineWidth(0.16);
        doc.line(lx, ly + 0.5, lx + tw, ly + 0.5);
        doc.link(lx, ly - 2.6, tw, 3.6, { url: act.url });
      }
      lx += tw;
      if (idx < actions.length - 1 && lx + 4 < x + w - padX) {
        doc.setTextColor(130, 130, 130);
        doc.text(' | ', lx, ly);
        lx += doc.getTextWidth(' | ');
      }
    });
  }

  /* Carves exact newspaper breathing margin (4 mm) around any column-based OR freeform drawn ad */
  function carveAdFromIntervals(colIntervals, cStart, cEnd, adTop, adBottom) {
    const padTop = adTop - 4.0;
    const padBot = adBottom + 4.0;
    for (let c = cStart; c <= cEnd; c++) {
      if (!colIntervals[c]) continue;
      const nextList = [];
      for (const seg of colIntervals[c]) {
        if (padBot <= seg.top || padTop >= seg.bottom) {
          nextList.push(seg);
        } else {
          if (padTop - seg.top >= 15) nextList.push({ top: seg.top, bottom: padTop });
          if (seg.bottom - padBot >= 15) nextList.push({ top: padBot, bottom: seg.bottom });
        }
      }
      colIntervals[c] = nextList;
    }
  }

  function carveFreeformAdFromIntervals(colIntervals, adX, adY, adW, adH, M, colW, colGap) {
    const adRight = adX + adW;
    let cStart = 2;
    let cEnd = 0;
    for (let c = 0; c < 3; c++) {
      const cx0 = M + c * (colW + colGap);
      const cx1 = cx0 + colW;
      if (adX < cx1 + 2 && adRight > cx0 - 2) {
        cStart = Math.min(cStart, c);
        cEnd = Math.max(cEnd, c);
      }
    }
    if (cStart <= cEnd) {
      carveAdFromIntervals(colIntervals, cStart, cEnd, adY, adY + adH);
    }
    return { cStart, cEnd };
  }

  function drawPageColumnDividers(doc, pageAds, topY, maxY, M, colW, colGap) {
    const divBlocked = [[], []];
    pageAds.forEach((pAd) => {
      if (pAd.cStart <= 0 && pAd.cEnd >= 1) divBlocked[0].push({ top: pAd.y - 3, bottom: pAd.y + pAd.h + 3 });
      if (pAd.cStart <= 1 && pAd.cEnd >= 2) divBlocked[1].push({ top: pAd.y - 3, bottom: pAd.y + pAd.h + 3 });
    });

    [0, 1].forEach((dIdx) => {
      let segs = [{ top: topY, bottom: maxY }];
      divBlocked[dIdx].forEach((blk) => {
        const out = [];
        segs.forEach((s) => {
          if (blk.bottom <= s.top || blk.top >= s.bottom) out.push(s);
          else {
            if (blk.top - s.top > 3) out.push({ top: s.top, bottom: blk.top });
            if (s.bottom - blk.bottom > 3) out.push({ top: blk.bottom, bottom: s.bottom });
          }
        });
        segs = out;
      });

      const lineX = M + (dIdx + 1) * colW + dIdx * colGap + colGap / 2;
      doc.setDrawColor(185, 180, 170);
      doc.setLineWidth(0.2);
      segs.forEach((s) => doc.line(lineX, s.top, lineX, s.bottom));
    });
  }

  /* =========================================================================
     MULTI-PAGE (3+ PAGES) PDF GENERATOR WITH BLENDED STORY PHOTOS & AD CAUTION
     ========================================================================= */
  window.downloadEpaperPdf = async function (btnEl) {
    if (!currentEditionData) return;
    const oldHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Building Broadsheet PDF...';
    }

    let ed = currentEditionData;
    const filename = `TC-News-Epaper-${ed.date}.pdf`;

    try {
      if (ed.date === getTodayIstStr() && (!ed.business?.length || !ed.tech?.length || !ed.sports?.length)) {
        const [biz, tech, sports] = await Promise.all([
          ed.business?.length ? Promise.resolve(ed.business) : fetchQuickSection('business', 10),
          ed.tech?.length ? Promise.resolve(ed.tech) : fetchQuickSection('tech', 10),
          ed.sports?.length ? Promise.resolve(ed.sports) : fetchQuickSection('sports', 10)
        ]);
        ed = { ...ed, business: biz.slice(0, 8), tech: tech.slice(0, 8), sports: sports.slice(0, 8) };
        currentEditionData = ed;
      }

      const [jsPDF, allPdfAds] = await Promise.all([
        ensureJsPdfLoaded(),
        resolveEpaperPdfAds()
      ]);

      // Preload up to 10 news story images so at least 5 of the first 10 stories have blended photos
      const candidateStories = [
        ...(ed.local || []),
        ...(ed.national || []),
        ...(ed.world || [])
      ].slice(0, 12);

      const storyPhotoMap = new Map();
      await Promise.all(
        candidateStories
          .filter((a) => a.image)
          .slice(0, 8)
          .map(async (art) => {
            const pack = await loadStoryPhoto(art.image);
            if (pack) storyPhotoMap.set(art.id || art.title, pack);
          })
      );

      const findSlotAd = (p, pos) => allPdfAds.find((a) => !a.isFreeform && a.page === p && a.pos === pos) || null;
      const maxConfiguredAdPage = allPdfAds.reduce((mx, a) => Math.max(mx, a.page || 1), 3);

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const M = 10;
      const W = pageW - M * 2;
      const colGap = 5;
      const colW = (W - colGap * 2) / 3;
      const colX = (c) => M + c * (colW + colGap);

      const paintNewsprintBg = (pageNum, hasAdsOnPage = false) => {
        doc.setFillColor(252, 250, 244);
        doc.rect(0, 0, pageW, pageH, 'F');

        if (hasAdsOnPage) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(6.2);
          doc.setTextColor(115, 110, 102);
          doc.text(
            'Caution: Advertisements are published as supplied by advertisers. Readers should verify offers independently before making payments.',
            pageW / 2,
            pageH - 11.5,
            { align: 'center' }
          );
        }

        doc.setDrawColor(160, 155, 145);
        doc.setLineWidth(0.25);
        doc.line(M, pageH - 9.5, pageW - M, pageH - 9.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(95, 95, 95);
        doc.text(`T&C News E-Paper  |  ${pdfSafeText(formatDisplayDate(ed.date))}`, M, pageH - 5.5);
        doc.text(`Page ${pageNum}`, pageW - M, pageH - 5.5, { align: 'right' });
        doc.setTextColor(20, 20, 20);
      };

      const paintContinuationHeader = () => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(30, 30, 30);
        doc.text('T&C NEWS E-PAPER', M, 10);
        doc.text(pdfSafeText(formatDisplayDate(ed.date).toUpperCase()), pageW - M, 10, { align: 'right' });
        doc.setDrawColor(22, 22, 22);
        doc.setLineWidth(0.5);
        doc.line(M, 12, pageW - M, 12);
      };

      const { sun, moon } = ed.almanac || { sun: {}, moon: getLunarInfo(ed.date) };

      /* ==================== PAGE 1 CHROME & UPPER ZONE ==================== */
      const p1HasAnyAds = allPdfAds.some((a) => a.page === 1);
      paintNewsprintBg(1, p1HasAnyAds);

      let y = 11;
      doc.setDrawColor(22, 22, 22);
      doc.setLineWidth(0.8);
      doc.line(M, y, pageW - M, y);
      y += 4;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(80, 80, 80);
      doc.text('HYDERABAD  |  TELANGANA  |  INDIA  |  WORLD', M, y);
      doc.text(pdfSafeText(formatDisplayDate(ed.date).toUpperCase()), pageW - M, y, { align: 'right' });
      y += 8.5;

      doc.setFont('times', 'bold');
      doc.setFontSize(25);
      doc.setTextColor(18, 18, 18);
      doc.text('T&C NEWS E-PAPER', pageW / 2, y, { align: 'center' });
      y += 3.5;

      doc.setFillColor(240, 236, 226);
      doc.setDrawColor(180, 174, 162);
      doc.setLineWidth(0.25);
      doc.rect(M, y, W, 6.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(35, 35, 35);
      const tempSpan = sun.currentTemp && sun.currentTemp !== '--'
        ? `${sun.currentTemp} (${sun.tempMax || '--'}/${sun.tempMin || '--'})`
        : `${sun.tempMax || '--'}/${sun.tempMin || '--'}`;
      const ribbonTxt = pdfSafeText(
        `Sunrise: ${sun.sunrise || '--'}   |   Sunset: ${sun.sunset || '--'}   |   Daylight: ${sun.daylight || '--'}   |   Hyderabad: ${tempSpan} (${sun.condition || 'Fair'})   |   Moon: ${moon.phaseName} (${moon.illumination}%)`
      );
      doc.text(ribbonTxt, pageW / 2, y + 4.3, { align: 'center' });
      y += 8;

      doc.setDrawColor(22, 22, 22);
      doc.setLineWidth(0.6);
      doc.line(M, y, pageW - M, y);
      doc.setLineWidth(0.2);
      doc.line(M, y + 1.1, pageW - M, y + 1.1);
      y += 4.5;

      const frontTopAd = findSlotAd(1, 'top');
      if (frontTopAd) {
        drawSeamlessPrintDisplayAd(doc, frontTopAd, M, y, W, frontTopAd.heightMm);
        y += frontTopAd.heightMm + 4.5;
      }

      const frontTopLeftAd = findSlotAd(1, 'top-left');
      const frontTopRightAd = findSlotAd(1, 'top-right');
      const frontSideAd = findSlotAd(1, 'side');

      const zoneTop = y;
      const leadW = 122;
      const sideX = M + leadW + 6;
      const sideW = W - leadW - 6;

      const allLocal = ed.local || [];
      const lead = allLocal[0] || (ed.national || [])[0] || (ed.world || [])[0];
      const localRest = allLocal.filter((a) => a !== lead);

      let blendedPhotoCount = 0;

      let ly = zoneTop;
      if (frontTopLeftAd) {
        const ftlW = frontTopLeftAd.cols >= 2 ? leadW : colW;
        const ftlH = Math.min(68, frontTopLeftAd.heightMm);
        drawSeamlessPrintDisplayAd(doc, frontTopLeftAd, M, ly, ftlW, ftlH);
        ly += ftlH + 4.5;
      }
      ly += 2.5;

      const miniW = (leadW - 5) / 2;
      if (lead) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(185, 28, 28);
        doc.text(pdfSafeText(`LEAD STORY  |  ${(lead.scope || 'LOCAL').toUpperCase()}  |  ${lead.source || ''}`), M, ly);
        ly += 6.0;

        doc.setFont('times', 'bold');
        doc.setFontSize(14.5);
        doc.setTextColor(18, 18, 18);
        const leadTitleLines = doc.splitTextToSize(pdfSafeText(lead.title), leadW);
        doc.text(leadTitleLines, M, ly);
        ly += leadTitleLines.length * 5.4 + 1.4;

        const leadPhoto = storyPhotoMap.get(lead.id || lead.title);
        if (leadPhoto?.dataUrl) {
          const lpH = 38;
          try {
            doc.addImage(leadPhoto.dataUrl, 'JPEG', M, ly, leadW, lpH, undefined, 'FAST');
            ly += lpH + 3.0;
            blendedPhotoCount++;
          } catch {}
        }

        doc.setDrawColor(200, 195, 185);
        doc.line(M, ly, M + leadW, ly);
        ly += 3.5;

        const leadBody = pdfSafeText(lead.summary || '');
        if (leadBody && leadBody.toLowerCase() !== pdfSafeText(lead.title).toLowerCase()) {
          doc.setFont('times', 'normal');
          doc.setFontSize(8.8);
          doc.setTextColor(35, 35, 35);
          const bodyLines = doc.splitTextToSize(leadBody, miniW);
          const half = Math.ceil(bodyLines.length / 2);
          const colA = bodyLines.slice(0, half);
          const colB = bodyLines.slice(half);
          const maxAvail = (frontTopAd || frontTopLeftAd || leadPhoto) ? 10 : 16;
          const rowsToDraw = Math.min(half, maxAvail);
          doc.text(colA.slice(0, rowsToDraw), M, ly);
          doc.text(colB.slice(0, rowsToDraw), M + miniW + 5, ly);
          ly += rowsToDraw * 3.6 + 3.0;
        }
      }

      let usedBriefs = 0;
      const briefsMaxBottom = (frontTopAd || frontTopLeftAd || frontTopRightAd) ? 190 : 155;
      if (ly + 24 <= briefsMaxBottom && localRest.length > 0) {
        doc.setDrawColor(25, 25, 25);
        doc.setLineWidth(0.4);
        doc.line(M, ly, M + leadW, ly);
        ly += 4;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(0, 88, 175);
        doc.text('TELANGANA BRIEFS', M, ly);
        ly += 4.2;

        usedBriefs = Math.min(2, localRest.length);
        let maxBriefEnd = ly;
        for (let i = 0; i < usedBriefs; i++) {
          const item = localRest[i];
          const cx = M + i * (miniW + 5);
          let cy = ly;
          doc.setFont('times', 'bold');
          doc.setFontSize(8.8);
          doc.setTextColor(18, 18, 18);
          const tLines = doc.splitTextToSize(pdfSafeText(item.title), miniW).slice(0, 3);
          doc.text(tLines, cx, cy);
          cy += tLines.length * 3.5 + 0.8;
          const bTxt = pdfSafeText(item.summary);
          if (bTxt && bTxt.toLowerCase() !== pdfSafeText(item.title).toLowerCase()) {
            doc.setFont('times', 'normal');
            doc.setFontSize(7.8);
            doc.setTextColor(55, 55, 55);
            const maxLines = Math.max(0, Math.min(4, Math.floor((briefsMaxBottom - cy) / 3.2)));
            if (maxLines > 0) {
              const drawn = doc.splitTextToSize(bTxt, miniW).slice(0, maxLines);
              doc.text(drawn, cx, cy);
              cy += drawn.length * 3.2;
            }
          }
          if (cy > maxBriefEnd) maxBriefEnd = cy;
        }
        ly = maxBriefEnd + 2;
      }

      let sy = zoneTop;
      if (frontTopRightAd) {
        const ftrH = Math.min(72, frontTopRightAd.heightMm);
        drawSeamlessPrintDisplayAd(doc, frontTopRightAd, sideX, sy, sideW, ftrH);
        sy += ftrH + 4;
      }

      doc.setFillColor(244, 240, 230);
      doc.setDrawColor(160, 155, 145);
      doc.setLineWidth(0.3);
      doc.rect(sideX, sy, sideW, 37, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(0, 88, 175);
      doc.text('WEATHER, SUN & MOON', sideX + 3, sy + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(30, 30, 30);
      const almanacLines = [
        'Region: Hyderabad, Telangana',
        `High / Low: ${pdfSafeText(sun.tempMax || '--')} / ${pdfSafeText(sun.tempMin || '--')}`,
        `Sunrise: ${pdfSafeText(sun.sunrise || '--')} | Sunset: ${pdfSafeText(sun.sunset || '--')}`,
        `Daylight: ${pdfSafeText(sun.daylight || '--')}`,
        `Moon: ${pdfSafeText(moon.phaseName)} (${moon.illumination}%)`,
        `Cycle: Age ${moon.ageDays}d | ${pdfSafeText(moon.fullNote)}`
      ];
      almanacLines.forEach((line, i) => {
        doc.text(doc.splitTextToSize(line, sideW - 6)[0], sideX + 3, sy + 10.2 + i * 4.4);
      });
      sy += 40.5;

      const sideLimit = Math.max(ly, sy + 46, briefsMaxBottom);
      if (frontSideAd) {
        const fsH = Math.max(46, Math.min(frontSideAd.heightMm, sideLimit - sy));
        drawSeamlessPrintDisplayAd(doc, frontSideAd, sideX, sy, sideW, fsH);
        sy += fsH + 2;
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(180, 95, 6);
        doc.text('T&C BULLETINS', sideX, sy + 2);
        doc.setDrawColor(180, 95, 6);
        doc.line(sideX, sy + 3.5, sideX + sideW, sy + 3.5);
        sy += 6.5;

        (ed.bulletins || []).slice(0, 6).forEach((b) => {
          if (sy + 10 > sideLimit) return;
          doc.setFont('times', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(22, 22, 22);
          const bLines = doc.splitTextToSize(pdfSafeText(b.title), sideW).slice(0, 2);
          doc.text(bLines, sideX, sy);
          sy += bLines.length * 3.3;

          const bSum = pdfSafeText(b.summary);
          if (bSum && sy + 4 < sideLimit) {
            doc.setFont('times', 'normal');
            doc.setFontSize(7.1);
            doc.setTextColor(70, 70, 70);
            const sLines = doc.splitTextToSize(bSum, sideW).slice(0, 2);
            doc.text(sLines, sideX, sy);
            sy += sLines.length * 2.9;
          }
          sy += 1.8;
        });
      }

      const zoneBottom = Math.max(ly, sy) + 2;
      doc.setDrawColor(175, 170, 160);
      doc.setLineWidth(0.25);
      doc.line(M + leadW + 3, zoneTop, M + leadW + 3, zoneBottom);
      doc.setDrawColor(22, 22, 22);
      doc.setLineWidth(0.5);
      doc.line(M, zoneBottom + 1.5, pageW - M, zoneBottom + 1.5);

      /* ==================== UNIVERSAL AD PLACEMENT ENGINE (DYNAMIC 3+ PAGES) ==================== */
      const p1LowerTop = zoneBottom + 5.5;
      const pOtherTop = 16;
      const pMaxBot = pageH - 16;

      const pagePlacements = {};
      const pageColIntervals = {};

      function initPageIntervals(pNum) {
        if (pagePlacements[pNum]) return;
        const topY = pNum === 1 ? p1LowerTop : pOtherTop;
        pagePlacements[pNum] = [];
        pageColIntervals[pNum] = [
          [{ top: topY, bottom: pMaxBot }],
          [{ top: topY, bottom: pMaxBot }],
          [{ top: topY, bottom: pMaxBot }]
        ];
      }

      const totalPagesToInit = Math.max(4, maxConfiguredAdPage);
      for (let p = 1; p <= totalPagesToInit; p++) {
        initPageIntervals(p);
      }

      const upperHandled = new Set(['1:top', '1:top-left', '1:top-right', '1:side']);

      function registerRectAdSafe(pNum, ad, cStart, cEnd, rawY, rawH, customX = null, customW = null) {
        initPageIntervals(pNum);
        const minTop = pNum === 1 ? p1LowerTop : pOtherTop;
        const maxBot = pageH - 15;
        let adY = Math.max(minTop, rawY);
        let adH = Math.min(rawH, maxBot - adY);

        for (const ex of pagePlacements[pNum]) {
          if (cStart <= ex.cEnd && cEnd >= ex.cStart) {
            if (adY < ex.y + ex.h + 4 && adY + adH + 4 > ex.y) {
              if (adY < ex.y) {
                adH = Math.min(adH, ex.y - 4 - adY);
              } else {
                adY = ex.y + ex.h + 4;
                adH = Math.min(adH, maxBot - adY);
              }
            }
          }
        }
        if (adH < 18) return;

        const x = customX !== null ? customX : colX(cStart);
        const w = customW !== null ? customW : ((cEnd - cStart + 1) * colW + (cEnd - cStart) * colGap);
        pagePlacements[pNum].push({ ad, cStart, cEnd, x, y: adY, w, h: adH });

        if (customX !== null && customW !== null) {
          carveFreeformAdFromIntervals(pageColIntervals[pNum], x, adY, w, adH, M, colW, colGap);
        } else {
          carveAdFromIntervals(pageColIntervals[pNum], cStart, cEnd, adY, adY + adH);
        }
      }

      // 1. Place Freeform Drawn Ads first (exact coordinates from Draw Ad Box tool)
      allPdfAds
        .filter((ad) => ad.isFreeform)
        .forEach((ad) => {
          initPageIntervals(ad.page);
          const span = carveFreeformAdFromIntervals(
            [[], [], []],
            ad.customX,
            ad.customY,
            ad.customW,
            ad.heightMm,
            M,
            colW,
            colGap
          );
          registerRectAdSafe(
            ad.page,
            ad,
            span.cStart,
            span.cEnd,
            ad.customY,
            ad.heightMm,
            ad.customX,
            ad.customW
          );
        });

      // 2. Place Slot-based Ads across all pages
      allPdfAds
        .filter((ad) => !ad.isFreeform && !upperHandled.has(ad.slotKey) && ad.pos !== 'col')
        .forEach((ad) => {
          const p = ad.page;
          initPageIntervals(p);
          const minTop = p === 1 ? p1LowerTop : pOtherTop;
          const maxBot = pageH - 15;
          const pos = ad.pos;
          const cols = ad.cols;
          const adH = ad.heightMm;

          let cStart = 0;
          let cEnd = cols - 1;
          let adY = ad.customY;

          if (pos === 'top' || pos === 'top-left') {
            cStart = 0;
            cEnd = cols - 1;
            if (adY == null) adY = minTop;
          } else if (pos === 'top-right') {
            cStart = 3 - cols;
            cEnd = 2;
            if (adY == null) adY = minTop;
          } else if (pos === 'bottom' || pos === 'bottom-left') {
            cStart = 0;
            cEnd = cols - 1;
            if (adY == null) adY = maxBot - adH;
          } else if (pos === 'bottom-right') {
            cStart = 3 - cols;
            cEnd = 2;
            if (adY == null) adY = maxBot - adH;
          } else if (pos === 'bottom-mid') {
            cStart = cols === 1 ? 1 : 0;
            cEnd = cols === 1 ? 1 : (cols === 2 ? 1 : 2);
            if (adY == null) adY = maxBot - adH;
          } else if (pos === 'left-mid') {
            cStart = 0;
            cEnd = cols - 1;
            if (adY == null) adY = Math.max(minTop, 146);
          } else if (pos === 'right-mid') {
            cStart = 3 - cols;
            cEnd = 2;
            if (adY == null) adY = Math.max(minTop, 146);
          } else if (pos === 'center') {
            cStart = cols === 1 ? 1 : 0;
            cEnd = cols === 1 ? 1 : (cols === 2 ? 1 : 2);
            if (adY == null) adY = Math.max(minTop, Math.round((minTop + maxBot - adH) / 2));
          } else {
            cStart = 0;
            cEnd = cols - 1;
            if (adY == null) adY = Math.max(minTop, Math.round((minTop + maxBot - adH) / 2));
          }

          registerRectAdSafe(p, ad, cStart, cEnd, adY, adH);
        });

      pagePlacements[1].forEach((pAd) => drawSeamlessPrintDisplayAd(doc, pAd.ad, pAd.x, pAd.y, pAd.w, pAd.h));
      drawPageColumnDividers(doc, pagePlacements[1], p1LowerTop, pMaxBot, M, colW, colGap);

      /* ==================== DYNAMIC MULTI-PAGE COLUMN STREAM ==================== */
      const allSegs = [];
      let highestAllocatedPage = 0;

      function appendPageSegments(pNum) {
        initPageIntervals(pNum);
        [0, 1, 2].forEach((c) => {
          pageColIntervals[pNum][c].forEach((iv) => {
            allSegs.push({ page: pNum, col: c, top: iv.top, bottom: iv.bottom });
          });
        });
        highestAllocatedPage = Math.max(highestAllocatedPage, pNum);
      }

      for (let p = 1; p <= totalPagesToInit; p++) {
        appendPageSegments(p);
      }

      let segIdx = 0;
      let curY = allSegs[0]?.top || p1LowerTop;
      const paintedPages = new Set([1]);

      const ensurePageRendered = (pNum) => {
        if (paintedPages.has(pNum)) return;
        paintedPages.add(pNum);
        initPageIntervals(pNum);
        const hasAds = pagePlacements[pNum].length > 0;
        doc.addPage();
        paintNewsprintBg(pNum, hasAds);
        paintContinuationHeader();
        pagePlacements[pNum].forEach((pAd) => drawSeamlessPrintDisplayAd(doc, pAd.ad, pAd.x, pAd.y, pAd.w, pAd.h));
        drawPageColumnDividers(doc, pagePlacements[pNum], pOtherTop, pMaxBot, M, colW, colGap);
      };

      const ensureSpace = (neededH) => {
        while (true) {
          if (segIdx >= all
Use code with caution.
Segs.length) {
appendPageSegments(highestAllocatedPage + 1);
}
const seg = allSegs[segIdx];
if (curY + neededH <= seg.bottom) {
ensurePageRendered(seg.page);
return true;
}
segIdx++;
if (segIdx < allSegs.length) {
curY = allSegs[segIdx].top;
}
}
};
const measureStory = (title, body, meta, boxed = false, maxBodyLines = 6, photoPack = null) => {
const safeT = pdfSafeText(title);
const safeB = pdfSafeText(body);
const showBody = safeB && safeB.toLowerCase() !== safeT.toLowerCase();
const innerW = boxed ? colW - 4 : colW;
doc.setFont('times', 'bold');
doc.setFontSize(9.0);
const tLines = doc.splitTextToSize(safeT, innerW).slice(0, 4);
const photoH = photoPack?.dataUrl ? Math.round((innerW / (photoPack.ratio || 1.78)) * 10) / 10 : 0;
doc.setFont('times', 'normal');
doc.setFontSize(7.8);
const bLines = showBody ? doc.splitTextToSize(safeB, innerW).slice(0, maxBodyLines) : [];
const contentH =
(meta ? 3.2 : 0) +
tLines.length * 3.6 +
(photoH > 0 ? photoH + 2.4 : 0) +
(bLines.length ? bLines.length * 3.1 + 0.8 : 0);
return {
tLines,
bLines,
photoH,
contentH,
totalH: contentH + (boxed ? 5.0 : 3.8)
};
};
const drawSectionHeader = (label, r, g, b) => {
if (!ensureSpace(22)) return false;
const cx = colX(allSegs[segIdx].col);
doc.setFont('helvetica', 'bold');
doc.setFontSize(8.1);
doc.setTextColor(r, g, b);
doc.text(pdfSafeText(label), cx, curY + 2);
doc.setDrawColor(r, g, b);
doc.setLineWidth(0.45);
doc.line(cx, curY + 3.4, cx + colW, curY + 3.4);
curY += 7.2;
return true;
};
const drawStory = (title, body, meta, boxed = false, maxBodyLines = 6, photoPack = null) => {
const m = measureStory(title, body, meta, boxed, maxBodyLines, photoPack);
if (!ensureSpace(m.totalH)) return false;
const cx = colX(allSegs[segIdx].col);
if (boxed) {
doc.setFillColor(244, 240, 230);
doc.setDrawColor(165, 160, 150);
doc.setLineWidth(0.25);
doc.rect(cx, curY - 1.8, colW, m.contentH + 3.2, 'FD');
}
const tx = boxed ? cx + 2 : cx;
let ty = boxed ? curY + 0.9 : curY;
if (meta) {
doc.setFont('helvetica', 'bold');
doc.setFontSize(6.4);
doc.setTextColor(110, 110, 110);
doc.text(doc.splitTextToSize(pdfSafeText(meta), boxed ? colW - 4 : colW) [0], tx, ty);
ty += 3.2;
}
doc.setFont('times', 'bold');
doc.setFontSize(9.0);
doc.setTextColor(18, 18, 18);
doc.text(m.tLines, tx, ty);
ty += m.tLines.length * 3.6 + 0.8;
if (photoPack?.dataUrl && m.photoH > 0) {
try {
doc.addImage(photoPack.dataUrl, 'JPEG', tx, ty, boxed ? colW - 4 : colW, m.photoH, undefined, 'FAST');
ty += m.photoH + 2.2;
} catch {}
}
if (m.bLines.length) {
doc.setFont('times', 'normal');
doc.setFontSize(7.8);
doc.setTextColor(48, 48, 48);
doc.text(m.bLines, tx, ty);
ty += m.bLines.length * 3.1 + 0.3;
}
if (!boxed) {
doc.setDrawColor(215, 210, 200);
doc.setLineWidth(0.2);
doc.line(cx, ty + 0.6, cx + colW, ty + 0.6);
curY = ty + 3.4;
} else {
curY = ty + 3.4;
}
return true;
};
let storySerial = 1;
const drawFeedList = (items, label, r, g, b, maxLines = 6) => {
if (!items.length) return;
if (!drawSectionHeader(label, r, g, b)) return;
for (const a of items) {
let photoPack = null;
// Blend photos into at least 5 of the first 10 stories
if (storySerial < 10 && blendedPhotoCount < 6) {
photoPack = storyPhotoMap.get(a.id || a.title) || null;
if (photoPack) blendedPhotoCount++;
}
storySerial++;
if (!drawStory(a.title, a.summary, a.source, false, maxLines, photoPack)) break;}
};
const remainingLocal = localRest.slice(usedBriefs);
drawFeedList(remainingLocal, 'TELANGANA & LOCAL', 0, 88, 175, 6);
const natList = (ed.national || []).filter((a) => a !== lead);
drawFeedList(natList, 'INDIA & NATIONAL DESK', 0, 88, 175, 6);
const worldList = (ed.world || []).filter((a) => a !== lead);
drawFeedList(worldList, 'WORLD AFFAIRS', 15, 118, 110, 6);
drawFeedList(ed.business || [], 'BUSINESS & ECONOMY', 124, 45, 18, 5);
drawFeedList(ed.tech || [], 'TECH & INNOVATION', 37, 99, 235, 5);
drawFeedList(ed.sports || [], 'SPORTS DESK', 22, 163, 74, 5);
const bulletinsList = (ed.bulletins || []).slice(0, 6);
const jobsList = (ed.jobs || []).slice(0, 6);
const inlineCol2Ad = findSlotAd(2, 'col');
const inlineCol3Ad = findSlotAd(3, 'col');
if (inlineCol2Ad && ensureSpace(inlineCol2Ad.heightMm + 4)) {
const seg = allSegs[segIdx];
drawSeamlessPrintDisplayAd(doc, inlineCol2Ad, colX(seg.col), curY, colW, inlineCol2Ad.heightMm);
curY += inlineCol2Ad.heightMm + 4;
}
if (bulletinsList.length && drawSectionHeader('T&C SPECIAL BULLETINS', 180, 95, 6)) {
bulletinsList.forEach((b) => drawStory(b.title, b.summary, b.category || 'OFFICIAL BULLETIN', false, 4));
}
if (inlineCol3Ad && ensureSpace(inlineCol3Ad.heightMm + 4)) {
const seg = allSegs[segIdx];
drawSeamlessPrintDisplayAd(doc, inlineCol3Ad, colX(seg.col), curY, colW, inlineCol3Ad.heightMm);
curY += inlineCol3Ad.heightMm + 4;
}
if (jobsList.length && drawSectionHeader('CAREER & JOBS CLASSIFIEDS', 5, 150, 105)) {
jobsList.forEach((j) => {
const info = ${j.company || ''} | ${j.location || ''} | ${j.eligibility || ''} | ${j.salary || ''};
drawStory(j.title, info, 'VERIFIED OPENING', true, 4);
});
}
const fxUsd = document.getElementById('side-usdinr')?.textContent?.trim();
const fxEur = document.getElementById('side-eurinr')?.textContent?.trim();
if ((fxUsd || fxEur) && drawSectionHeader('MARKETS & ADVISORY', 51, 65, 85)) {
drawStory(
'Daily Forex & Public Notice',
USD / INR: ${fxUsd || '--'} | EUR / INR: ${fxEur || '--'}. Verify all job listings independently before applying; do not pay any amount.,
'T&C DESK',
true,
4
);
}
if (ensureSpace(32)) {
drawSectionHeader('PUBLIC HELPLINES & DIGITAL DESK', 185, 28, 28);
drawStory(
'24x7 Essential Helplines',
'Emergency: 112 | Ambulance: 108 | Women: 181 | Cyber Fraud: 1930 | Railway: 139 | HYDRAA: 1070 | Power: 1912 | Water: 155313.',
'PUBLIC SAFETY',
true,
4
);
drawStory(
'Advertisement Caution & Edition Desk',
'Advertisements in T&C News E-Paper are provided by third-party advertisers. Verify offers independently before making payments. Contact: muralimanohar.in@gmail.com | WA: +91 95539 04524.',
'T&C EDITION DESK',
true,
4
);
}
doc.save(filename);} catch {
const htmlDoc = <!DOCTYPE html><html><head><meta charset="utf-8"><title>T&C News E-Paper (${esc(ed.date)})</title></head><body style="max-width:900px;margin:24px auto;font-family:Georgia,serif;">${renderBroadsheetHtml(ed)}</body></html>;
const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = TC-News-Epaper-${ed.date}.html;
a.click();
setTimeout(() => URL.revokeObjectURL(a.href), 2000);
} finally {
if (btnEl) {
btnEl.disabled = false;
btnEl.innerHTML = oldHtml;
}
}
};
/* =========================================================================
INIT & DEEP LINK (?epaper=YYYY-MM-DD)
========================================================================= */
window.initOrRefreshEpaperTab = async function () {
injectEpaperStyles();
injectEpaperReaderModal();
hideDynamicAddonViews();
if (epaperInitialized && currentEditionData) {
renderEpaperShell(currentEditionData);
return;
}
epaperInitialized = true;
await window.selectEpaperDate(currentEditionDate);
};
function openDeepLinkIfPresent() {
const params = new URLSearchParams(window.location.search);
const epDate = params.get('epaper');
const tabParam = params.get('tab');
if (epDate || tabParam === 'epaper') {
if (epDate && /^\d{4}-\d{2}-\d{2}$/.test(epDate)) {
const today = getTodayIstStr();
currentEditionDate = epDate <= today ? epDate : today;
}
if (typeof window.switchMainTab === 'function') {
window.switchMainTab('epaper');
} else {
activateEpaperTabDirectly();
}
}
}
function init() {
injectEpaperStyles();
injectEpaperReaderModal();
installSwitchMainTabGuard();
syncResponsiveNavLayout();
observeInjectedNavTabs();
setupTabSwipeGesture();
openDeepLinkIfPresent();
window.addEventListener('load', () => {
installSwitchMainTabGuard();
setTimeout(() => {
installSwitchMainTabGuard();
syncResponsiveNavLayout();
const params = new URLSearchParams(window.location.search);
if (params.get('epaper') || params.get('tab') === 'epaper') {
const viewEp = document.getElementById('view-epaper');
if (!viewEp || viewEp.classList.contains('hidden')) {
openDeepLinkIfPresent();
}
}
}, 280);
});
document.addEventListener('click', (e) => {
const menu = document.getElementById('tc-more-menu');
const btn = document.getElementById('tab-btn-more');
if (menu && !menu.classList.contains('hidden')) {
if (!menu.contains(e.target) && (!btn || !btn.contains(e.target))) {
window.closeMoreNavMenu();
}
}
});
window.addEventListener('resize', () => {
const isDesk = window.innerWidth >= DESKTOP_BP;
if (isDesk !== lastViewportIsDesktop) {
syncResponsiveNavLayout();
}
const menu = document.getElementById('tc-more-menu');
if (menu && !menu.classList.contains('hidden')) positionMoreMenu();
});
document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') {
window.closeMoreNavMenu();
window.closeEpaperReader();
}
});
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', init);
} else {
init();
}
})();
