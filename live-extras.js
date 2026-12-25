/* live-extras.js — #3 NEW Since Last Visit Badges + #6 Newsroom Ping Chime */
(function () {
  const SEEN_KEY = 'tc_prev_seen_titles_v1';
  const CHIME_KEY = 'tc_pref_news_chime';

  let audioCtx = null;
  const bootTime = Date.now();

  /* =========================================================================
     #3: "NEW" SINCE LAST VISIT BADGES
     ========================================================================= */
  let prevSeenSet = new Set();
  const currSessionTitles = new Set();
  let isFirstVisitEver = false;

  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    if (Array.isArray(raw) && raw.length > 0) {
      prevSeenSet = new Set(raw);
      raw.forEach((t) => currSessionTitles.add(t));
    } else {
      isFirstVisitEver = true;
    }
  } catch {
    isFirstVisitEver = true;
  }

  function normTitle(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 75);
  }

  function saveSeenSnapshot() {
    if (currSessionTitles.size === 0) return;
    try {
      const arr = Array.from(currSessionTitles).slice(-240);
      localStorage.setItem(SEEN_KEY, JSON.stringify(arr));
    } catch {}
  }

  function tagNewCardsInContainer(containerId, headingSelector) {
    const box = document.getElementById(containerId);
    if (!box) return;
    const headings = Array.from(box.querySelectorAll(headingSelector));
    headings.forEach((h) => {
      if (h.dataset.tcNewChecked === '1') return;
      const txt = normTitle(h.textContent);
      if (!txt || txt.length < 10 || /loading|querying|fetching|syncing/i.test(txt)) return;
      h.dataset.tcNewChecked = '1';
      currSessionTitles.add(txt);

      if (!isFirstVisitEver && !prevSeenSet.has(txt) && !h.querySelector('.tc-new-badge')) {
        h.insertAdjacentHTML(
          'beforeend',
          ' <span class="tc-new-badge inline-block ml-1.5 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black tracking-wide align-middle">NEW</span>'
        );
      }
    });
  }

  function scanForNewBadges() {
    tagNewCardsInContainer('news-feed-container', 'h4');
    tagNewCardsInContainer('bulletin-home-card', 'h4');
    tagNewCardsInContainer('job-listings-container', 'h4');
    tagNewCardsInContainer('wanted-directory-container', 'h4');
    tagNewCardsInContainer('press-feed-container', 'h4');
    if (isFirstVisitEver) saveSeenSnapshot();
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
      'bulletin-home-card',
      'job-listings-container',
      'wanted-directory-container',
      'press-feed-container'
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(schedule).observe(el, { childList: true });
    });
    setTimeout(scanForNewBadges, 1200);
    setInterval(saveSeenSnapshot, 30000);
    window.addEventListener('pagehide', saveSeenSnapshot);
  }

  /* =========================================================================
     #6: OPTIONAL NEWSROOM PING CHIME (Web Audio API — Zero Audio Files)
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

      // Soft 2-note broadcast ping (C6 -> G6)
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
            <p class="text-[10px]" style="color: var(--text-sub);">Soft sound when new breaking FLASH alerts arrive</p>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <button type="button" onclick="tcPlayNewsroomChime(true)" class="px-2 py-1 rounded-lg border text-[10px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Test Chime">Test</button>
          <label class="apple-switch"><input type="checkbox" id="tc-set-chime-toggle" ${isChimeEnabled() ? 'checked' : ''} onchange="tcToggleNewsChime(this.checked)"><span class="apple-slider"></span></label>
        </div>
      </div>
    `);
  }

  function watchBreakingFlashUpdates() {
    const track = document.getElementById('live-flash-track');
    if (!track || typeof MutationObserver === 'undefined') return;
    let lastText = '';
    new MutationObserver(() => {
      const txt = (track.textContent || '').trim();
      if (!txt || /Syncing live breaking/i.test(txt)) return;
      if (Date.now() - bootTime > 9000 && lastText && txt !== lastText) {
        window.tcPlayNewsroomChime(false);
      }
      lastText = txt;
    }).observe(track, { childList: true });
  }

  function init() {
    initNewBadgesObserver();
    injectChimeToggleIntoSettings();
    watchBreakingFlashUpdates();
    setTimeout(injectChimeToggleIntoSettings, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
