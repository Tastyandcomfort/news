/* live-extras.js — Chime-Triggered Auto-Load, Micro Auto-Fade NEW Badges & Clickable JUST IN Toast */
(function () {
  const GOV_API_BASE = 'https://news-lemon-two.vercel.app';
  const SEEN_KEY = 'tc_prev_seen_titles_v1';
  const CHIME_KEY = 'tc_pref_news_chime';
  const AUTO_SYNC_INTERVAL_MS = 150000; // 2.5 minutes

  let audioCtx = null;
  let bootTime = Date.now();
  let lastToastAt = 0;
  let lastAutoReloadAt = 0;
  let isReloadingFeeds = false;
  let hiddenSinceAt = 0;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getActiveScopeFromDom() {
    const activeBtn = document.querySelector('.scope-btn.active-scope');
    if (activeBtn && activeBtn.id) {
      return activeBtn.id.replace('scope-btn-', '') || 'local';
    }
    return 'local';
  }

  function getLocalTodayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /* =========================================================================
     MICRO AUTO-FADING "NEW" BADGES (Never Shown on Ads or Inside Popups)
     ========================================================================= */
  let prevSeenSet = new Set();
  const currSessionTitles = new Set();
  let isBootBaselinePending = false;
  let badgeViewObserver = null;

  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    if (Array.isArray(raw) && raw.length > 0) {
      prevSeenSet = new Set(raw);
      raw.forEach((t) => currSessionTitles.add(t));
    } else {
      isBootBaselinePending = true;
    }
  } catch {
    isBootBaselinePending = true;
  }

  function normTitle(str) {
    return String(str || '').replace(/^[•\s]+/, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 75);
  }

  function saveSeenSnapshot() {
    if (currSessionTitles.size === 0) return;
    try {
      const arr = Array.from(currSessionTitles).slice(-260);
      localStorage.setItem(SEEN_KEY, JSON.stringify(arr));
    } catch {}
  }

  function dismissBadge(badgeEl, titleKey) {
    if (titleKey) {
      prevSeenSet.add(titleKey);
      currSessionTitles.add(titleKey);
      saveSeenSnapshot();
    }
    if (!badgeEl || !badgeEl.isConnected) return;
    badgeEl.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    badgeEl.style.opacity = '0';
    badgeEl.style.transform = 'scale(0.8)';
    setTimeout(() => {
      if (badgeEl.isConnected) badgeEl.remove();
    }, 360);
  }

  function ensureBadgeObserver() {
    if (badgeViewObserver || typeof IntersectionObserver === 'undefined') return;
    badgeViewObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || document.hidden) return;
        const badge = entry.target;
        if (badge.dataset.tcFading === '1') return;
        badge.dataset.tcFading = '1';
        const key = badge.dataset.tcKey || '';
        badgeViewObserver.unobserve(badge);
        setTimeout(() => dismissBadge(badge, key), 3500);
      });
    }, { threshold: 0.6 });
  }

  function tagNewCardsInContainer(containerId, headingSelector) {
    const box = document.getElementById(containerId);
    if (!box) return;
    ensureBadgeObserver();

    const headings = Array.from(box.querySelectorAll(headingSelector));
    headings.forEach((h) => {
      if (h.dataset.tcNewChecked === '1') return;
      if (h.closest('[id^="tc-ad-slot-"], #news-reader-modal, #bulletin-modal, #wanted-dossier-modal')) return;

      const clone = h.cloneNode(true);
      clone.querySelectorAll('.tc-new-badge').forEach((n) => n.remove());
      const txt = normTitle(clone.textContent);
      if (!txt || txt.length < 10 || /loading|querying|fetching|syncing|highlights loading/i.test(txt)) return;

      h.dataset.tcNewChecked = '1';
      h.dataset.tcNormKey = txt;
      currSessionTitles.add(txt);

      if (isBootBaselinePending) {
        prevSeenSet.add(txt);
        return;
      }

      if (!prevSeenSet.has(txt) && !h.querySelector('.tc-new-badge')) {
        const badge = document.createElement('span');
        badge.className = 'tc-new-badge inline-block ml-1.5 px-1 py-[1px] rounded bg-emerald-600 text-white text-[7.5px] font-black uppercase tracking-wider leading-none align-middle';
        badge.dataset.tcKey = txt;
        badge.textContent = 'NEW';
        h.appendChild(badge);

        if (badgeViewObserver) badgeViewObserver.observe(badge);

        const clickTarget = h.closest('[onclick], .cursor-pointer, button') || h.parentElement;
        if (clickTarget && !clickTarget.dataset.tcBadgeClickBound) {
          clickTarget.dataset.tcBadgeClickBound = '1';
          clickTarget.addEventListener('click', () => {
            const b = clickTarget.querySelector('.tc-new-badge');
            if (b) dismissBadge(b, txt);
          }, { once: true });
        }
      }
    });
  }

  function clearAnyPopupBadges() {
    document
      .querySelectorAll('#news-reader-modal .tc-new-badge, #bulletin-modal .tc-new-badge, #wanted-dossier-modal .tc-new-badge')
      .forEach((el) => el.remove());

    const openTitles = [
      document.getElementById('reader-modal-title')?.textContent,
      document.getElementById('dossier-modal-title')?.textContent
    ].map(normTitle).filter(Boolean);

    openTitles.forEach((t) => {
      prevSeenSet.add(t);
      currSessionTitles.add(t);
      document.querySelectorAll('.tc-new-badge').forEach((b) => {
        if (b.dataset.tcKey === t) dismissBadge(b, t);
      });
    });
  }

  function scanForNewBadges() {
    tagNewCardsInContainer('news-feed-container', 'h4');
    tagNewCardsInContainer('pinned-world-news', 'span.line-clamp-2');
    tagNewCardsInContainer('bulletin-home-card', 'h4');
    tagNewCardsInContainer('press-feed-container', 'h4');
    tagNewCardsInContainer('wanted-directory-container', 'h4');
    tagNewCardsInContainer('job-listings-container', 'h4');

    if (isBootBaselinePending && Date.now() - bootTime > 4500) {
      isBootBaselinePending = false;
      saveSeenSnapshot();
    }
  }

  function initNewBadgesObserver() {
    if (typeof MutationObserver === 'undefined') return;
    let timer = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(scanForNewBadges, 120);
    };

    [
      'news-feed-container',
      'pinned-world-news',
      'bulletin-home-card',
      'press-feed-container',
      'wanted-directory-container',
      'job-listings-container'
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(schedule).observe(el, { childList: true });
    });

    ['news-reader-modal', 'bulletin-modal', 'wanted-dossier-modal'].forEach((id) => {
      const m = document.getElementById(id);
      if (m) {
        new MutationObserver(() => {
          if (!m.classList.contains('hidden')) setTimeout(clearAnyPopupBadges, 40);
        }).observe(m, { attributes: true, attributeFilter: ['class'] });
      }
    });

    setTimeout(scanForNewBadges, 1200);
    setTimeout(() => {
      if (isBootBaselinePending) {
        scanForNewBadges();
        isBootBaselinePending = false;
        saveSeenSnapshot();
      }
    }, 5000);
    setInterval(saveSeenSnapshot, 30000);
    window.addEventListener('pagehide', saveSeenSnapshot);
  }

  /* =========================================================================
     NEWSROOM PING CHIME + AUTO-LOAD FEEDS + CLICKABLE "JUST IN" TOAST
     ========================================================================= */
  function isChimeEnabled() {
    return localStorage.getItem(CHIME_KEY) === 'true';
  }

  window.tcPlayNewsroomChime = function (force = false) {
    if (!force && !isChimeEnabled()) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const playTone = (freq, startOffset, dur) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.075, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };

      playTone(1046.5, 0, 0.22);
      playTone(1567.98, 0.14, 0.32);
    } catch {}
  };

  window.tcToggleNewsChime = function (checked) {
    localStorage.setItem(CHIME_KEY, checked ? 'true' : 'false');
    if (checked) window.tcPlayNewsroomChime(true);
  };

  function injectChimeToggleIntoSettings() {
    const displayCard = document.querySelector('#tc-stab-panel-display .space-y-3');
    if (!displayCard || document.getElementById('tc-set-chime-toggle')) return;

    displayCard.insertAdjacentHTML('beforeend', `
      <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-cyan-600 text-white flex items-center justify-center text-xs shadow-md flex-shrink-0"><i class="fa-solid fa-volume-high"></i></div>
          <div class="min-w-0">
            <h5 class="text-xs font-bold" style="color: var(--text-main);">Newsroom Ping Chime</h5>
            <p class="text-[10px]" style="color: var(--text-sub);">Auto-loads &amp; chimes when breaking news arrives</p>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <button type="button" onclick="tcPlayNewsroomChime(true)" class="px-2 py-1 rounded-lg border text-[10px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Test Chime">Test</button>
          <label class="apple-switch"><input type="checkbox" id="tc-set-chime-toggle" ${isChimeEnabled() ? 'checked' : ''} onchange="tcToggleNewsChime(this.checked)"><span class="apple-slider"></span></label>
        </div>
      </div>
    `);
  }

  function anyModalOpen() {
    return ['news-reader-modal', 'bulletin-modal', 'wanted-dossier-modal', 'cricket-modal', 'notification-prefs-modal', 'tc-advertise-modal']
      .some((id) => {
        const el = document.getElementById(id);
        return el && !el.classList.contains('hidden');
      });
  }

  async function autoLoadLiveFeeds(opts = {}) {
    if (isReloadingFeeds || Date.now() - lastAutoReloadAt < 15000) return;
    if (document.hidden || !navigator.onLine) return;

    isReloadingFeeds = true;
    lastAutoReloadAt = Date.now();

    try {
      const tasks = [];
      const datePicker = document.getElementById('news-date-picker');
      const todayIso = getLocalTodayIso();
      const onTodayDate = !datePicker || !datePicker.value || datePicker.value === todayIso;

      if (onTodayDate && !anyModalOpen() && typeof window.fetchPortalNews === 'function') {
        tasks.push(window.fetchPortalNews());
      }
      if (typeof window.fetchPinnedWorldNews === 'function') {
        tasks.push(window.fetchPinnedWorldNews());
      }
      if (typeof window.fetchBulletins === 'function') {
        tasks.push(window.fetchBulletins());
      }
      if (opts.includeWanted && typeof window.fetchWantedAlerts === 'function') {
        tasks.push(window.fetchWantedAlerts());
      }
      if (opts.includePress && typeof window.fetchPressCategory === 'function') {
        const pressView = document.getElementById('view-press');
        if (pressView && !pressView.classList.contains('hidden')) {
          tasks.push(window.fetchPressCategory(true));
        }
      }

      await Promise.allSettled(tasks);
      setTimeout(scanForNewBadges, 200);
    } finally {
      isReloadingFeeds = false;
    }
  }

  let toastTimer = null;

  function showJustInToast(badgeLabel, headline, extraCount = 0, onTapAction = null) {
    if (document.body.classList.contains('tc-way2news-open') || document.body.classList.contains('tc-reels-open')) return;
    if (Date.now() - lastToastAt < 4000) return;
    lastToastAt = Date.now();

    let toast = document.getElementById('tc-justin-toast');
    if (toast) toast.remove();
    if (toastTimer) clearTimeout(toastTimer);

    toast = document.createElement('div');
    toast.id = 'tc-justin-toast';
    toast.className = 'fixed top-20 left-3 right-3 sm:top-auto sm:bottom-4 sm:right-auto sm:left-4 sm:max-w-sm z-[130] apple-card p-3 shadow-2xl border border-blue-500/40 cursor-pointer flex items-start gap-2.5';
    toast.innerHTML = `
      <div class="w-7 h-7 rounded-xl bg-red-600 text-white flex items-center justify-center flex-shrink-0 text-[11px]">
        <i class="fa-solid fa-bolt"></i>
      </div>
      <div class="min-w-0 flex-grow">
        <div class="flex items-center gap-1.5 mb-0.5">
          <span class="px-1.5 py-0.5 rounded bg-red-600 text-white text-[8.5px] font-black uppercase">JUST IN</span>
          <span class="text-[9.5px] font-extrabold text-blue-500 uppercase truncate">${esc(badgeLabel)}</span>
          ${extraCount > 0 ? `<span class="text-[9px] font-bold" style="color: var(--text-sub);">+${extraCount} more</span>` : ''}
        </div>
        <p class="text-xs font-bold line-clamp-2 leading-snug" style="color: var(--text-main);">${esc(headline)}</p>
        <span class="text-[9.5px] font-semibold text-blue-500 mt-0.5 inline-block">Loaded with NEW badge • Tap to read →</span>
      </div>
      <button type="button" onclick="event.stopPropagation(); this.parentElement.remove();" class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] flex-shrink-0" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
    `;

    toast.addEventListener('click', () => {
      toast.remove();
      if (typeof onTapAction === 'function') onTapAction();
    });

    document.body.appendChild(toast);
    toastTimer = setTimeout(() => {
      if (toast && toast.parentElement) toast.remove();
    }, 9000);
  }

  function watchBreakingFlashUpdates() {
    const track = document.getElementById('live-flash-track');
    if (!track || typeof MutationObserver === 'undefined') return;

    const seenFlashKeys = new Set();
    let initialized = false;

    new MutationObserver(() => {
      const buttons = Array.from(track.querySelectorAll('button'));
      if (buttons.length === 0) return;

      const parsed = [];
      const uniqueThisPass = new Set();
      buttons.forEach((btn) => {
        const spans = btn.querySelectorAll('span');
        const label = (spans[0]?.textContent || 'UPDATE').trim();
        const text = (spans[1]?.textContent || btn.textContent || '').trim();
        const key = normTitle(text);
        if (!key || /syncing live breaking/i.test(text) || uniqueThisPass.has(key)) return;
        uniqueThisPass.add(key);
        parsed.push({ key, label, text, btn });
      });

      if (parsed.length === 0) return;

      if (!initialized) {
        parsed.forEach((p) => seenFlashKeys.add(p.key));
        initialized = true;
        return;
      }

      const newlyArrived = parsed.filter((p) => !seenFlashKeys.has(p.key));
      parsed.forEach((p) => seenFlashKeys.add(p.key));

      if (newlyArrived.length > 0 && Date.now() - bootTime > 9000) {
        isBootBaselinePending = false;
        const first = newlyArrived[0];
        const hasAlert = newlyArrived.some((x) => /ALERT/i.test(x.label));
        const hasGov = newlyArrived.some((x) => /PIB|ED|CBI/i.test(x.label));

        window.tcPlayNewsroomChime(false);
        autoLoadLiveFeeds({ includeWanted: hasAlert, includePress: hasGov });
        showJustInToast(first.label, first.text, newlyArrived.length - 1, () => {
          first.btn.click();
        });
      }
    }).observe(track, { childList: true });
  }

  /* =========================================================================
     SILENT BACKGROUND CHECKER (Every 2.5 min + Tab Return)
     ========================================================================= */
  async function runSilentAutoSync() {
    if (document.hidden || !navigator.onLine) return;

    if (typeof window.refreshLiveFlashTicker === 'function') {
      try { window.refreshLiveFlashTicker(); } catch {}
    }

    const viewNews = document.getElementById('view-news');
    const datePicker = document.getElementById('news-date-picker');
    const todayIso = getLocalTodayIso();
    const onTodayHeadlines = viewNews && !viewNews.classList.contains('hidden') && (!datePicker || !datePicker.value || datePicker.value === todayIso);

    if (!onTodayHeadlines || anyModalOpen()) return;

    try {
      const scope = getActiveScopeFromDom();
      const res = await fetch(`${GOV_API_BASE}/api/news?scope=${encodeURIComponent(scope)}&_ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
      const items = Array.from(xml.querySelectorAll('item'));
      if (!items.length) return;

      items.sort((a, b) => new Date(b.querySelector('pubDate')?.textContent || 0) - new Date(a.querySelector('pubDate')?.textContent || 0));
      const latestRawTitle = items[0].querySelector('title')?.textContent?.trim() || '';
      const latestKey = normTitle(latestRawTitle);
      if (!latestKey) return;

      const feedBox = document.getElementById('news-feed-container');
      const firstCardH4 = Array.from(feedBox?.querySelectorAll('h4') || []).find((h) => !h.closest('[id^="tc-ad-slot-"]'));
      const currentTopKey = firstCardH4 ? (firstCardH4.dataset.tcNormKey || normTitle(firstCardH4.textContent)) : '';

      if (currentTopKey && latestKey !== currentTopKey && !currSessionTitles.has(latestKey)) {
        isBootBaselinePending = false;
        await autoLoadLiveFeeds();

        if (Date.now() - lastToastAt > 12000) {
          window.tcPlayNewsroomChime(false);
          showJustInToast(scope.toUpperCase(), latestRawTitle, 0, () => {
            const topCard = document.querySelector('#news-feed-container [onclick*="openNewsReaderById"]');
            if (topCard) topCard.click();
          });
        }
      }
    } catch {}
  }

  function initAutoSyncLoop() {
    setInterval(runSilentAutoSync, AUTO_SYNC_INTERVAL_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenSinceAt = Date.now();
      } else if (hiddenSinceAt && Date.now() - hiddenSinceAt >= 120000) {
        runSilentAutoSync();
      }
    });
  }

  function init() {
    initNewBadgesObserver();
    injectChimeToggleIntoSettings();
    watchBreakingFlashUpdates();
    initAutoSyncLoop();

    setTimeout(injectChimeToggleIntoSettings, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
