/* ticker-hub.js — Instant 0ms Just In Reader + Real Per-Slide Badges + Clean Clear on Open */
(function () {
  const ENABLE_AUTO_GREETING = true;

  const WA_NUMBER = '919553904524';
  const WA_MESSAGE = "Hi T&C NEWS HUB, I want to post an ad on your site.";
  const SEEN_HUB_KEY = 'tc_hub_seen_items_v1';
  const API_BASE = 'https://news-lemon-two.vercel.app';

  const TC_SPOTLIGHT_MESSAGES = [
  {
    active: true,
    badge: 'Advertise',
    icon: 'fa-solid fa-rectangle-ad',
    tone: 'rgb',
    shine: true,
    text: 'Post Your Ad or Business Notice » Preview & Book Live «',
    url: 'https://tastyandcomfort.github.io/news/ads/advertise.html',
    actionUrl: 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(WA_MESSAGE),
    startHour: null,
    endHour: null,
    expiresAt: ''
  }
];



  
  const TC_ANNOUNCEMENTS = [
    {
      active: true,
      tone: 'amber',
      date: 'Latest',
      tag: 'Public Advisory',
      title: 'Hyderabad Water Crisis Alert',
      text: 'The T&C News Hub Intell Brief: Water reserves in the Singur and Manjeera reservoirs may reach critically low levels around December 15, 2026. However, a complete citywide water shutdown has not been officially confirmed. Residents are advised to conserve water and follow official updates.',
      details: [
        { label: 'Hyderabad', value: '0-Day estimated 15th December onwards' },
        { label: 'Water Levels', value: 'VERY LOW' }
      ],
      note: 'Public Advisory: Residents are advised to conserve water, avoid unnecessary wastage, and follow official updates from HMWSSB. Stay informed. Save water. Stay prepared.',
      buttonText: 'I Save Water'
    },
    
      {
      active: true,
      tone: 'blue',
      date: '29 Dec 2026',
      tag: 'Patch Update',
      title: 'Faster App & Offline Support Live',
      text: 'Developer Murali: Fixed offline loading for the website and installed app. Your news, weather, and live tickers now stay reliable on slow or disconnected networks.',
      details: [
        { label: 'PWA Stability', value: 'Improved offline startup' },
        { label: 'Reconnect Sync', value: 'Auto-refreshes when back online' }
      ],
      note: 'Release by Developer Murali Manohar',
      buttonText: 'Awesome'
    
    }
  ];


  
  const TC_AD_PROMO = {
    enabled: true,
    pillLabel: 'Post Your Ad',
    title: 'Post Your Ad or Business Notice',
    subtitle: 'Tap to contact us » Reach readers across Headlines, E-Paper, Jobs & Sidebar «',
    whatsappUrl: 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(WA_MESSAGE),
    email: 'muralimanohar.in@gmail.com'
  };

  let quakesCache = null;
  let fxCache = null;
  let hubCache = null;
  let liveJustInQueue = [];
  let issCache = null;
  let activeModalKind = '';
  let activeQuakeFilter = 'all';
  let selectedAnnouncementIdx = null;
  let selectedJustInStory = null;
  let showingAdPromoInfo = false;

  let fxAmount = 100;
  let fxFrom = 'USD';

  let hubCapsuleReg = null;
  let hubCapsuleTimer = null;
  let pillNotifyState = null;
  let pillNotifyTimer = null;
  let currentPillSlideType = 'update'; // 'update' | 'justin' | 'jobs' | 'ad' | 'notify'

  let spotIdx = 0;
  let spotHoverPaused = false;
  let spotTimer = null;
  let cricketAutoRefreshedOnce = false;
  let nativeRefs = { fx: null, quakes: null, cricket: null, cricketClick: null, cricketRefresh: null, flights: null, iss: null };

  let trackedLeafletMaps = [];
  let quakeMarkerRef = null;
  let userLocation = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripHtml(html) {
    return String(html || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normKey(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 70);
  }

  function getSeenHubSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(SEEN_HUB_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function markAllHubItemsSeen() {
    const seen = getSeenHubSet();
    if (hubCache && Array.isArray(hubCache.justIn)) {
      hubCache.justIn.forEach((it) => { if (it.title) seen.add('ji:' + normKey(it.title)); });
    }
    liveJustInQueue.forEach((it) => {
      if (it.title) seen.add('ji:' + normKey(it.title));
    });
    getActiveAnnouncements().forEach((a) => {
      if (a.title) seen.add('ann:' + normKey(a.title));
    });
    try {
      localStorage.setItem(SEEN_HUB_KEY, JSON.stringify(Array.from(seen).slice(-160)));
    } catch {}
    updateHubUnreadBadge();
  }

  function computeUnreadJustInCount() {
    const seen = getSeenHubSet();
    let count = 0;
    if (hubCache && Array.isArray(hubCache.justIn)) {
      hubCache.justIn.forEach((it) => {
        if (it.title && !seen.has('ji:' + normKey(it.title))) count += 1;
      });
    }
    return count;
  }

  function computeUnreadAnnCount() {
    const seen = getSeenHubSet();
    let count = 0;
    getActiveAnnouncements().forEach((a) => {
      if (a.title && !seen.has('ann:' + normKey(a.title))) count += 1;
    });
    return count;
  }

  function updateHubUnreadBadge() {
    const badge = document.getElementById('tc-hub-unread-badge');
    if (!badge) return;

    let count = 0;
    if (currentPillSlideType === 'justin') {
      count = computeUnreadJustInCount();
    } else if (currentPillSlideType === 'update') {
      count = computeUnreadAnnCount();
    } else {
      // 'jobs', 'ad', 'notify' -> never show cross-category red badge
      count = 0;
    }

    if (count > 0) {
      badge.textContent = count > 9 ? '9+' : String(count);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  window.tcPushJustIn = function (entries = []) {
    if (!Array.isArray(entries) || entries.length === 0) return;
    entries.forEach((item) => {
      if (!item || !item.title) return;
      const k = normKey(item.title);
      if (!k) return;
      liveJustInQueue = liveJustInQueue.filter((x) => normKey(x.title) !== k);
      liveJustInQueue.unshift({
        id: item.id || '',
        title: item.title,
        summary: item.summary || '',
        image: item.image || '',
        publisher: item.publisher || 'T&C Live',
        category: item.category || 'Breaking',
        tab: item.tab || 'news',
        scope: item.scope || '',
        timeMs: Number(item.timeMs) || Date.now(),
        link: item.link || ''
      });
    });
    liveJustInQueue = liveJustInQueue.slice(0, 10);

    if (hubCache) {
      const merged = [...liveJustInQueue, ...(hubCache.justIn || [])];
      const uniq = [];
      const seenT = new Set();
      merged.forEach((it) => {
        const k = normKey(it.title);
        if (k && !seenT.has(k)) {
          seenT.add(k);
          uniq.push(it);
        }
      });
      hubCache.justIn = uniq.sort((a, b) => (b.timeMs || 0) - (a.timeMs || 0)).slice(0, 2);
      if (activeModalKind === 'hub') {
        markAllHubItemsSeen();
        if (!selectedJustInStory) renderTickerModalBody();
      }
    }
    updateHubUnreadBadge();
  };

  window.tcBumpHubUnread = function () {
    if (activeModalKind === 'hub') markAllHubItemsSeen();
    else updateHubUnreadBadge();
    fetchHubPulse();
  };

  function loadSavedUserLocation() {
    const lat = parseFloat(localStorage.getItem('tc_gps_lat'));
    const lon = parseFloat(localStorage.getItem('tc_gps_lon'));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      userLocation = { lat, lon, label: 'Your Location' };
      return;
    }
    if (navigator.permissions && navigator.geolocation) {
      navigator.permissions.query({ name: 'geolocation' }).then(res => {
        if (res.state === 'granted') {
          navigator.geolocation.getCurrentPosition(pos => {
            userLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your Location' };
            localStorage.setItem('tc_gps_lat', pos.coords.latitude.toFixed(4));
            localStorage.setItem('tc_gps_lon', pos.coords.longitude.toFixed(4));
            if (activeModalKind === 'sky') renderTickerModalBody();
          }, () => {}, { maximumAge: 60000, timeout: 3000 });
        }
      }).catch(() => {});
    }
  }

  window.detectUserLocForSky = function (btnEl) {
    if (!navigator.geolocation) return;
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i>Locating...';
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        userLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your Location' };
        localStorage.setItem('tc_gps_lat', pos.coords.latitude.toFixed(4));
        localStorage.setItem('tc_gps_lon', pos.coords.longitude.toFixed(4));
        if (activeModalKind === 'sky') renderTickerModalBody();
      },
      () => {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.innerHTML = '<i class="fa-solid fa-crosshairs mr-1"></i>GPS Denied';
        }
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  function hookLeafletInit() {
    if (typeof window.L !== 'undefined' && window.L.Map && !window.L.Map._tcHooked) {
      window.L.Map._tcHooked = true;
      window.L.Map.addInitHook(function () {
        if (!trackedLeafletMaps.includes(this)) trackedLeafletMaps.push(this);
      });
    }
  }

  function findLeafletMapInstance() {
    if (window._tcRadarMap && typeof window._tcRadarMap.setView === 'function') return window._tcRadarMap;
    if (trackedLeafletMaps.length > 0) return trackedLeafletMaps[trackedLeafletMaps.length - 1];
    if (typeof window.L === 'undefined' || !window.L.Map) return null;

    const knownKeys = ['radarMap', 'map', 'leafletMap', 'flightMap', 'weatherMap', 'quakeMap', 'mainMap'];
    for (const k of knownKeys) {
      try { if (window[k] instanceof window.L.Map) return window[k]; } catch {}
    }
    for (const k of Object.keys(window)) {
      try {
        const val = window[k];
        if (val && typeof val === 'object' && val instanceof window.L.Map) return val;
      } catch {}
    }
    return null;
  }

  function fixLegacyCricketModalCloseBtn() {
    const nodes = Array.from(document.querySelectorAll('h2, h3, h4, div, span'));
    const titleNode = nodes.find(el => {
      if (el.closest('#tc-ticker-modal, #tc-spotlight-bar')) return false;
      return (el.textContent || '').trim() === 'Live Cricket Match Center';
    });
    if (!titleNode) return;

    let row = titleNode.parentElement;
    for (let i = 0; i < 4 && row; i++) {
      const btns = row.querySelectorAll('button');
      if (btns.length === 1) {
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.justifyContent = 'space-between';
        row.style.width = '100%';
        btns[0].style.marginLeft = 'auto';
        btns[0].style.flexShrink = '0';
        break;
      }
      row = row.parentElement;
    }
  }

  function startCricketModalObserver() {
    if (window._tcCricketObs || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          fixLegacyCricketModalCloseBtn();
          break;
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    window._tcCricketObs = obs;
  }

  function injectTickerStyles() {
    if (document.getElementById('tc-ticker-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-ticker-styles';
    style.textContent = `
      .tc-tick-bound { cursor: pointer; transition: opacity 0.15s ease; }
      .tc-tick-bound:active { opacity: 0.8; }
      .tc-glass-capsule {
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        padding: 0 12px !important;
        height: 36px !important;
        box-sizing: border-box !important;
        border-radius: 9999px !important;
        background: var(--bg-card, rgba(255, 255, 255, 0.78)) !important;
        background-image: none !important;
        backdrop-filter: blur(18px) !important;
        -webkit-backdrop-filter: blur(18px) !important;
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.35)) !important;
        color: var(--text-main, #0f172a) !important;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08) !important;
        font-size: 12px !important;
        font-weight: 700 !important;
        line-height: 1 !important;
      }
      .tc-glass-capsule:hover {
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.16) !important;
      }
      .tc-combined-pill {
        display: inline-flex;
        align-items: center;
        height: 36px;
        padding: 0 4px;
        box-sizing: border-box;
        border-radius: 9999px;
        background: var(--bg-card, rgba(255, 255, 255, 0.8));
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.35));
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
        max-width: 100%;
        overflow: hidden;
      }
      .tc-combined-pill .tc-glass-capsule,
      .tc-combined-pill #apple-solar-pill {
        background: transparent !important;
        background-image: none !important;
        border: none !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        height: 34px !important;
        padding: 0 10px !important;
        border-radius: 9999px !important;
      }
      .tc-combined-pill .tc-glass-capsule:hover,
      .tc-combined-pill #apple-solar-pill:hover {
        background: rgba(148, 163, 184, 0.14) !important;
        box-shadow: none !important;
      }
      .tc-combined-div {
        width: 1px;
        height: 14px;
        background: var(--border-color, rgba(148, 163, 184, 0.4));
        flex-shrink: 0;
      }
      .tc-pill-fixed {
        width: auto !important;
        max-width: 165px !important;
        overflow: hidden !important;
        flex-shrink: 0 !important;
        justify-content: flex-start !important;
      }
      .tc-pill-fixed .tc-tick-slot {
        flex: 0 1 auto;
        min-width: 0;
        overflow: hidden;
        justify-content: flex-start;
      }
      .tc-pill-scroll-wrap {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        display: flex;
        align-items: center;
      }
      .tc-pill-scroll-txt {
        display: inline-block;
        white-space: nowrap;
      }
      .tc-pill-scroll-txt.tc-is-marquee {
        animation: tcOverflowMarquee 5.5s linear infinite alternate;
      }
      @keyframes tcAnimSlideX {
        0%   { opacity: 0; transform: translateX(10px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      @keyframes tcRgbPill {
        0%   { box-shadow: 0 0 10px rgba(59, 130, 246, 0.35); border-color: rgba(59, 130, 246, 0.55); }
        33%  { box-shadow: 0 0 10px rgba(236, 72, 153, 0.35); border-color: rgba(236, 72, 153, 0.55); }
        66%  { box-shadow: 0 0 10px rgba(16, 185, 129, 0.35); border-color: rgba(16, 185, 129, 0.55); }
        100% { box-shadow: 0 0 10px rgba(59, 130, 246, 0.35); border-color: rgba(59, 130, 246, 0.55); }
      }
      @keyframes tcSilverShine {
        0%   { background-position: 200% 50%; }
        100% { background-position: -200% 50%; }
      }
      @keyframes tcOverflowMarquee {
        0%, 18%  { transform: translateX(0); }
        82%, 100% { transform: translateX(var(--tc-scroll-dist, 0px)); }
      }
      .tc-tick-slot { display: none; align-items: center; gap: 5px; }
      .tc-tick-slot.active { display: inline-flex; }
      .tc-tick-slot.active.tc-anim-slidex { animation: tcAnimSlideX 0.38s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .tc-native-hidden {
        position: absolute !important;
        width: 1px !important;
        height: 1px !important;
        overflow: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
        white-space: nowrap !important;
      }
      .tc-spot-bar {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        padding: 0;
        min-height: 24px;
        cursor: pointer;
      }
      .tc-spot-anim { animation: tcAnimSlideX 0.36s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .tc-spot-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 9999px;
        font-size: 9.5px;
        font-weight: 900;
        line-height: 1.15;
        letter-spacing: 0.4px;
        text-transform: uppercase;
        flex-shrink: 0;
        border: 1px solid transparent;
        transition: all 0.35s ease;
      }
      .tc-badge-glow-fx      { box-shadow: 0 0 10px rgba(16, 185, 129, 0.28); }
      .tc-badge-glow-quakes  { box-shadow: 0 0 10px rgba(239, 68, 68, 0.32); }
      .tc-badge-glow-cricket { box-shadow: 0 0 10px rgba(34, 197, 94, 0.28); }
      .tc-badge-glow-sky     { box-shadow: 0 0 10px rgba(99, 102, 241, 0.30); }
      .tc-badge-glow-gold    { box-shadow: 0 0 10px rgba(245, 158, 11, 0.30); }
      .tc-badge-glow-rgb     { animation: tcRgbPill 5s ease-in-out infinite; }
      .tc-spot-text-wrap { flex: 1 1 auto; min-width: 0; overflow: hidden; display: flex; align-items: center; }
      .tc-spot-text { display: inline-block; font-size: 12px; font-weight: 700; line-height: 1.25; color: var(--text-main, #0f172a); white-space: nowrap; }
      .tc-spot-text.tc-is-marquee { animation: tcOverflowMarquee 5.2s linear infinite alternate; }
      #tc-spotlight-bar:hover .tc-spot-text.tc-is-marquee { animation-play-state: paused; }
      .tc-spot-text.tc-silver-shine {
        font-weight: 800;
        background-color: transparent !important;
        background-image: linear-gradient(110deg, #0f172a 0%, #334155 34%, #94a3b8 46%, #e2e8f0 50%, #94a3b8 54%, #334155 66%, #0f172a 100%);
        background-size: 250% 100%;
        -webkit-background-clip: text !important;
        background-clip: text !important;
        color: transparent !important;
        -webkit-text-fill-color: transparent !important;
        animation: tcSilverShine 3.4s linear infinite;
      }
      .tc-spot-text.tc-silver-shine.tc-is-marquee {
        animation: tcSilverShine 3.4s linear infinite, tcOverflowMarquee 5.2s linear infinite alternate;
      }
      .dark .tc-spot-text.tc-silver-shine,
      body.dark .tc-spot-text.tc-silver-shine,
      [data-theme="dark"] .tc-spot-text.tc-silver-shine {
        background-image: linear-gradient(110deg, #94a3b8 0%, #cbd5e1 36%, #ffffff 50%, #cbd5e1 64%, #94a3b8 100%) !important;
      }
    `;
    document.head.appendChild(style);
  }

  function injectTickerModal() {
    if (document.getElementById('tc-ticker-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-ticker-modal" class="hidden fixed inset-0 z-[135] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeTickerModal()">
        <div class="apple-card p-4 sm:p-6 shadow-2xl border my-auto max-h-[92vh] overflow-y-auto" style="position: relative; width: min(94vw, 36rem); border-color: var(--border-color);">
          <button type="button" onclick="closeTickerModal()" aria-label="Close popup" style="position: absolute; top: 16px; right: 16px; width: 28px; height: 28px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; font-size: 12px; background-color: var(--bg-sub); color: var(--text-sub); border: none; cursor: pointer; z-index: 2;">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <div class="pb-3 border-b mb-3" style="display: flex; align-items: center; gap: 10px; padding-right: 40px; border-color: var(--border-color);">
            <div id="tc-ticker-modal-icon" class="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-sm font-bold border border-blue-500/25" style="flex-shrink: 0;">
              <i class="fa-solid fa-bolt"></i>
            </div>
            <div style="min-width: 0;">
              <h3 id="tc-ticker-modal-title" class="text-sm font-extrabold" style="color: var(--text-main);">Live Feed</h3>
              <p id="tc-ticker-modal-sub" class="text-[10.5px]" style="color: var(--text-sub);">Real-time telemetry</p>
            </div>
          </div>
          <div id="tc-ticker-modal-body" style="width: 100%;"></div>
        </div>
      </div>
    `);
  }

  function findPillElement(targetRegex, forbidRegex, rootEl) {
    const scopeRoot = rootEl || document;
    const all = Array.from(scopeRoot.querySelectorAll('a, button, span, div'));
    let leaf = null;
    for (const el of all) {
      if (el.closest('#tc-solar-modal, #tc-sos-modal, #tc-ticker-modal, #tc-spotlight-bar, script, style')) continue;
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 160) continue;
      if (!targetRegex.test(txt)) continue;
      if (forbidRegex && forbidRegex.test(txt)) continue;
      leaf = el;
    }
    if (!leaf) return null;

    let curr = leaf;
    while (curr.parentElement && curr.parentElement !== document.body && curr.parentElement !== scopeRoot) {
      const p = curr.parentElement;
      const pTxt = (p.textContent || '').trim();
      if (pTxt.length > 160 || (forbidRegex && forbidRegex.test(pTxt))) break;
      curr = p;
    }
    return curr;
  }

  function clearPillNotification() {
    if (pillNotifyTimer) { clearTimeout(pillNotifyTimer); pillNotifyTimer = null; }
    pillNotifyState = null;
    if (!hubCapsuleReg) return;
    const { nativeSlot, altSlot } = hubCapsuleReg;
    currentPillSlideType = 'update';
    altSlot.classList.remove('active');
    nativeSlot.classList.remove('active');
    void nativeSlot.offsetWidth;
    nativeSlot.classList.add('active');
    updateHubUnreadBadge();
  }

  window.tcDynamicPillNotify = function (opts = {}) {
    if (!hubCapsuleReg || !opts.text) return;
    const { nativeSlot, altSlot } = hubCapsuleReg;
    if (pillNotifyTimer) clearTimeout(pillNotifyTimer);

    pillNotifyState = opts;
    currentPillSlideType = 'notify';
    nativeSlot.classList.remove('active');
    altSlot.innerHTML = `
      <i class="${esc(opts.iconClass || 'fa-solid fa-bolt text-blue-500')} text-[11px] flex-shrink-0"></i>
      <span class="tc-pill-scroll-wrap"><span class="tc-pill-scroll-txt">${esc(opts.text)}</span></span>
    `;
    altSlot.classList.remove('active');
    void altSlot.offsetWidth;
    altSlot.classList.add('active');
    updateHubUnreadBadge();

    const wrap = altSlot.querySelector('.tc-pill-scroll-wrap');
    const txt = altSlot.querySelector('.tc-pill-scroll-txt');
    if (wrap && txt) {
      requestAnimationFrame(() => {
        const overflow = txt.scrollWidth - wrap.clientWidth;
        if (overflow > 3) {
          txt.style.setProperty('--tc-scroll-dist', `-${overflow + 8}px`);
          txt.classList.add('tc-is-marquee');
        }
      });
    }

    const holdMs = Math.max(12000, Number(opts.durationMs || 18000));
    const scheduleClear = () => {
      pillNotifyTimer = setTimeout(() => {
        if (hubCapsuleReg && hubCapsuleReg.isPaused()) {
          scheduleClear();
          return;
        }
        clearPillNotification();
      }, holdMs);
    };
    scheduleClear();
  };

  function setupTopHubCapsule() {
    const solarPill = document.getElementById('apple-solar-pill');
    let updateEl = findPillElement(/T&C Update/i, /NEWS HUB|SOS|Headlines|06:40/i);

    if (updateEl) {
      updateEl.classList.add('tc-glass-capsule');
      updateEl.classList.remove('hidden', 'ml-2');
      updateEl.style.display = 'inline-flex';
      updateEl.innerHTML = `<i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i><span>T&amp;C Update</span>`;
    } else if (!document.getElementById('tc-hub-capsule')) {
      updateEl = document.createElement('button');
      updateEl.type = 'button';
      updateEl.id = 'tc-hub-capsule';
      updateEl.className = 'tc-glass-capsule';
      updateEl.innerHTML = `<i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i><span>T&amp;C Update</span>`;
    } else {
      updateEl = document.getElementById('tc-hub-capsule');
    }
    if (!updateEl) return;

    if (solarPill && !document.getElementById('tc-combined-hub-solar')) {
      const combined = document.createElement('div');
      combined.id = 'tc-combined-hub-solar';
      combined.className = 'tc-combined-pill';
      solarPill.insertAdjacentElement('beforebegin', combined);

      const div = document.createElement('span');
      div.className = 'tc-combined-div';
      div.setAttribute('aria-hidden', 'true');

      combined.appendChild(updateEl);
      combined.appendChild(div);
      combined.appendChild(solarPill);
    } else if (!solarPill) {
      const brandPill = findPillElement(/NEWS HUB/i, /SOS|Headlines|06:40|USD\/INR/i);
      if (brandPill && !updateEl.parentElement) {
        updateEl.classList.add('ml-2');
        brandPill.insertAdjacentElement('afterend', updateEl);
      }
    }

    if (updateEl.dataset.tcTickKey) return;

    updateEl.dataset.tcTickKey = 'update';
    updateEl.classList.add('tc-tick-bound');
    if (updateEl.hasAttribute('onclick')) updateEl.removeAttribute('onclick');

    updateEl.classList.add('tc-pill-fixed');
    updateEl.style.width = 'auto';
    updateEl.style.minWidth = '0';
    updateEl.style.maxWidth = '165px';

    const nativeSlot = document.createElement('span');
    nativeSlot.className = 'tc-tick-slot active tc-anim-slidex';
    while (updateEl.firstChild) nativeSlot.appendChild(updateEl.firstChild);

    const altSlot = document.createElement('span');
    altSlot.className = 'tc-tick-slot text-[11px] font-bold tc-anim-slidex';

    const badgeEl = document.createElement('span');
    badgeEl.id = 'tc-hub-unread-badge';
    badgeEl.className = 'hidden px-1.5 py-[1px] rounded-full bg-red-600 text-white text-[9.5px] font-black leading-tight flex-shrink-0';
    badgeEl.textContent = '0';

    updateEl.appendChild(nativeSlot);
    updateEl.appendChild(altSlot);
    updateEl.appendChild(badgeEl);

    let paused = false;
    updateEl.addEventListener('mouseenter', () => { paused = true; });
    updateEl.addEventListener('mouseleave', () => { paused = false; });
    updateEl.addEventListener('touchstart', () => { paused = true; }, { passive: true });
    updateEl.addEventListener('touchend', () => { setTimeout(() => { paused = false; }, 1200); }, { passive: true });
    updateEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      clearPillNotification();
      window.openTickerModal('hub');
    }, true);

    hubCapsuleReg = { updateEl, nativeSlot, altSlot, idx: 0, isPaused: () => paused };
    currentPillSlideType = 'update';
    updateHubUnreadBadge();

    clearInterval(hubCapsuleTimer);
    hubCapsuleTimer = setInterval(() => {
      const modalOpen = !document.getElementById('tc-ticker-modal')?.classList.contains('hidden');
      if (pillNotifyState || modalOpen || document.hidden || hubCapsuleReg.isPaused()) return;

      const frames = [{ type: 'native', slideType: 'update' }];
      if (hubCache) {
        if (hubCache.justIn.length > 0) {
          frames.push({
            type: 'alt',
            slideType: 'justin',
            html: `<i class="fa-solid fa-bolt text-amber-500 text-[11px] flex-shrink-0"></i><span class="tc-pill-scroll-wrap"><span class="tc-pill-scroll-txt">Just In</span></span>`
          });
        }
        frames.push({
          type: 'alt',
          slideType: 'jobs',
          html: `<i class="fa-solid fa-briefcase text-emerald-600 text-[11px] flex-shrink-0"></i><span class="tc-pill-scroll-wrap"><span class="tc-pill-scroll-txt">${hubCache.activeJobs.length} Jobs Active</span></span>`
        });
      }
      if (TC_AD_PROMO.enabled && TC_AD_PROMO.pillLabel) {
        frames.push({
          type: 'alt',
          slideType: 'ad',
          html: `<i class="fa-solid fa-rectangle-ad text-indigo-500 text-[11px] flex-shrink-0"></i><span class="tc-pill-scroll-wrap"><span class="tc-pill-scroll-txt">${esc(TC_AD_PROMO.pillLabel)}</span></span>`
        });
      }
      if (frames.length <= 1) return;

      hubCapsuleReg.idx = (hubCapsuleReg.idx + 1) % frames.length;
      const f = frames[hubCapsuleReg.idx];
      currentPillSlideType = f.slideType;

      if (f.type === 'native') {
        altSlot.classList.remove('active');
        nativeSlot.classList.remove('active');
        void nativeSlot.offsetWidth;
        nativeSlot.classList.add('active');
      } else {
        nativeSlot.classList.remove('active');
        altSlot.innerHTML = f.html;
        altSlot.classList.remove('active');
        void altSlot.offsetWidth;
        altSlot.classList.add('active');

        const wrap = altSlot.querySelector('.tc-pill-scroll-wrap');
        const txt = altSlot.querySelector('.tc-pill-scroll-txt');
        if (wrap && txt) {
          requestAnimationFrame(() => {
            const overflow = txt.scrollWidth - wrap.clientWidth;
            if (overflow > 3) {
              txt.style.setProperty('--tc-scroll-dist', `-${overflow + 8}px`);
              txt.classList.add('tc-is-marquee');
            }
          });
        }
      }
      updateHubUnreadBadge();
    }, 9500);
  }

  /* ---------- Spotlight Dynamic Slides ---------- */
  function getTimeGreetingSlide() {
    const h = new Date().getHours();
    let greet = 'Good Morning';
    let icon = 'fa-sun';
    let text = 'Stay informed stay safe, checkout early news.';
    if (h >= 12 && h < 17) {
      greet = 'Good Afternoon';
      icon = 'fa-cloud-sun';
      text = 'Check live headlines, most wanted & weather.';
    } else if (h >= 17 && h < 22) {
      greet = 'Good Evening';
      icon = 'fa-moon';
      text = 'Review todays press releases, jobs & more.';
    } else if (h >= 22 || h < 5) {
      greet = 'Good Night';
      icon = 'fa-solid fa-cloud-moon';
      text = 'Ready anytime - SOS & Ride Safety.';
    }
    return {
      kind: 'greeting',
      badgeHtml: `<i class="fa-solid ${icon}"></i><span>${greet}</span>`,
      badgeCls: 'bg-blue-500/15 text-blue-500 border-blue-500/30 tc-badge-glow-sky',
      shine: false,
      text,
      actionUrl: ''
    };
  }

  function getActiveCustomSlides() {
    const now = new Date();
    const hr = now.getHours();
    const todayIso = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const out = [];

    TC_SPOTLIGHT_MESSAGES.forEach((m) => {
      if (!m || !m.active || !m.text) return;
      if (m.expiresAt && String(m.expiresAt) < todayIso) return;
      if (typeof m.startHour === 'number' && typeof m.endHour === 'number') {
        if (m.startHour <= m.endHour) {
          if (hr < m.startHour || hr > m.endHour) return;
        } else {
          if (hr < m.startHour && hr > m.endHour) return;
        }
      }
      const tone = m.tone || 'rgb';
      let badgeCls = 'bg-indigo-500/15 text-indigo-500 border-indigo-500/35 tc-badge-glow-rgb';
      if (tone === 'gold') badgeCls = 'bg-amber-500/15 text-amber-500 border-amber-500/35 tc-badge-glow-gold';
      else if (tone === 'emerald') badgeCls = 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 tc-badge-glow-fx';
      else if (tone === 'red') badgeCls = 'bg-red-500/15 text-red-500 border-red-500/30 tc-badge-glow-quakes';
      else if (tone === 'blue') badgeCls = 'bg-blue-500/15 text-blue-500 border-blue-500/30 tc-badge-glow-sky';

      out.push({
        kind: 'notice',
        badgeHtml: `<i class="${esc(m.icon || 'fa-solid fa-bullhorn')}"></i><span>${esc(m.badge || 'Notice')}</span>`,
        badgeCls,
        shine: m.shine !== false,
        text: m.text,
        actionUrl: m.actionUrl || ''
      });
    });
    return out;
  }

  function getSpotlightSlidesSequence() {
    const seq = [{ kind: 'fx' }, { kind: 'quakes' }];
    if (ENABLE_AUTO_GREETING) seq.push(getTimeGreetingSlide());
    seq.push({ kind: 'cricket' });
    seq.push({ kind: 'sky' });
    getActiveCustomSlides().forEach(s => seq.push(s));
    return seq;
  }

  function readLiveCricketSummary() {
    const nativeText = (nativeRefs.cricket?.textContent || '')
      .replace(/^[\s\S]*?Live Cricket\s*:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (nativeText && !/syncing|loading|match center/i.test(nativeText)) {
      return nativeText;
    }

    const nodes = Array.from(document.querySelectorAll('h2, h3, h4, div, span'));
    const titleNode = nodes.find(el => !el.closest('#tc-ticker-modal, #tc-spotlight-bar') && (el.textContent || '').trim() === 'Live Cricket Match Center');
    const modalCard = titleNode ? titleNode.closest('.apple-card, .rounded-3xl, .rounded-2xl, .fixed') : null;
    if (modalCard) {
      const candidates = Array.from(modalCard.querySelectorAll('div, p, span'))
        .map(el => (el.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(t => {
          if (!t || t.length < 4 || t.length > 110) return false;
          if (/Live Cricket Match Center|International Cricket|Match Status|Refresh Live Score/i.test(t)) return false;
          return /\d+\/\d+|require|won by|starts at|target|live/i.test(t);
        });
      if (candidates.length > 0) {
        return Array.from(new Set(candidates)).slice(0, 3).join(' • ');
      }
    }

    return nativeText || 'Syncing live cricket scores...';
  }

  function setupUnifiedSpotlightRow() {
    if (document.getElementById('tc-spotlight-bar')) return;

    const fxEl = findPillElement(/USD\/INR/i, /USGS Quakes|Live Cricket|Flights|ISS Cord|LIVE EXCHANGE/i);
    const quakesEl = findPillElement(/USGS Quakes/i, /USD\/INR|Live Cricket|Flights|ISS Cord/i);
    const anchor = fxEl || quakesEl;
    if (!anchor) return;

    let row = anchor.parentElement;
    while (row && row !== document.body) {
      const txt = row.textContent || '';
      if (/FLASH|Headlines|WORLD HIGHLIGHTS/i.test(txt)) {
        row = null;
        break;
      }
      if (/USD\/INR/i.test(txt) && (/ISS Cord/i.test(txt) || /Live Cricket/i.test(txt))) {
        break;
      }
      row = row.parentElement;
    }
    if (!row) return;

    const cricketEl = findPillElement(/Live Cricket/i, /USD\/INR|USGS Quakes|Flights|ISS Cord|Match Center/i, row);
    const cricketClickEl = row.querySelector('[onclick*="cricket" i]') || cricketEl;
    const cricketRefreshEl = row.querySelector('button[onclick*="Cricket" i] i.fa-rotate, button[onclick*="cricket" i] i.fa-rotate, button i.fa-rotate, button i.fa-arrows-rotate')?.closest('button') || null;
    const flightsEl = findPillElement(/Flights\s*:/i, /USD\/INR|USGS Quakes|Live Cricket|ISS Cord/i, row);
    const issEl = findPillElement(/ISS Cord/i, /USD\/INR|USGS Quakes|Live Cricket|Flights/i, row);

    nativeRefs = {
      fx: fxEl,
      quakes: quakesEl,
      cricket: cricketEl,
      cricketClick: cricketClickEl,
      cricketRefresh: cricketRefreshEl,
      flights: flightsEl,
      iss: issEl
    };

    Array.from(row.children).forEach(child => {
      child.classList.add('tc-native-hidden');
    });

    if (typeof MutationObserver !== 'undefined') {
      const rowObs = new MutationObserver((mutations) => {
        const touchedNative = mutations.some(m => {
          const t = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
          return t && !t.closest('#tc-spotlight-bar');
        });
        if (touchedNative && !document.hidden) renderSpotlightSlide(false);
      });
      rowObs.observe(row, { childList: true, characterData: true, subtree: true });
    }

    const outerWrap = row.parentElement;
    const hasSafeOuter = outerWrap && outerWrap !== document.body && !/FLASH|Headlines|WORLD HIGHLIGHTS/i.test(outerWrap.textContent || '');
    if (hasSafeOuter) {
      outerWrap.style.setProperty('max-width', '100%', 'important');
      outerWrap.style.setProperty('width', '100%', 'important');
      outerWrap.style.setProperty('margin-left', '0', 'important');
      outerWrap.style.setProperty('margin-right', '0', 'important');
      outerWrap.style.setProperty('padding-left', '10px', 'important');
      outerWrap.style.setProperty('padding-right', '10px', 'important');
      outerWrap.style.setProperty('padding-top', '4px', 'important');
      outerWrap.style.setProperty('padding-bottom', '4px', 'important');
      outerWrap.style.setProperty('min-height', '0', 'important');
      outerWrap.style.setProperty('height', 'auto', 'important');
    }

    row.style.position = 'relative';
    row.style.setProperty('max-width', '100%', 'important');
    row.style.setProperty('width', '100%', 'important');
    row.style.setProperty('min-height', '0', 'important');
    row.style.setProperty('height', 'auto', 'important');
    row.style.setProperty('margin-left', '0', 'important');
    row.style.setProperty('margin-right', '0', 'important');
    row.style.setProperty('padding-left', hasSafeOuter ? '0' : '10px', 'important');
    row.style.setProperty('padding-right', hasSafeOuter ? '0' : '10px', 'important');
    row.style.setProperty('padding-top', hasSafeOuter ? '0' : '4px', 'important');
    row.style.setProperty('padding-bottom', hasSafeOuter ? '0' : '4px', 'important');

    row.insertAdjacentHTML('beforeend', `
      <div id="tc-spotlight-bar" class="tc-spot-bar" onclick="onSpotlightMainClick(event)">
        <span id="tc-spot-badge" class="tc-spot-badge bg-emerald-500/15 text-emerald-500 border-emerald-500/35 tc-badge-glow-fx">
          <i class="fa-solid fa-coins"></i><span>FX</span>
        </span>
        <div id="tc-spot-text-wrap" class="tc-spot-text-wrap">
          <span id="tc-spot-text" class="tc-spot-text">Loading live market rates...</span>
        </div>
      </div>
    `);

    const bar = document.getElementById('tc-spotlight-bar');
    if (bar) {
      bar.addEventListener('mouseenter', () => { spotHoverPaused = true; });
      bar.addEventListener('mouseleave', () => { spotHoverPaused = false; });
    }

    renderSpotlightSlide(false);

    setTimeout(() => {
      if (!cricketAutoRefreshedOnce && nativeRefs.cricketRefresh && /syncing|loading/i.test(readLiveCricketSummary())) {
        cricketAutoRefreshedOnce = true;
        try { nativeRefs.cricketRefresh.click(); } catch {}
      }
    }, 2500);

    clearInterval(spotTimer);
    spotTimer = setInterval(() => {
      const modalOpen = !document.getElementById('tc-ticker-modal')?.classList.contains('hidden');
      if (spotHoverPaused || modalOpen || document.hidden) return;
      const slides = getSpotlightSlidesSequence();
      spotIdx = (spotIdx + 1) % slides.length;
      renderSpotlightSlide(true);
    }, 5500);

    setInterval(() => {
      if (!document.hidden && !spotHoverPaused) renderSpotlightSlide(false);
    }, 2200);
  }

  function buildSpotlightPayload(slide) {
    const topic = slide.kind;

    if (topic === 'greeting' || topic === 'notice') {
      return slide;
    }

    if (topic === 'fx') {
      const nativeFx = (nativeRefs.fx?.textContent || '').replace(/\s+/g, ' ').trim();
      let text = nativeFx || 'USD/INR: Syncing...';
      if (fxCache && fxCache.INR) {
        const inrPerUsd = fxCache.INR;
        const usd = inrPerUsd.toFixed(2);
        const eur = (inrPerUsd / (fxCache.EUR || 0.92)).toFixed(2);
        const aed = (inrPerUsd / (fxCache.AED || 3.6725)).toFixed(2);
        const sar = (inrPerUsd / (fxCache.SAR || 3.75)).toFixed(2);
        const gbp = (inrPerUsd / (fxCache.GBP || 0.79)).toFixed(2);
        text = `USD ₹${usd}  •  EUR ₹${eur}  •  AED ₹${aed}  •  SAR ₹${sar}  •  GBP ₹${gbp}`;
      }
      return {
        kind: 'fx',
        badgeHtml: '<i class="fa-solid fa-coins"></i><span>FX</span>',
        badgeCls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35 tc-badge-glow-fx',
        shine: false,
        text
      };
    }

    if (topic === 'quakes') {
      let text = (nativeRefs.quakes?.textContent || '').replace(/\s+/g, ' ').trim() || 'Quakes: Syncing...';
      if (Array.isArray(quakesCache)) {
        if (quakesCache.length > 0) {
          const indiaQuakes = quakesCache.filter(f => f.properties?.isIndia || isIndiaRegion(f.geometry?.coordinates?.[1], f.geometry?.coordinates?.[0]));
          let maxQ = quakesCache[0];
          quakesCache.forEach(f => {
            if ((f.properties?.mag || 0) > (maxQ.properties?.mag || 0)) maxQ = f;
          });
          const m = Number(maxQ.properties?.mag || 0).toFixed(1);
          const place = String(maxQ.properties?.place || 'Global').split(' of ').pop();
          const indiaNote = indiaQuakes.length > 0
            ? `India: ${indiaQuakes.length} (Latest M${Number(indiaQuakes[0].properties?.mag || 0).toFixed(1)} ${String(indiaQuakes[0].properties?.place || '').split('(')[0].trim()})`
            : 'India: 0';
          text = `${indiaNote}  •  Global M4.5+: ${quakesCache.filter(f => (f.properties?.mag || 0) >= 4.5).length}  •  Max: M${m} ${place}`;
        } else {
          text = '0 Quakes recorded in last 24h';
        }
      }
      return {
        kind: 'quakes',
        badgeHtml: '<i class="fa-solid fa-wave-square"></i><span>Quakes</span>',
        badgeCls: 'bg-red-500/15 text-red-500 border-red-500/35 tc-badge-glow-quakes',
        shine: false,
        text
      };
    }

    if (topic === 'cricket') {
      return {
        kind: 'cricket',
        badgeHtml: '<i class="fa-solid fa-baseball-bat-ball"></i><span>Sports</span>',
        badgeCls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35 tc-badge-glow-cricket',
        shine: false,
        text: readLiveCricketSummary()
      };
    }

    const fl = (nativeRefs.flights?.textContent || '')
      .replace(/^[\s\S]*?Flights\s*:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Syncing';
    let issPart = (nativeRefs.iss?.textContent || '')
      .replace(/^[\s\S]*?ISS Cord\s*:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (issCache) {
      const distStr = userLocation
        ? ` • ${haversineKm(userLocation.lat, userLocation.lon, issCache.latitude, issCache.longitude).toLocaleString()} km away`
        : '';
      issPart = `ISS Alt ${Math.round(issCache.altitude)} km • ${Math.round(issCache.velocity).toLocaleString()} km/h (${issCache.latitude.toFixed(1)}°, ${issCache.longitude.toFixed(1)}°)${distStr}`;
    } else if (issPart) {
      issPart = `ISS: ${issPart}`;
    } else {
      issPart = 'ISS: Syncing...';
    }
    return {
      kind: 'sky',
      badgeHtml: '<i class="fa-solid fa-satellite"></i><span>Sky &amp; ISS</span>',
      badgeCls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/35 tc-badge-glow-sky',
      shine: false,
      text: `Flights: ${fl}  •  ${issPart}`
    };
  }

  function updateOverflowMarquee(textEl, wrapEl) {
    if (!textEl || !wrapEl) return;
    textEl.classList.remove('tc-is-marquee');
    textEl.style.removeProperty('--tc-scroll-dist');
    requestAnimationFrame(() => {
      const overflow = textEl.scrollWidth - wrapEl.clientWidth;
      if (overflow > 6) {
        textEl.style.setProperty('--tc-scroll-dist', `-${overflow + 10}px`);
        textEl.classList.add('tc-is-marquee');
      }
    });
  }

  function renderSpotlightSlide(animate) {
    const slides = getSpotlightSlidesSequence();
    if (spotIdx >= slides.length) spotIdx = 0;
    const activeSlide = slides[spotIdx] || { kind: 'fx' };

    const badgeEl = document.getElementById('tc-spot-badge');
    const textEl = document.getElementById('tc-spot-text');
    const wrapEl = document.getElementById('tc-spot-text-wrap');
    const barEl = document.getElementById('tc-spotlight-bar');
    if (!badgeEl || !textEl || !wrapEl || !barEl) return;

    const payload = buildSpotlightPayload(activeSlide);
    badgeEl.className = `tc-spot-badge ${payload.badgeCls}`;
    badgeEl.innerHTML = payload.badgeHtml;
    textEl.textContent = payload.text;
    textEl.title = payload.text;
    textEl.classList.toggle('tc-silver-shine', Boolean(payload.shine));

    updateOverflowMarquee(textEl, wrapEl);

    if (animate) {
      barEl.classList.remove('tc-spot-anim');
      void barEl.offsetWidth;
      barEl.classList.add('tc-spot-anim');
    }
  }

  window.refreshSpotlightCricket = function (e) {
    if (e) e.stopPropagation();
    if (nativeRefs.cricketRefresh) {
      nativeRefs.cricketRefresh.click();
      setTimeout(() => renderSpotlightSlide(false), 900);
    }
  };

  window.onSpotlightMainClick = function () {
    const slides = getSpotlightSlidesSequence();
    const activeSlide = slides[spotIdx] || { kind: 'fx' };
    const topic = activeSlide.kind;

    if (topic === 'greeting' || topic === 'notice') {
      if (activeSlide.actionUrl) {
        if (/^tel:|^mailto:/i.test(activeSlide.actionUrl)) {
          window.location.href = activeSlide.actionUrl;
        } else {
          window.open(activeSlide.actionUrl, '_blank', 'noopener');
        }
      } else {
        window.openTickerModal('hub');
      }
      return;
    }

    if (topic === 'fx') window.openTickerModal('fx');
    else if (topic === 'quakes') window.openTickerModal('quakes');
    else if (topic === 'sky') {
      window.openTickerModal('sky');
    } else if (topic === 'cricket') {
      const target = nativeRefs.cricketClick || nativeRefs.cricket;
      if (target) target.click();
      fixLegacyCricketModalCloseBtn();
      setTimeout(fixLegacyCricketModalCloseBtn, 50);
      setTimeout(fixLegacyCricketModalCloseBtn, 200);
      setTimeout(() => {
        fixLegacyCricketModalCloseBtn();
        renderSpotlightSlide(false);
        const legacyVisible = Array.from(document.querySelectorAll('h2, h3, h4, div, span')).some(el => {
          if (el.closest('#tc-ticker-modal, #tc-spotlight-bar')) return false;
          if ((el.textContent || '').trim() !== 'Live Cricket Match Center') return false;
          const modalWrap = el.closest('.fixed');
          return modalWrap && !modalWrap.classList.contains('hidden');
        });
        if (!legacyVisible) window.openTickerModal('cricket');
      }, 260);
    }
  };

  function getActiveAnnouncements() {
    const list = [];
    TC_ANNOUNCEMENTS.forEach((item, idx) => {
      if (item && item.active) list.push({ ...item, _idx: idx });
    });
    return list;
  }

  let quakesLoadedFromApi = false;

  async function fetchQuakes() {
    if (Array.isArray(window._tcSharedQuakes) && window._tcSharedQuakes.length > 0) {
      quakesCache = window._tcSharedQuakes;
      quakesLoadedFromApi = true;
      if (activeModalKind === 'quakes') renderTickerModalBody();
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/quakes?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.features)) {
          quakesCache = data.features;
          quakesLoadedFromApi = true;
          if (activeModalKind === 'quakes') renderTickerModalBody();
          return;
        }
      }
    } catch {}

    try {
      const isoStart = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 19);
      const [uRes, eRes] = await Promise.allSettled([
        fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson'),
        fetch(`https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minlat=6&maxlat=37.5&minlon=68&maxlon=98&starttime=${encodeURIComponent(isoStart)}&limit=40`)
      ]);
      const items = [];
      if (uRes.status === 'fulfilled' && uRes.value.ok) {
        const uData = await uRes.value.json();
        (uData.features || []).forEach(f => {
          const [lon, lat] = f.geometry?.coordinates || [0, 0];
          const mag = Number(f.properties?.mag || 0);
          const inIndia = isIndiaRegion(lat, lon);
          if (inIndia || mag >= 4.5) {
            f.properties.isIndia = inIndia;
            f.properties.source = 'USGS';
            items.push(f);
          }
        });
      }
      if (eRes.status === 'fulfilled' && eRes.value.ok) {
        const eData = await eRes.value.json();
        (eData.features || []).forEach(f => {
          const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 10];
          const ts = Date.parse(f.properties?.time || '');
          if (!isIndiaRegion(lat, lon) || !Number.isFinite(ts)) return;
          const dup = items.some(k => Math.abs(ts - k.properties.time) < 120000 && haversineKm(lat, lon, k.geometry.coordinates[1], k.geometry.coordinates[0]) < 45);
          if (!dup) {
            items.push({
              type: 'Feature',
              properties: { mag: Number(f.properties?.mag || 0), place: f.properties?.flynn_region || 'India Region', time: ts, source: 'EMSC', isIndia: true },
              geometry: { type: 'Point', coordinates: [lon, lat, Math.abs(Number(depth) || 10)] }
            });
          }
        });
      }
      items.sort((a, b) => (b.properties?.time || 0) - (a.properties?.time || 0));
      quakesCache = items;
      if (activeModalKind === 'quakes') renderTickerModalBody();
    } catch {}
  }

  async function fetchFxRates() {
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      if (res.ok) {
        const data = await res.json();
        if (data && data.rates && data.rates.INR) {
          fxCache = data.rates;
          if (activeModalKind === 'fx') renderTickerModalBody();
        }
      }
    } catch {}
  }

  function parseRssNewest(xmlText, categoryLabel, scopeName) {
    try {
      const doc = new DOMParser().parseFromString(String(xmlText || ''), 'text/xml');
      return Array.from(doc.querySelectorAll('item')).slice(0, 6).map(it => {
        const title = it.querySelector('title')?.textContent?.trim() || '';
        const pub = it.querySelector('pubDate')?.textContent?.trim() || '';
        const link = it.querySelector('link')?.textContent?.trim() || '';
        const src = it.querySelector('source')?.textContent?.trim() || categoryLabel;
        const rawDesc = it.querySelector('description')?.textContent || '';
        const imgMatch = rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i);
        const enc = it.querySelector('enclosure')?.getAttribute('url') || it.querySelector('content')?.getAttribute('url') || '';
        const summary = stripHtml(rawDesc).slice(0, 500);
        const timeMs = Date.parse(pub) || 0;
        return {
          id: '',
          title,
          summary,
          image: enc || (imgMatch ? imgMatch[1] : ''),
          publisher: src,
          category: categoryLabel,
          tab: 'news',
          scope: scopeName,
          timeMs,
          link
        };
      }).filter(x => x.title);
    } catch {
      return [];
    }
  }

  async function fetchHubPulse() {
    try {
      const t = Date.now();
      const [jRes, locRes, natRes, wldRes, govRes, wantRes, qkRes] = await Promise.allSettled([
        fetch(`./manual-jobs.json?t=${t}`, { cache: 'no-store' }),
        fetch(`${API_BASE}/api/news?scope=local&_ts=${t}`, { cache: 'no-store' }),
        fetch(`${API_BASE}/api/news?scope=national&_ts=${t}`, { cache: 'no-store' }),
        fetch(`${API_BASE}/api/news?scope=world&_ts=${t}`, { cache: 'no-store' }),
        fetch(`${API_BASE}/api/gov?source=pib&_ts=${t}`, { cache: 'no-store' }),
        fetch(`./wanted-data.json?t=${t}`, { cache: 'no-store' }),
        fetch(`${API_BASE}/api/news?scope=quick&category=all&page=1&_ts=${t}`, { cache: 'no-store' })
      ]);

      const jobsRaw = (jRes.status === 'fulfilled' && jRes.value.ok) ? await jRes.value.json() : [];
      const jobsArr = Array.isArray(jobsRaw) ? jobsRaw : (Array.isArray(jobsRaw?.jobs) ? jobsRaw.jobs : []);
      const activeJobs = jobsArr.filter(j => !j?.status || String(j.status).toLowerCase() === 'active');

      const candidates = [...liveJustInQueue];

      if (locRes.status === 'fulfilled' && locRes.value.ok) {
        candidates.push(...parseRssNewest(await locRes.value.text(), 'Telangana', 'local'));
      }
      if (natRes.status === 'fulfilled' && natRes.value.ok) {
        candidates.push(...parseRssNewest(await natRes.value.text(), 'India', 'national'));
      }
      if (wldRes.status === 'fulfilled' && wldRes.value.ok) {
        candidates.push(...parseRssNewest(await wldRes.value.text(), 'World', 'world'));
      }

      if (govRes.status === 'fulfilled' && govRes.value.ok) {
        try {
          const gd = await govRes.value.json();
          const pibItems = gd?.sources?.pib?.items || [];
          pibItems.slice(0, 3).forEach(p => {
            if (!p?.title) return;
            candidates.push({
              id: '',
              title: p.title,
              summary: stripHtml(p.summary || p.description || `Official release from ${p.department || 'PIB India'}.`),
              image: '',
              publisher: p.department || 'PIB India',
              category: 'Press Release',
              tab: 'press',
              scope: '',
              timeMs: Date.parse(p.publishedAt || p.dateText || '') || 0,
              link: p.link || ''
            });
          });
        } catch {}
      }

      if (wantRes.status === 'fulfilled' && wantRes.value.ok) {
        try {
          const wd = await wantRes.value.json();
          const wItems = Array.isArray(wd?.items) ? wd.items : [];
          wItems.slice(0, 3).forEach(w => {
            if (!w?.name) return;
            candidates.push({
              id: w.id || '',
              title: `${w.name} — ${w.noticeType || 'Official Alert'}`,
              summary: stripHtml(w.charges || w.description || ''),
              image: w.photo || '',
              publisher: w.department || w.agency || 'Most Wanted',
              category: 'Most Wanted',
              tab: 'wanted',
              scope: '',
              timeMs: Date.parse(w.updatedAt || w.publishedAt || '') || 0,
              link: w.sourceUrl || ''
            });
          });
        } catch {}
      }

      if (qkRes.status === 'fulfilled' && qkRes.value.ok) {
        try {
          const qData = await qkRes.value.json();
          const qItems = Array.isArray(qData?.items) ? qData.items : [];
          qItems.slice(0, 3).forEach(x => {
            if (!x?.title) return;
            candidates.push({
              id: '',
              title: x.title,
              summary: stripHtml(x.summary || x.description || ''),
              image: x.image || x.thumbnail || '',
              publisher: x.publisher || 'Quick News',
              category: 'Quick News',
              tab: 'shorts',
              scope: '',
              timeMs: Date.parse(x.publishedAt || x.pubDate || '') || 0,
              link: x.link || ''
            });
          });
        } catch {}
      }

      const uniq = [];
      const seenTitles = new Set();
      candidates
        .sort((a, b) => (b.timeMs || 0) - (a.timeMs || 0))
        .forEach((it) => {
          const k = normKey(it.title);
          if (k && !seenTitles.has(k)) {
            seenTitles.add(k);
            uniq.push(it);
          }
        });

      const justIn = uniq.slice(0, 3);
      hubCache = { activeJobs, justIn };
      if (activeModalKind === 'hub') {
        markAllHubItemsSeen();
        if (!selectedJustInStory) renderTickerModalBody();
      } else {
        updateHubUnreadBadge();
      }
    } catch {}
  }

  async function fetchIss() {
    try {
      const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
      if (res.ok) {
        issCache = await res.json();
        if (activeModalKind === 'sky') renderTickerModalBody();
      }
    } catch {}
  }

  function isIndiaRegion(lat, lon) {
    return lat >= 6 && lat <= 37 && lon >= 65 && lon <= 99;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function timeAgo(ms) {
    const parsed = typeof ms === 'number' ? ms : Date.parse(ms);
    if (!Number.isFinite(parsed) || parsed <= 0) return 'Live';
    const mins = Math.max(1, Math.round((Date.now() - parsed) / 60000));
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m ago`;
  }

  function renderTickerModalBody() {
    const titleEl = document.getElementById('tc-ticker-modal-title');
    const subEl = document.getElementById('tc-ticker-modal-sub');
    const iconEl = document.getElementById('tc-ticker-modal-icon');
    const body = document.getElementById('tc-ticker-modal-body');
    if (!body) return;

    if (activeModalKind === 'quakes') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center text-sm font-bold border border-red-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-wave-square"></i>';
      titleEl.textContent = 'India (All) & Global M4.5+ Quakes';
      subEl.textContent = 'NCS India + EMSC + USGS (24h Live Feed)';

      if (!quakesCache) {
        body.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Loading India &amp; Global quake feed...</div>`;
        return;
      }

      const indiaAll = quakesCache.filter(f => f.properties?.isIndia || isIndiaRegion(f.geometry?.coordinates?.[1], f.geometry?.coordinates?.[0]));
      const list = quakesCache.filter(f => {
        const mag = f.properties?.mag || 0;
        const inIndia = f.properties?.isIndia || isIndiaRegion(f.geometry?.coordinates?.[1], f.geometry?.coordinates?.[0]);
        if (activeQuakeFilter === 'india') return inIndia;
        if (activeQuakeFilter === 'major') return mag >= 4.5;
        return true;
      });

      body.innerHTML = `
        <div class="flex items-center gap-1.5 mb-3 flex-wrap">
          <button type="button" onclick="setQuakeFilter('all')" class="choice-pill ${activeQuakeFilter === 'all' ? 'selected-red' : ''}">All (${quakesCache.length})</button>
          <button type="button" onclick="setQuakeFilter('india')" class="choice-pill ${activeQuakeFilter === 'india' ? 'selected-red' : ''}">India All (${indiaAll.length})</button>
          <button type="button" onclick="setQuakeFilter('major')" class="choice-pill ${activeQuakeFilter === 'major' ? 'selected-red' : ''}">M4.5+ Strong</button>
        </div>
        <div class="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
          ${list.length > 0 ? list.map(f => {
            const mag = Number(f.properties?.mag || 0).toFixed(1);
            const place = String(f.properties?.place || 'Unknown region');
            const src = f.properties?.source || 'USGS';
            const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 0];
            const magCls = mag >= 5.0 ? 'bg-red-600 text-white' : (mag >= 3.5 ? 'bg-amber-500 text-white' : 'bg-emerald-500/15 text-emerald-600');
            return `
              <div class="p-2.5 rounded-2xl border flex items-center justify-between gap-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="px-2 py-1 rounded-lg text-xs font-black flex-shrink-0 ${magCls}">M${esc(mag)}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">${esc(place)}</div>
                    <div class="text-[10.5px]" style="color: var(--text-sub);">${esc(src)} • ${timeAgo(f.properties?.time)} • Depth: ${Math.round(depth)} km</div>
                  </div>
                </div>
                <button type="button" onclick="openQuakeOnRadarLeaflet(${lat}, ${lon}, '${esc(mag)}', '${esc(place)}')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold flex-shrink-0">Radar Map ↗</button>
              </div>
            `;
          }).join('') : `<div class="p-4 text-center text-xs" style="color: var(--text-sub);">No earthquakes recorded in this filter in the last 24h.</div>`}
        </div>
      `;
      return;
    }

    if (activeModalKind === 'fx') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-sm font-bold border border-emerald-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-coins"></i>';
      titleEl.textContent = 'Live Currency Converter';
      subEl.textContent = fxCache ? 'Live API Rates • USD, EUR, AED, SAR, GBP, SGD → INR' : 'Offline Fallback Rates';

      const rates = fxCache || { USD: 1, INR: 92.59, EUR: 0.936, AED: 3.6725, SAR: 3.75, GBP: 0.782, SGD: 1.35 };
      const currencies = ['USD', 'INR', 'AED', 'SAR', 'EUR', 'GBP', 'SGD'];
      const baseUsd = fxAmount / (rates[fxFrom] || 1);

      body.innerHTML = `
        <div class="grid grid-cols-3 gap-2 mb-3">
          <input type="number" min="0" step="any" id="tc-fx-amt" value="${esc(fxAmount)}" oninput="updateFxAmount(this.value)" class="col-span-2 px-3 py-2 rounded-xl border text-sm font-extrabold focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
          <select id="tc-fx-cur" onchange="updateFxFrom(this.value)" class="px-2.5 py-2 rounded-xl border text-xs font-extrabold focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
            ${currencies.map(c => `<option value="${c}" ${c === fxFrom ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          ${currencies.filter(c => c !== fxFrom).map(c => {
            const val = (baseUsd * (rates[c] || 1)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
            return `
              <div class="p-3 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                <div class="text-[10.5px] font-bold" style="color: var(--text-sub);">${c}</div>
                <div class="text-sm font-black mt-0.5 ${c === 'INR' ? 'text-emerald-600' : ''}" style="${c !== 'INR' ? 'color: var(--text-main);' : ''}">${c === 'INR' ? '₹' : ''}${esc(val)}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      return;
    }

    if (activeModalKind === 'cricket') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-sm font-bold border border-emerald-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-baseball-bat-ball"></i>';
      titleEl.textContent = 'Live Cricket Match Center';
      subEl.textContent = 'Auto-Synced from T&C Cricket Feed';

      const summary = readLiveCricketSummary();
      const parts = summary.split('•').map(s => s.trim()).filter(Boolean);
      body.innerHTML = `
        <div class="p-4 rounded-2xl border mb-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-[10.5px] font-extrabold uppercase text-emerald-600 mb-1.5">Live Match Status</div>
          <div class="text-sm font-black leading-snug" style="color: var(--text-main);">${esc(parts[0] || summary)}</div>
          ${parts[1] ? `<div class="text-xs font-bold text-blue-500 mt-1.5">${esc(parts[1])}</div>` : ''}
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="refreshSpotlightCricket(event); setTimeout(()=>renderTickerModalBody(),900);" class="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"><i class="fa-solid fa-rotate mr-1"></i>Refresh Score</button>
          <a href="https://www.icc-cricket.com/fixtures-and-results" target="_blank" rel="noopener" class="py-2 rounded-xl border text-center text-xs font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">ICC Fixtures ↗</a>
        </div>
      `;
      return;
    }

    if (activeModalKind === 'hub') {
      if (selectedJustInStory) {
        const s = selectedJustInStory;
        iconEl.className = 'w-8 h-8 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center text-sm font-bold border border-red-500/25';
        iconEl.innerHTML = '<i class="fa-solid fa-bolt"></i>';
        titleEl.textContent = `${s.category || 'Just In'} • ${s.publisher || 'T&C News'}`;
        subEl.textContent = timeAgo(s.timeMs);

        body.innerHTML = `
          <div class="space-y-3 text-xs">
            <button type="button" onclick="backToHubOverview()" class="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-500 hover:underline">
              <i class="fa-solid fa-arrow-left text-[10px]"></i> Back to Just In
            </button>
            ${s.image ? `<img src="${esc(s.image)}" alt="" onerror="this.style.display='none'" class="w-full max-h-56 object-cover rounded-2xl border" style="border-color: var(--border-color);">` : ''}
            <h4 class="text-sm sm:text-base font-extrabold leading-snug" style="color: var(--text-main);">${esc(s.title)}</h4>
            <div class="p-3.5 rounded-2xl border leading-relaxed text-xs" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
              ${esc(s.summary || 'Open the section below to view the complete live feed.')}
            </div>
            <div class="flex items-center justify-between gap-2 pt-1">
              <button type="button" onclick="closeTickerModal()" class="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm">
                <i class="fa-solid fa-newspaper"></i> View ${esc(s.category || 'Headlines')} Section
              </button>
            </div>
          </div>
        `;
        return;
      }

      if (showingAdPromoInfo) {
        iconEl.className = 'w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center text-sm font-bold border border-indigo-500/25';
        iconEl.innerHTML = '<i class="fa-solid fa-rectangle-ad"></i>';
        titleEl.textContent = 'Advertise on T&C News Hub';
        subEl.textContent = 'Commercial Ads, Business Note, Jobs & E-Paper Sponsors';

        const mailSub = encodeURIComponent('Advertise on T&C News Hub');
        const mailBody = encodeURIComponent('Hi T&C NEWS HUB,\n\nI want to post an ad on your site.\n\nBusiness Name:\nPlacement (Sidebar / Headlines / E-Paper / Jobs):\nDuration:\n');

        body.innerHTML = `
          <div class="space-y-3 text-xs">
            <button type="button" onclick="backToHubOverview()" class="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-500 hover:underline">
              <i class="fa-solid fa-arrow-left text-[10px]"></i> Back to All Updates
            </button>
            <div class="px-3 py-2 rounded-xl border border-indigo-500/35 bg-indigo-500/10 text-indigo-500 font-extrabold text-xs">
              <i class="fa-solid fa-rectangle-ad mr-1.5"></i> ${esc(TC_AD_PROMO.title)}
            </div>
            <p class="leading-relaxed" style="color: var(--text-main);">
              Reach your new customers from T&amp;C NEWS HUB.
            </p>
            <div class="p-3 rounded-2xl border space-y-1.5 text-[11px]" style="background-color: var(--bg-sub); border-color: var(--border-color);">
              <div class="font-extrabold mb-1" style="color: var(--text-main);">Available Ad Spaces:</div>
              <div>• <b>Spotlight Banner &amp; Sidebar Partner Card</b></div>
              <div>• <b>Headlines &amp; Most Wanted</b> (Image or Video)</div>
              <div>• <b>T&amp;C News E-Paper Sponsor</b> (Web + PDF)</div>
              <div>• <b>Quick News &amp; Find Jobs</b> Featured Placements</div>
            </div>
            <div class="flex flex-col sm:flex-row gap-2">
  <a href="${esc(TC_AD_PROMO.whatsappUrl)}" target="_blank" rel="noopener" class="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm">
    <i class="fa-brands fa-whatsapp text-sm"></i> WhatsApp Us
  </a>
  <a href="mailto:${esc(TC_AD_PROMO.email)}?subject=${mailSub}&body=${mailBody}" class="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm">
    <i class="fa-solid fa-envelope"></i> Mail Us
  </a>
  <a href="https://tastyandcomfort.github.io/news/ads/advertise.html" target="_blank" rel="noopener" class="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm">
    <i class="fa-solid fa-eye"></i> Preview Your Ad
  </a>
</div>
          </div>
        `;
        return;
      }

      const activeAnn = getActiveAnnouncements();

      if (selectedAnnouncementIdx !== null) {
        const ann = TC_ANNOUNCEMENTS[selectedAnnouncementIdx];
        if (ann && ann.active) {
          const isAmber = ann.tone === 'amber';
          const isRed = ann.tone === 'red';
          const badgeCls = isAmber
            ? 'bg-amber-500/15 text-amber-600 border-amber-500/35'
            : (isRed ? 'bg-red-500/15 text-red-500 border-red-500/35' : 'bg-blue-500/15 text-blue-500 border-blue-500/35');

          iconEl.className = `w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold border ${badgeCls}`;
          iconEl.innerHTML = `<i class="fa-solid ${isAmber ? 'fa-clock-rotate-left' : (isRed ? 'fa-circle-exclamation' : 'fa-bullhorn')}"></i>`;
          titleEl.textContent = ann.tag || 'Announcement';
          subEl.textContent = ann.date ? `From T&C News Hub • ${ann.date}` : 'From T&C News Hub';

          body.innerHTML = `
            <div class="space-y-3 text-xs">
              <button type="button" onclick="backToHubOverview()" class="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-500 hover:underline">
                <i class="fa-solid fa-arrow-left text-[10px]"></i> Back to All Updates
              </button>
              <div class="px-3 py-2 rounded-xl border font-extrabold text-xs ${badgeCls}">${esc(ann.title)}</div>
              <p class="leading-relaxed text-xs" style="color: var(--text-main);">${esc(ann.text)}</p>
              ${Array.isArray(ann.details) && ann.details.length > 0 ? `
                <div class="p-3 rounded-2xl border space-y-1.5 font-mono text-[11px]" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                  ${ann.details.map(d => `
                    <div class="flex items-center justify-between gap-2">
                      <span style="color: var(--text-sub);">${esc(d.label)}:</span>
                      <b style="color: var(--text-main);">${esc(d.value)}</b>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
              ${ann.note ? `<p class="text-[11px] italic leading-relaxed" style="color: var(--text-sub);">${esc(ann.note)}</p>` : ''}
              ${ann.buttonText ? `
                <button type="button" onclick="onAnnouncementButtonClick(this)" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm">
                  <i class="fa-solid fa-circle-check"></i> ${esc(ann.buttonText)}
                </button>
              ` : ''}
            </div>
          `;
          return;
        }
        selectedAnnouncementIdx = null;
      }

      iconEl.className = 'w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-sm font-bold border border-blue-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-bolt"></i>';
      titleEl.textContent = 'Today on T&C News Hub';
      subEl.textContent = 'Just In • T&C Updates • Posted Jobs • Advertise';

      if (!hubCache) {
        body.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Loading latest stories...</div>`;
        return;
      }

      const displayUpdates = activeAnn.length > 0
        ? activeAnn.map(a => ({ idx: a._idx, title: a.title, preview: a.text, date: a.date || '', tone: a.tone || 'blue', clickable: true }))
        : [{ idx: null, title: 'T&C Hub Live', preview: 'Live News, Radar, Jobs & Offline SOS active.', date: '', tone: 'blue', clickable: false }];

      body.innerHTML = `
        <div class="space-y-3 text-xs">
          <!-- 1ST SECTION: JUST IN (Latest Across All Sections) -->
          <div class="p-3 rounded-2xl border border-red-500/30 bg-red-500/5">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10.5px] font-extrabold text-red-500 uppercase flex items-center gap-1.5"><i class="fa-solid fa-bolt"></i> Just In (Latest ${hubCache.justIn.length})</span>
              <button type="button" onclick="jumpToTabByName('headlines')" class="text-[10.5px] font-bold text-red-500 hover:underline">Headlines ↗</button>
            </div>
            <div class="space-y-1.5">
              ${hubCache.justIn.map((story, idx) => `
                <button type="button" onclick="jumpToJustInStory(${idx})" class="w-full text-left p-2 rounded-xl border hover:border-red-500/50 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-card); border-color: var(--border-color);">
                  <div class="min-w-0">
                    <div class="font-extrabold line-clamp-1" style="color: var(--text-main);">${esc(story.title)}</div>
                    <div class="text-[10px] mt-0.5 truncate" style="color: var(--text-sub);"><span class="font-bold text-red-500">${esc(story.category || 'Live')}</span> • ${esc(story.publisher || 'T&C News')} • ${timeAgo(story.timeMs)}</div>
                  </div>
                  <i class="fa-solid fa-chevron-right text-[10px] text-red-500 flex-shrink-0"></i>
                </button>
              `).join('') || `<div class="text-[11px]" style="color: var(--text-sub);">Syncing latest stories...</div>`}
            </div>
          </div>

          <!-- 2ND SECTION: T&C UPDATES -->
          <div class="p-3 rounded-2xl border border-blue-500/30 bg-blue-500/5">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10.5px] font-extrabold text-blue-500 uppercase flex items-center gap-1.5"><i class="fa-solid fa-bullhorn"></i> T&amp;C Updates (${activeAnn.length || 1})</span>
            </div>
            <div class="space-y-1.5">
              ${displayUpdates.map(u => {
                const arrowColor = u.tone === 'amber' ? 'text-amber-500' : (u.tone === 'red' ? 'text-red-500' : 'text-blue-500');
                return u.clickable ? `
                  <button type="button" onclick="openHubAnnouncement(${u.idx})" class="w-full text-left p-2 rounded-xl border hover:border-blue-500/50 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-card); border-color: var(--border-color);">
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <span class="font-extrabold truncate" style="color: var(--text-main);">${esc(u.title)}</span>
                        ${u.date ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-500/15 text-blue-500 flex-shrink-0">${esc(u.date)}</span>` : ''}
                      </div>
                      <div class="text-[10.5px] mt-0.5 line-clamp-1" style="color: var(--text-sub);">${esc(u.preview)}</div>
                    </div>
                    <i class="fa-solid fa-chevron-right text-[10px] ${arrowColor} flex-shrink-0"></i>
                  </button>
                ` : `
                  <div class="p-2 rounded-xl border" style="background-color: var(--bg-card); border-color: var(--border-color);">
                    <div class="font-extrabold" style="color: var(--text-main);">${esc(u.title)}</div>
                    <div class="text-[10.5px] mt-0.5" style="color: var(--text-sub);">${esc(u.preview)}</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- 3RD SECTION: POSTED JOBS -->
          <div class="p-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10.5px] font-extrabold text-emerald-600 uppercase flex items-center gap-1.5"><i class="fa-solid fa-briefcase"></i> Posted Jobs (${hubCache.activeJobs.length})</span>
              <button type="button" onclick="jumpToTabByName('find jobs')" class="text-[10.5px] font-bold text-emerald-600 hover:underline">View All ↗</button>
            </div>
            <div class="space-y-1.5">
              ${hubCache.activeJobs.slice(0, 1).map(j => `
                <button type="button" onclick="jumpToSpecificJob('${esc(j.id || '')}')" class="w-full text-left p-2 rounded-xl border hover:border-emerald-500/50 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-card); border-color: var(--border-color);">
                  <div class="min-w-0">
                    <div class="font-extrabold truncate" style="color: var(--text-main);">${esc(j.title)} <span class="text-emerald-600">• ${esc(j.company)}</span></div>
                    <div class="text-[10.5px] truncate" style="color: var(--text-sub);">${esc(j.location)} • ${esc(j.salary || '')}</div>
                  </div>
                  <i class="fa-solid fa-chevron-right text-[10px] text-emerald-600 flex-shrink-0"></i>
                </button>
              `).join('') || `<div class="text-[11px]" style="color: var(--text-sub);">No active manual jobs.</div>`}
            </div>
          </div>

          <!-- 4TH SECTION: ADVERTISE -->
          ${TC_AD_PROMO.enabled ? `
            <div class="p-3 rounded-2xl border border-indigo-500/35 bg-indigo-500/5">
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-[10.5px] font-extrabold text-indigo-500 uppercase flex items-center gap-1.5"><i class="fa-solid fa-rectangle-ad"></i> Advertise</span>
                <a href="${esc(TC_AD_PROMO.whatsappUrl)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="text-[10.5px] font-bold text-emerald-600 hover:underline flex items-center gap-1"><i class="fa-brands fa-whatsapp"></i> WhatsApp ↗</a>
              </div>
              <button type="button" onclick="event.stopPropagation(); openHubAdvertiseInvite()" class="w-full text-left p-2 rounded-xl border hover:border-indigo-500/50 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-card); border-color: var(--border-color);">
                <div class="min-w-0">
                  <div class="font-extrabold truncate" style="color: var(--text-main);">${esc(TC_AD_PROMO.title)}</div>
                  <div class="text-[10.5px] mt-0.5 line-clamp-1" style="color: var(--text-sub);">${esc(TC_AD_PROMO.subtitle)}</div>
                </div>
                <i class="fa-solid fa-chevron-right text-[10px] text-indigo-500 flex-shrink-0"></i>
              </button>
            </div>
          ` : ''}
        </div>
      `;
      return;
    }

    if (activeModalKind === 'sky') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center text-sm font-bold border border-indigo-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-satellite"></i>';
      titleEl.textContent = 'Live Airspace & ISS Telemetry';
      subEl.textContent = 'Active Flights • International Space Station';

      const flightsTxt = (nativeRefs.flights?.textContent || 'Flights: Active')
        .replace(/^[\s\S]*?Flights\s*:\s*/i, '')
        .trim();
      const issDist = (issCache && userLocation)
        ? haversineKm(userLocation.lat, userLocation.lon, issCache.latitude, issCache.longitude)
        : null;

      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
          <div class="p-3.5 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div class="text-[10.5px] font-extrabold uppercase mb-1 flex items-center gap-1.5" style="color: var(--text-sub);">
              <i class="fa-solid fa-plane-up text-blue-500"></i> Airspace Monitor
            </div>
            <div class="text-lg font-black text-blue-500">${esc(flightsTxt)}</div>
            <div class="text-[11px] mt-1" style="color: var(--text-sub);">Tracked flights across region</div>
          </div>
          <div class="p-3.5 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div class="text-[10.5px] font-extrabold uppercase mb-1 flex items-center gap-1.5" style="color: var(--text-sub);">
              <i class="fa-solid fa-satellite text-indigo-500"></i> ISS Live Telemetry
            </div>
            ${issCache ? `
              <div class="text-xs font-black" style="color: var(--text-main);">${issCache.latitude.toFixed(2)}°, ${issCache.longitude.toFixed(2)}°</div>
              <div class="text-[11px]" style="color: var(--text-sub);">Alt: ${Math.round(issCache.altitude)} km • ${Math.round(issCache.velocity).toLocaleString()} km/h</div>
              ${issDist !== null
                ? `<div class="text-[11px] font-bold text-indigo-500 mt-1">${issDist.toLocaleString()} km from your location</div>`
                : `<button type="button" onclick="detectUserLocForSky(this)" class="mt-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-500 text-[10.5px] font-bold"><i class="fa-solid fa-crosshairs mr-1"></i>Distance from my location</button>`}
            ` : `<div class="text-xs" style="color: var(--text-sub);">Syncing live ISS coordinates...</div>`}
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="openFlightRadarTab()" class="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"><i class="fa-solid fa-plane-up"></i> Focus Flights ↗</button>
          <button type="button" onclick="openIssOnRadarMap()" class="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"><i class="fa-solid fa-satellite"></i> Focus ISS on Map ↗</button>
        </div>
      `;
    }
  }

  window.jumpToJustInStory = function (idx) {
    const story = (hubCache && hubCache.justIn && hubCache.justIn[idx]) || null;
    if (!story) return;

    const targetTab = story.tab || 'news';
    const matchKey = normKey(story.title).slice(0, 24);

    if (targetTab === 'wanted') {
      window.closeTickerModal();
      if (typeof window.switchMainTab === 'function') window.switchMainTab('wanted');
      if (story.id && typeof window.openWantedDossier === 'function') {
        window.openWantedDossier(story.id);
      }
      return;
    }

    if (targetTab === 'shorts') {
      window.closeTickerModal();
      if (typeof window.switchMainTab === 'function') window.switchMainTab('shorts');
      return;
    }

    const existingCards = targetTab === 'press'
      ? Array.from(document.querySelectorAll('#press-feed-container h4'))
      : Array.from(document.querySelectorAll('#news-feed-container h4, #pinned-world-news span.line-clamp-2'));

    const hit = existingCards.find(el => matchKey && normKey(el.textContent).includes(matchKey));
    if (hit) {
      window.closeTickerModal();
      if (typeof window.switchMainTab === 'function') window.switchMainTab(targetTab);
      const safeClickable = hit.closest('[onclick]:not(a)') || (hit.parentElement && !hit.parentElement.closest('a') ? hit.parentElement : hit);
      safeClickable.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (!safeClickable.closest('a')) safeClickable.click();
      return;
    }

    if (typeof window.switchMainTab === 'function') window.switchMainTab(targetTab);
    if (targetTab === 'news' && story.scope && typeof window.setNewsScope === 'function') {
      const activeBtn = document.querySelector('.scope-btn.active-scope');
      const curScope = activeBtn ? activeBtn.id.replace('scope-btn-', '') : '';
      if (curScope !== story.scope) window.setNewsScope(story.scope);
    }

    selectedJustInStory = story;
    renderTickerModalBody();
  };

  window.openHubAdvertiseInvite = function () {
    showingAdPromoInfo = true;
    selectedJustInStory = null;
    renderTickerModalBody();
  };

  window.openHubAnnouncement = function (idx) { showingAdPromoInfo = false; selectedJustInStory = null; selectedAnnouncementIdx = idx; renderTickerModalBody(); };
  window.backToHubOverview = function () { showingAdPromoInfo = false; selectedJustInStory = null; selectedAnnouncementIdx = null; renderTickerModalBody(); };

  window.onAnnouncementButtonClick = function (btnEl) {
    if (btnEl) {
      btnEl.className = 'w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm';
      btnEl.innerHTML = '<i class="fa-solid fa-check"></i> Thank you! Returning...';
    }
    setTimeout(() => { selectedAnnouncementIdx = null; renderTickerModalBody(); }, 650);
  };

  window.setQuakeFilter = function (f) { activeQuakeFilter = f; renderTickerModalBody(); };
  window.updateFxAmount = function (val) { fxAmount = Math.max(0, parseFloat(val) || 0); renderTickerModalBody(); };
  window.updateFxFrom = function (cur) { fxFrom = cur; renderTickerModalBody(); };

  window.jumpToTabByName = function (name) {
    window.closeTickerModal();
    const btn = Array.from(document.querySelectorAll('nav button, button, a'))
      .find(el => !el.closest('#tc-ticker-modal, #tc-solar-modal, #tc-sos-modal') && (el.textContent || '').trim().toLowerCase() === name.toLowerCase());
    if (btn) btn.click();
  };

  function clickFlightsAndIssSubTab() {
    const btns = Array.from(document.querySelectorAll('button, a'));
    const match = btns.find(b => {
      if (b.closest('.tc-tick-bound, nav, header, #tc-ticker-modal, #tc-solar-modal, #tc-sos-modal, #tc-spotlight-bar')) return false;
      const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
      return /flights\s*&\s*iss/i.test(txt) && txt.length < 40;
    });
    if (match) match.click();
  }

  window.openFlightRadarTab = function () {
    window.jumpToTabByName('radar');
    setTimeout(() => {
      clickFlightsAndIssSubTab();
      setTimeout(() => {
        const lMap = findLeafletMapInstance();
        if (lMap) {
          try { lMap.closePopup(); } catch {}
          if (quakeMarkerRef) { try { lMap.removeLayer(quakeMarkerRef); } catch {} quakeMarkerRef = null; }
          try { lMap.invalidateSize(); } catch {}
          const centerLat = userLocation ? userLocation.lat : 20.5937;
          const centerLon = userLocation ? userLocation.lon : 78.9629;
          lMap.setView([centerLat, centerLon], 4, { animate: true });
        }
      }, 280);
    }, 140);
  };

  window.openIssOnRadarMap = function () {
    window.jumpToTabByName('radar');
    setTimeout(() => {
      clickFlightsAndIssSubTab();
      setTimeout(() => {
        const lMap = findLeafletMapInstance();
        if (lMap) {
          try { lMap.closePopup(); } catch {}
          if (quakeMarkerRef) { try { lMap.removeLayer(quakeMarkerRef); } catch {} quakeMarkerRef = null; }
          try { lMap.invalidateSize(); } catch {}

          let issLayer = null;
          try {
            lMap.eachLayer(layer => {
              const pop = layer && typeof layer.getPopup === 'function' ? layer.getPopup() : null;
              const content = pop ? String(pop.getContent() || '') : '';
              if (/ISS Satellite/i.test(content)) issLayer = layer;
            });
          } catch {}

          if (issLayer && typeof issLayer.getLatLng === 'function') {
            const ll = issLayer.getLatLng();
            lMap.setView([ll.lat, ll.lng], 4, { animate: true });
            issLayer.openPopup();
          } else if (issCache && Number.isFinite(issCache.latitude) && Number.isFinite(issCache.longitude)) {
            lMap.setView([issCache.latitude, issCache.longitude], 4, { animate: true });
          }
        }
      }, 300);
    }, 140);
  };

  window.openQuakeOnRadarLeaflet = function (lat, lon, mag, place) {
    window.jumpToTabByName('radar');
    setTimeout(() => {
      clickFlightsAndIssSubTab();
      setTimeout(() => {
        const lMap = findLeafletMapInstance();
        if (lMap && typeof window.L !== 'undefined') {
          try { lMap.invalidateSize(); } catch {}
          lMap.setView([lat, lon], 5, { animate: true });
          if (quakeMarkerRef) { try { lMap.removeLayer(quakeMarkerRef); } catch {} }
          quakeMarkerRef = window.L.circleMarker([lat, lon], {
            radius: 12, color: '#dc2626', weight: 3, fillColor: '#ef4444', fillOpacity: 0.6
          }).addTo(lMap);
          quakeMarkerRef.bindPopup(`<b>M${esc(mag)} Earthquake</b><br>${esc(place)}`, {
            autoPanPaddingTopLeft: window.L.point(20, 70)
          }).openPopup();
          setTimeout(() => { try { lMap.panBy([0, -45]); } catch {} }, 180);
        } else {
          window.open(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=6/${lat}/${lon}`, '_blank', 'noopener');
        }
      }, 320);
    }, 140);
  };

  window.jumpToSpecificJob = function (jobId) {
    window.jumpToTabByName('find jobs');
    if (!jobId) return;
    setTimeout(() => {
      const card = Array.from(document.querySelectorAll('[data-job-id]'))
        .find(el => el.getAttribute('data-job-id') === jobId);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('ring-2', 'ring-blue-500');
        setTimeout(() => card.classList.remove('ring-2', 'ring-blue-500'), 3500);
      }
    }, 250);
  };

  window.openTickerModal = function (kind) {
    activeModalKind = kind;
    selectedAnnouncementIdx = null;
    selectedJustInStory = null;
    showingAdPromoInfo = false;
    if (kind === 'hub') markAllHubItemsSeen();
    renderTickerModalBody();
    document.getElementById('tc-ticker-modal')?.classList.remove('hidden');
    if (kind === 'quakes' && (!quakesCache || !quakesLoadedFromApi)) fetchQuakes();
    if (kind === 'fx' && !fxCache) fetchFxRates();
    if (kind === 'hub') fetchHubPulse();
    if (kind === 'sky' && !issCache) fetchIss();
  };

  window.closeTickerModal = function () {
    if (activeModalKind === 'hub') markAllHubItemsSeen();
    activeModalKind = '';
    selectedAnnouncementIdx = null;
    selectedJustInStory = null;
    showingAdPromoInfo = false;
    document.getElementById('tc-ticker-modal')?.classList.add('hidden');
  };

  function init() {
    loadSavedUserLocation();
    hookLeafletInit();
    injectTickerStyles();
    injectTickerModal();
    startCricketModalObserver();
    fixLegacyCricketModalCloseBtn();
    setTimeout(() => {
      hookLeafletInit();
      setupTopHubCapsule();
      setupUnifiedSpotlightRow();
      fetchQuakes();
      fetchFxRates();
      fetchHubPulse();
      fetchIss();
    }, 800);

    setInterval(() => {
      if (!document.hidden && navigator.onLine) {
        fetchHubPulse();
      }
    }, 150000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchHubPulse();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.closeTickerModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
