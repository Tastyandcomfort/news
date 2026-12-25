/* live-extras.js — Chime-Triggered Auto-Load, Micro Auto-Fade NEW Badges, Toast & India Airports Radar */
(function () {
  const GOV_API_BASE = 'https://news-lemon-two.vercel.app';
  const SEEN_KEY = 'tc_prev_seen_titles_v1';
  const CHIME_KEY = 'tc_pref_news_chime';
  const AUTO_SYNC_INTERVAL_MS = 150000; // 2.5 minutes
  const FLIGHTS_APIS = [
    'https://news-39tq.vercel.app/api/flights',
    'https://news-lemon-two.vercel.app/api/flights'
  ];

  const INDIA_AIRPORTS = [
    { code: 'HYD', name: 'RGIA Hyderabad', lat: 17.2403, lon: 78.4294 },
    { code: 'BLR', name: 'Kempegowda Bengaluru', lat: 13.1986, lon: 77.7066 },
    { code: 'DEL', name: 'IGI Delhi', lat: 28.5562, lon: 77.1000 },
    { code: 'BOM', name: 'CSMIA Mumbai', lat: 19.0896, lon: 72.8656 },
    { code: 'MAA', name: 'Chennai Intl', lat: 12.9941, lon: 80.1709 },
    { code: 'CCU', name: 'Kolkata Intl', lat: 22.6520, lon: 88.4463 }
  ];

  const capturedMaps = [];
  let airportLayerGroup = null;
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

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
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

  function hookLeaflet() {
    if (typeof window.L !== 'undefined' && window.L.Map && !window.L.Map._tcExtrasHooked) {
      window.L.Map._tcExtrasHooked = true;
      window.L.Map.addInitHook(function () {
        if (!capturedMaps.includes(this)) capturedMaps.push(this);
      });
    }
  }
  hookLeaflet();

  function getLeafletMap() {
    if (capturedMaps.length > 0) return capturedMaps[capturedMaps.length - 1];
    if (typeof window.L === 'undefined' || !window.L.Map) return null;
    for (const k of ['leafletMap', 'radarMap', 'map']) {
      try { if (window[k] instanceof window.L.Map) return window[k]; } catch {}
    }
    return null;
  }

  /* =========================================================================
     #3: MICRO AUTO-FADING "NEW" BADGES (Never Shown on Ads or Inside Popups)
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
     #5: INDIA AIRPORTS LIVE RADAR & RUNWAY WEATHER
     ========================================================================= */
  function injectAirportsBar() {
    const radarCard = document.querySelector('#view-osint .apple-card');
    const mapWrap = document.getElementById('radar-frame-weather')?.parentElement;
    if (!radarCard || !mapWrap || document.getElementById('tc-airports-bar')) return;

    mapWrap.insertAdjacentHTML('beforebegin', `
      <div id="tc-airports-bar" class="mb-3 p-2.5 rounded-2xl border space-y-2" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[10.5px] font-extrabold uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
            <i class="fa-solid fa-plane-arrival"></i> Live India Airports Radar
          </span>
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${INDIA_AIRPORTS.map((ap) => `
              <button type="button" id="tc-ap-btn-${ap.code}" onclick="tcFocusIndiaAirport('${ap.code}')" class="choice-pill" style="padding:4px 10px;font-size:11px;">${ap.code}</button>
            `).join('')}
          </div>
        </div>
        <div id="tc-airport-live-info" class="hidden text-[11px] pt-1.5 border-t flex flex-wrap items-center justify-between gap-2" style="border-color: var(--border-color); color: var(--text-main);"></div>
      </div>
    `);
  }

  function wxCodeDesc(code) {
    const map = {
      0: 'Clear', 1: 'Mainly Clear', 2: 'Partly Cloudy', 3: 'Cloudy',
      45: 'Fog', 48: 'Fog', 51: 'Drizzle', 61: 'Light Rain',
      63: 'Rain', 65: 'Heavy Rain', 80: 'Showers', 95: 'Thunderstorm'
    };
    return map[code] || 'Fair';
  }

  window.tcFocusIndiaAirport = async function (code) {
    const ap = INDIA_AIRPORTS.find((a) => a.code === code);
    if (!ap) return;

    document.querySelectorAll('#tc-airports-bar .choice-pill').forEach((b) => {
      b.classList.toggle('selected', b.id === `tc-ap-btn-${code}`);
    });

    if (typeof window.switchRadarMap === 'function') {
      window.switchRadarMap('flight');
    }

    const infoBox = document.getElementById('tc-airport-live-info');
    if (infoBox) {
      infoBox.classList.remove('hidden');
      infoBox.innerHTML = `<span><i class="fa-solid fa-spinner fa-spin text-blue-500 mr-1"></i>Syncing live radar &amp; weather for <b>${esc(ap.name)}</b>...</span>`;
    }

    setTimeout(async () => {
      const lMap = getLeafletMap();
      if (lMap && typeof window.L !== 'undefined') {
        try { lMap.invalidateSize(); } catch {}
        lMap.setView([ap.lat, ap.lon], 8, { animate: true });

        if (!airportLayerGroup) airportLayerGroup = window.L.layerGroup().addTo(lMap);
        airportLayerGroup.clearLayers();

        const apMarker = window.L.circleMarker([ap.lat, ap.lon], {
          radius: 9,
          color: '#f59e0b',
          weight: 2.5,
          fillColor: '#fbbf24',
          fillOpacity: 0.75
        }).addTo(airportLayerGroup);
        apMarker.bindPopup(`<b>🛫 ${esc(ap.name)} (${ap.code})</b><br>220 km Live Radar Zone`).openPopup();
      }

      const [flRes, wxRes] = await Promise.allSettled([
        (async () => {
          for (const ep of FLIGHTS_APIS) {
            try {
              const r = await fetch(`${ep}?_ts=${Date.now()}`, { cache: 'no-store' });
              if (r.ok) {
                const d = await r.json();
                if (Array.isArray(d?.states)) return d.states;
              }
            } catch {}
          }
          return null;
        })(),
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${ap.lat}&longitude=${ap.lon}&current=temperature_2m,windspeed_10m,visibility,weathercode&timezone=auto`).then(r => r.ok ? r.json() : null)
      ]);

      const states = flRes.status === 'fulfilled' ? flRes.value : null;
      const wx = wxRes.status === 'fulfilled' ? wxRes.value?.current : null;

      let nearbyCount = 0;
      if (Array.isArray(states)) {
        const nearby = states.filter((f) => {
          const lon = f[5], lat = f[6];
          if (!Number.isFinite(lat) || !Number.isFinite(lon) || f[8]) return false;
          return haversineKm(ap.lat, ap.lon, lat, lon) <= 220;
        });
        nearbyCount = nearby.length;

        if (lMap && airportLayerGroup && typeof window.L !== 'undefined') {
          nearby.slice(0, 40).forEach((f) => {
            const [, callsign, , , , lon, lat, altMeters, , speedMs, trackDeg] = f;
            const heading = trackDeg || 0;
            const icon = window.L.divIcon({
              html: `<div style="transform: rotate(${heading}deg); width: 20px; height: 20px; display: flex; align-items: center; justify-content: center;"><svg viewBox="0 0 24 24" fill="#0071e3" width="18" height="18"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg></div>`,
              className: '',
              iconSize: [20, 20],
              iconAnchor: [10, 10]
            });
            window.L.marker([lat, lon], { icon })
              .bindPopup(`<b>✈️ ${esc(callsign ? callsign.trim() : 'Flight')}</b><br>Alt: ${Math.round(altMeters || 0)} m • ${Math.round((speedMs || 0) * 3.6)} km/h`)
              .addTo(airportLayerGroup);
          });
        }
      }

      const flightsText = Array.isArray(states)
        ? `✈️ <b>${nearbyCount}</b> live flights within 220 km`
        : `✈️ Live radar temporarily unavailable`;

      const wxText = wx
        ? `🌤️ <b>${Math.round(wx.temperature_2m)}°C</b> (${wxCodeDesc(wx.weathercode)}) • Wind: <b>${Math.round(wx.windspeed_10m)} km/h</b>${wx.visibility != null ? ` • Vis: <b>${(wx.visibility / 1000).toFixed(1)} km</b>` : ''}`
        : `🌤️ Weather offline`;

      if (infoBox) {
        infoBox.innerHTML = `<span><b>${esc(ap.name)}:</b> ${flightsText}</span><span>${wxText}</span>`;
      }
    }, 180);
  };

  /* =========================================================================
     #6: NEWSROOM PING CHIME + AUTO-LOAD FEEDS + CLICKABLE "JUST IN" TOAST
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
    toast.className = 'fixed bottom-4 left-3 right-3 sm:right-auto sm:left-4 sm:max-w-sm z-[130] apple-card p-3 shadow-2xl border border-blue-500/40 cursor-pointer flex items-start gap-2.5';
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

        /* 1. Play chime, 2. Auto-load lists so NEW badge appears, 3. Show clickable toast */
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
    hookLeaflet();
    initNewBadgesObserver();
    injectAirportsBar();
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
