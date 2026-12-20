/* ticker-hub.js — Clean T&C Update Capsule, Permanent Announcements, 1st-Open Cricket X Fix, User-Location ISS & Leaflet Radar */
(function () {
  /* =========================================================================
     MANUAL ANNOUNCEMENTS & DEVELOPER UPDATES
     Only 'title' and 'text' are required. Everything else is 100% optional!
     ========================================================================= */
  const TC_ANNOUNCEMENTS = [
    {
      active: true, // Change to false to turn off
      tone: 'amber', // 'blue' (dev update), 'amber' (alert), or 'red' (urgent)
      date: 'Latest', // Optional short label/date (e.g. '20 Dec' or 'Latest')
      tag: 'Public Advisory', // Optional small header label
      title: 'Hyderabad Water Crisis Alert',
      text: 'The T&C News Hub Intell Brief: Water reserves in the Singur and Manjeera reservoirs may reach critically low levels around December 15, 2026. However, a complete citywide water shutdown has not been officially confirmed. Residents are advised to conserve water and follow official updates.',
      // Optional stats box (remove or leave [] if not needed)
      details: [
        { label: 'Hyderabad', value: '0-Day estimated 15th December onwards' },
        { label: 'Water Levels', value: 'VERY LOW' }
      ],
      // Optional advisory note (remove or leave '' if not needed)
      note: 'Public Advisory: Residents are advised to conserve water, avoid unnecessary wastage, and follow official updates from HMWSSB. Stay informed. Save water. Stay prepared.',
      // Optional button (remove or leave '' if not needed — clicking never hides the update)
      buttonText: 'I Save Water'
    },
    {
      active: false, // Example simple Developer Update — set true when needed!
      tone: 'blue',
      date: 'Update',
      title: 'New Weather & Sky Hub Live',
      text: 'Tap the Sunrise/Sunset pill in the top bar for 3-day forecasts, AQI, and Moon phases.'
    }
  ];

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

  const pillRegistry = {};
  const pillTimers = [];
  let trackedLeafletMaps = [];
  let quakeMarkerRef = null;
  let userLocation = null;

  let activeSunrisePill = null;
  let sunriseObserver = null;
  let sunriseResizeObs = null;
  let updateFallbackTimer = null;
  let updateIntervalTimer = null;
  let sunriseSyncLocked = false;
  let lastSunTickAt = 0;
  let sunSyncDebounce = null;

  const PILL_SCHEDULES = {
    update:  { delay: 1200, interval: 5800, anim: 'tc-anim-slidex' },
    fx:      { delay: 2300, interval: 4800, anim: 'tc-anim-slidex' },
    quakes:  { delay: 3400, interval: 5700, anim: 'tc-anim-slidex' },
    cricket: { delay: 4100, interval: 5100, anim: 'tc-anim-slidex' },
    flights: { delay: 2900, interval: 6800, anim: 'tc-anim-slidex' },
    iss:     { delay: 4800, interval: 5400, anim: 'tc-anim-slidex' }
  };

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

  /* ---------- Fix Existing Cricket Modal Close Button (Instant on 1st Open) ---------- */
  function fixLegacyCricketModalCloseBtn() {
    const nodes = Array.from(document.querySelectorAll('h2, h3, h4, div, span'));
    const titleNode = nodes.find(el => {
      if (el.closest('#tc-ticker-modal')) return false;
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
      .tc-tick-bound {
        cursor: pointer;
        transition: opacity 0.15s ease, transform 0.15s ease;
      }
      .tc-tick-bound:active { opacity: 0.8; }
      .tc-glass-capsule {
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        padding: 6px 14px !important;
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
        line-height: 1.2 !important;
      }
      .tc-glass-capsule:hover {
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.16) !important;
      }
      @keyframes tcAnimSlideX {
        0%   { opacity: 0; transform: translateX(10px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      .tc-tick-slot {
        display: none;
        align-items: center;
        gap: 5px;
      }
      .tc-tick-slot.active { display: inline-flex; }
      .tc-tick-slot.active.tc-anim-slidex { animation: tcAnimSlideX 0.38s cubic-bezier(0.22, 1, 0.36, 1) both; }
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

  /* ---------- Safe Pill Finder & Capsule Builder ---------- */
  function findPillElement(targetRegex, forbidRegex) {
    const all = Array.from(document.querySelectorAll('a, button, span, div'));
    let leaf = null;
    for (const el of all) {
      if (el.closest('#tc-solar-modal, #tc-sos-modal, #tc-ticker-modal, script, style')) continue;
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 160) continue;
      if (!targetRegex.test(txt)) continue;
      if (forbidRegex && forbidRegex.test(txt)) continue;
      leaf = el;
    }
    if (!leaf) return null;

    let curr = leaf;
    while (curr.parentElement && curr.parentElement !== document.body) {
      const p = curr.parentElement;
      const pTxt = (p.textContent || '').trim();
      if (pTxt.length > 160 || (forbidRegex && forbidRegex.test(pTxt))) break;
      curr = p;
    }
    return curr;
  }

  function findSunrisePill() {
    const excludeSel = '#tc-solar-modal, #tc-sos-modal, #tc-ticker-modal, script, style, .tc-tick-bound';
    const forbidTxt = /NEWS HUB|T&C Update|SOS|Headlines|USGS Quakes|USD\/INR|Live Cricket|Flights|ISS Cord/i;

    const normalizePill = (el) => {
      if (!el) return null;
      const clickable = el.closest('button, a, [onclick]');
      if (clickable && !clickable.closest(excludeSel) && !forbidTxt.test(clickable.textContent || '')) {
        return clickable;
      }
      let curr = el;
      while (curr.parentElement && curr.parentElement !== document.body) {
        const p = curr.parentElement;
        const pTxt = (p.textContent || '').trim();
        if (pTxt.length > 90 || forbidTxt.test(pTxt)) break;
        if (p.tagName === 'HEADER' || p.tagName === 'NAV') break;
        curr = p;
      }
      return curr;
    };

    // 1. Direct match on solar/sunrise IDs or onclick handlers
    const attrMatches = Array.from(
      document.querySelectorAll('[onclick*="solar" i], [onclick*="sunrise" i], [id*="solar" i], [id*="sunrise" i]')
    );
    for (const el of attrMatches) {
      if (el.closest(excludeSel)) continue;
      if (forbidTxt.test(el.textContent || '')) continue;
      return normalizePill(el);
    }

    // 2. Match by sun icon or Sunrise/Sunset/time text in the top bar
    const candidates = Array.from(document.querySelectorAll('button, a, span, div'));
    for (const el of candidates) {
      if (el.closest(excludeSel)) continue;
      if (el.tagName !== 'BUTTON' && el.tagName !== 'A' && el.querySelector('button, a')) continue;

      const txt = (el.textContent || '').trim();
      if (txt.length > 80 || forbidTxt.test(txt)) continue;

      const hasSunIcon = !!el.querySelector('i[class*="fa-sun"], i[class*="sun"]') || /🌅|☀️|🌞/.test(txt);
      const hasSunText = /sunrise|sunset|\b0?[4-8]:\d{2}\b/i.test(txt);
      if (!hasSunIcon && !hasSunText) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || rect.top > 220) continue;

      return normalizePill(el);
    }

    return null;
  }

  function syncCapsuleHeight(el, sunrisePill) {
    if (!el || !sunrisePill) return;
    const rect = sunrisePill.getBoundingClientRect();
    if (!rect || rect.height <= 0) return;

    const targetH = Math.round(rect.height * 100) / 100;
    const sunStyle = window.getComputedStyle(sunrisePill);

    el.style.setProperty('box-sizing', 'border-box', 'important');
    el.style.setProperty('height', `${targetH}px`, 'important');
    el.style.setProperty('min-height', `${targetH}px`, 'important');
    el.style.setProperty('max-height', `${targetH}px`, 'important');
    el.style.setProperty('padding-top', '0px', 'important');
    el.style.setProperty('padding-bottom', '0px', 'important');
    el.style.setProperty('white-space', 'nowrap', 'important');

    if (sunStyle.borderRadius && sunStyle.borderRadius !== '0px') {
      el.style.setProperty('border-radius', sunStyle.borderRadius, 'important');
    }
  }

  function matchSunriseAnimDuration(sunrisePill, updateEl) {
    if (!sunrisePill || !updateEl) return;
    const nodes = [sunrisePill, ...Array.from(sunrisePill.querySelectorAll('*'))];
    for (const node of nodes) {
      const dur = parseFloat(window.getComputedStyle(node).animationDuration || '0');
      if (dur > 0.05 && dur <= 2.5) {
        updateEl.querySelectorAll('.tc-tick-slot').forEach(slot => {
          slot.style.animationDuration = `${dur}s`;
        });
        break;
      }
    }
  }

  function attachSunriseSync(sunrisePill) {
    if (!sunrisePill) return;
    activeSunrisePill = sunrisePill;

    if (typeof ResizeObserver !== 'undefined' && !sunriseResizeObs) {
      sunriseResizeObs = new ResizeObserver(() => {
        const cap = pillRegistry.update?.el || document.getElementById('tc-hub-capsule');
        if (cap && activeSunrisePill) syncCapsuleHeight(cap, activeSunrisePill);
      });
      sunriseResizeObs.observe(sunrisePill);
    }

    if (typeof MutationObserver === 'undefined' || sunriseObserver) return;
    sunriseObserver = new MutationObserver(() => {
      if (sunSyncDebounce) clearTimeout(sunSyncDebounce);
      sunSyncDebounce = setTimeout(() => {
        const now = Date.now();
        if (now - lastSunTickAt < 1000) return;

        const delta = lastSunTickAt ? (now - lastSunTickAt) : 0;
        lastSunTickAt = now;

        const cap = pillRegistry.update?.el || document.getElementById('tc-hub-capsule');
        if (cap && activeSunrisePill) {
          syncCapsuleHeight(cap, activeSunrisePill);
          matchSunriseAnimDuration(activeSunrisePill, cap);
        }

        if (!sunriseSyncLocked && delta >= 1200 && delta <= 20000) {
          sunriseSyncLocked = true;
          if (updateFallbackTimer) { clearTimeout(updateFallbackTimer); updateFallbackTimer = null; }
          if (updateIntervalTimer) { clearInterval(updateIntervalTimer); updateIntervalTimer = null; }
        }

        if (sunriseSyncLocked && pillRegistry.update) {
          stepSinglePill('update');
        }
      }, 40);
    });

    sunriseObserver.observe(sunrisePill, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  function placeBesideSunrise(el, sunrisePill) {
    if (!el || !sunrisePill || !sunrisePill.parentElement) return false;
    if (el === sunrisePill || el.contains(sunrisePill) || sunrisePill.contains(el)) return false;

    el.classList.remove('ml-2');
    const pStyle = window.getComputedStyle(sunrisePill.parentElement);
    const gap = parseFloat(pStyle.columnGap || pStyle.gap || '0') || 0;
    el.style.marginRight = gap === 0 ? '6px' : '';

    // 'beforebegin' puts it directly in front (left) of Sunrise.
    // Change to 'afterend' if you want it on the right side of Sunrise.
    sunrisePill.insertAdjacentElement('beforebegin', el);

    syncCapsuleHeight(el, sunrisePill);
    matchSunriseAnimDuration(sunrisePill, el);
    requestAnimationFrame(() => syncCapsuleHeight(el, sunrisePill));
    attachSunriseSync(sunrisePill);
    return true;
  }

  function ensureHubGlassCapsule() {
    const sunrisePill = findSunrisePill();
    let updateEl = findPillElement(/T&C Update/i, /NEWS HUB|SOS|Headlines|06:40|Sunrise|Sunset/i);

    if (updateEl) {
      updateEl.classList.add('tc-glass-capsule');
      updateEl.classList.remove('hidden');
      updateEl.style.display = 'inline-flex';
      updateEl.innerHTML = `<i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i><span>T&amp;C Update</span>`;
      if (sunrisePill) placeBesideSunrise(updateEl, sunrisePill);
    } else {
      updateEl = document.getElementById('tc-hub-capsule');
      if (!updateEl) {
        updateEl = document.createElement('button');
        updateEl.type = 'button';
        updateEl.id = 'tc-hub-capsule';
        updateEl.className = 'tc-glass-capsule';
        updateEl.innerHTML = `<i class="fa-solid fa-bullhorn text-blue-500 text-[11px]"></i><span>T&amp;C Update</span>`;

        if (!sunrisePill || !placeBesideSunrise(updateEl, sunrisePill)) {
          const brandPill = findPillElement(/NEWS HUB/i, /SOS|Headlines|06:40|USD\/INR/i);
          if (brandPill) {
            updateEl.classList.add('ml-2');
            brandPill.insertAdjacentElement('afterend', updateEl);
          } else {
            return null;
          }
        }
      } else if (sunrisePill) {
        placeBesideSunrise(updateEl, sunrisePill);
      }
    }

    // Retry once in case the Sunrise pill renders slightly later
    if (!sunrisePill && updateEl) {
      setTimeout(() => {
        const delayedSun = findSunrisePill();
        if (delayedSun) placeBesideSunrise(updateEl, delayedSun);
      }, 1500);
    }

    return updateEl;
  }

  function bindPill(key, el, modalKind, keepNativeClick) {
    if (!el || el.dataset.tcTickKey) return;
    el.dataset.tcTickKey = key;
    el.classList.add('tc-tick-bound');

    if (!keepNativeClick && el.hasAttribute('onclick')) {
      el.removeAttribute('onclick');
    }

    const sched = PILL_SCHEDULES[key] || { delay: 2000, interval: 5500, anim: 'tc-anim-slidex' };

    const nativeSlot = document.createElement('span');
    nativeSlot.className = `tc-tick-slot active ${sched.anim}`;
    nativeSlot.setAttribute('data-slot', 'native');
    while (el.firstChild) {
      nativeSlot.appendChild(el.firstChild);
    }
    const altSlot = document.createElement('span');
    altSlot.className = `tc-tick-slot text-[11.5px] font-bold ${sched.anim}`;
    altSlot.setAttribute('data-slot', 'alt');

    el.appendChild(nativeSlot);
    el.appendChild(altSlot);

    if (activeSunrisePill && key === 'update') {
      matchSunriseAnimDuration(activeSunrisePill, el);
    }

    let paused = false;
    el.addEventListener('mouseenter', () => { paused = true; });
    el.addEventListener('mouseleave', () => { paused = false; });

    el.addEventListener('click', (e) => {
      if (keepNativeClick) {
        fixLegacyCricketModalCloseBtn();
        setTimeout(fixLegacyCricketModalCloseBtn, 30);
        setTimeout(fixLegacyCricketModalCloseBtn, 180);
        setTimeout(fixLegacyCricketModalCloseBtn, 500);
        return;
      }
      const innerBtn = e.target.closest('button, a');
      if (innerBtn && innerBtn !== el && el.contains(innerBtn)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (key === 'iss') activeSkySource = 'iss';
      else if (key === 'flights') activeSkySource = 'flights';
      window.openTickerModal(modalKind);
    }, true);

    pillRegistry[key] = {
      el,
      nativeSlot,
      altSlot,
      modalKind,
      animClass: sched.anim,
      idx: 0,
      isPaused: () => paused
    };

    if (key === 'update') {
      updateFallbackTimer = setTimeout(() => {
        if (sunriseSyncLocked) return;
        stepSinglePill(key);
        updateIntervalTimer = setInterval(() => {
          if (!sunriseSyncLocked) stepSinglePill(key);
        }, sched.interval);
        pillTimers.push(updateIntervalTimer);
      }, sched.delay);
      pillTimers.push(updateFallbackTimer);
      return;
    }

    const tId = setTimeout(() => {
      stepSinglePill(key);
      const iId = setInterval(() => stepSinglePill(key), sched.interval);
      pillTimers.push(iId);
    }, sched.delay);
    pillTimers.push(tId);
  }

  function bindAllPills() {
    bindPill('quakes',  findPillElement(/USGS Quakes/i, /USD\/INR|Live Cricket|Flights|ISS Cord/i), 'quakes', false);
    bindPill('fx',      findPillElement(/USD\/INR/i, /USGS Quakes|Live Cricket|Flights|ISS Cord|LIVE EXCHANGE/i), 'fx', false);
    bindPill('update',  ensureHubGlassCapsule(), 'hub', false);
    bindPill('cricket', findPillElement(/Live Cricket/i, /USD\/INR|USGS Quakes|Flights|ISS Cord/i), 'cricket', true);
    bindPill('flights', findPillElement(/Flights\s*:/i, /USD\/INR|USGS Quakes|Live Cricket|ISS Cord/i), 'sky', false);
    bindPill('iss',     findPillElement(/ISS Cord/i, /USD\/INR|USGS Quakes|Live Cricket|Flights/i), 'sky', false);
  }

  /* ---------- Announcements Helper (Always stays visible while active: true) ---------- */
  function getActiveAnnouncements() {
    const list = [];
    TC_ANNOUNCEMENTS.forEach((item, idx) => {
      if (item && item.active) {
        list.push({ ...item, _idx: idx });
      }
    });
    return list;
  }

  /* ---------- Data Fetchers ---------- */
  async function fetchQuakes() {
    try {
      const res = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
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

  /* ---------- Rotation Logic ---------- */
  function isIndiaRegion(lat, lon) {
    return lat >= 6 && lat <= 37 && lon >= 65 && lon <= 99;
  }

  function parseCricketText(rawText) {
    const clean = String(rawText || '').replace(/^Live Cricket:\s*/i, '').trim();
    if (!clean || /syncing|loading/i.test(clean)) return { raw: 'Syncing live cricket...', parts: [] };
    const parts = clean.split('•').map(s => s.trim()).filter(Boolean);
    return { raw: clean, parts };
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function getFramesForKey(key) {
    const reg = pillRegistry[key];
    if (!reg) return [{ type: 'native' }];
    const nativeTxt = (reg.nativeSlot.textContent || '').trim();
    const frames = [{ type: 'native' }];

    if (key === 'quakes' && Array.isArray(quakesCache) && quakesCache.length > 0) {
      let maxQ = quakesCache[0];
      let indiaCount = 0;
      quakesCache.forEach(f => {
        if ((f.properties?.mag || 0) > (maxQ.properties?.mag || 0)) maxQ = f;
        const coords = f.geometry?.coordinates || [];
        if (isIndiaRegion(coords[1], coords[0])) indiaCount++;
      });
      const m = Number(maxQ.properties?.mag || 0).toFixed(1);
      const place = String(maxQ.properties?.place || 'Global').split(' of ').pop().slice(0, 18);
      frames.push({ type: 'alt', html: `<span class="text-red-500"> Max M${esc(m)} • ${esc(place)}</span>` });
      frames.push({ type: 'alt', html: `<span class="${indiaCount > 0 ? 'text-amber-500' : 'text-emerald-600'}">🇮🇳 India Region: ${indiaCount} Quake${indiaCount === 1 ? '' : 's'}</span>` });
    }

    if (key === 'fx' && fxCache && fxCache.INR) {
      const inrPerUsd = fxCache.INR;
      const eurInr = (inrPerUsd / (fxCache.EUR || 0.92)).toFixed(2);
      const aedInr = (inrPerUsd / (fxCache.AED || 3.6725)).toFixed(2);
      const gbpInr = (inrPerUsd / (fxCache.GBP || 0.79)).toFixed(2);
      frames.push({ type: 'alt', html: `<span style="color: var(--text-main);">€ EUR/INR: <b class="text-emerald-600">₹${eurInr}</b></span>` });
      frames.push({ type: 'alt', html: `<span style="color: var(--text-main);">🇦🇪 AED/INR: <b class="text-emerald-600">₹${aedInr}</b></span>` });
      frames.push({ type: 'alt', html: `<span style="color: var(--text-main);">£ GBP/INR: <b class="text-emerald-600">₹${gbpInr}</b></span>` });
    }

    // Only clean labels in capsule — never announcement text!
    if (key === 'update' && hubCache) {
      frames.push({ type: 'alt', html: `<i class="fa-solid fa-briefcase text-emerald-600 text-[11px]"></i><span>${hubCache.activeJobs.length} Jobs Active</span>` });
      frames.push({ type: 'alt', html: `<i class="fa-solid fa-newspaper text-amber-500 text-[11px]"></i><span>${hubCache.bulletins.length} Bulletins</span>` });
    }

    if (key === 'cricket') {
      const parsed = parseCricketText(nativeTxt);
      if (parsed.parts.length >= 2) {
        frames.push({ type: 'alt', html: `<span class="text-emerald-600"> ${esc(parsed.parts[0].slice(0, 34))}</span>` });
        frames.push({ type: 'alt', html: `<span class="text-blue-500"> ${esc(parsed.parts[1].slice(0, 34))}</span>` });
      }
    }

    if (key === 'flights') {
      frames.push({ type: 'alt', html: `<span class="text-blue-500"> Live Airspace • Tap for Sky</span>` });
    }

    if (key === 'iss' && issCache) {
      frames.push({ type: 'alt', html: `<span class="text-indigo-500"> Alt ${Math.round(issCache.altitude)} km • ${Math.round(issCache.velocity).toLocaleString()} km/h</span>` });
      if (userLocation) {
        const dist = haversineKm(userLocation.lat, userLocation.lon, issCache.latitude, issCache.longitude);
        frames.push({ type: 'alt', html: `<span class="text-blue-500"> ${dist.toLocaleString()} km from you</span>` });
      }
    }

    return frames;
  }

  function stepSinglePill(key) {
    const modalOpen = !document.getElementById('tc-ticker-modal')?.classList.contains('hidden');
    if (modalOpen || document.hidden) return;

    const reg = pillRegistry[key];
    if (!reg || reg.isPaused()) return;
    const frames = getFramesForKey(key);
    if (frames.length <= 1) return;

    reg.idx = (reg.idx + 1) % frames.length;
    const f = frames[reg.idx];

    if (f.type === 'native') {
      reg.altSlot.classList.remove('active');
      reg.nativeSlot.classList.remove('active');
      void reg.nativeSlot.offsetWidth;
      reg.nativeSlot.classList.add('active');
    } else {
      reg.nativeSlot.classList.remove('active');
      reg.altSlot.innerHTML = f.html;
      reg.altSlot.classList.remove('active');
      void reg.altSlot.offsetWidth;
      reg.altSlot.classList.add('active');
    }

    if (key === 'update' && activeSunrisePill) {
      syncCapsuleHeight(reg.el, activeSunrisePill);
    }
  }

  /* ---------- Modal Renderers ---------- */
  function timeAgo(ms) {
    const mins = Math.max(1, Math.round((Date.now() - ms) / 60000));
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
      iconEl.innerHTML = '<i class="fa-solid fa-house-crack"></i>';
      titleEl.textContent = 'USGS Live Earthquakes (24h)';
      subEl.textContent = 'Click any quake to view it on your Flights & ISS Radar Map';

      if (!quakesCache) {
        body.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Loading USGS earthquake feed...</div>`;
        return;
      }

      const list = quakesCache.filter(f => {
        const mag = f.properties?.mag || 0;
        const [lon, lat] = f.geometry?.coordinates || [0, 0];
        if (activeQuakeFilter === 'india') return isIndiaRegion(lat, lon);
        if (activeQuakeFilter === 'major') return mag >= 4.5;
        return true;
      }).slice(0, 10);

      body.innerHTML = `
        <div class="flex items-center gap-1.5 mb-3 flex-wrap">
          <button type="button" onclick="setQuakeFilter('all')" class="choice-pill ${activeQuakeFilter === 'all' ? 'selected-red' : ''}">All (${quakesCache.length})</button>
          <button type="button" onclick="setQuakeFilter('india')" class="choice-pill ${activeQuakeFilter === 'india' ? 'selected-red' : ''}">India Region</button>
          <button type="button" onclick="setQuakeFilter('major')" class="choice-pill ${activeQuakeFilter === 'major' ? 'selected-red' : ''}">M4.5+ Strong</button>
        </div>
        <div class="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
          ${list.length > 0 ? list.map(f => {
            const mag = Number(f.properties?.mag || 0).toFixed(1);
            const place = String(f.properties?.place || 'Unknown region');
            const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 0];
            const magCls = mag >= 5 ? 'bg-red-600 text-white' : (mag >= 4 ? 'bg-amber-500 text-white' : 'bg-emerald-500/15 text-emerald-600');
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

      const rates = fxCache || { USD: 1, INR: 92.47, EUR: 0.935, AED: 3.6725, SAR: 3.75, GBP: 0.79, SGD: 1.35 };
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

              <div class="px-3 py-2 rounded-xl border font-extrabold text-xs ${badgeCls}">
                ${esc(ann.title)}
              </div>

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

              ${ann.note ? `
                <p class="text-[11px] italic leading-relaxed" style="color: var(--text-sub);">${esc(ann.note)}</p>
              ` : ''}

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
          <!-- Container 1: T&C Updates -->
          <div class="p-3 rounded-2xl border border-blue-500/30 bg-blue-500/5">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10.5px] font-extrabold text-blue-500 uppercase flex items-center gap-1.5"><i class="fa-solid fa-sparkles"></i> T&amp;C Updates (${activeAnn.length || 1})</span>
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

          <!-- Container 2: T&C Bulletins -->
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

          <!-- Container 3: Posted Jobs -->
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
      titleEl.textContent = activeSkySource === 'iss' ? 'ISS Live Orbital Telemetry' : 'Live Airspace & ISS Telemetry';
      subEl.textContent = 'Active Flights • International Space Station';

      const flightsTxt = (pillRegistry.flights?.nativeSlot?.textContent || 'Flights: Active').replace(/^Flights:\s*/i, '').trim();
      const issDist = (issCache && userLocation)
        ? haversineKm(userLocation.lat, userLocation.lon, issCache.latitude, issCache.longitude)
        : null;

      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
          <div class="p-3.5 rounded-2xl border ${activeSkySource === 'flights' ? 'border-blue-500/45' : ''}" style="background-color: var(--bg-sub); ${activeSkySource !== 'flights' ? 'border-color: var(--border-color);' : ''}">
            <div class="text-[10.5px] font-extrabold uppercase mb-1" style="color: var(--text-sub);">Airspace Monitor</div>
            <div class="text-lg font-black text-blue-500"> ${esc(flightsTxt)}</div>
            <div class="text-[11px] mt-1" style="color: var(--text-sub);">Tracked flights across region</div>
          </div>
          <div class="p-3.5 rounded-2xl border ${activeSkySource === 'iss' ? 'border-indigo-500/45' : ''}" style="background-color: var(--bg-sub); ${activeSkySource !== 'iss' ? 'border-color: var(--border-color);' : ''}">
            <div class="text-[10.5px] font-extrabold uppercase mb-1" style="color: var(--text-sub);">ISS Live Telemetry</div>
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
          <button type="button" onclick="openFlightRadarTab()" class="py-2.5 rounded-xl ${activeSkySource === 'flights' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'border'} text-xs font-extrabold" style="${activeSkySource !== 'flights' ? 'background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);' : ''}">✈️ Focus Flights ↗</button>
          <button type="button" onclick="openIssOnRadarMap()" class="py-2.5 rounded-xl ${activeSkySource === 'iss' ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'border'} text-xs font-extrabold" style="${activeSkySource !== 'iss' ? 'background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);' : ''}">🛰️ Focus ISS on Map ↗</button>
        </div>
      `;
    }
  }

  window.openHubAnnouncement = function (idx) {
    selectedAnnouncementIdx = idx;
    renderTickerModalBody();
  };

  window.backToHubOverview = function () {
    selectedAnnouncementIdx = null;
    renderTickerModalBody();
  };

  window.onAnnouncementButtonClick = function (btnEl) {
    if (btnEl) {
      btnEl.className = 'w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm';
      btnEl.innerHTML = '<i class="fa-solid fa-check"></i> Thank you! Returning...';
    }
    setTimeout(() => {
      selectedAnnouncementIdx = null;
      renderTickerModalBody();
    }, 650);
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
      if (b.closest('.tc-tick-bound, nav, header, #tc-ticker-modal, #tc-solar-modal, #tc-sos-modal')) return false;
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
          if (quakeMarkerRef) {
            try { lMap.removeLayer(quakeMarkerRef); } catch {}
            quakeMarkerRef = null;
          }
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
          if (quakeMarkerRef) {
            try { lMap.removeLayer(quakeMarkerRef); } catch {}
            quakeMarkerRef = null;
          }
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
          if (quakeMarkerRef) {
            try { lMap.removeLayer(quakeMarkerRef); } catch {}
          }
          quakeMarkerRef = window.L.circleMarker([lat, lon], {
            radius: 12,
            color: '#dc2626',
            weight: 3,
            fillColor: '#ef4444',
            fillOpacity: 0.6
          }).addTo(lMap);
          quakeMarkerRef.bindPopup(`<b>M${esc(mag)} Earthquake</b><br>${esc(place)}`).openPopup();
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
      bindAllPills();
      fetchQuakes();
      fetchFxRates();
      fetchHubPulse();
      fetchIss();
    }, 800);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const cap = pillRegistry.update?.el || document.getElementById('tc-hub-capsule');
        if (cap && activeSunrisePill) syncCapsuleHeight(cap, activeSunrisePill);
      });
    }

    window.addEventListener('resize', () => {
      const cap = pillRegistry.update?.el || document.getElementById('tc-hub-capsule');
      if (cap && activeSunrisePill) syncCapsuleHeight(cap, activeSunrisePill);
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
