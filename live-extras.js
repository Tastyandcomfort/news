/* live-extras.js — Chime-Triggered Auto-Load, Micro NEW Badges & Dynamic Pill Counters */
(function () {
  const GOV_API_BASE = 'https://news-lemon-two.vercel.app';
  const SEEN_KEY = 'tc_prev_seen_titles_v1';
  const CHIME_KEY = 'tc_pref_news_chime';
  const AUTO_SYNC_INTERVAL_MS = 150000;

  let audioCtx = null;
  let bootTime = Date.now();
  let lastNotifyAt = 0;
  let lastAutoReloadAt = 0;
  let isReloadingFeeds = false;
  let hiddenSinceAt = 0;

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
     MICRO AUTO-FADING "NEW" BADGES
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
     CHIME + AUTO-LOAD FEEDS + DYNAMIC PILL COUNTERS (NO EMOJIS)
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

  function sendCountToDynamicPill(counts, tapTargetTab = 'news', incomingEntries = []) {
    if (Date.now() - lastNotifyAt < 4000) return;

    const totalNew = (counts.wanted || 0) + (counts.headline || 0) + (counts.world || 0) + (counts.press || 0);
    if (totalNew <= 0) return;

    if (typeof window.tcPushJustIn === 'function' && incomingEntries.length > 0) {
      window.tcPushJustIn(incomingEntries);
    }
    if (typeof window.tcBumpHubUnread === 'function') {
      window.tcBumpHubUnread(totalNew);
    }

    if (typeof window.tcDynamicPillNotify !== 'function') return;

    const parts = [];
    if (counts.wanted > 0) parts.push(`Wanted ${counts.wanted}`);
    if (counts.headline > 0) parts.push(`Just In ${counts.headline}`);
    if (counts.world > 0) parts.push(`World ${counts.world}`);
    if (counts.press > 0) parts.push(`Press ${counts.press}`);
    if (parts.length === 0) return;

    lastNotifyAt = Date.now();
    window.tcDynamicPillNotify({
      iconClass: counts.wanted > 0 ? 'fa-solid fa-shield-halved text-red-500' : 'fa-solid fa-bolt text-red-500',
      text: parts.join(' / '),
      durationMs: 18000,
      onTap: () => {
        if (typeof window.openTickerModal === 'function') {
          window.openTickerModal('hub');
        } else if (typeof window.switchMainTab === 'function') {
          window.switchMainTab(tapTargetTab);
        }
      }
    });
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
        const counts = { wanted: 0, headline: 0, world: 0, press: 0, bulletin: 0 };
        const justInEntries = [];

        newlyArrived.forEach((x) => {
          let tab = 'news', scope = 'local', category = 'Headlines';
          if (/ALERT/i.test(x.label)) {
            counts.wanted += 1; tab = 'wanted'; scope = ''; category = 'Most Wanted';
          } else if (/WORLD/i.test(x.label)) {
            counts.world += 1; tab = 'news'; scope = 'world'; category = 'World';
          } else if (/PIB|ED|CBI/i.test(x.label)) {
            counts.press += 1; tab = 'press'; scope = ''; category = 'Press Release';
          } else if (/INDIA|NATIONAL/i.test(x.label)) {
            counts.headline += 1; tab = 'news'; scope = 'national'; category = 'India';
          } else {
            counts.headline += 1; tab = 'news'; scope = 'local'; category = 'Telangana';
          }
          justInEntries.push({
            title: x.text,
            publisher: x.label,
            category,
            tab,
            scope,
            timeMs: Date.now()
          });
        });

        const tapTab = counts.wanted > 0 && counts.headline === 0 && counts.world === 0
          ? 'wanted'
          : (counts.press > 0 && counts.headline === 0 && counts.world === 0 ? 'press' : 'news');

        window.tcPlayNewsroomChime(false);
        autoLoadLiveFeeds({ includeWanted: counts.wanted > 0, includePress: counts.press > 0 });
        sendCountToDynamicPill(counts, tapTab, justInEntries);
      }
      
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

        if (Date.now() - lastNotifyAt > 12000) {
          window.tcPlayNewsroomChime(false);
          const counts = scope === 'world'
            ? { wanted: 0, headline: 0, world: 1, press: 0, bulletin: 0 }
            : { wanted: 0, headline: 1, world: 0, press: 0, bulletin: 0 };
          const catLabel = scope === 'world' ? 'World' : (scope === 'national' ? 'India' : 'Telangana');
          sendCountToDynamicPill(counts, 'news', [{
            title: latestRawTitle,
            publisher: catLabel,
            category: catLabel,
            tab: 'news',
            scope,
            timeMs: Date.now()
          }]);
        }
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
