/* epaper-hub.js — Auto-Adaptive Responsive Nav + Swipe Tabs + T&C Broadsheet E-Paper + Multi-Slot Print PDF Ads */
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
     ASTRONOMICAL SUN & MOON ALMANAC (FIXED EDITION CITY: HYDERABAD, TELANGANA)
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

    return {
      ageDays: age.toFixed(1),
      illumination,
      phaseName,
      icon,
      fullNote,
      newNote
    };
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
     MULTI-SLOT SPONSOR AD RESOLVER FOR E-PAPER PDF
     Supports pdfSlot: front-top | front-side | front-bottom | page2-middle | page2-col | page2-bottom
     ========================================================================= */
  const PDF_SLOT_NAMES = new Set(['front-top', 'front-side', 'front-bottom', 'page2-middle', 'page2-col', 'page2-bottom']);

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

  function normalizePdfSlot(ad) {
    const explicit = String(ad.pdfSlot || '').trim().toLowerCase();
    if (PDF_SLOT_NAMES.has(explicit)) return explicit;
    const slots = Array.isArray(ad.slots) ? ad.slots.map((s) => String(s).trim().toLowerCase()) : [];
    for (const s of slots) {
      const stripped = s.replace(/^epaper-/, '');
      if (PDF_SLOT_NAMES.has(stripped)) return stripped;
    }
    return 'front-bottom';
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

    return {
      id: ad.id || ad.title,
      pdfSlot: normalizePdfSlot(ad),
      title: ad.title || '',
      subtitle: ad.text || '',
      details: ad.backText || ad.text || '',
      badge: ad.badge || 'Sponsored',
      cta: ad.cta || 'Visit Website',
      url: /^https?:\/\//i.test(primaryUrl) ? primaryUrl : '',
      secondaryCta: ad.secondaryCta || '',
      secondaryUrl: /^https?:\/\//i.test(secondaryUrl) ? secondaryUrl : '',
      whatsappUrl: ad.resolvedWhatsappUrl || (/wa\.me|whatsapp\.com/i.test(secondaryUrl) ? secondaryUrl : (/wa\.me|whatsapp\.com/i.test(primaryUrl) ? primaryUrl : '')),
      phone: ad.phone || '',
      promoCode: ad.promoCode || '',
      imageUrl: isVideoFile ? '' : mediaUrl,
      house: ad.house === true
    };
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
      return slots.includes('epaper') || slots.some((s) => s.startsWith('epaper-')) || PDF_SLOT_NAMES.has(String(ad.pdfSlot || '').toLowerCase());
    });

    const paid = eligible.filter((a) => a.house !== true);
    const pool = paid.length > 0 ? paid : eligible.filter((a) => a.house === true);

    const grouped = {};
    pool.forEach((ad) => {
      const slot = normalizePdfSlot(ad);
      if (!grouped[slot]) grouped[slot] = [];
      grouped[slot].push(ad);
    });

    const pickFor = (slotName) => {
      const arr = grouped[slotName];
      if (!arr || arr.length === 0) return null;
      if (arr.length === 1) return preparePdfAdObject(arr[0]);
      const rotSec = Math.max(5, Number(arr[0].rotateSeconds || 20));
      const idx = Math.floor(Date.now() / (rotSec * 1000)) % arr.length;
      return preparePdfAdObject(arr[idx]);
    };

    const result = {
      frontTop: pickFor('front-top'),
      frontSide: pickFor('front-side'),
      frontBottom: pickFor('front-bottom'),
      page2Middle: pickFor('page2-middle'),
      page2Col: pickFor('page2-col'),
      page2Bottom: pickFor('page2-bottom')
    };

    // Load images for all active PDF ads in parallel
    await Promise.all(
      Object.values(result)
        .filter((ad) => ad && ad.imageUrl)
        .map(async (ad) => {
          ad.imageData = await loadAdImageDataUrl(ad.imageUrl);
        })
    );

    return result;
  }

  function loadAdImageDataUrl(url, timeoutMs = 3000) {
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
          const w = 720;
          const h = 380;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);

          const imgRatio = img.naturalWidth / img.naturalHeight;
          const targetRatio = w / h;
          let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
          if (imgRatio > targetRatio) {
            sw = img.naturalHeight * targetRatio;
            sx = (img.naturalWidth - sw) / 2;
          } else {
            sh = img.naturalWidth / targetRatio;
            sy = (img.naturalHeight - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
          finish(canvas.toDataURL('image/jpeg', 0.88));
        } catch {
          finish(null);
        }
      };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = url;
    });
  }

  /* =========================================================================
     DATA COMPILER (LIVE NEWS + BULLETINS + JOBS + ARCHIVE)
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
      localStorage.setItem(`tc_epaper_v1_${dateStr}`, JSON.stringify(edition));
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
        const cachedRaw = localStorage.getItem(`tc_epaper_v1_${dateStr}`);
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

    const [localAll, natAll, worldAll, bj, almanac] = await Promise.all([
      fetchNewsScope('local'),
      fetchNewsScope('national'),
      fetchNewsScope('world'),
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
      local: local.slice(0, 10),
      national: national.slice(0, 10),
      world: world.slice(0, 10),
      bulletins: bj.bulletins.slice(0, 6),
      jobs: bj.jobs.slice(0, 8)
    };

    if (dateStr === todayStr && (edition.local.length || edition.national.length || edition.world.length)) {
      saveLocalEditionCache(dateStr, edition);
    }

    currentEditionData = edition;
    return edition;
  }

  /* =========================================================================
     IN-APP STYLES + BROADSHEET RENDERER
     ========================================================================= */
  function injectEpaperStyles() {
    if (document.getElementById('tc-epaper-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-epaper-styles';
    style.textContent = `
      #tc-more-menu > button,
      #tc-more-menu > a {
        display: flex !important;
        width: 100% !important;
        justify-content: flex-start !important;
        align-items: center !important;
        text-align: left !important;
        padding: 8px 12px !important;
        border-radius: 12px !important;
        gap: 0 !important;
      }
      #tc-more-menu > button > i,
      #tc-more-menu > a > i {
        width: 16px !important;
        text-align: center !important;
        margin-right: 8px !important;
        flex-shrink: 0 !important;
      }
      #tc-main-nav .tab-btn.active-tab,
      #tc-main-nav .tab-btn.active-tab *,
      #tc-more-menu .tab-btn.active-tab,
      #tc-more-menu .tab-btn.active-tab * {
        color: #ffffff !important;
      }
      #tc-main-nav .tab-btn.active-tab-red,
      #tc-main-nav .tab-btn.active-tab-red * {
        color: #ffffff !important;
      }
      .tc-epaper-paper {
        background-color: #fcfaf4;
        color: #161616;
        border: 1px solid #d6d0c4;
        font-family: 'Georgia', 'Times New Roman', serif;
        box-shadow: 0 12px 36px rgba(15, 23, 42, 0.12);
      }
      .dark .tc-epaper-paper {
        background-color: #13151a;
        color: #eceff4;
        border-color: rgba(255, 255, 255, 0.14);
      }
      .tc-epaper-masthead {
        border-top: 3px solid currentColor;
        border-bottom: 3px double currentColor;
      }
      .tc-epaper-rule {
        border-color: rgba(100, 116, 139, 0.35);
      }
      .tc-epaper-dropcap::first-letter {
        float: left;
        font-size: 2.5em;
        line-height: 0.85;
        font-weight: 800;
        padding-right: 6px;
        padding-top: 3px;
      }
      .tc-epaper-story {
        cursor: pointer;
        transition: background-color 0.15s ease;
        border-radius: 6px;
        padding: 6px;
        margin: -6px;
      }
      .tc-epaper-story:hover {
        background-color: rgba(0, 113, 227, 0.07);
      }
    `;
    document.head.appendChild(style);
  }

  function injectEpaperReaderModal() {
    if (document.getElementById('tc-epaper-reader-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-epaper-reader-modal" class="hidden fixed inset-0 z-[140] bg-black/75 backdrop-blur-md flex flex-col">
        <div class="flex items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b" style="background-color: var(--header-bg); border-color: var(--border-color);">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" id="ep-reader-back-btn" onclick="backToBroadsheetInReader()" class="hidden px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white">
              <i class="fa-solid fa-arrow-left mr-1"></i>Broadsheet
            </button>
            <span id="ep-reader-title" class="text-xs sm:text-sm font-extrabold truncate" style="color: var(--text-main);">T&amp;C News E-Paper • Reader</span>
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" onclick="adjustReaderFont(-10)" class="px-2 py-1 rounded-lg text-xs font-bold border" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">A-</button>
            <button type="button" onclick="adjustReaderFont(10)" class="px-2 py-1 rounded-lg text-xs font-bold border" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">A+</button>
            <button type="button" onclick="toggleReaderTone()" class="px-2.5 py-1 rounded-lg text-xs font-bold border" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);" title="Paper / Dark Theme"><i class="fa-solid fa-circle-half-stroke"></i></button>
            <button type="button" onclick="shareEpaperEdition(this)" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white"><i class="fa-solid fa-share-nodes mr-1"></i>Share</button>
            <button type="button" onclick="downloadEpaperPdf(this)" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white"><i class="fa-solid fa-download mr-1"></i>PDF</button>
            <button type="button" onclick="closeEpaperReader()" class="w-8 h-8 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-main);"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>
        <div id="ep-reader-scroll" class="flex-1 overflow-y-auto p-3 sm:p-6">
          <div id="ep-reader-content" class="max-w-4xl mx-auto"></div>
        </div>
      </div>
    `);
  }

  function renderArticleCard(art, listIndex) {
    return `
      <article class="tc-epaper-story pb-3 mb-3 border-b tc-epaper-rule" onclick="openEpaperStoryInReader(${listIndex})">
        <div class="flex items-center justify-between gap-2 text-[10px] font-sans uppercase tracking-wider opacity-70 mb-1">
          <span>${esc(art.source)}</span>
          <span>${esc(art.scope)}</span>
        </div>
        <h4 class="text-sm font-bold leading-snug mb-1">${esc(art.title)}</h4>
        <p class="text-[11.5px] leading-relaxed opacity-85 line-clamp-3">${esc(art.summary)}</p>
        <span class="inline-block mt-1 text-[10px] font-sans font-bold text-blue-600 dark:text-blue-400">Read in E-Paper →</span>
      </article>
    `;
  }

  function buildFlatStoriesList(edition) {
    return [
      ...(edition.local || []),
      ...(edition.national || []),
      ...(edition.world || []),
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

  function renderBroadsheetHtml(edition) {
    const allStories = buildFlatStoriesList(edition);
    window._tcEpaperStories = allStories;

    const lead = allStories[0] || null;
    const localRest = (edition.local || []).filter(a => a !== lead);
    const natList = (edition.national || []).filter(a => a !== lead);
    const worldList = (edition.world || []).filter(a => a !== lead);

    const findIdx = (item) => allStories.indexOf(item);
    const { sun, moon } = edition.almanac || {
      sun: { city: 'Hyderabad', sunrise: '--', sunset: '--', daylight: '--', tempMax: '--', tempMin: '--', currentTemp: '--', condition: 'Fair', uv: '--', wind: '--' },
      moon: getLunarInfo(edition.date)
    };

    const hasStories = allStories.length > 0;

    return `
      <div class="tc-epaper-paper p-4 sm:p-7 rounded-xl">
        <div class="tc-epaper-masthead py-3 mb-4 text-center">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[10px] font-sans font-bold uppercase tracking-widest opacity-75 pb-2 border-b tc-epaper-rule">
            <span>HYDERABAD • TELANGANA • INDIA • WORLD</span>
            <span>${esc(edition.sourceMode)}</span>
            <span>${esc(formatDisplayDate(edition.date))}</span>
          </div>

          <h1 class="text-2xl sm:text-4xl font-black tracking-tight my-2.5">T&amp;C NEWS E-PAPER</h1>

          <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-sans pt-2 border-t tc-epaper-rule">
            <span>☀️ Sunrise: <b>${esc(sun.sunrise)}</b></span>
            <span>🌇 Sunset: <b>${esc(sun.sunset)}</b></span>
            <span>🕒 Daylight: <b>${esc(sun.daylight)}</b></span>
            <span>🌡️ ${esc(sun.city)}: <b>${esc(sun.currentTemp !== '--' ? sun.currentTemp : sun.tempMax)}</b> (${esc(sun.condition)})</span>
            <span>${moon.icon} <b>${esc(moon.phaseName)}</b> (${moon.illumination}% Lit • ${esc(moon.fullNote)})</span>
          </div>
        </div>

        ${!hasStories ? `
          <div class="p-6 text-center border tc-epaper-rule rounded-lg my-4 font-sans">
            <p class="text-sm font-bold mb-1">No Archived Newspaper Found for ${esc(formatShortDate(edition.date))}</p>
            <p class="text-xs opacity-75 mb-3">Past editions load from <code>/epaper/${esc(edition.date)}.json</code> or editions you previously opened on this device. Sun &amp; Moon Almanac for this date is shown below.</p>
            <button type="button" onclick="selectEpaperDate('${getTodayIstStr()}')" class="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold">Open Today's Live E-Paper</button>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-12 gap-5 pb-5 mb-5 border-b-2 tc-epaper-rule">
            <div class="md:col-span-8 md:pr-4 md:border-r tc-epaper-rule">
              ${lead ? `
                <article class="tc-epaper-story" onclick="openEpaperStoryInReader(${findIdx(lead)})">
                  <div class="text-[10px] font-sans font-extrabold uppercase tracking-widest text-red-600 mb-1">LEAD STORY • ${esc(lead.scope)} • ${esc(lead.source)}</div>
                  <h2 class="text-xl sm:text-2xl font-black leading-tight mb-2">${esc(lead.title)}</h2>
                  ${lead.image ? `<img src="${esc(lead.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full max-h-60 object-cover rounded-lg mb-2.5 border tc-epaper-rule">` : ''}
                  <p class="tc-epaper-dropcap text-xs sm:text-[13px] leading-relaxed opacity-90">${esc(lead.summary)}</p>
                  <span class="inline-block mt-2 text-[11px] font-sans font-bold text-blue-600 dark:text-blue-400">Tap to Read Full Story Inside App →</span>
                </article>
              ` : ''}
            </div>

            <div class="md:col-span-4">
              <h3 class="text-xs font-sans font-black uppercase tracking-widest pb-1.5 mb-2.5 border-b-2 border-current">Telangana &amp; Local</h3>
              ${localRest.length ? localRest.slice(0, 4).map(a => renderArticleCard(a, findIdx(a))).join('') : '<p class="text-xs opacity-70">No extra local stories.</p>'}
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 mb-5 border-b-2 tc-epaper-rule">
            <div class="md:pr-4 md:border-r tc-epaper-rule">
              <h3 class="text-xs font-sans font-black uppercase tracking-widest pb-1.5 mb-3 border-b-2 border-current">India &amp; National</h3>
              ${natList.length ? natList.slice(0, 5).map(a => renderArticleCard(a, findIdx(a))).join('') : '<p class="text-xs opacity-70">No national stories in this snapshot.</p>'}
            </div>
            <div>
              <h3 class="text-xs font-sans font-black uppercase tracking-widest pb-1.5 mb-3 border-b-2 border-current">World Desk</h3>
              ${worldList.length ? worldList.slice(0, 5).map(a => renderArticleCard(a, findIdx(a))).join('') : '<p class="text-xs opacity-70">No world stories in this snapshot.</p>'}
            </div>
          </div>
        `}

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans">
          <div class="p-3.5 rounded-lg border tc-epaper-rule">
            <h4 class="text-[11px] font-black uppercase tracking-wider mb-2 text-amber-600"><i class="fa-solid fa-newspaper mr-1"></i> T&amp;C Bulletins</h4>
            ${(edition.bulletins || []).length ? edition.bulletins.slice(0, 4).map(b => {
              const idx = allStories.findIndex(s => s.title === b.title && s.scope === 'bulletin');
              return `
                <div class="py-1.5 border-b tc-epaper-rule last:border-b-0 cursor-pointer hover:text-blue-600" onclick="openEpaperStoryInReader(${idx})">
                  <div class="text-xs font-bold leading-snug">${esc(b.title)}</div>
                  <div class="text-[10.5px] opacity-75 line-clamp-2 mt-0.5">${esc(b.summary)}</div>
                </div>
              `;
            }).join('') : '<p class="text-[11px] opacity-70">No bulletins listed.</p>'}
          </div>

          <div class="p-3.5 rounded-lg border tc-epaper-rule">
            <h4 class="text-[11px] font-black uppercase tracking-wider mb-2 text-emerald-600"><i class="fa-solid fa-briefcase mr-1"></i> Jobs Classifieds</h4>
            ${(edition.jobs || []).length ? edition.jobs.slice(0, 4).map(j => `
              <div class="py-1.5 border-b tc-epaper-rule last:border-b-0">
                <div class="text-xs font-bold leading-snug">${esc(j.title)}</div>
                <div class="text-[10.5px] opacity-80">${esc(j.company)} • ${esc(j.location)}</div>
                <div class="text-[10px] opacity-70">${esc(j.eligibility)} | ${esc(j.salary)}</div>
              </div>
            `).join('') : '<p class="text-[11px] opacity-70">No active job classifieds.</p>'}
          </div>

          <div class="p-3.5 rounded-lg border tc-epaper-rule">
            <h4 class="text-[11px] font-black uppercase tracking-wider mb-2 text-blue-600"><i class="fa-solid fa-sun mr-1"></i> Weather, Sun &amp; Moon</h4>
            <div class="space-y-1.5 text-[11px]">
              <div class="flex justify-between"><span>Location:</span><b>${esc(sun.city)}, Telangana</b></div>
              <div class="flex justify-between"><span>High / Low:</span><b>${esc(sun.tempMax)} / ${esc(sun.tempMin)}</b></div>
              <div class="flex justify-between"><span>Sunrise / Sunset:</span><b>${esc(sun.sunrise)} / ${esc(sun.sunset)}</b></div>
              <div class="flex justify-between"><span>Daylight Span:</span><b>${esc(sun.daylight)}</b></div>
              <div class="pt-1.5 mt-1.5 border-t tc-epaper-rule flex items-center justify-between">
                <span>${moon.icon} <b>${esc(moon.phaseName)}</b></span>
                <b>${moon.illumination}% Lit</b>
              </div>
              <div class="flex justify-between opacity-80"><span>Lunar Age:</span><span>${moon.ageDays}d • ${esc(moon.fullNote)}</span></div>
              <div class="flex justify-between opacity-80"><span>Next Cycle:</span><span>${esc(moon.newNote)}</span></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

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
              <p class="text-[10.5px]" style="color: var(--text-sub);">Daily E-Paper • Local | National | World &amp; More</p>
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

        <div class="overflow-x-auto">
          <div id="tc-epaper-zoom-wrap" style="transform: scale(${currentZoom / 100}); transform-origin: top left; width: ${10000 / currentZoom}%;">
            ${renderBroadsheetHtml(edition)}
          </div>
        </div>
      </div>
    `;
  }

  /* =========================================================================
     ACTIONS: DATE, ZOOM, IN-APP READER, SHARE, 2-PAGE PRINT BROADSHEET PDF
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

    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`, '_blank', 'noopener');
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
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return window.jspdf.jsPDF;
  }

  function drawWidePrintAd(doc, ad, x, y, w, h) {
    // Classic double-bordered newspaper display ad frame
    doc.setFillColor(248, 245, 236);
    doc.setDrawColor(28, 28, 28);
    doc.setLineWidth(0.55);
    doc.rect(x, y, w, h, 'FD');

    doc.setDrawColor(145, 138, 125);
    doc.setLineWidth(0.2);
    doc.rect(x + 1.1, y + 1.1, w - 2.2, h - 2.2, 'S');

    // Centered top "ADVERTISEMENT" newspaper label
    doc.setFillColor(248, 245, 236);
    doc.rect(x + w / 2 - 17, y - 1.5, 34, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(95, 95, 95);
    doc.text('ADVERTISEMENT', x + w / 2, y + 0.7, { align: 'center' });

    let contentX = x + 4;
    const padY = 3.2;

    if (ad.imageData) {
      const imgH = h - padY * 2;
      const imgW = Math.min(76, Math.round(imgH * 1.9));
      try {
        doc.setDrawColor(160, 155, 145);
        doc.setLineWidth(0.25);
        doc.rect(x + 3.2, y + padY, imgW, imgH, 'S');
        doc.addImage(ad.imageData, 'JPEG', x + 3.2, y + padY, imgW, imgH);
        if (ad.url) doc.link(x + 3.2, y + padY, imgW, imgH, { url: ad.url });
        contentX = x + imgW + 7.5;
      } catch {}
    }

    const textW = x + w - contentX - 4;
    let ty = y + 6.2;

    // Kicker: SPONSORED | TODAY'S T&C NEWS E-PAPER
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(180, 40, 28);
    const kicker = pdfSafeText(`${(ad.badge || 'SPONSORED').toUpperCase()}  |  TODAY'S T&C NEWS E-PAPER`);
    doc.text(kicker, contentX, ty);
    ty += 5.4;

    // Bold Newspaper Headline
    const headlineStr = pdfSafeText(
      ad.subtitle && ad.subtitle !== ad.details
        ? `${ad.title} - ${ad.subtitle}`
        : ad.title
    );
    doc.setFont('times', 'bold');
    doc.setFontSize(h >= 40 ? 15 : 13);
    doc.setTextColor(15, 15, 15);
    const hLines = doc.splitTextToSize(headlineStr, textW).slice(0, 2);
    doc.text(hLines, contentX, ty);
    ty += hLines.length * (h >= 40 ? 5.2 : 4.6) + 1.2;

    // Full Offer Details (backText)
    const offerBody = pdfSafeText(ad.details || ad.subtitle || '');
    const footerReserved = 8.5;
    const availBodyH = (y + h - footerReserved) - ty;
    if (offerBody && availBodyH > 3.5) {
      doc.setFont('times', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(40, 40, 40);
      const maxLines = Math.max(1, Math.min(4, Math.floor(availBodyH / 3.7)));
      const bLines = doc.splitTextToSize(offerBody, textW).slice(0, maxLines);
      doc.text(bLines, contentX, ty);
      ty += bLines.length * 3.7;
    }

    // Print-style clickable Contact / Website / WhatsApp / Phone / Promo strip
    const linksY = y + h - 4.2;
    doc.setDrawColor(195, 188, 175);
    doc.setLineWidth(0.2);
    doc.line(contentX, linksY - 3.6, x + w - 4, linksY - 3.6);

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
        label: `Promo Code: ${ad.promoCode}`,
        url: '',
        color: [146, 64, 14]
      });
    }

    let lx = contentX;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    actions.forEach((act, idx) => {
      if (lx > x + w - 16) return;
      const lbl = pdfSafeText(act.label);
      const tw = doc.getTextWidth(lbl);
      if (lx + tw > x + w - 4) return;

      doc.setTextColor(act.color[0], act.color[1], act.color[2]);
      doc.text(lbl, lx, linksY);
      if (act.url) {
        doc.setDrawColor(act.color[0], act.color[1], act.color[2]);
        doc.setLineWidth(0.2);
        doc.line(lx, linksY + 0.7, lx + tw, linksY + 0.7);
        doc.link(lx, linksY - 3.2, tw, 4.5, { url: act.url });
      }
      lx += tw;

      if (idx < actions.length - 1 && lx + 5 < x + w - 4) {
        doc.setTextColor(130, 130, 130);
        doc.text('  |  ', lx, linksY);
        lx += doc.getTextWidth('  |  ');
      }
    });
  }

  function drawColumnBoxPrintAd(doc, ad, x, y, w, maxH) {
    doc.setFillColor(248, 245, 236);
    doc.setDrawColor(28, 28, 28);
    doc.setLineWidth(0.45);
    doc.rect(x, y, w, maxH, 'FD');
    doc.setDrawColor(145, 138, 125);
    doc.setLineWidth(0.2);
    doc.rect(x + 0.9, y + 0.9, w - 1.8, maxH - 1.8, 'S');

    let cy = y + 4.5;
    const innerW = w - 5;
    const tx = x + 2.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(180, 40, 28);
    doc.text(pdfSafeText(`${(ad.badge || 'SPONSORED').toUpperCase()} | TODAY'S T&C NEWS E-PAPER`), tx, cy);
    cy += 3.5;

    if (ad.imageData && maxH >= 42) {
      const imgH = Math.min(26, maxH * 0.42);
      try {
        doc.addImage(ad.imageData, 'JPEG', tx, cy, innerW, imgH);
        if (ad.url) doc.link(tx, cy, innerW, imgH, { url: ad.url });
        cy += imgH + 3.5;
      } catch {}
    }

    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 15, 15);
    const tLines = doc.splitTextToSize(pdfSafeText(ad.title), innerW).slice(0, 2);
    doc.text(tLines, tx, cy);
    cy += tLines.length * 4.0 + 0.8;

    const details = pdfSafeText(ad.details || ad.subtitle || '');
    const footerLimit = y + maxH - 7;
    if (details && cy + 4 < footerLimit) {
      doc.setFont('times', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(45, 45, 45);
      const maxL = Math.max(1, Math.floor((footerLimit - cy) / 3.2));
      const dLines = doc.splitTextToSize(details, innerW).slice(0, maxL);
      doc.text(dLines, tx, cy);
    }

    const linkLineY = y + maxH - 3.2;
    const primaryLabel = ad.url ? formatDisplayUrlHost(ad.url) : (ad.phone || '');
    const waLabel = ad.secondaryUrl && /wa\.me|whatsapp/i.test(ad.secondaryUrl)
      ? `WA: ${formatDisplayUrlHost(ad.secondaryUrl)}`
      : '';
    const linkSummary = pdfSafeText([primaryLabel, waLabel, ad.phone ? `Ph: ${ad.phone}` : ''].filter(Boolean).join(' | '));
    if (linkSummary) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(0, 82, 165);
      doc.text(doc.splitTextToSize(linkSummary, innerW)[0], tx, linkLineY);
      const target = ad.url || ad.secondaryUrl;
      if (target) doc.link(x, linkLineY - 3, w, 4.5, { url: target });
    }
  }

  window.downloadEpaperPdf = async function (btnEl) {
    if (!currentEditionData) return;
    const oldHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Building Broadsheet...';
    }

    const ed = currentEditionData;
    const filename = `TC-News-Epaper-${ed.date}.pdf`;

    try {
      const [jsPDF, pdfAds] = await Promise.all([
        ensureJsPdfLoaded(),
        resolveEpaperPdfAds()
      ]);

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const M = 10;
      const W = pageW - M * 2;

      const paintNewsprintBg = (pageNum) => {
        doc.setFillColor(252, 250, 244);
        doc.rect(0, 0, pageW, pageH, 'F');
        doc.setDrawColor(160, 155, 145);
        doc.setLineWidth(0.25);
        doc.line(M, pageH - 10, pageW - M, pageH - 10);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(95, 95, 95);
        doc.text(`T&C News E-Paper  |  ${pdfSafeText(formatDisplayDate(ed.date))}`, M, pageH - 6);
        doc.text(`Page ${pageNum}`, pageW - M, pageH - 6, { align: 'right' });
        doc.setTextColor(20, 20, 20);
      };

      const { sun, moon } = ed.almanac || { sun: {}, moon: getLunarInfo(ed.date) };
      paintNewsprintBg(1);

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

      // Optional Front-Top Display Ad (below masthead)
      if (pdfAds.frontTop) {
        const ftH = 34;
        drawWidePrintAd(doc, pdfAds.frontTop, M, y, W, ftH);
        y += ftH + 4;
      }

      const zoneTop = y;
      const zoneBottom = pdfAds.frontTop ? Math.min(168, zoneTop + 90) : (pdfAds.frontBottom ? 136 : 146);
      const leadW = 122;
      const sideX = M + leadW + 6;
      const sideW = W - leadW - 6;

      doc.setDrawColor(175, 170, 160);
      doc.setLineWidth(0.25);
      doc.line(M + leadW + 3, zoneTop, M + leadW + 3, zoneBottom);

      const allLocal = ed.local || [];
      const lead = allLocal[0] || (ed.national || [])[0] || (ed.world || [])[0];
      const localRest = allLocal.filter((a) => a !== lead);

      let ly = zoneTop;
      if (lead) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(185, 28, 28);
        doc.text(pdfSafeText(`LEAD STORY  |  ${(lead.scope || 'LOCAL').toUpperCase()}  |  ${lead.source || ''}`), M, ly + 2);
        ly += 5.5;

        doc.setFont('times', 'bold');
        doc.setFontSize(14.5);
        doc.setTextColor(18, 18, 18);
        const leadTitleLines = doc.splitTextToSize(pdfSafeText(lead.title), leadW);
        doc.text(leadTitleLines, M, ly);
        ly += leadTitleLines.length * 5.3 + 1.2;

        doc.setDrawColor(200, 195, 185);
        doc.line(M, ly, M + leadW, ly);
        ly += 3.5;

        const leadBody = pdfSafeText(lead.summary || '');
        if (leadBody && leadBody.toLowerCase() !== pdfSafeText(lead.title).toLowerCase()) {
          doc.setFont('times', 'normal');
          doc.setFontSize(8.8);
          doc.setTextColor(35, 35, 35);
          const miniW = (leadW - 5) / 2;
          const bodyLines = doc.splitTextToSize(leadBody, miniW);
          const half = Math.ceil(bodyLines.length / 2);
          const colA = bodyLines.slice(0, half);
          const colB = bodyLines.slice(half);
          const maxRows = Math.floor((zoneBottom - ly - 2) / 3.6);
          doc.text(colA.slice(0, maxRows), M, ly);
          doc.text(colB.slice(0, maxRows), M + miniW + 5, ly);
          ly += Math.min(half, maxRows) * 3.6 + 3.5;
        }
      }

      let usedBriefs = 0;
      if (ly + 22 < zoneBottom && localRest.length > 0) {
        doc.setDrawColor(25, 25, 25);
        doc.setLineWidth(0.4);
        doc.line(M, ly, M + leadW, ly);
        ly += 4;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(0, 88, 175);
        doc.text('TELANGANA BRIEFS', M, ly);
        ly += 4.2;

        const miniW = (leadW - 5) / 2;
        usedBriefs = Math.min(2, localRest.length);
        for (let i = 0; i < usedBriefs; i++) {
          const item = localRest[i];
          const cx = M + i * (miniW + 5);
          let cy = ly;
          doc.setFont('times', 'bold');
          doc.setFontSize(8.8);
          doc.setTextColor(18, 18, 18);
          const tLines = doc.splitTextToSize(pdfSafeText(item.title), miniW).slice(0, 3);
          doc.text(tLines, cx, cy);
          cy += tLines.length * 3.5 + 1;
          const bTxt = pdfSafeText(item.summary);
          if (bTxt && bTxt.toLowerCase() !== pdfSafeText(item.title).toLowerCase()) {
            doc.setFont('times', 'normal');
            doc.setFontSize(7.8);
            doc.setTextColor(55, 55, 55);
            const maxLines = Math.max(0, Math.floor((zoneBottom - cy) / 3.2));
            if (maxLines > 0) doc.text(doc.splitTextToSize(bTxt, miniW).slice(0, maxLines), cx, cy);
          }
        }
      }

      let sy = zoneTop;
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

      // Optional Front-Side Display Ad (below Weather in Page 1 right column)
      if (pdfAds.frontSide && sy + 32 <= zoneBottom) {
        drawColumnBoxPrintAd(doc, pdfAds.frontSide, sideX, sy, sideW, zoneBottom - sy);
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(180, 95, 6);
        doc.text('T&C BULLETINS', sideX, sy + 2);
        doc.setDrawColor(180, 95, 6);
        doc.line(sideX, sy + 3.5, sideX + sideW, sy + 3.5);
        sy += 6.5;

        (ed.bulletins || []).slice(0, 5).forEach((b) => {
          if (sy + 10 > zoneBottom) return;
          doc.setFont('times', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(22, 22, 22);
          const bLines = doc.splitTextToSize(pdfSafeText(b.title), sideW).slice(0, 2);
          doc.text(bLines, sideX, sy);
          sy += bLines.length * 3.3;

          const bSum = pdfSafeText(b.summary);
          if (bSum && sy + 4 < zoneBottom) {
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

      doc.setDrawColor(22, 22, 22);
      doc.setLineWidth(0.5);
      doc.line(M, zoneBottom + 2, pageW - M, zoneBottom + 2);

      // Optional Front-Bottom Display Ad (Option A: pinned at bottom of Page 1)
      const frontBottomH = pdfAds.frontBottom ? 44 : 0;
      const p1MaxY = pdfAds.frontBottom ? (pageH - 14 - frontBottomH - 3) : (pageH - 14);
      if (pdfAds.frontBottom) {
        drawWidePrintAd(doc, pdfAds.frontBottom, M, pageH - 13 - frontBottomH, W, frontBottomH);
      }

      /* ---------- MULTI-BAND 3-COLUMN ENGINE (Strictly 2 Pages, Supports Page 2 Middle & Bottom Ads) ---------- */
      const colGap = 5;
      const colW = (W - colGap * 2) / 3;

      const bands = [];
      // Band 0: Page 1 lower 3-column zone
      bands.push({ page: 1, topY: zoneBottom + 6, maxY: p1MaxY });

      // Page 2 Bands
      const p2UpperTop = 16;
      const p2BottomLimit = pdfAds.page2Bottom ? (pageH - 13 - 37 - 3) : (pageH - 14);
      if (pdfAds.page2Middle) {
        const p2MidY = 126;
        const p2MidH = 38;
        bands.push({ page: 2, topY: p2UpperTop, maxY: p2MidY - 4 });
        bands.push({ page: 2, topY: p2MidY + p2MidH + 4, maxY: p2BottomLimit, drawMidAd: true, midY: p2MidY, midH: p2MidH });
      } else {
        bands.push({ page: 2, topY: p2UpperTop, maxY: p2BottomLimit });
      }

      let bandIdx = 0;
      let colIdx = 0;
      let colY = bands[0].topY;
      let page2HeaderPainted = false;

      const drawBandRules = (b) => {
        doc.setDrawColor(185, 180, 170);
        doc.setLineWidth(0.2);
        doc.line(M + colW + colGap / 2, b.topY, M + colW + colGap / 2, b.maxY);
        doc.line(M + (colW + colGap) * 2 - colGap / 2, b.topY, M + (colW + colGap) * 2 - colGap / 2, b.maxY);
      };
      drawBandRules(bands[0]);

      const ensurePage2Chrome = () => {
        if (page2HeaderPainted) return;
        page2HeaderPainted = true;
        doc.addPage();
        paintNewsprintBg(2);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(30, 30, 30);
        doc.text('T&C NEWS E-PAPER', M, 10);
        doc.text(pdfSafeText(formatDisplayDate(ed.date).toUpperCase()), pageW - M, 10, { align: 'right' });
        doc.setDrawColor(22, 22, 22);
        doc.setLineWidth(0.5);
        doc.line(M, 12, pageW - M, 12);

        if (pdfAds.page2Middle) {
          drawWidePrintAd(doc, pdfAds.page2Middle, M, 126, W, 38);
        }
        if (pdfAds.page2Bottom) {
          drawWidePrintAd(doc, pdfAds.page2Bottom, M, pageH - 13 - 37, W, 37);
        }
      };

      const advanceColumn = () => {
        colIdx++;
        if (colIdx < 3) {
          colY = bands[bandIdx].topY;
          return true;
        }
        if (bandIdx + 1 >= bands.length) {
          return false; // Keep strictly within 2 pages
        }
        bandIdx++;
        colIdx = 0;
        const nextBand = bands[bandIdx];
        if (nextBand.page === 2) ensurePage2Chrome();
        colY = nextBand.topY;
        drawBandRules(nextBand);
        return true;
      };

      const ensureColSpace = (neededH) => {
        if (colY + neededH <= bands[bandIdx].maxY) return true;
        return advanceColumn();
      };

      const getRemainingTotalColMm = () => {
        let total = Math.max(0, bands[bandIdx].maxY - colY);
        for (let c = colIdx + 1; c < 3; c++) {
          total += Math.max(0, bands[bandIdx].maxY - bands[bandIdx].topY);
        }
        for (let b = bandIdx + 1; b < bands.length; b++) {
          total += 3 * Math.max(0, bands[b].maxY - bands[b].topY);
        }
        return total;
      };

      const measureStoryHeight = (title, body, meta, boxed = false, maxBodyLines = 5) => {
        const safeT = pdfSafeText(title);
        const safeB = pdfSafeText(body);
        const showBody = safeB && safeB.toLowerCase() !== safeT.toLowerCase();
        const innerW = boxed ? colW - 4 : colW;

        doc.setFont('times', 'bold');
        doc.setFontSize(8.9);
        const tLines = doc.splitTextToSize(safeT, innerW).slice(0, 4);

        doc.setFont('times', 'normal');
        doc.setFontSize(7.7);
        const bLines = showBody ? doc.splitTextToSize(safeB, innerW).slice(0, maxBodyLines) : [];

        const contentH =
          (meta ? 3.2 : 0) +
          tLines.length * 3.5 +
          (bLines.length ? bLines.length * 3.0 + 0.8 : 0);

        return {
          tLines,
          bLines,
          contentH,
          totalH: contentH + (boxed ? 4.8 : 3.4)
        };
      };

      const drawColSectionHeader = (label, r, g, b) => {
        if (!ensureColSpace(24)) return false;
        const cx = M + colIdx * (colW + colGap);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(r, g, b);
        doc.text(pdfSafeText(label), cx, colY + 2);
        doc.setDrawColor(r, g, b);
        doc.setLineWidth(0.45);
        doc.line(cx, colY + 3.4, cx + colW, colY + 3.4);
        colY += 7;
        return true;
      };

      const drawColStory = (title, body, meta, boxed = false, maxBodyLines = 5) => {
        const m = measureStoryHeight(title, body, meta, boxed, maxBodyLines);
        if (!ensureColSpace(m.totalH)) return false;

        const cx = M + colIdx * (colW + colGap);
        if (boxed) {
          doc.setFillColor(244, 240, 230);
          doc.setDrawColor(165, 160, 150);
          doc.setLineWidth(0.25);
          doc.rect(cx, colY - 1.8, colW, m.contentH + 3.0, 'FD');
        }

        const tx = boxed ? cx + 2 : cx;
        let ty = boxed ? colY + 0.9 : colY;

        if (meta) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.3);
          doc.setTextColor(110, 110, 110);
          doc.text(doc.splitTextToSize(pdfSafeText(meta), boxed ? colW - 4 : colW)[0], tx, ty);
          ty += 3.2;
        }

        doc.setFont('times', 'bold');
        doc.setFontSize(8.9);
        doc.setTextColor(18, 18, 18);
        doc.text(m.tLines, tx, ty);
        ty += m.tLines.length * 3.5 + 0.6;

        if (m.bLines.length) {
          doc.setFont('times', 'normal');
          doc.setFontSize(7.7);
          doc.setTextColor(50, 50, 50);
          doc.text(m.bLines, tx, ty);
          ty += m.bLines.length * 3.0 + 0.3;
        }

        if (!boxed) {
          doc.setDrawColor(215, 210, 200);
          doc.setLineWidth(0.2);
          doc.line(cx, ty + 0.6, cx + colW, ty + 0.6);
          colY = ty + 3.0;
        } else {
          colY = ty + 3.2;
        }
        return true;
      };

      // Reserve exact space at end of Page 2 for Bulletins, Page2-Col Ad, Jobs & Forex so Page 3 never spawns
      const fxUsd = document.getElementById('side-usdinr')?.textContent?.trim();
      const fxEur = document.getElementById('side-eurinr')?.textContent?.trim();

      let reservedTailMm = 0;
      const bulletinsList = (ed.bulletins || []).slice(0, 5);
      if (bulletinsList.length) {
        reservedTailMm += 9;
        bulletinsList.forEach((b) => {
          reservedTailMm += measureStoryHeight(b.title, b.summary, b.category || 'OFFICIAL BULLETIN', false, 3).totalH;
        });
      }
      if (pdfAds.page2Col) reservedTailMm += 50;
      const jobsList = (ed.jobs || []).slice(0, 5);
      if (jobsList.length) {
        reservedTailMm += 9;
        jobsList.forEach((j) => {
          const info = `${j.company || ''} | ${j.location || ''} | ${j.eligibility || ''} | ${j.salary || ''}`;
          reservedTailMm += measureStoryHeight(j.title, info, 'VERIFIED OPENING', true, 4).totalH;
        });
      }
      if (fxUsd || fxEur) reservedTailMm += 28;
      reservedTailMm += 14; // Column break cushion

      const drawFeedListWithinBudget = (items, sectionLabel, r, g, b) => {
        if (!items.length) return;
        const firstM = measureStoryHeight(items[0].title, items[0].summary, items[0].source);
        if (getRemainingTotalColMm() - (firstM.totalH + 10) < reservedTailMm) return;
        if (!drawColSectionHeader(sectionLabel, r, g, b)) return;

        for (const a of items) {
          const m = measureStoryHeight(a.title, a.summary, a.source);
          if (getRemainingTotalColMm() - m.totalH < reservedTailMm) break;
          if (!drawColStory(a.title, a.summary, a.source)) break;
        }
      };

      const remainingLocal = localRest.slice(usedBriefs);
      drawFeedListWithinBudget(remainingLocal, 'TELANGANA & LOCAL', 0, 88, 175);

      const natList = (ed.national || []).filter((a) => a !== lead);
      drawFeedListWithinBudget(natList, 'INDIA & NATIONAL DESK', 0, 88, 175);

      const worldList = (ed.world || []).filter((a) => a !== lead);
      drawFeedListWithinBudget(worldList, 'WORLD AFFAIRS', 15, 118, 110);

      // Guaranteed Tail Sections on Page 2
      if (bulletinsList.length && drawColSectionHeader('T&C SPECIAL BULLETINS', 180, 95, 6)) {
        bulletinsList.forEach((b) => drawColStory(b.title, b.summary, b.category || 'OFFICIAL BULLETIN', false, 3));
      }

      if (pdfAds.page2Col) {
        const adColH = 48;
        if (ensureColSpace(adColH + 3)) {
          const cx = M + colIdx * (colW + colGap);
          drawColumnBoxPrintAd(doc, pdfAds.page2Col, cx, colY, colW, adColH);
          colY += adColH + 4;
        }
      }

      if (jobsList.length && drawColSectionHeader('CAREER & JOBS CLASSIFIEDS', 5, 150, 105)) {
        jobsList.forEach((j) => {
          const info = `${j.company || ''} | ${j.location || ''} | ${j.eligibility || ''} | ${j.salary || ''}`;
          drawColStory(j.title, info, 'VERIFIED OPENING', true, 4);
        });
      }

      if ((fxUsd || fxEur) && drawColSectionHeader('MARKETS & ADVISORY', 51, 65, 85)) {
        drawColStory(
          'Daily Forex & Public Notice',
          `USD / INR: ${fxUsd || '--'} | EUR / INR: ${fxEur || '--'}. Verify all job listings independently before applying; do not pay any amount.`,
          'T&C DESK',
          true,
          4
        );
      }

      doc.save(filename);
    } catch {
      const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>T&C News E-Paper (${esc(ed.date)})</title></head><body style="max-width:900px;margin:24px auto;font-family:Georgia,serif;">${renderBroadsheetHtml(ed)}</body></html>`;
      const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `TC-News-Epaper-${ed.date}.html`;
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
