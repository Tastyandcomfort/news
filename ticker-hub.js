/* ticker-hub.js — Ultra-Slim Spotlight Ticker + Zero-Height RGB/Topic Glow + Silver-Shine Manual Text + Cricket Fix + T&C Update */
(function () {
  /* =========================================================================
     1. SPOTLIGHT GREETINGS & MANUAL / TIMED MESSAGES (Ad / Notice Slots)
     ========================================================================= */
  const ENABLE_AUTO_GREETING = true; // Set false to turn off Good Morning/Afternoon/Evening/Night

  const TC_SPOTLIGHT_MESSAGES = [
    {
      active: true,
      badge: 'Advertise',
      icon: 'fa-solid fa-rectangle-ad',
      tone: 'rgb', // 'rgb' (animated shimmer), 'gold', 'blue', 'emerald', 'red'
      shine: true, // Silver light-pass shimmer on this text
      text: 'Post your ad or business notice here — Contact Murali',
      // Optional click action: 'tel:+91XXXXXXXXXX', 'https://wa.me/91XXXXXXXXXX', 'https://...', or '' for T&C Updates
      actionUrl: '',
      // Optional time/date window (24h format, e.g. startHour: 8, endHour: 22 — leave null for all day)
      startHour: null,
      endHour: null,
      expiresAt: '' // Optional 'YYYY-MM-DD'
    }
  ];

  /* =========================================================================
     2. T&C UPDATE POPUP ANNOUNCEMENTS (Only 'title' & 'text' are required)
     ========================================================================= */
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
      active: false,
      tone: 'blue',
      date: 'Update',
      title: 'New Weather & Sky Hub Live',
      text: 'Tap the Sunrise/Sunset pill in the top bar for 3-day forecasts, AQI, and Moon phases.'
    }
  ];

  const CORE_TOPICS = ['fx', 'quakes', 'cricket', 'sky'];

  let quakesCache = null;
  let fxCache = null;
  let hubCache = null;
  let issCache = null;
  let activeModalKind = '';
  let activeSkySource = 'flights';
  let activeQuakeFilter = 'all';
  let selectedAnnouncementIdx = null;

  let fxAmount = 100;
  let fxFrom = 'USD';

  let hubCapsuleReg = null;
  let hubCapsuleTimer = null;

  let spotIdx = 0;
  let spotHoverPaused = false;
  let spotTimer = null;
  let spotRowEl = null;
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

  /* ---------- User Location ---------- */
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

  /* ---------- Leaflet Hook ---------- */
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

  /* ---------- Fix Existing Cricket Modal Close Button ---------- */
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

  /* ---------- Styles & Modals ---------- */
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
        padding: 0 14px !important;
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
      @keyframes tcAnimSlideX {
        0%   { opacity: 0; transform: translateX(10px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      @keyframes tcRgbFlow {
        0%   { background-position: 0% 50%; }
        50%  { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes tcSilverShine {
        0%   { background-position: 200% 50%; }
        100% { background-position: -200% 50%; }
      }
      .tc-tick-slot { display: none; align-items: center; gap: 5px; }
      .tc-tick-slot.active { display: inline-flex; }
      .tc-tick-slot.active.tc-anim-slidex { animation: tcAnimSlideX 0.38s cubic-bezier(0.22, 1, 0.36, 1) both; }

      .tc-spot-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        padding: 0;
        min-height: 0;
      }
      /* Zero-height per-topic ambient strip tint + flush 2px bottom accent inside the existing container */
      .tc-spot-strip {
        position: relative !important;
        transition: background 0.45s ease, box-shadow 0.45s ease !important;
      }
      .tc-spot-strip::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 2px;
        pointer-events: none;
        opacity: 0.78;
        transition: background 0.45s ease;
      }
      .tc-spot-strip.tc-glow-fx {
        background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.08), transparent 45%) !important;
      }
      .tc-spot-strip.tc-glow-fx::after {
        background: linear-gradient(90deg, #10b981, #14b8a6, transparent 85%);
      }
      .tc-spot-strip.tc-glow-quakes {
        background-image: linear-gradient(90deg, rgba(239, 68, 68, 0.08), transparent 45%) !important;
      }
      .tc-spot-strip.tc-glow-quakes::after {
        background: linear-gradient(90deg, #ef4444, #f97316, transparent 85%);
      }
      .tc-spot-strip.tc-glow-cricket {
        background-image: linear-gradient(90deg, rgba(34, 197, 94, 0.08), transparent 45%) !important;
      }
      .tc-spot-strip.tc-glow-cricket::after {
        background: linear-gradient(90deg, #22c55e, #0ea5e9, transparent 85%);
      }
      .tc-spot-strip.tc-glow-sky {
        background-image: linear-gradient(90deg, rgba(99, 102, 241, 0.08), transparent 45%) !important;
      }
      .tc-spot-strip.tc-glow-sky::after {
        background: linear-gradient(90deg, #6366f1, #a855f7, transparent 85%);
      }
      .tc-spot-strip.tc-glow-gold {
        background-image: linear-gradient(90deg, rgba(245, 158, 11, 0.09), transparent 45%) !important;
      }
      .tc-spot-strip.tc-glow-gold::after {
        background: linear-gradient(90deg, #f59e0b, #fbbf24, transparent 85%);
      }
      .tc-spot-strip.tc-glow-rgb {
        background-image: linear-gradient(90deg, rgba(99, 102, 241, 0.07), rgba(236, 72, 153, 0.05), transparent 55%) !important;
      }
      .tc-spot-strip.tc-glow-rgb::after {
        background: linear-gradient(90deg, #3b82f6, #8b5cf6, #ec4899, #f59e0b, #10b981, #3b82f6);
        background-size: 220% 100%;
        animation: tcRgbFlow 5.5s ease infinite;
      }

      .tc-spot-main {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
        cursor: pointer;
      }
      .tc-spot-anim {
        animation: tcAnimSlideX 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .tc-spot-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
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
      .tc-spot-text {
        font-size: 11.5px;
        font-weight: 700;
        line-height: 1.2;
        color: var(--text-main, #0f172a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Metallic Silver Light-Pass Shimmer for Manual Text */
      .tc-spot-text.tc-silver-shine {
        font-weight: 800;
        background: linear-gradient(
          110deg,
          #0f172a 0%,
          #334155 34%,
          #94a3b8 46%,
          #e2e8f0 50%,
          #94a3b8 54%,
          #334155 66%,
          #0f172a 100%
        );
        background-size: 250% 100%;
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent !important;
        -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 0 1px rgba(100, 116, 139, 0.25));
        animation: tcSilverShine 3.4s linear infinite;
      }
      .dark .tc-spot-text.tc-silver-shine,
      [data-theme="dark"] .tc-spot-text.tc-silver-shine {
        background: linear-gradient(
          110deg,
          #94a3b8 0%,
          #cbd5e1 36%,
          #ffffff 50%,
          #cbd5e1 64%,
          #94a3b8 100%
        );
        background-size: 250% 100%;
        filter: drop-shadow(0 0 3px rgba(255, 255, 255, 0.2));
      }

      .tc-spot-nav {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 1px;
        border-radius: 9999px;
        background: var(--bg-sub, rgba(148, 163, 184, 0.14));
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.28));
        flex-shrink: 0;
      }
      .tc-spot-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: 9999px;
        font-size: 10px;
        line-height: 1.15;
        font-weight: 800;
        color: var(--text-sub, #64748b);
        background: transparent;
        border: none;
        cursor: pointer;
        transition: all 0.16s ease;
      }
      .tc-spot-btn:hover { color: var(--text-main, #0f172a); }
      .tc-spot-btn.active {
        background: var(--bg-card, #ffffff);
        color: #2563eb;
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.1);
      }
      .tc-spot-lbl { display: none; }
      @media (min-width: 768px) {
        .tc-spot-lbl { display: inline; }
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

  /* ---------- Safe Pill Finder ---------- */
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

  /* ---------- Top Header Capsule (T&C Update / Jobs / Bulletins) ---------- */
  function setupTopHubCapsule() {
    const solarPill = document.getElementById('apple-solar-pill');
    let updateEl = findPillElement(/T&C Update/i, /NEWS HUB|SOS|Headlines|06:40/i);

    if (updateEl) {
      updateEl.classList.add('tc-glass-capsule');
      updateEl.classList.remove('hidden', 'ml-2');
      updateEl.style.display = 'inline-flex';
      updateEl.innerHTML = `<i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i><span>T&amp;C Update</span>`;
      if (solarPill && updateEl.nextElementSibling !== solarPill) {
        solarPill.insertAdjacentElement('beforebegin', updateEl);
      }
    } else if (solarPill && !document.getElementById('tc-hub-capsule')) {
      solarPill.insertAdjacentHTML('beforebegin', `
        <button type="button" id="tc-hub-capsule" class="tc-glass-capsule">
          <i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i>
          <span>T&amp;C Update</span>
        </button>
      `);
      updateEl = document.getElementById('tc-hub-capsule');
    } else if (!document.getElementById('tc-hub-capsule')) {
      const brandPill = findPillElement(/NEWS HUB/i, /SOS|Headlines|06:40|USD\/INR/i);
      if (brandPill) {
        brandPill.insertAdjacentHTML('afterend', `
          <button type="button" id="tc-hub-capsule" class="tc-glass-capsule ml-2">
            <i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i>
            <span>T&amp;C Update</span>
          </button>
        `);
        updateEl = document.getElementById('tc-hub-capsule');
      }
    }
    if (!updateEl) return;

    if (solarPill) {
      const solarH = Math.round(solarPill.getBoundingClientRect().height);
      if (solarH >= 28 && solarH <= 48) {
        updateEl.style.setProperty('height', `${solarH}px`, 'important');
      }
    }
    if (updateEl.dataset.tcTickKey) return;

    updateEl.dataset.tcTickKey = 'update';
    updateEl.classList.add('tc-tick-bound');
    if (updateEl.hasAttribute('onclick')) updateEl.removeAttribute('onclick');

    const nativeSlot = document.createElement('span');
    nativeSlot.className = 'tc-tick-slot active tc-anim-slidex';
    while (updateEl.firstChild) nativeSlot.appendChild(updateEl.firstChild);

    const altSlot = document.createElement('span');
    altSlot.className = 'tc-tick-slot text-[11.5px] font-bold tc-anim-slidex';

    updateEl.appendChild(nativeSlot);
    updateEl.appendChild(altSlot);

    let paused = false;
    updateEl.addEventListener('mouseenter', () => { paused = true; });
    updateEl.addEventListener('mouseleave', () => { paused = false; });
    updateEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.openTickerModal('hub');
    }, true);

    hubCapsuleReg = { nativeSlot, altSlot, idx: 0, isPaused: () => paused };

    clearInterval(hubCapsuleTimer);
    hubCapsuleTimer = setInterval(() => {
      const modalOpen = !document.getElementById('tc-ticker-modal')?.classList.contains('hidden');
      if (modalOpen || document.hidden || hubCapsuleReg.isPaused() || !hubCache) return;

      const frames = [
        { type: 'native' },
        { type: 'alt', html: `<i class="fa-solid fa-briefcase text-emerald-600 text-[11px]"></i><span>${hubCache.activeJobs.length} Jobs Active</span>` },
        { type: 'alt', html: `<i class="fa-solid fa-newspaper text-amber-500 text-[11px]"></i><span>${hubCache.bulletins.length} Bulletins</span>` }
      ];
      hubCapsuleReg.idx = (hubCapsuleReg.idx + 1) % frames.length;
      const f = frames[hubCapsuleReg.idx];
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
      }
    }, 5800);
  }

  /* ---------- Spotlight Dynamic Slides (Core + Greetings + Manual Ads) ---------- */
  function getTimeGreetingSlide() {
    const h = new Date().getHours();
    let greet = 'Good Morning';
    let icon = 'fa-sun';
    let text = 'T&C News Hub greets you Good Morning — stay informed & travel safe today.';
    if (h >= 12 && h < 17) {
      greet = 'Good Afternoon';
      icon = 'fa-cloud-sun';
      text = 'T&C News Hub wishes you a Good Afternoon — check live headlines, jobs & weather.';
    } else if (h >= 17 && h < 22) {
      greet = 'Good Evening';
      icon = 'fa-moon';
      text = 'Good Evening from T&C News Hub — review today\'s bulletins, jobs & ride safety.';
    } else if (h >= 22 || h < 5) {
      greet = 'Good Night';
      icon = 'fa-star-and-crescent';
      text = 'Good Night from T&C News Hub — 24x7 offline SOS & Ride Safety are ready anytime.';
    }
    return {
      kind: 'greeting',
      badgeHtml: `<i class="fa-solid ${icon}"></i><span>${greet}</span>`,
      badgeCls: 'bg-blue-500/15 text-blue-600 border-blue-500/30',
      glowCls: 'tc-glow-sky',
      shine: false,
      text,
      actionUrl: '',
      showCricketRefresh: false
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
      let badgeCls = 'bg-indigo-500/15 text-indigo-600 border-indigo-500/30';
      let glowCls = 'tc-glow-rgb';
      if (tone === 'gold') { badgeCls = 'bg-amber-500/15 text-amber-600 border-amber-500/35'; glowCls = 'tc-glow-gold'; }
      else if (tone === 'emerald') { badgeCls = 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'; glowCls = 'tc-glow-fx'; }
      else if (tone === 'red') { badgeCls = 'bg-red-500/15 text-red-500 border-red-500/30'; glowCls = 'tc-glow-quakes'; }
      else if (tone === 'blue') { badgeCls = 'bg-blue-500/15 text-blue-600 border-blue-500/30'; glowCls = 'tc-glow-sky'; }

      out.push({
        kind: 'notice',
        badgeHtml: `<i class="${esc(m.icon || 'fa-solid fa-bullhorn')}"></i><span>${esc(m.badge || 'Notice')}</span>`,
        badgeCls,
        glowCls,
        shine: m.shine !== false, // Silver light-pass on manual text by default
        text: m.text,
        actionUrl: m.actionUrl || '',
        showCricketRefresh: false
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

  /* ---------- Cricket Score Reader ---------- */
  function readLiveCricketSummary() {
    const nativeText = (nativeRefs.cricket?.textContent || '')
      .replace(/^Live Cricket:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (nativeText && !/syncing|loading|match center/i.test(nativeText)) {
      return nativeText;
    }

    const nodes = Array.from(document.querySelectorAll('h2, h3, h4, div, span'));
    const titleNode = nodes.find(el => !el.closest('#tc-ticker-modal, #tc-spotlight-bar') && (el.textContent || '').trim() === 'Live Cricket Match Center');
    const modalCard = titleNode ? titleNode.closest('.apple-card, .rounded-3xl, .rounded-2xl, .fixed') : null;
    if (modalCard) {
      const lines = Array.from(modalCard.querySelectorAll('div, p, span'))
        .map(el => (el.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(t => t && /\d+\/\d+/.test(t) && t.length < 110);
      if (lines.length > 0) {
        return Array.from(new Set(lines)).slice(0, 2).join(' • ');
      }
    }

    return nativeText || 'Syncing live cricket scores...';
  }

  /* ---------- Unified Spotlight Ticker Row ---------- */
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

    const shadow = document.createElement('div');
    shadow.id = 'tc-native-ticker-shadow';
    shadow.setAttribute('aria-hidden', 'true');
    shadow.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;white-space:nowrap;';
    while (row.firstChild) {
      shadow.appendChild(row.firstChild);
    }
    row.appendChild(shadow);

    if (typeof MutationObserver !== 'undefined') {
      const shadowObs = new MutationObserver(() => {
        if (!document.hidden) renderSpotlightSlide(false);
      });
      shadowObs.observe(shadow, { childList: true, characterData: true, subtree: true });
    }

    const applySlimRow = (el) => {
      if (!el || el === document.body) return;
      el.style.setProperty('max-width', '100%', 'important');
      el.style.setProperty('width', '100%', 'important');
      el.style.setProperty('min-height', '0', 'important');
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('margin-left', '0', 'important');
      el.style.setProperty('margin-right', '0', 'important');
      el.style.setProperty('padding-top', '2px', 'important');
      el.style.setProperty('padding-bottom', '2px', 'important');
    };
    applySlimRow(row);
    row.style.setProperty('padding-left', '16px', 'important');
    row.style.setProperty('padding-right', '16px', 'important');
    row.classList.add('tc-spot-strip', 'tc-glow-fx');
    spotRowEl = row;

    const outerWrap = row.parentElement;
    if (outerWrap && outerWrap !== document.body && !/FLASH|Headlines|WORLD HIGHLIGHTS/i.test(outerWrap.textContent || '')) {
      applySlimRow(outerWrap);
    }

    row.insertAdjacentHTML('beforeend', `
      <div id="tc-spotlight-bar" class="tc-spot-bar">
        <div id="tc-spot-main" class="tc-spot-main" onclick="onSpotlightMainClick(event)">
          <span id="tc-spot-badge" class="tc-spot-badge bg-emerald-500/15 text-emerald-600 border-emerald-500/30">
            <i class="fa-solid fa-coins"></i><span>FX RATES</span>
          </span>
          <div id="tc-spot-text" class="tc-spot-text">Loading live market rates...</div>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" id="tc-spot-cricket-refresh" onclick="refreshSpotlightCricket(event)" class="hidden w-5 h-5 rounded-full border items-center justify-center text-[9.5px]" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Refresh Live Cricket">
            <i class="fa-solid fa-rotate"></i>
          </button>
          <div class="tc-spot-nav" role="tablist" aria-label="Live Ticker Topics">
            <button type="button" data-spot="fx" onclick="selectSpotlightTopic('fx')" class="tc-spot-btn active" title="Currency Rates">
              <i class="fa-solid fa-indian-rupee-sign"></i><span class="tc-spot-lbl">FX</span>
            </button>
            <button type="button" data-spot="quakes" onclick="selectSpotlightTopic('quakes')" class="tc-spot-btn" title="Earthquakes">
              <i class="fa-solid fa-wave-square"></i><span class="tc-spot-lbl">Quakes</span>
            </button>
            <button type="button" data-spot="cricket" onclick="selectSpotlightTopic('cricket')" class="tc-spot-btn" title="Live Cricket">
              <i class="fa-solid fa-baseball-bat-ball"></i><span class="tc-spot-lbl">Cricket</span>
            </button>
            <button type="button" data-spot="sky" onclick="selectSpotlightTopic('sky')" class="tc-spot-btn" title="Flights & ISS">
              <i class="fa-solid fa-satellite"></i><span class="tc-spot-lbl">Sky</span>
            </button>
          </div>
        </div>
      </div>
    `);

    const bar = document.getElementById('tc-spotlight-bar');
    if (bar) {
      bar.addEventListener('mouseenter', () => { spotHoverPaused = true; });
      bar.addEventListener('mouseleave', () => { spotHoverPaused = false; });
    }

    renderSpotlightSlide(false);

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
        badgeHtml: '<i class="fa-solid fa-coins"></i><span>FX Rates</span>',
        badgeCls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
        glowCls: 'tc-glow-fx',
        shine: false,
        text,
        showCricketRefresh: false
      };
    }

    if (topic === 'quakes') {
      let text = (nativeRefs.quakes?.textContent || '').replace(/\s+/g, ' ').trim() || 'USGS Quakes: Syncing...';
      if (Array.isArray(quakesCache)) {
        if (quakesCache.length > 0) {
          let maxQ = quakesCache[0];
          let indiaCount = 0;
          quakesCache.forEach(f => {
            if ((f.properties?.mag || 0) > (maxQ.properties?.mag || 0)) maxQ = f;
            const coords = f.geometry?.coordinates || [];
            if (isIndiaRegion(coords[1], coords[0])) indiaCount++;
          });
          const m = Number(maxQ.properties?.mag || 0).toFixed(1);
          const place = String(maxQ.properties?.place || 'Global').split(' of ').pop();
          text = `${quakesCache.length} M4.5+ Quakes (24h)  •  Strongest: M${m} ${place}  •  India Region: ${indiaCount}`;
        } else {
          text = '0 M4.5+ Quakes in last 24h';
        }
      }
      return {
        kind: 'quakes',
        badgeHtml: '<i class="fa-solid fa-wave-square"></i><span>USGS M4.5+</span>',
        badgeCls: 'bg-red-500/15 text-red-500 border-red-500/30',
        glowCls: 'tc-glow-quakes',
        shine: false,
        text,
        showCricketRefresh: false
      };
    }

    if (topic === 'cricket') {
      return {
        kind: 'cricket',
        badgeHtml: '<i class="fa-solid fa-baseball-bat-ball"></i><span>Live Cricket</span>',
        badgeCls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
        glowCls: 'tc-glow-cricket',
        shine: false,
        text: readLiveCricketSummary(),
        showCricketRefresh: Boolean(nativeRefs.cricketRefresh)
      };
    }

    const fl = (nativeRefs.flights?.textContent || '').replace(/^Flights:\s*/i, '').replace(/\s+/g, ' ').trim() || 'Syncing';
    let issPart = (nativeRefs.iss?.textContent || '').replace(/^ISS Cord:\s*/i, '').replace(/\s+/g, ' ').trim();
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
      badgeHtml: '<i class="fa-solid fa-satellite"></i><span>Airspace &amp; ISS</span>',
      badgeCls: 'bg-indigo-500/15 text-indigo-500 border-indigo-500/30',
      glowCls: 'tc-glow-sky',
      shine: false,
      text: `Flights: ${fl}  •  ${issPart}`,
      showCricketRefresh: false
    };
  }

  function renderSpotlightSlide(animate) {
    const slides = getSpotlightSlidesSequence();
    if (spotIdx >= slides.length) spotIdx = 0;
    const activeSlide = slides[spotIdx] || { kind: 'fx' };

    const badgeEl = document.getElementById('tc-spot-badge');
    const textEl = document.getElementById('tc-spot-text');
    const mainEl = document.getElementById('tc-spot-main');
    const crRefBtn = document.getElementById('tc-spot-cricket-refresh');
    if (!badgeEl || !textEl || !mainEl) return;

    const payload = buildSpotlightPayload(activeSlide);
    badgeEl.className = `tc-spot-badge ${payload.badgeCls}`;
    badgeEl.innerHTML = payload.badgeHtml;
    textEl.textContent = payload.text;
    textEl.title = payload.text;
    textEl.classList.toggle('tc-silver-shine', Boolean(payload.shine));

    if (spotRowEl) {
      spotRowEl.classList.remove('tc-glow-fx', 'tc-glow-quakes', 'tc-glow-cricket', 'tc-glow-sky', 'tc-glow-gold', 'tc-glow-rgb');
      spotRowEl.classList.add(payload.glowCls || 'tc-glow-fx');
    }

    if (crRefBtn) {
      crRefBtn.classList.toggle('hidden', !payload.showCricketRefresh);
      crRefBtn.classList.toggle('inline-flex', payload.showCricketRefresh);
    }

    const coreHighlight = CORE_TOPICS.includes(activeSlide.kind) ? activeSlide.kind : '';
    document.querySelectorAll('#tc-spotlight-bar .tc-spot-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-spot') === coreHighlight);
    });

    if (animate) {
      mainEl.classList.remove('tc-spot-anim');
      void mainEl.offsetWidth;
      mainEl.classList.add('tc-spot-anim');
    }
  }

  window.selectSpotlightTopic = function (topic) {
    const slides = getSpotlightSlidesSequence();
    const i = slides.findIndex(s => s.kind === topic);
    if (i >= 0) {
      spotIdx = i;
      renderSpotlightSlide(true);
    }
  };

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
      activeSkySource = 'iss';
      window.openTickerModal('sky');
    } else if (topic === 'cricket') {
      const target = nativeRefs.cricketClick || nativeRefs.cricket;
      if (target) target.click();
      fixLegacyCricketModalCloseBtn();
      setTimeout(fixLegacyCricketModalCloseBtn, 50);
      setTimeout(fixLegacyCricketModalCloseBtn, 200);
      setTimeout(() => {
        fixLegacyCricketModalCloseBtn();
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

  /* ---------- Announcements Helper ---------- */
  function getActiveAnnouncements() {
    const list = [];
    TC_ANNOUNCEMENTS.forEach((item, idx) => {
      if (item && item.active) list.push({ ...item, _idx: idx });
    });
    return list;
  }

  /* ---------- Data Fetchers ---------- */
  async function fetchQuakes() {
    try {
      const res = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson');
      if (res.ok) {
        const data = await res.json();
        quakesCache = Array.isArray(data.features) ? data.features : [];
        if (activeModalKind === 'quakes') renderTickerModalBody();
      }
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

  async function fetchHubPulse() {
    try {
      const t = Date.now();
      const [jRes, bRes] = await Promise.allSettled([
        fetch(`./manual-jobs.json?t=${t}`, { cache: 'no-store' }),
        fetch(`./bulletins.json?t=${t}`, { cache: 'no-store' })
      ]);
      const jobsRaw = (jRes.status === 'fulfilled' && jRes.value.ok) ? await jRes.value.json() : [];
      const bulRaw  = (bRes.status === 'fulfilled' && bRes.value.ok) ? await bRes.value.json() : [];

      const jobsArr = Array.isArray(jobsRaw) ? jobsRaw : (Array.isArray(jobsRaw?.jobs) ? jobsRaw.jobs : []);
      const activeJobs = jobsArr.filter(j => !j?.status || String(j.status).toLowerCase() === 'active');
      const bulletins = Array.isArray(bulRaw) ? bulRaw : (Array.isArray(bulRaw?.bulletins) ? bulRaw.bulletins : []);

      hubCache = { activeJobs, bulletins };
      if (activeModalKind === 'hub') renderTickerModalBody();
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
    const mins = Math.max(1, Math.round((Date.now() - ms) / 60000));
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m ago`;
  }

  /* ---------- Modal Renderers ---------- */
  function renderTickerModalBody() {
    const titleEl = document.getElementById('tc-ticker-modal-title');
    const subEl = document.getElementById('tc-ticker-modal-sub');
    const iconEl = document.getElementById('tc-ticker-modal-icon');
    const body = document.getElementById('tc-ticker-modal-body');
    if (!body) return;

    if (activeModalKind === 'quakes') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center text-sm font-bold border border-red-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-wave-square"></i>';
      titleEl.textContent = 'USGS M4.5+ Earthquakes (24h)';
      subEl.textContent = 'Synced with your Flights & ISS Radar Map';

      if (!quakesCache) {
        body.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Loading USGS M4.5+ feed...</div>`;
        return;
      }

      const list = quakesCache.filter(f => {
        const mag = f.properties?.mag || 0;
        const [lon, lat] = f.geometry?.coordinates || [0, 0];
        if (activeQuakeFilter === 'india') return isIndiaRegion(lat, lon);
        if (activeQuakeFilter === 'major') return mag >= 5.5;
        return true;
      });

      body.innerHTML = `
        <div class="flex items-center gap-1.5 mb-3 flex-wrap">
          <button type="button" onclick="setQuakeFilter('all')" class="choice-pill ${activeQuakeFilter === 'all' ? 'selected-red' : ''}">All M4.5+ (${quakesCache.length})</button>
          <button type="button" onclick="setQuakeFilter('india')" class="choice-pill ${activeQuakeFilter === 'india' ? 'selected-red' : ''}">India Region</button>
          <button type="button" onclick="setQuakeFilter('major')" class="choice-pill ${activeQuakeFilter === 'major' ? 'selected-red' : ''}">M5.5+ Major</button>
        </div>
        <div class="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
          ${list.length > 0 ? list.map(f => {
            const mag = Number(f.properties?.mag || 0).toFixed(1);
            const place = String(f.properties?.place || 'Unknown region');
            const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 0];
            const magCls = mag >= 5.5 ? 'bg-red-600 text-white' : 'bg-amber-500 text-white';
            return `
              <div class="p-2.5 rounded-2xl border flex items-center justify-between gap-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="px-2 py-1 rounded-lg text-xs font-black flex-shrink-0 ${magCls}">M${esc(mag)}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">${esc(place)}</div>
                    <div class="text-[10.5px]" style="color: var(--text-sub);">${timeAgo(f.properties?.time)} • Depth: ${Math.round(depth)} km</div>
                  </div>
                </div>
                <button type="button" onclick="openQuakeOnRadarLeaflet(${lat}, ${lon}, '${esc(mag)}', '${esc(place)}')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold flex-shrink-0">Radar Map ↗</button>
              </div>
            `;
          }).join('') : `<div class="p-4 text-center text-xs" style="color: var(--text-sub);">No M4.5+ earthquakes in this filter in the last 24h.</div>`}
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
      iconEl.innerHTML = '<i class="fa-solid fa-bullhorn"></i>';
      titleEl.textContent = 'Today on T&C News Hub';
      subEl.textContent = 'T&C Updates • Bulletins • Posted Jobs';

      if (!hubCache) {
        body.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Loading hub digest...</div>`;
        return;
      }

      const displayUpdates = activeAnn.length > 0
        ? activeAnn.map(a => ({ idx: a._idx, title: a.title, preview: a.text, date: a.date || '', tone: a.tone || 'blue', clickable: true }))
        : [{ idx: null, title: 'T&C Hub Live', preview: 'Live News, Radar, Jobs & Offline SOS active.', date: '', tone: 'blue', clickable: false }];

      body.innerHTML = `
        <div class="space-y-3 text-xs">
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

          <div class="p-3 rounded-2xl border border-amber-500/30 bg-amber-500/5">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10.5px] font-extrabold text-amber-600 uppercase flex items-center gap-1.5"><i class="fa-solid fa-newspaper"></i> T&amp;C Bulletins (${hubCache.bulletins.length})</span>
              <button type="button" onclick="jumpToBulletin('')" class="text-[10.5px] font-bold text-amber-600 hover:underline">View All ↗</button>
            </div>
            <div class="space-y-1.5">
              ${hubCache.bulletins.slice(0, 2).map(b => {
                const bTitle = b.title || b.headline || 'Bulletin';
                return `
                  <button type="button" onclick="jumpToBulletin('${esc(bTitle)}')" class="w-full text-left p-2 rounded-xl border hover:border-amber-500/50 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-card); border-color: var(--border-color);">
                    <div class="min-w-0">
                      <div class="font-extrabold truncate" style="color: var(--text-main);">${esc(bTitle)}</div>
                      <div class="text-[10.5px] mt-0.5 line-clamp-1" style="color: var(--text-sub);">${esc(b.summary || b.description || b.category || 'Tap to read bulletin')}</div>
                    </div>
                    <i class="fa-solid fa-chevron-right text-[10px] text-amber-500 flex-shrink-0"></i>
                  </button>
                `;
              }).join('') || `<div class="text-[11px]" style="color: var(--text-sub);">No bulletins loaded.</div>`}
            </div>
          </div>

          <div class="p-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10.5px] font-extrabold text-emerald-600 uppercase flex items-center gap-1.5"><i class="fa-solid fa-briefcase"></i> Posted Jobs (${hubCache.activeJobs.length})</span>
              <button type="button" onclick="jumpToTabByName('find jobs')" class="text-[10.5px] font-bold text-emerald-600 hover:underline">View All ↗</button>
            </div>
            <div class="space-y-1.5">
              ${hubCache.activeJobs.slice(0, 2).map(j => `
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
        </div>
      `;
      return;
    }

    if (activeModalKind === 'sky') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center text-sm font-bold border border-indigo-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-satellite"></i>';
      titleEl.textContent = 'Live Airspace & ISS Telemetry';
      subEl.textContent = 'Active Flights • International Space Station';

      const flightsTxt = (nativeRefs.flights?.textContent || 'Flights: Active').replace(/^Flights:\s*/i, '').trim();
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

  window.openHubAnnouncement = function (idx) { selectedAnnouncementIdx = idx; renderTickerModalBody(); };
  window.backToHubOverview = function () { selectedAnnouncementIdx = null; renderTickerModalBody(); };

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

  window.jumpToBulletin = function (titleText) {
    window.jumpToTabByName('headlines');
    setTimeout(() => {
      const norm = String(titleText || '').trim().toLowerCase();
      const blocks = Array.from(document.querySelectorAll('div, article, section'));
      let target = norm ? blocks.find(el => {
        if (el.closest('#tc-ticker-modal, #tc-solar-modal, #tc-sos-modal, nav, header')) return false;
        const t = (el.textContent || '').toLowerCase();
        return t.includes(norm) && t.length < 700;
      }) : null;

      if (!target) {
        target = blocks.find(el => {
          if (el.closest('#tc-ticker-modal, #tc-solar-modal, #tc-sos-modal')) return false;
          const t = el.textContent || '';
          return /T&C NEWS \| BULLETINS/i.test(t) && t.length < 1500;
        });
      }

      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('ring-2', 'ring-amber-500');
        setTimeout(() => target.classList.remove('ring-2', 'ring-amber-500'), 3500);
      }
    }, 250);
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
    renderTickerModalBody();
    document.getElementById('tc-ticker-modal')?.classList.remove('hidden');
    if (kind === 'quakes' && !quakesCache) fetchQuakes();
    if (kind === 'fx' && !fxCache) fetchFxRates();
    if (kind === 'hub') fetchHubPulse();
    if (kind === 'sky' && !issCache) fetchIss();
  };

  window.closeTickerModal = function () {
    activeModalKind = '';
    selectedAnnouncementIdx = null;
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
