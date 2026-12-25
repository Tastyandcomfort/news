/* live-extras.js — #3 NEW Since Last Visit Badges + #5 Live India Airports Radar + #6 Newsroom Ping Chime */
(function () {
  const SEEN_KEY = 'tc_prev_seen_titles_v1';
  const CHIME_KEY = 'tc_pref_news_chime';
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
  let selectedAirport = null;
  let audioCtx = null;
  let bootTime = Date.now();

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

  /* Capture Leaflet map instance immediately before DOMContentLoaded */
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
     #3: "NEW" SINCE LAST VISIT BADGES (Headlines, Bulletins, Jobs, Wanted)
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
      const arr = Array.from(currSessionTitles).slice(-220);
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
          ` <span class="tc-new-badge inline-block ml-1.5 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black tracking-wide align-middle">NEW</span>`
        );
      }
    });
  }

  function scanForNewBadges() {
    tagNewCardsInContainer('news-feed-container', 'h4');
    tagNewCardsInContainer('job-listings-container', 'h4');
    tagNewCardsInContainer('wanted-directory-container', 'h4');
    tagNewCardsInContainer('bulletin-home-card', 'h4');
    if (isFirstVisitEver) saveSeenSnapshot();
  }

  function initNewBadgesObserver() {
    if (typeof MutationObserver === 'undefined') return;
    let timer = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(scanForNewBadges, 120);
    };
    ['news-feed-container', 'job-listings-container', 'wanted-directory-container', 'bulletin-home-card'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(schedule).observe(el, { childList: true });
    });
    setTimeout(scanForNewBadges, 1200);
    setInterval(saveSeenSnapshot, 30000);
    window.addEventListener('pagehide', saveSeenSnapshot);
  }

  /* =========================================================================
     #5: INDIA AIRPORTS LIVE RADAR & RUNWAY WEATHER (Real /api/flights + Open-Meteo)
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
    selectedAirport = ap;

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
              .bindPopup(`<b> ${esc(callsign ? callsign.trim() : 'Flight')}</b><br>Alt: ${Math.round(altMeters || 0)} m • ${Math.round((speedMs || 0) * 3.6)} km/h`)
              .addTo(airportLayerGroup);
          });
        }
      }

      const flightsText = Array.isArray(states)
        ? ` <b>${nearbyCount}</b> live flights within 220 km`
        : ` Live radar temporarily unavailable`;

      const wxText = wx
        ? `🌤️ <b>${Math.round(wx.temperature_2m)}°C</b> (${wxCodeDesc(wx.weathercode)}) • Wind: <b>${Math.round(wx.windspeed_10m)} km/h</b>${wx.visibility != null ? ` • Vis: <b>${(wx.visibility / 1000).toFixed(1)} km</b>` : ''}`
        : ` Weather offline`;

      if (infoBox) {
        infoBox.innerHTML = `<span><b>${esc(ap.name)}:</b> ${flightsText}</span><span>${wxText}</span>`;
      }
    }, 180);
  };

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
    hookLeaflet();
    initNewBadgesObserver();
    injectAirportsBar();
    injectChimeToggleIntoSettings();
    watchBreakingFlashUpdates();

    // Retry injecting chime toggle in case settings-hub initializes slightly later
    setTimeout(injectChimeToggleIntoSettings, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
