/* epaper-hub.js — Zero-Gap Broadsheet + Varied Newspaper Photo Sizes (Wide + Inline Left/Right Wrap) + Borderless Free-Box Ads */
(function () {
  const NEWS_API = 'https://news-lemon-two.vercel.app/api/news';
  const IMG_PROXY = 'https://news-lemon-two.vercel.app/api/img';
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

  function normTitleKey(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 65);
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
     IMAGE LOADER (/api/img CORS PROXY + NATURAL ASPECT VARIETY)
     ========================================================================= */
  function isSameOriginUrl(url) {
    try {
      const u = new URL(url, window.location.href);
      return u.origin === window.location.origin;
    } catch {
      return false;
    }
  }

  function loadCanvasImage(url, opts = {}) {
    const {
      longSide = 720,
      fit = 'cover',
      aspect = null,
      quality = 0.84,
      bg = '#fcfaf4',
      timeoutMs = 4500,
      useProxyIfExternal = true
    } = opts;

    return new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const srcUrl = (useProxyIfExternal && !isSameOriginUrl(url) && /^https?:\/\//i.test(url))
        ? `${IMG_PROXY}?url=${encodeURIComponent(url)}`
        : url;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      let done = false;
      const finish = (val) => { if (!done) { done = true; resolve(val); } };
      const timer = setTimeout(() => finish(null), timeoutMs);

      img.onload = () => {
        clearTimeout(timer);
        try {
          if (!img.naturalWidth || !img.naturalHeight) { finish(null); return; }
          const natRatio = img.naturalWidth / img.naturalHeight;
          const targetRatio = aspect ? aspect : Math.max(0.85, Math.min(2.1, natRatio));

          const w = targetRatio >= 1 ? longSide : Math.round(longSide * targetRatio);
          const h = targetRatio >= 1 ? Math.round(longSide / targetRatio) : longSide;

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          if (fit === 'contain') {
            const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          } else {
            let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
            if (natRatio > targetRatio) {
              sw = img.naturalHeight * targetRatio;
              sx = (img.naturalWidth - sw) / 2;
            } else {
              sh = img.naturalWidth / targetRatio;
              sy = (img.naturalHeight - sh) / 2;
            }
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
          }

          finish({ dataUrl: canvas.toDataURL('image/jpeg', quality), ratio: w / h, isPortrait: targetRatio < 1.0 });
        } catch {
          finish(null);
        }
      };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = srcUrl;
    });
  }

  /* =========================================================================
     BORDERLESS, FREE-BOX PRINT AD RESOLVER (pdfBox + pdfLayout + pdfImgPct)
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
      .replace(/--+/g, '-')
      .replace(/^-|-$/g, '');

    if (!s) return { page: 1, pos: 'bottom' };

    let page = 1;
    let pos = s;
    const pageMatch = s.match(/^(?:front|page1|p1)(-|$)|^(?:page|p)(\d+)(-|$)/);
    if (pageMatch) {
      if (s.startsWith('front') || s.startsWith('page1') || s.startsWith('p1')) {
        page = 1;
        pos = s.replace(/^(front|page1|p1)-?/, '') || 'bottom';
      } else {
        page = Math.max(1, Number(pageMatch[2]) || 2);
        pos = s.replace(/^(page|p)\d+-?/, '') || 'middle';
      }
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

    const hasFreeBox = ad.pdfBox && typeof ad.pdfBox === 'object' &&
      Number.isFinite(Number(ad.pdfBox.x)) && Number.isFinite(Number(ad.pdfBox.y)) &&
      Number.isFinite(Number(ad.pdfBox.w)) && Number.isFinite(Number(ad.pdfBox.h));

    const placement = hasFreeBox
      ? { page: Math.max(1, Number(ad.pdfBox.page || 1)), pos: 'free-box' }
      : parsePdfPlacement(extractSlotRaw(ad));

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
    const heightMm = Math.min(180, Math.max(22, Number(ad.pdfHeightMm || preset?.heightMm || defaultH)));
    const customY = ad.pdfY != null ? Number(ad.pdfY) : null;

    return {
      id: ad.id || ad.title,
      page: placement.page,
      pos,
      slotKey: hasFreeBox ? `box:${ad.id || ad.title}` : `${placement.page}:${pos}`,
      pdfBox: hasFreeBox ? {
        page: Math.max(1, Number(ad.pdfBox.page || 1)),
        x: Math.max(10, Math.min(185, Number(ad.pdfBox.x))),
        y: Math.max(14, Math.min(265, Number(ad.pdfBox.y))),
        w: Math.max(28, Math.min(190, Number(ad.pdfBox.w))),
        h: Math.max(22, Math.min(240, Number(ad.pdfBox.h)))
      } : null,
      cols,
      heightMm,
      customY: Number.isFinite(customY) ? customY : null,
      aspect: aspectHint,
      layout: String(ad.pdfLayout || 'auto').toLowerCase(),
      imgPct: Math.min(82, Math.max(22, Number(ad.pdfImgPct || 0))) || null,
      imgFit: String(ad.pdfImgFit || 'cover').toLowerCase() === 'contain' ? 'contain' : 'cover',
      textScale: Math.min(1.35, Math.max(0.75, Number(ad.pdfTextScale || 1.0))),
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
      const hasBox = Boolean(ad.pdfBox && typeof ad.pdfBox === 'object');
      const hasSlot = Boolean(ad.pdfSlot && String(ad.pdfSlot).trim());
      return hasBox || hasSlot || slots.includes('epaper') || slots.some((s) => /^(epaper-|front-|page\d+-|p\d+-)/.test(s));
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
        .filter((ad) => ad.imageUrl && ad.layout !== 'text-only')
        .map(async (ad) => {
          let aspect = null;
          if (ad.aspect === 'portrait') aspect = 0.72;
          else if (ad.aspect === 'landscape') aspect = 1.78;
          ad.imagePack = await loadCanvasImage(ad.imageUrl, {
            longSide: 1600,
            fit: ad.imgFit,
            aspect,
            quality: 0.95,
            bg: '#fcfaf4',
            timeoutMs: 4000,
            useProxyIfExternal: true
          });
        })
    );

    return preparedList;
  }

  /* =========================================================================
     DATA COMPILER (ALL DESKS)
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
          item.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ||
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

  async function fetchQuickSection(category, limit = 20, page = 1) {
    try {
      const res = await fetch(`${NEWS_API}?scope=quick&category=${encodeURIComponent(category)}&page=${page}&pageSize=${limit}`, {
        signal: AbortSignal.timeout(7000)
      });
      if (!res.ok) return [];
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      return items.map((x, i) => ({
        id: `${category}-${page}-${i}`,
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

  function mergeQuickPhotosIntoList(baseList, quickList) {
    if (!Array.isArray(quickList) || quickList.length === 0) return baseList;
    const byLink = new Map();
    const byTitle = new Map();
    quickList.forEach((q) => {
      if (q.image) {
        if (q.link) byLink.set(q.link, q);
        byTitle.set(normTitleKey(q.title), q);
      }
    });

    const seenKeys = new Set();
    const enriched = baseList.map((item) => {
      seenKeys.add(normTitleKey(item.title));
      const match = (item.link && byLink.get(item.link)) || byTitle.get(normTitleKey(item.title));
      if (!match) return item;
      return {
        ...item,
        image: item.image || match.image,
        summary: (item.summary || '').length < 80 && match.summary ? match.summary : item.summary
      };
    });

    const extras = quickList.filter((q) => q.image && !seenKeys.has(normTitleKey(q.title)));
    extras.forEach((ex) => seenKeys.add(normTitleKey(ex.title)));

    const combined = [...enriched, ...extras];
    const withPic = combined.filter((x) => Boolean(x.image));
    const noPic = combined.filter((x) => !x.image);

    const out = [];
    let wi = 0, ni = 0;
    while (wi < withPic.length || ni < noPic.length) {
      for (let k = 0; k < 4 && wi < withPic.length; k++) out.push(withPic[wi++]);
      if (ni < noPic.length) out.push(noPic[ni++]);
      if (wi >= withPic.length) {
        while (ni < noPic.length) out.push(noPic[ni++]);
      }
    }
    return out;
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
      localStorage.setItem(`tc_epaper_v5_${dateStr}`, JSON.stringify(edition));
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
        const cachedRaw = localStorage.getItem(`tc_epaper_v5_${dateStr}`) || localStorage.getItem(`tc_epaper_v4_${dateStr}`) || localStorage.getItem(`tc_epaper_v3_${dateStr}`);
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

    const [
      localAll, natAll, worldAll,
      qTel1, qTel2, qInd1, qInd2, qWld1, qWld2,
      bizAll, techAll, sportsAll, sciAll, entAll,
      bj, almanac
    ] = await Promise.all([
      fetchNewsScope('local'),
      fetchNewsScope('national'),
      fetchNewsScope('world'),
      dateStr === todayStr ? fetchQuickSection('telangana', 18, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('telangana', 18, 2) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('india', 18, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('india', 18, 2) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('world', 18, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('world', 18, 2) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('business', 14, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('tech', 14, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('sports', 14, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('science', 12, 1) : Promise.resolve([]),
      dateStr === todayStr ? fetchQuickSection('entertainment', 12, 1) : Promise.resolve([]),
      fetchBulletinsAndJobs(),
      fetchSunWeatherForDate(dateStr)
    ]);

    let local = dateStr === todayStr ? mergeQuickPhotosIntoList(localAll, [...qTel1, ...qTel2]) : localAll;
    let national = dateStr === todayStr ? mergeQuickPhotosIntoList(natAll, [...qInd1, ...qInd2]) : natAll;
    let world = dateStr === todayStr ? mergeQuickPhotosIntoList(worldAll, [...qWld1, ...qWld2]) : worldAll;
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
      national: national.slice(0, 24),
      world: world.slice(0, 24),
      business: mergeQuickPhotosIntoList([], bizAll).slice(0, 10),
      tech: mergeQuickPhotosIntoList([], techAll).slice(0, 10),
      sports: mergeQuickPhotosIntoList([], sportsAll).slice(0, 10),
      science: mergeQuickPhotosIntoList([], sciAll).slice(0, 10),
      entertainment: mergeQuickPhotosIntoList([], entAll).slice(0, 10),
      bulletins: bj.bulletins.slice(0, 8),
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
        ${art.image ? `<img src="${esc(art.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full max-h-36 object-cover rounded my-1.5">` : ''}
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
      ...(edition.business || []),
      ...(edition.tech || []),
      ...(edition.sports || []),
      ...(edition.science || []),
      ...(edition.entertainment || []),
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
                  ${lead.image ? `<img src="${esc(lead.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full max-h-60 object-cover rounded-lg mb-2.5">` : ''}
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

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans mb-4">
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

        <div class="pt-3 border-t tc-epaper-rule text-[10px] font-sans opacity-75 text-center">
          <b>Reader Caution:</b> Advertisements published in T&amp;C News E-Paper are provided by respective advertisers. Please verify offers, services, and credentials independently before making any payment.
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
     ACTIONS & VARIED-PHOTO ZERO-GAP BROADSHEET PDF GENERATOR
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
        ${art.image ? `<img src="${esc(art.image)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full max-h-80 object-cover rounded-xl mb-4">` : ''}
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

  function drawBorderlessNewspaperAd(doc, ad, x, y, w, h) {
    const padX = 1.5;
    const padY = 1.5;
    const ix = x + padX;
    const iy = y + padY;
    const iw = w - padX * 2;
    const ih = h - padY * 2;

    doc.setDrawColor(175, 168, 156);
    doc.setLineWidth(0.25);
    doc.line(ix, iy, ix + iw, iy);
    doc.setFillColor(252, 250, 244);
    doc.rect(ix + iw / 2 - 15, iy - 1.3, 30, 2.6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.setTextColor(115, 110, 102);
    doc.text('ADVERTISEMENT', ix + iw / 2, iy + 0.7, { align: 'center' });

    const actions = buildAdActionsList(ad);
    const tScale = ad.textScale || 1.0;

    let layout = ad.layout || 'auto';
    if (layout === 'auto') {
      const isPortraitImg = Boolean(ad.imagePack?.isPortrait || ad.aspect === 'portrait');
      if (!ad.imagePack?.dataUrl) layout = 'text-only';
      else if (iw >= 125 && ih <= 60 && !isPortraitImg) layout = 'img-left';
      else if (iw >= 145 && ih >= 75 && !isPortraitImg) layout = 'img-left';
      else layout = 'img-top';
    }

    const contentTop = iy + 2.6;
    const contentBot = iy + ih - 1.0;
    const contentH = Math.max(16, contentBot - contentTop);

    if (layout === 'img-only' && ad.imagePack?.dataUrl) {
      try {
        doc.addImage(ad.imagePack.dataUrl, 'JPEG', ix, contentTop, iw, contentH, undefined, 'FAST');
        if (ad.url) doc.link(ix, contentTop, iw, contentH, { url: ad.url });
      } catch {}
      doc.setDrawColor(175, 168, 156);
      doc.setLineWidth(0.25);
      doc.line(ix, iy + ih, ix + iw, iy + ih);
      return;
    }

    if (layout === 'img-left' || layout === 'img-right') {
      const hasImg = Boolean(ad.imagePack?.dataUrl);
      const pct = (ad.imgPct || 44) / 100;
      const imgW = hasImg ? Math.min(iw * 0.65, Math.max(32, iw * pct)) : 0;
      const gap = hasImg ? 4.5 : 0;
      const textW = iw - imgW - gap;
      const imgX = layout === 'img-right' ? (ix + textW + gap) : ix;
      const textX = layout === 'img-right' ? ix : (ix + imgW + gap);

      if (hasImg) {
        try {
          doc.addImage(ad.imagePack.dataUrl, 'JPEG', imgX, contentTop, imgW, contentH, undefined, 'FAST');
          if (ad.url) doc.link(imgX, contentTop, imgW, contentH, { url: ad.url });
        } catch {}
      }

      let ty = contentTop + 3.2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2 * tScale);
      doc.setTextColor(180, 40, 28);
      doc.text(pdfSafeText(`${(ad.badge || 'SPONSORED').toUpperCase()}  |  TODAY'S T&C NEWS E-PAPER`), textX, ty);
      ty += 4.8 * tScale;

      const headlineStr = pdfSafeText(
        ad.subtitle && ad.subtitle !== ad.details ? `${ad.title} - ${ad.subtitle}` : ad.title
      );
      doc.setFont('times', 'bold');
      doc.setFontSize((ih >= 58 ? 16 : 14) * tScale);
      doc.setTextColor(15, 15, 15);
      const hLines = doc.splitTextToSize(headlineStr, textW).slice(0, 2);
      doc.text(hLines, textX, ty);
      ty += hLines.length * (ih >= 58 ? 5.6 : 4.8) * tScale + 1.2;

      const offerBody = pdfSafeText(ad.details || ad.subtitle || '');
      const linksY = contentBot - 2.0;
      const availBodyH = (linksY - 4.5) - ty;
      if (offerBody && availBodyH > 3) {
        doc.setFont('times', 'normal');
        doc.setFontSize(8.7 * tScale);
        doc.setTextColor(45, 45, 45);
        const maxL = Math.max(1, Math.min(8, Math.floor(availBodyH / (3.6 * tScale))));
        doc.text(doc.splitTextToSize(offerBody, textW).slice(0, maxL), textX, ty);
      }

      drawAdLinksRow(doc, actions, textX, linksY, textW, 7.3 * tScale);
      doc.setDrawColor(175, 168, 156);
      doc.setLineWidth(0.25);
      doc.line(ix, iy + ih, ix + iw, iy + ih);
      return;
    }

    const hasImg = layout !== 'text-only' && Boolean(ad.imagePack?.dataUrl) && contentH >= 34;
    const ratio = ad.imagePack?.ratio || 1.4;
    const defaultPct = ratio < 1.05 ? 56 : 48;
    const pct = (ad.imgPct || defaultPct) / 100;
    const footerSpace = actions.length > 1 && iw < 82 ? 9.5 : 6.2;

    let imgW = 0, imgH = 0;
    if (hasImg) {
      imgW = iw;
      imgH = Math.min(contentH * pct, contentH - footerSpace - 18);
      if (imgH * ratio < iw - 4 && ratio < 1.2) {
        imgW = Math.max(28, imgH * ratio);
      }
    }

    const imgX = ix + (iw - imgW) / 2;
    let cy = contentTop;
    let imgY = contentTop;

    if (layout === 'img-bottom' && hasImg) {
      imgY = contentBot - imgH;
    } else if (hasImg) {
      cy = contentTop + imgH + 3.8;
    } else {
      cy = contentTop + 3.2;
    }

    if (hasImg) {
      try {
        doc.addImage(ad.imagePack.dataUrl, 'JPEG', imgX, imgY, imgW, imgH, undefined, 'FAST');
        if (ad.url) doc.link(imgX, imgY, imgW, imgH, { url: ad.url });
      } catch {}
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize((iw >= 100 ? 6.4 : 5.8) * tScale);
    doc.setTextColor(180, 40, 28);
    doc.text(pdfSafeText(`${(ad.badge || 'SPONSORED').toUpperCase()}  |  TODAY'S T&C NEWS E-PAPER`), ix, cy);
    cy += 4.2 * tScale;

    const headlineStr = pdfSafeText(
      ad.subtitle && ad.subtitle !== ad.details ? `${ad.title} - ${ad.subtitle}` : ad.title
    );
    doc.setFont('times', 'bold');
    doc.setFontSize((iw >= 100 ? 12.8 : 10.4) * tScale);
    doc.setTextColor(15, 15, 15);
    const hLines = doc.splitTextToSize(headlineStr, iw).slice(0, 2);
    doc.text(hLines, ix, cy);
    cy += hLines.length * (iw >= 100 ? 4.5 : 3.8) * tScale + 1.0;

    const textAreaEnd = (layout === 'img-bottom' && hasImg) ? (imgY - 2.5) : (contentBot - footerSpace);
    const offerBody = pdfSafeText(ad.details || ad.subtitle || '');
    if (offerBody && cy + 3 < textAreaEnd) {
      doc.setFont('times', 'normal');
      doc.setFontSize((iw >= 100 ? 8.4 : 7.5) * tScale);
      doc.setTextColor(45, 45, 45);
      const maxL = Math.max(1, Math.floor((textAreaEnd - cy) / (3.3 * tScale)));
      doc.text(doc.splitTextToSize(offerBody, iw).slice(0, maxL), ix, cy);
    }

    const linksStartY = (layout === 'img-bottom' && hasImg)
      ? (imgY - footerSpace + 2.2)
      : (contentBot - footerSpace + 2.2);
    drawAdLinksRow(doc, actions, ix, Math.max(cy + 2, linksStartY), iw, (iw >= 100 ? 7.0 : 6.3) * tScale);

    doc.setDrawColor(175, 168, 156);
    doc.setLineWidth(0.25);
    doc.line(ix, iy + ih, ix + iw, iy + ih);
  }

  function drawAdLinksRow(doc, actions, startX, startY, maxW, fontSize) {
    if (!actions.length) return;
    let lx = startX;
    let ly = startY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontSize);
    actions.forEach((act, idx) => {
      const lbl = pdfSafeText(act.label);
      const tw = doc.getTextWidth(lbl);
      if (lx > startX && lx + tw > startX + maxW) {
        lx = startX;
        ly += 3.6;
      }
      if (tw > maxW + 2) return;
      doc.setTextColor(act.color[0], act.color[1], act.color[2]);
      doc.text(lbl, lx, ly);
      if (act.url) {
        doc.setDrawColor(act.color[0], act.color[1], act.color[2]);
        doc.setLineWidth(0.18);
        doc.line(lx, ly + 0.55, lx + tw, ly + 0.55);
        doc.link(lx, ly - 2.8, tw, 3.8, { url: act.url });
      }
      lx += tw;
      if (idx < actions.length - 1 && lx + 4 < startX + maxW) {
        doc.setTextColor(135, 135, 135);
        doc.text(' | ', lx, ly);
        lx += doc.getTextWidth(' | ');
      }
    });
  }

  function carveAdFromIntervals(colIntervals, cStart, cEnd, adTop, adBottom) {
    const padTop = adTop - 2.5;
    const padBot = adBottom + 2.5;
    for (let c = cStart; c <= cEnd; c++) {
      const nextList = [];
      for (const seg of colIntervals[c]) {
        if (padBot <= seg.top || padTop >= seg.bottom) {
          nextList.push(seg);
        } else {
          if (padTop - seg.top >= 18) nextList.push({ top: seg.top, bottom: padTop });
          if (seg.bottom - padBot >= 18) nextList.push({ top: padBot, bottom: seg.bottom });
        }
      }
      colIntervals[c] = nextList;
    }
  }

  function drawPageColumnDividers(doc, pageAds, topY, maxY, M, colW, colGap) {
    const divBlocked = [[], []];
    pageAds.forEach((pAd) => {
      if (pAd.cStart <= 0 && pAd.cEnd >= 1) divBlocked[0].push({ top: pAd.y - 1.5, bottom: pAd.y + pAd.h + 1.5 });
      if (pAd.cStart <= 1 && pAd.cEnd >= 2) divBlocked[1].push({ top: pAd.y - 1.5, bottom: pAd.y + pAd.h + 1.5 });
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

  /* Word-exact helper to wrap paragraph lines beside an inline left/right thumbnail, then full column width below */
  function wrapTextWithInlineThumb(doc, safeText, besideW, fullW, besideRows, maxTotalLines) {
    if (!safeText) return { besideLines: [], restLines: [] };
    const words = safeText.split(/\s+/);
    const besideLines = [];
    let consumed = 0;
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? `${cur} ${words[i]}` : words[i];
      if (doc.getTextWidth(test) > besideW && cur) {
        besideLines.push(cur);
        if (besideLines.length >= besideRows) break;
        cur = words[i];
      } else {
        cur = test;
      }
      consumed = i + 1;
    }
    if (cur && besideLines.length < besideRows) {
      besideLines.push(cur);
      consumed = words.length;
    }
    const remWords = words.slice(consumed).join(' ');
    const maxRest = Math.max(0, maxTotalLines - besideLines.length);
    const restLines = (remWords && maxRest > 0) ? doc.splitTextToSize(remWords, fullW).slice(0, maxRest) : [];
    return { besideLines, restLines };
  }

  window.downloadEpaperPdf = async function (btnEl) {
    if (!currentEditionData) return;
    const oldHtml = btnEl ? btnEl.innerHTML : '';
    const setProgress = (txt) => {
      if (btnEl) btnEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${txt}`;
    };
    if (btnEl) {
      btnEl.disabled = true;
      setProgress('Loading Feeds & Ads...');
    }

    let ed = currentEditionData;
    const filename = `TC-News-Epaper-${ed.date}.pdf`;

    try {
      if (ed.date === getTodayIstStr()) {
        const [qTel1, qTel2, qInd1, qInd2, qWld1, qWld2, biz, tech, sports, sci, ent] = await Promise.all([
          fetchQuickSection('telangana', 18, 1),
          fetchQuickSection('telangana', 18, 2),
          fetchQuickSection('india', 18, 1),
          fetchQuickSection('india', 18, 2),
          fetchQuickSection('world', 18, 1),
          fetchQuickSection('world', 18, 2),
          ed.business?.length ? Promise.resolve(ed.business) : fetchQuickSection('business', 14, 1),
          ed.tech?.length ? Promise.resolve(ed.tech) : fetchQuickSection('tech', 14, 1),
          ed.sports?.length ? Promise.resolve(ed.sports) : fetchQuickSection('sports', 14, 1),
          ed.science?.length ? Promise.resolve(ed.science) : fetchQuickSection('science', 12, 1),
          ed.entertainment?.length ? Promise.resolve(ed.entertainment) : fetchQuickSection('entertainment', 12, 1)
        ]);
        ed = {
          ...ed,
          local: mergeQuickPhotosIntoList(ed.local || [], [...qTel1, ...qTel2]).slice(0, 22),
          national: mergeQuickPhotosIntoList(ed.national || [], [...qInd1, ...qInd2]).slice(0, 24),
          world: mergeQuickPhotosIntoList(ed.world || [], [...qWld1, ...qWld2]).slice(0, 24),
          business: mergeQuickPhotosIntoList([], biz).slice(0, 10),
          tech: mergeQuickPhotosIntoList([], tech).slice(0, 10),
          sports: mergeQuickPhotosIntoList([], sports).slice(0, 10),
          science: mergeQuickPhotosIntoList([], sci).slice(0, 10),
          entertainment: mergeQuickPhotosIntoList([], ent).slice(0, 10)
        };
        currentEditionData = ed;
      }

      const [jsPDF, allPdfAds] = await Promise.all([
        ensureJsPdfLoaded(),
        resolveEpaperPdfAds()
      ]);

      // Load up to 120 story photos preserving natural aspect ratio for varied newspaper look
      const allFeedItems = [
        ...(ed.local || []),
        ...(ed.national || []),
        ...(ed.world || []),
        ...(ed.business || []),
        ...(ed.tech || []),
        ...(ed.sports || []),
        ...(ed.science || []),
        ...(ed.entertainment || [])
      ];
      const photoMap = new Map();
      const seenImgUrls = new Set();
      const photoCandidates = allFeedItems.filter((item) => {
        if (!item.image || seenImgUrls.has(item.image)) return false;
        seenImgUrls.add(item.image);
        return true;
      }).slice(0, 120);

      const BATCH_SIZE = 15;
      for (let i = 0; i < photoCandidates.length; i += BATCH_SIZE) {
        setProgress(`Photos ${Math.min(i + BATCH_SIZE, photoCandidates.length)}/${photoCandidates.length}...`);
        const batch = photoCandidates.slice(i, i + BATCH_SIZE);
        await Promise.allSettled(
          batch.map(async (item) => {
            const pack = await loadCanvasImage(item.image, {
              longSide: 720,
              fit: 'cover',
              aspect: null, // Preserve natural aspect for varied heights!
              quality: 0.84,
              bg: '#fcfaf4',
              timeoutMs: 4500,
              useProxyIfExternal: true
            });
            if (pack) photoMap.set(item, pack);
          })
        );
      }

      setProgress('Laying out Broadsheet...');

      const findSlotAd = (p, pos) => allPdfAds.find((a) => !a.pdfBox && a.page === p && a.pos === pos) || null;

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const M = 10;
      const W = pageW - M * 2;
      const colGap = 5;
      const colW = (W - colGap * 2) / 3;
      const colX = (c) => M + c * (colW + colGap);
      const pMaxBot = pageH - 14;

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

      const frontTopAd = findSlotAd(1, 'top');
      if (frontTopAd) {
        drawBorderlessNewspaperAd(doc, frontTopAd, M, y, W, frontTopAd.heightMm);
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

      let ly = zoneTop;
      if (frontTopLeftAd) {
        const ftlW = frontTopLeftAd.cols >= 2 ? leadW : colW;
        const ftlH = Math.min(68, frontTopLeftAd.heightMm);
        drawBorderlessNewspaperAd(doc, frontTopLeftAd, M, ly, ftlW, ftlH);
        ly += ftlH + 4.5;
      }
      ly += 2.5;

      const miniW = (leadW - 5) / 2;
      if (lead) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(185, 28, 28);
        doc.text(pdfSafeText(`LEAD STORY  |  ${(lead.scope || 'LOCAL').toUpperCase()}  |  ${lead.source || ''}`), M, ly);
        ly += 6.5;

        doc.setFont('times', 'bold');
        doc.setFontSize(14.5);
        doc.setTextColor(18, 18, 18);
        const leadTitleLines = doc.splitTextToSize(pdfSafeText(lead.title), leadW);
        doc.text(leadTitleLines, M, ly);
        ly += leadTitleLines.length * 5.4 + 1.4;

        doc.setDrawColor(200, 195, 185);
        doc.line(M, ly, M + leadW, ly);
        ly += 3.8;

        const leadPhoto = photoMap.get(lead);
        const leadBody = pdfSafeText(lead.summary || '');
        if (leadPhoto) {
          const lImgH = Math.min(44, Math.max(28, Math.round(miniW / (leadPhoto.ratio || 1.5))));
          doc.addImage(leadPhoto.dataUrl, 'JPEG', M, ly, miniW, lImgH, undefined, 'FAST');
          doc.setFont('times', 'normal');
          doc.setFontSize(8.7);
          doc.setTextColor(35, 35, 35);
          const rightLines = doc.splitTextToSize(leadBody, miniW);
          const rowsRight = Math.min(rightLines.length, Math.floor((lImgH + 20) / 3.6));
          doc.text(rightLines.slice(0, rowsRight), M + miniW + 5, ly + 2);
          const leftStart = ly + lImgH + 3.5;
          const restLines = rightLines.slice(rowsRight);
          if (restLines.length > 0) {
            const leftMaxRows = Math.min(restLines.length, 6);
            doc.text(restLines.slice(0, leftMaxRows), M, leftStart);
            ly = Math.max(ly + rowsRight * 3.6, leftStart + leftMaxRows * 3.6) + 3.0;
          } else {
            ly = Math.max(ly + lImgH, ly + rowsRight * 3.6) + 3.0;
          }
        } else if (leadBody && leadBody.toLowerCase() !== pdfSafeText(lead.title).toLowerCase()) {
          doc.setFont('times', 'normal');
          doc.setFontSize(8.8);
          doc.setTextColor(35, 35, 35);
          const bodyLines = doc.splitTextToSize(leadBody, miniW);
          const half = Math.ceil(bodyLines.length / 2);
          const colA = bodyLines.slice(0, half);
          const colB = bodyLines.slice(half);
          const maxAvail = (frontTopAd || frontTopLeftAd) ? 13 : 18;
          const rowsToDraw = Math.min(half, maxAvail);
          doc.text(colA.slice(0, rowsToDraw), M, ly);
          doc.text(colB.slice(0, rowsToDraw), M + miniW + 5, ly);
          ly += rowsToDraw * 3.6 + 3.0;
        }
      }

      let sy = zoneTop;
      if (frontTopRightAd) {
        const ftrH = Math.min(72, frontTopRightAd.heightMm);
        drawBorderlessNewspaperAd(doc, frontTopRightAd, sideX, sy, sideW, ftrH);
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

      const sideLimit = Math.max(ly, sy + 46, 138);
      if (frontSideAd) {
        const fsH = Math.max(46, Math.min(frontSideAd.heightMm, sideLimit - sy));
        drawBorderlessNewspaperAd(doc, frontSideAd, sideX, sy, sideW, fsH);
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
          if (bSum && bSum.toLowerCase() !== pdfSafeText(b.title).toLowerCase() && sy + 4 < sideLimit) {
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

      /* ==================== DYNAMIC UNLIMITED PAGES + FREE-DRAW AD PLACEMENT ==================== */
      const p1LowerTop = zoneBottom + 5.5;
      const pagePlacements = {};
      const pageColIntervals = {};

      const initPageIntervals = (pNum) => {
        if (pageColIntervals[pNum]) return;
        const top = pNum === 1 ? p1LowerTop : 16;
        pagePlacements[pNum] = [];
        pageColIntervals[pNum] = [
          [{ top, bottom: pMaxBot }],
          [{ top, bottom: pMaxBot }],
          [{ top, bottom: pMaxBot }]
        ];
      };

      const maxAdPage = Math.max(3, ...allPdfAds.map((a) => a.page || 1));
      for (let p = 1; p <= maxAdPage; p++) initPageIntervals(p);

      const upperHandled = new Set(['1:top', '1:top-left', '1:top-right', '1:side']);

      function registerRectAdSafe(pNum, ad, cStart, cEnd, rawX, rawW, rawY, rawH) {
        initPageIntervals(pNum);
        const minTop = pNum === 1 ? p1LowerTop : 16;
        const maxBot = pageH - 13;
        let adY = Math.max(minTop, rawY);
        let adH = Math.min(rawH, maxBot - adY);

        for (const ex of pagePlacements[pNum]) {
          if (cStart <= ex.cEnd && cEnd >= ex.cStart) {
            if (adY < ex.y + ex.h + 3 && adY + adH + 3 > ex.y) {
              if (adY < ex.y) adH = Math.min(adH, ex.y - 3 - adY);
              else {
                adY = ex.y + ex.h + 3;
                adH = Math.min(adH, maxBot - adY);
              }
            }
          }
        }
        if (adH < 20) return;

        pagePlacements[pNum].push({ ad, cStart, cEnd, x: rawX, y: adY, w: rawW, h: adH });
        carveAdFromIntervals(pageColIntervals[pNum], cStart, cEnd, adY, adY + adH);
      }

      allPdfAds
        .filter((ad) => !upperHandled.has(ad.slotKey) && ad.pos !== 'col')
        .forEach((ad) => {
          if (ad.pdfBox) {
            const b = ad.pdfBox;
            let cStart = 2, cEnd = 0;
            for (let c = 0; c < 3; c++) {
              const cx1 = colX(c);
              const cx2 = cx1 + colW;
              const overlap = Math.min(b.x + b.w, cx2) - Math.max(b.x, cx1);
              if (overlap > 8) {
                if (c < cStart) cStart = c;
                if (c > cEnd) cEnd = c;
              }
            }
            if (cStart > cEnd) { cStart = 0; cEnd = 2; }
            const cleanW = Math.min(b.w, (cEnd - cStart + 1) * colW + (cEnd - cStart) * colGap);
            const cleanX = Math.max(colX(cStart), Math.min(b.x, colX(cEnd) + colW - cleanW));
            registerRectAdSafe(b.page, ad, cStart, cEnd, cleanX, cleanW, b.y, b.h);
            return;
          }

          const p = ad.page;
          const minTop = p === 1 ? p1LowerTop : 16;
          const maxBot = pageH - 13;
          const pos = ad.pos;
          const cols = ad.cols;
          const adH = ad.heightMm;

          let cStart = 0, cEnd = cols - 1, adY = ad.customY;
          if (pos === 'top' || pos === 'top-left') { cStart = 0; cEnd = cols - 1; if (adY == null) adY = minTop; }
          else if (pos === 'top-right') { cStart = 3 - cols; cEnd = 2; if (adY == null) adY = minTop; }
          else if (pos === 'bottom' || pos === 'bottom-left') { cStart = 0; cEnd = cols - 1; if (adY == null) adY = maxBot - adH; }
          else if (pos === 'bottom-right') { cStart = 3 - cols; cEnd = 2; if (adY == null) adY = maxBot - adH; }
          else if (pos === 'bottom-mid') { cStart = cols === 1 ? 1 : 0; cEnd = cols === 1 ? 1 : (cols === 2 ? 1 : 2); if (adY == null) adY = maxBot - adH; }
          else if (pos === 'left-mid') { cStart = 0; cEnd = cols - 1; if (adY == null) adY = Math.max(minTop, 146); }
          else if (pos === 'right-mid') { cStart = 3 - cols; cEnd = 2; if (adY == null) adY = Math.max(minTop, 146); }
          else if (pos === 'center') { cStart = cols === 1 ? 1 : 0; cEnd = cols === 1 ? 1 : (cols === 2 ? 1 : 2); if (adY == null) adY = Math.max(minTop, Math.round((minTop + maxBot - adH) / 2)); }
          else { cStart = 0; cEnd = cols - 1; if (adY == null) adY = Math.max(minTop, Math.round((minTop + maxBot - adH) / 2)); }

          const x = colX(cStart);
          const w = (cEnd - cStart + 1) * colW + (cEnd - cStart) * colGap;
          registerRectAdSafe(p, ad, cStart, cEnd, x, w, adY, adH);
        });

      pagePlacements[1].forEach((pAd) => drawBorderlessNewspaperAd(doc, pAd.ad, pAd.x, pAd.y, pAd.w, pAd.h));
      drawPageColumnDividers(doc, pagePlacements[1], p1LowerTop, pMaxBot, M, colW, colGap);

      /* ==================== ZERO-GAP + VARIED-PHOTO STREAM ==================== */
      const allSegs = [];
      let nextDynamicPage = 1;
      const appendPageSegments = (pNum) => {
        initPageIntervals(pNum);
        [0, 1, 2].forEach((c) => {
          pageColIntervals[pNum][c].forEach((iv) => {
            allSegs.push({ page: pNum, col: c, top: iv.top, bottom: iv.bottom });
          });
        });
        nextDynamicPage = Math.max(nextDynamicPage, pNum + 1);
      };

      for (let p = 1; p <= maxAdPage; p++) appendPageSegments(p);

      let segIdx = 0;
      let curY = allSegs[0]?.top || p1LowerTop;
      const paintedPages = new Set([1]);

      const ensurePageRendered = (pNum) => {
        if (paintedPages.has(pNum)) return;
        paintedPages.add(pNum);
        doc.addPage();
        paintNewsprintBg(pNum);
        paintContinuationHeader();
        pagePlacements[pNum].forEach((pAd) => drawBorderlessNewspaperAd(doc, pAd.ad, pAd.x, pAd.y, pAd.w, pAd.h));
        drawPageColumnDividers(doc, pagePlacements[pNum], 16, pMaxBot, M, colW, colGap);
      };

      const getSegSpace = () => {
        if (segIdx >= allSegs.length) appendPageSegments(nextDynamicPage);
        return allSegs[segIdx].bottom - curY;
      };

      const ensureSpace = (neededH) => {
        while (true) {
          if (segIdx >= allSegs.length) appendPageSegments(nextDynamicPage);
          const seg = allSegs[segIdx];
          if (curY + neededH <= seg.bottom) {
            ensurePageRendered(seg.page);
            return true;
          }
          segIdx++;
          if (segIdx < allSegs.length) curY = allSegs[segIdx].top;
          else {
            appendPageSegments(nextDynamicPage);
            curY = allSegs[segIdx].top;
          }
        }
      };

      let drawnTextStoriesCount = 0;
      let drawnPhotoStoriesCount = 0;
      let photoStyleCursor = 0; // Cycles: 'wide' -> 'inline-left' -> 'inline-right' -> 'wide-tall'

      const getPhotoStyle = (idx) => {
        const modes = ['wide', 'inline-left', 'inline-right', 'wide-compact'];
        return modes[idx % modes.length];
      };

      const measureStory = (title, body, meta, photoPack = null, boxed = false, maxBodyLines = 6, photoStyle = 'wide') => {
        const safeT = pdfSafeText(title);
        const safeB = pdfSafeText(body);
        const showBody = safeB && safeB.toLowerCase() !== safeT.toLowerCase();
        const safeMeta = (meta && pdfSafeText(meta).toLowerCase() !== safeT.toLowerCase()) ? pdfSafeText(meta) : '';
        const innerW = boxed ? colW - 4 : colW;

        doc.setFont('times', 'bold');
        doc.setFontSize(9.0);
        const tLines = doc.splitTextToSize(safeT, innerW).slice(0, 4);

        let photoW = 0, photoH = 0;
        let besideLines = [], restLines = [];
        let bLines = [];

        doc.setFont('times', 'normal');
        doc.setFontSize(7.8);

        if (photoPack && !boxed && (photoStyle === 'inline-left' || photoStyle === 'inline-right')) {
          photoW = 27;
          photoH = Math.min(26, Math.max(17, photoW / (photoPack.ratio || 1.35)));
          const besideRows = Math.max(4, Math.floor((photoH + 1.5) / 3.1));
          const wrapped = wrapTextWithInlineThumb(doc, showBody ? safeB : '', innerW - photoW - 3, innerW, besideRows, maxBodyLines);
          besideLines = wrapped.besideLines;
          restLines = wrapped.restLines;
          const bodyZoneH = Math.max(photoH + 1.5, besideLines.length * 3.1) + (restLines.length ? restLines.length * 3.1 + 1.2 : 0);

          const contentH = (safeMeta ? 3.2 : 0) + tLines.length * 3.6 + 0.8 + bodyZoneH;
          return {
            safeMeta, tLines, bLines: [], besideLines, restLines,
            photoStyle, photoW, photoH, contentH,
            totalH: contentH + 3.4
          };
        }

        if (photoPack) {
          photoW = innerW;
          const cap = photoStyle === 'wide-compact' ? 24 : 38;
          const floor = photoStyle === 'wide-compact' ? 18 : 25;
          photoH = Math.min(cap, Math.max(floor, innerW / (photoPack.ratio || 1.5)));
        }

        bLines = showBody ? doc.splitTextToSize(safeB, innerW).slice(0, maxBodyLines) : [];
        const contentH =
          (safeMeta ? 3.2 : 0) +
          tLines.length * 3.6 +
          (photoH > 0 ? photoH + 2.2 : 0) +
          (bLines.length ? bLines.length * 3.1 + 0.8 : 0);

        return {
          safeMeta, tLines, bLines, besideLines: [], restLines: [],
          photoStyle: 'wide', photoW, photoH, contentH,
          totalH: contentH + (boxed ? 4.8 : 3.4)
        };
      };

      const drawSectionHeader = (label, r, g, b, firstStoryMinH = 26) => {
        ensureSpace(7.5 + firstStoryMinH);
        const cx = colX(allSegs[segIdx].col);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.1);
        doc.setTextColor(r, g, b);
        doc.text(pdfSafeText(label), cx, curY + 2);
        doc.setDrawColor(r, g, b);
        doc.setLineWidth(0.45);
        doc.line(cx, curY + 3.4, cx + colW, curY + 3.4);
        curY += 7.2;
      };

      const drawStory = (title, body, meta, photoPack = null, boxed = false, maxBodyLines = 6, photoStyle = 'wide') => {
        const m = measureStory(title, body, meta, photoPack, boxed, maxBodyLines, photoStyle);
        ensureSpace(m.totalH);

        const cx = colX(allSegs[segIdx].col);
        if (boxed) {
          doc.setFillColor(244, 240, 230);
          doc.setDrawColor(165, 160, 150);
          doc.setLineWidth(0.25);
          doc.rect(cx, curY - 1.8, colW, m.contentH + 3.2, 'FD');
        }

        const tx = boxed ? cx + 2 : cx;
        let ty = boxed ? curY + 0.9 : curY;

        if (m.safeMeta) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.4);
          doc.setTextColor(110, 110, 110);
          doc.text(doc.splitTextToSize(m.safeMeta, boxed ? colW - 4 : colW)[0], tx, ty);
          ty += 3.2;
        }

        doc.setFont('times', 'bold');
        doc.setFontSize(9.0);
        doc.setTextColor(18, 18, 18);
        doc.text(m.tLines, tx, ty);
        ty += m.tLines.length * 3.6 + 0.8;

        if (photoPack && m.photoH > 0 && (m.photoStyle === 'inline-left' || m.photoStyle === 'inline-right')) {
          const isRight = m.photoStyle === 'inline-right';
          const imgX = isRight ? (tx + colW - m.photoW) : tx;
          const textX = isRight ? tx : (tx + m.photoW + 3);
          try {
            doc.addImage(photoPack.dataUrl, 'JPEG', imgX, ty, m.photoW, m.photoH, undefined, 'FAST');
          } catch {}
          doc.setFont('times', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(48, 48, 48);
          if (m.besideLines.length) doc.text(m.besideLines, textX, ty + 2.2);

          ty += Math.max(m.photoH + 1.5, m.besideLines.length * 3.1 + 1.2);
          if (m.restLines.length) {
            doc.text(m.restLines, tx, ty + 0.6);
            ty += m.restLines.length * 3.1 + 0.6;
          }
        } else {
          if (photoPack && m.photoH > 0) {
            try {
              doc.addImage(photoPack.dataUrl, 'JPEG', tx, ty, m.photoW, m.photoH, undefined, 'FAST');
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
        }

        if (!boxed) {
          doc.setDrawColor(215, 210, 200);
          doc.setLineWidth(0.2);
          doc.line(cx, ty + 0.5, cx + colW, ty + 0.5);
          curY = ty + 3.1;
        } else {
          curY = ty + 3.4;
        }
      };

      const drawFeedList = (items, label, r, g, b, maxLines = 6) => {
        if (!items.length) return;
        const queue = [...items];
        const firstTextH = measureStory(queue[0].title, queue[0].summary, queue[0].source, null, false, 4).totalH;
        drawSectionHeader(label, r, g, b, firstTextH);

        while (queue.length > 0) {
          const avail = getSegSpace();
          if (avail < 22) {
            ensureSpace(24);
            continue;
          }

          const head = queue[0];
          const headPhoto = photoMap.get(head) || null;
          const ratioSoFar = drawnTextStoriesCount > 0 ? (drawnPhotoStoriesCount / drawnTextStoriesCount) : 0;
          const wantsPhoto = Boolean(headPhoto && (ratioSoFar < 0.85 || drawnPhotoStoriesCount < 10));

          if (wantsPhoto) {
            const preferredStyle = getPhotoStyle(photoStyleCursor);
            const mPref = measureStory(head.title, head.summary, head.source, headPhoto, false, maxLines, preferredStyle);
            if (mPref.totalH <= avail) {
              queue.shift();
              photoStyleCursor++;
              drawnPhotoStoriesCount++;
              drawnTextStoriesCount++;
              drawStory(head.title, head.summary, head.source, headPhoto, false, maxLines, preferredStyle);
              continue;
            }
            // Try compact inline thumbnail if full-wide didn't fit in the current gap!
            const inlineStyle = (photoStyleCursor % 2 === 0) ? 'inline-left' : 'inline-right';
            const mInline = measureStory(head.title, head.summary, head.source, headPhoto, false, maxLines, inlineStyle);
            if (mInline.totalH <= avail) {
              queue.shift();
              photoStyleCursor++;
              drawnPhotoStoriesCount++;
              drawnTextStoriesCount++;
              drawStory(head.title, head.summary, head.source, headPhoto, false, maxLines, inlineStyle);
              continue;
            }
          }

          // Otherwise look ahead for a story that fits cleanly as a text brief in this gap
          let pickedIdx = -1;
          let pickedLines = maxLines;
          for (let i = 0; i < Math.min(queue.length, 6); i++) {
            const cand = queue[i];
            for (const tryL of [maxLines, 4, 3]) {
              const mTxt = measureStory(cand.title, cand.summary, cand.source, null, false, tryL);
              if (mTxt.totalH <= avail) {
                pickedIdx = i;
                pickedLines = tryL;
                break;
              }
            }
            if (pickedIdx >= 0) break;
          }

          if (pickedIdx >= 0) {
            const chosen = queue.splice(pickedIdx, 1)[0];
            drawnTextStoriesCount++;
            drawStory(chosen.title, chosen.summary, chosen.source, null, false, pickedLines);
          } else {
            segIdx++;
            if (segIdx < allSegs.length) curY = allSegs[segIdx].top;
            else {
              appendPageSegments(nextDynamicPage);
              curY = allSegs[segIdx].top;
            }
          }
        }
      };

      drawFeedList(localRest, 'TELANGANA & LOCAL', 0, 88, 175, 6);

      const natList = (ed.national || []).filter((a) => a !== lead);
      drawFeedList(natList, 'INDIA & NATIONAL DESK', 0, 88, 175, 6);

      const worldList = (ed.world || []).filter((a) => a !== lead);
      drawFeedList(worldList, 'WORLD AFFAIRS', 15, 118, 110, 6);

      drawFeedList(ed.business || [], 'BUSINESS & ECONOMY', 124, 45, 18, 5);
      drawFeedList(ed.tech || [], 'TECH & INNOVATION', 37, 99, 235, 5);
      drawFeedList(ed.sports || [], 'SPORTS DESK', 22, 163, 74, 5);

      const inlineCol2Ad = findSlotAd(2, 'col');
      if (inlineCol2Ad) {
        ensureSpace(inlineCol2Ad.heightMm + 4);
        const seg = allSegs[segIdx];
        drawBorderlessNewspaperAd(doc, inlineCol2Ad, colX(seg.col), curY, colW, inlineCol2Ad.heightMm);
        curY += inlineCol2Ad.heightMm + 4;
      }

      const bulletinsList = (ed.bulletins || []).slice(0, 6);
      if (bulletinsList.length) {
        drawSectionHeader('T&C SPECIAL BULLETINS', 180, 95, 6, 18);
        bulletinsList.forEach((b) => {
          const cat = (b.category && b.category.trim().toLowerCase() !== (b.title || '').trim().toLowerCase())
            ? b.category
            : 'OFFICIAL BULLETIN';
          drawStory(b.title, b.summary, cat, null, false, 4);
        });
      }

      const inlineCol3Ad = findSlotAd(3, 'col');
      if (inlineCol3Ad) {
        ensureSpace(inlineCol3Ad.heightMm + 4);
        const seg = allSegs[segIdx];
        drawBorderlessNewspaperAd(doc, inlineCol3Ad, colX(seg.col), curY, colW, inlineCol3Ad.heightMm);
        curY += inlineCol3Ad.heightMm + 4;
      }

      const jobsList = (ed.jobs || []).slice(0, 6);
      if (jobsList.length) {
        drawSectionHeader('CAREER & JOBS CLASSIFIEDS', 5, 150, 105, 22);
        jobsList.forEach((j) => {
          const info = `${j.company || ''} | ${j.location || ''} | ${j.eligibility || ''} | ${j.salary || ''}`;
          drawStory(j.title, info, 'VERIFIED OPENING', null, true, 4);
        });
      }

      // Reserve exact 122mm so Markets + Caution + Helplines + Edition Desk ALWAYS finish inside the last page (no 2-box spillover!)
      const lastPageActive = allSegs[segIdx]?.page || 1;
      const tailNeededMm = 122;
      const remOnLastPage = () => {
        let r = Math.max(0, allSegs[segIdx].bottom - curY);
        for (let i = segIdx + 1; i < allSegs.length && allSegs[i].page === allSegs[segIdx].page; i++) {
          r += Math.max(0, allSegs[i].bottom - allSegs[i].top);
        }
        return r;
      };

      const extraDesks = [
        ...(ed.science || []),
        ...(ed.entertainment || [])
      ];
      if (extraDesks.length && remOnLastPage() > tailNeededMm + 32) {
        drawSectionHeader('SCIENCE, HEALTH & CULTURE', 109, 40, 217, 24);
        for (const item of extraDesks) {
          if (allSegs[segIdx].page > lastPageActive) break;
          const avail = getSegSpace();
          const pPack = photoMap.get(item) || null;
          const style = pPack ? getPhotoStyle(photoStyleCursor) : 'wide';
          const m = measureStory(item.title, item.summary, item.source, pPack, false, 5, style);
          if (remOnLastPage() - m.totalH < tailNeededMm || m.totalH > avail) {
            const mTxt = measureStory(item.title, item.summary, item.source, null, false, 4);
            if (remOnLastPage() - mTxt.totalH < tailNeededMm) break;
            if (mTxt.totalH <= avail) drawStory(item.title, item.summary, item.source, null, false, 4);
            continue;
          }
          if (pPack) photoStyleCursor++;
          drawStory(item.title, item.summary, item.source, pPack, false, 5, style);
        }
      }

      const fxUsd = document.getElementById('side-usdinr')?.textContent?.trim();
      const fxEur = document.getElementById('side-eurinr')?.textContent?.trim();
      drawSectionHeader('MARKETS, CAUTION & HELPLINES', 51, 65, 85, 24);
      if (fxUsd || fxEur) {
        drawStory(
          'Daily Forex Snapshot',
          `USD / INR: ${fxUsd || '--'} | EUR / INR: ${fxEur || '--'}. Verify all job listings independently before applying; never pay any recruitment fee.`,
          'T&C MARKETS DESK',
          null,
          true,
          4
        );
      }

      drawStory(
        'Reader & Advertisement Caution',
        'Advertisements appearing in T&C News E-Paper are published based on details supplied by advertisers. Readers are advised to verify offers, credentials, and terms independently before making any payment or commitment.',
        'PUBLIC NOTICE',
        null,
        true,
        5
      );

      drawStory(
        '24x7 Essential Helplines',
        'Emergency: 112 | Ambulance: 108 | Women: 181 | Cyber Fraud: 1930 | Railway: 139 | HYDRAA: 1070 | Power: 1912 | Water: 155313.',
        'PUBLIC SAFETY',
        null,
        true,
        4
      );

      drawStory(
        'Read & Advertise on T&C News Hub',
        'Visit tastyandcomfort.github.io/news for live updates, E-Paper archives, jobs & flight radar. Email: muralimanohar.in@gmail.com | WA: +91 95539 04524.',
        'T&C EDITION DESK',
        null,
        true,
        4
      );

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
