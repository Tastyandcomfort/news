/* solar-hub.js — Auto-Rotating Pill + Daylight Bar + 3-Day Weather & AQI + Weather Radar Jump + Moon & Tomorrow Sky Forecast + Global Day/Night */
(function () {
  const CITY_PRESETS = {
    Hyderabad: { name: 'Hyderabad', lat: 17.3850, lon: 78.4867 },
    Delhi:     { name: 'New Delhi', lat: 28.6139, lon: 77.2090 },
    Mumbai:    { name: 'Mumbai',    lat: 19.0760, lon: 72.8777 },
    Bengaluru: { name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
    Chennai:   { name: 'Chennai',   lat: 13.0827, lon: 80.2707 }
  };

  const WORLD_CITIES = [
    { name: 'India',         zone: 'Asia/Kolkata',        code: 'IST' },
    { name: 'Dubai',         zone: 'Asia/Dubai',          code: 'GST' },
    { name: 'Singapore',     zone: 'Asia/Singapore',      code: 'SGT' },
    { name: 'London',        zone: 'Europe/London',       code: 'UK'  },
    { name: 'New York',      zone: 'America/New_York',    code: 'ET'  },
    { name: 'San Francisco', zone: 'America/Los_Angeles', code: 'PT'  }
  ];

  let activeSolarTab = 'weather';
  let clockInterval = null;
  let pillRotateInterval = null;
  let pillHoverPaused = false;
  let pillFrameIdx = 0;
  let weatherCache = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectSolarStyles() {
    if (document.getElementById('tc-solar-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-solar-styles';
    style.textContent = `
      #apple-solar-pill {
        cursor: pointer;
        overflow: hidden;
        transition: transform 0.16s ease, box-shadow 0.16s ease;
      }
      #apple-solar-pill:hover {
        box-shadow: 0 4px 14px rgba(245, 158, 11, 0.22);
      }
      #apple-solar-pill:active {
        transform: scale(0.96);
      }
      @keyframes tcSolarSlideIn {
        0% { opacity: 0; transform: translateX(10px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      .tc-solar-slot {
        display: none;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
      }
      .tc-solar-slot.active {
        display: inline-flex;
        animation: tcSolarSlideIn 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .tc-solar-tab {
        padding: 6px 12px;
        border-radius: 9999px;
        font-size: 11px;
        font-weight: 800;
        border: 1px solid var(--border-color, rgba(148,163,184,0.3));
        background-color: var(--bg-sub, #f1f5f9);
        color: var(--text-sub, #64748b);
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.16s ease;
      }
      .tc-solar-tab.active {
        background: #2563eb;
        border-color: #2563eb;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  function injectSolarModalAndTicker() {
    if (!document.getElementById('tc-solar-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="tc-solar-modal" class="hidden fixed inset-0 z-[133] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeSolarModal()">
          <div class="apple-card max-w-xl w-full p-4 sm:p-6 shadow-2xl border my-auto max-h-[92vh] overflow-y-auto" style="position: relative; border-color: var(--border-color);">
            <button type="button" onclick="closeSolarModal()" aria-label="Close" style="position: absolute; top: 16px; right: 16px; width: 28px; height: 28px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; font-size: 12px; background-color: var(--bg-sub); color: var(--text-sub); border: none; cursor: pointer;">
              <i class="fa-solid fa-xmark"></i>
            </button>
            <div class="pb-3 border-b mb-3" style="display: flex; align-items: center; gap: 10px; padding-right: 40px; border-color: var(--border-color);">
              <div class="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center text-sm font-bold border border-amber-500/25" style="flex-shrink: 0;">
                <i class="fa-solid fa-sun"></i>
              </div>
              <div>
                <h3 class="text-sm font-extrabold" style="color: var(--text-main);">Daylight, Weather &amp; Sky Hub</h3>
                <p class="text-[10.5px]" style="color: var(--text-sub);">3-Day Weather • AQI • Moon &amp; Tomorrow Sky • World Day/Night</p>
              </div>
            </div>

            <div id="tc-solar-daylight-box" class="p-3 rounded-2xl border mb-3" style="background-color: var(--bg-sub); border-color: var(--border-color);"></div>

            <div class="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3">
              <button type="button" data-stab="weather" onclick="setSolarTab('weather')" class="tc-solar-tab active"><i class="fa-solid fa-cloud-sun mr-1"></i>Weather &amp; AQI</button>
              <button type="button" data-stab="sky" onclick="setSolarTab('sky')" class="tc-solar-tab"><i class="fa-solid fa-moon mr-1"></i>Moon &amp; Sky Forecast</button>
              <button type="button" data-stab="world" onclick="setSolarTab('world')" class="tc-solar-tab"><i class="fa-solid fa-earth-asia mr-1"></i>Global Day/Night</button>
            </div>

            <div id="tc-solar-tab-body"></div>
          </div>
        </div>
      `);
    }

    const pill = document.getElementById('apple-solar-pill');
    if (pill && !pill.dataset.solarBound) {
      pill.dataset.solarBound = '1';
      pill.setAttribute('title', 'Tap for Daylight, 3-Day Weather, AQI, Moon Forecast & World Clock');

      const nativeSlot = document.createElement('span');
      nativeSlot.id = 'tc-solar-slot-native';
      nativeSlot.className = 'tc-solar-slot active';
      while (pill.firstChild) {
        nativeSlot.appendChild(pill.firstChild);
      }
      const altSlot = document.createElement('span');
      altSlot.id = 'tc-solar-slot-alt';
      altSlot.className = 'tc-solar-slot text-[11px] font-bold';

      pill.appendChild(nativeSlot);
      pill.appendChild(altSlot);

      pill.addEventListener('mouseenter', () => { pillHoverPaused = true; });
      pill.addEventListener('mouseleave', () => { pillHoverPaused = false; });
      pill.addEventListener('click', () => {
        if (pillFrameIdx === 3) activeSolarTab = 'sky';
        else activeSolarTab = 'weather';
        window.openSolarModal();
      });

      startPillAutoRotation();
    }
  }

  /* ---------- Daylight Progress Math ---------- */
  function parseTimeToTodayMinutes(timeStr, fallbackH, fallbackM) {
    const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!m) return fallbackH * 60 + fallbackM;
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const ap = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function formatDurationMins(totalMins) {
    const m = Math.max(0, Math.round(totalMins));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
  }

  function formatIsoTime12h(isoStr) {
    const m = String(isoStr || '').match(/T(\d{2}):(\d{2})/);
    if (!m) return '—';
    let h = parseInt(m[1], 10);
    const min = m[2];
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${min} ${ap}`;
  }

  function getDaylightStats() {
    const riseTxt = (document.getElementById('pill-sunrise')?.textContent || '').trim();
    const setTxt = (document.getElementById('pill-sunset')?.textContent || '').trim();
    const riseLabel = /AM|PM/i.test(riseTxt) ? riseTxt : '06:40 AM';
    const setLabel = /AM|PM/i.test(setTxt) ? setTxt : '05:46 PM';

    const riseMins = parseTimeToTodayMinutes(riseLabel, 6, 40);
    const setMins = parseTimeToTodayMinutes(setLabel, 17, 46);
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

    const dayTotal = Math.max(1, setMins - riseMins);
    const isDay = nowMins >= riseMins && nowMins <= setMins;
    const pct = isDay ? Math.min(100, Math.max(0, ((nowMins - riseMins) / dayTotal) * 100)) : (nowMins < riseMins ? 0 : 100);

    let shortLabel = '';
    let statusText = '';
    if (isDay) {
      const rem = formatDurationMins(setMins - nowMins);
      shortLabel = `${rem} Daylight Left`;
      statusText = `${rem} of daylight left`;
    } else if (nowMins < riseMins) {
      const rem = formatDurationMins(riseMins - nowMins);
      shortLabel = `Sunrise in ${rem}`;
      statusText = `Night • Sunrise in ${rem}`;
    } else {
      const rem = formatDurationMins(1440 - nowMins + riseMins);
      shortLabel = `Sunrise in ${rem}`;
      statusText = `Night • Sunrise in ${rem}`;
    }

    return { riseLabel, setLabel, dayTotal, isDay, pct, shortLabel, statusText };
  }

  /* ---------- Auto-Rotating Pill Transition ---------- */
  function buildPillFrames() {
    const stats = getDaylightStats();
    const moon = getMoonPhaseInfo(new Date());
    const frames = [
      { type: 'native' },
      {
        type: 'alt',
        html: `<i class="fa-solid ${stats.isDay ? 'fa-hourglass-half text-amber-500' : 'fa-moon text-indigo-400'} text-[11px]"></i><span style="color: var(--text-main);">${esc(stats.shortLabel)}</span>`
      }
    ];

    const cur = weatherCache?.weather?.current;
    if (cur) {
      const wMeta = decodeWeatherCode(cur.weather_code);
      const aqiVal = weatherCache?.aqi?.current?.us_aqi;
      const aqiPart = Number.isFinite(Number(aqiVal)) ? ` • AQI ${Math.round(aqiVal)}` : '';
      const shortCity = weatherCache.loc.name === 'Your Location' ? 'GPS' : String(weatherCache.loc.name || '').slice(0, 10);
      frames.push({
        type: 'alt',
        html: `<i class="fa-solid ${wMeta.icon} text-[11px]"></i><span style="color: var(--text-main);">${Math.round(cur.temperature_2m)}°C ${esc(shortCity)}${esc(aqiPart)}</span>`
      });
    }

    frames.push({
      type: 'alt',
      html: `<span>${moon.emoji}</span><span style="color: var(--text-main);">Moon ${moon.illumPct}% • Sky</span>`
    });

    return frames;
  }

  function advancePillFrame() {
    const modalOpen = !document.getElementById('tc-solar-modal')?.classList.contains('hidden');
    if (pillHoverPaused || modalOpen || document.hidden) return;

    const nativeSlot = document.getElementById('tc-solar-slot-native');
    const altSlot = document.getElementById('tc-solar-slot-alt');
    if (!nativeSlot || !altSlot) return;

    const frames = buildPillFrames();
    pillFrameIdx = (pillFrameIdx + 1) % frames.length;
    const frame = frames[pillFrameIdx];

    if (frame.type === 'native') {
      altSlot.classList.remove('active');
      nativeSlot.classList.remove('active');
      void nativeSlot.offsetWidth;
      nativeSlot.classList.add('active');
    } else {
      nativeSlot.classList.remove('active');
      altSlot.innerHTML = frame.html;
      altSlot.classList.remove('active');
      void altSlot.offsetWidth;
      altSlot.classList.add('active');
    }
  }

  function startPillAutoRotation() {
    clearInterval(pillRotateInterval);
    pillRotateInterval = setInterval(advancePillFrame, 4600);

    setTimeout(() => {
      if (navigator.permissions && navigator.geolocation) {
        navigator.permissions.query({ name: 'geolocation' }).then(res => {
          if (res.state === 'granted' && !localStorage.getItem('tc_gps_lat')) {
            navigator.geolocation.getCurrentPosition(pos => {
              localStorage.setItem('tc_gps_lat', pos.coords.latitude.toFixed(4));
              localStorage.setItem('tc_gps_lon', pos.coords.longitude.toFixed(4));
              if (!localStorage.getItem('tc_pref_weather-city')) {
                localStorage.setItem('tc_pref_weather-city', 'GPS_Auto');
              }
              fetchWeatherAndAqi(false);
            }, () => { fetchWeatherAndAqi(false); }, { timeout: 3000 });
            return;
          }
          if (!weatherCache) fetchWeatherAndAqi(false);
        }).catch(() => { if (!weatherCache) fetchWeatherAndAqi(false); });
      } else if (!weatherCache) {
        fetchWeatherAndAqi(false);
      }
    }, 1400);
  }

  function renderDaylightBar() {
    const box = document.getElementById('tc-solar-daylight-box');
    if (!box) return;
    const stats = getDaylightStats();

    box.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold mb-2 flex-wrap">
        <span class="${stats.isDay ? 'text-amber-500' : 'text-indigo-400'}">
          <i class="fa-solid ${stats.isDay ? 'fa-sun' : 'fa-moon'} mr-1"></i>${esc(stats.statusText)}
        </span>
        <span style="color: var(--text-sub);">Day Length: ${esc(formatDurationMins(stats.dayTotal))}</span>
      </div>
      <div class="relative h-2.5 rounded-full overflow-hidden mb-1.5" style="background-color: var(--bg-card); border: 1px solid var(--border-color);">
        <div class="h-full rounded-full" style="width: ${stats.pct.toFixed(1)}%; background: ${stats.isDay ? 'linear-gradient(90deg,#fbbf24,#f97316)' : 'linear-gradient(90deg,#334155,#475569)'};"></div>
      </div>
      <div class="flex items-center justify-between text-[10.5px] font-bold" style="color: var(--text-sub);">
        <span>☀️ Sunrise: <b style="color: var(--text-main);">${esc(stats.riseLabel)}</b></span>
        <span>🌅 Sunset: <b style="color: var(--text-main);">${esc(stats.setLabel)}</b></span>
      </div>
    `;
  }

  /* ---------- Weather & AQI (3-Day Forecast + Open Weather Radar) ---------- */
  function getActiveWeatherLocation() {
    const gpsLat = parseFloat(localStorage.getItem('tc_gps_lat'));
    const gpsLon = parseFloat(localStorage.getItem('tc_gps_lon'));
    const prefCity = localStorage.getItem('tc_pref_weather-city');
    if ((prefCity === 'GPS_Auto' || !prefCity) && Number.isFinite(gpsLat) && Number.isFinite(gpsLon)) {
      return { name: 'Your Location', lat: gpsLat, lon: gpsLon };
    }
    return CITY_PRESETS[prefCity] || CITY_PRESETS.Hyderabad;
  }

  function decodeWeatherCode(code) {
    const c = Number(code);
    if (c === 0) return { label: 'Clear Sky', icon: 'fa-sun text-amber-500' };
    if (c <= 3) return { label: 'Partly Cloudy', icon: 'fa-cloud-sun text-amber-400' };
    if (c === 45 || c === 48) return { label: 'Fog / Mist', icon: 'fa-smog text-slate-400' };
    if (c >= 51 && c <= 67) return { label: 'Rain / Drizzle', icon: 'fa-cloud-rain text-blue-500' };
    if (c >= 80 && c <= 82) return { label: 'Rain Showers', icon: 'fa-cloud-showers-heavy text-blue-600' };
    if (c >= 95) return { label: 'Thunderstorm', icon: 'fa-cloud-bolt text-purple-500' };
    return { label: 'Cloudy', icon: 'fa-cloud text-slate-400' };
  }

  function describeAqi(aqi) {
    const v = Number(aqi);
    if (!Number.isFinite(v)) return { label: 'Unavailable', cls: 'text-slate-400', tip: 'AQI data unavailable offline.' };
    if (v <= 50) return { label: 'Good', cls: 'text-emerald-500', tip: 'Clean air — great for outdoor walks.' };
    if (v <= 100) return { label: 'Moderate', cls: 'text-amber-500', tip: 'Acceptable air quality for most people.' };
    if (v <= 150) return { label: 'Sensitive Risk', cls: 'text-orange-500', tip: 'Sensitive groups should limit heavy outdoor activity.' };
    return { label: 'Unhealthy', cls: 'text-red-500', tip: 'Wear a mask outdoors & avoid prolonged traffic exposure.' };
  }

  async function fetchWeatherAndAqi(forceGps) {
    let loc = getActiveWeatherLocation();
    if (forceGps && navigator.geolocation) {
      try {
        const pos = await new Promise((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 5000 })
        );
        localStorage.setItem('tc_gps_lat', pos.coords.latitude.toFixed(4));
        localStorage.setItem('tc_gps_lon', pos.coords.longitude.toFixed(4));
        localStorage.setItem('tc_pref_weather-city', 'GPS_Auto');
        loc = { name: 'Your Location', lat: pos.coords.latitude, lon: pos.coords.longitude };
      } catch {}
    }

    const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,uv_index,cloud_cover&hourly=precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=3`;
    const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}&current=us_aqi,pm2_5`;

    try {
      const [wRes, aRes] = await Promise.allSettled([fetch(wUrl), fetch(aUrl)]);
      let weather = null, aqi = null;
      if (wRes.status === 'fulfilled' && wRes.value.ok) weather = await wRes.value.json();
      if (aRes.status === 'fulfilled' && aRes.value.ok) aqi = await aRes.value.json();

      weatherCache = { loc, weather, aqi, fetchedAt: Date.now() };
      if (!document.getElementById('tc-solar-modal')?.classList.contains('hidden')) {
        renderSolarTabBody();
      }
    } catch {}
  }

  window.switchSolarCity = function (cityKey) {
    localStorage.setItem('tc_pref_weather-city', cityKey);
    weatherCache = null;
    renderSolarTabBody();
    fetchWeatherAndAqi(false);
  };

  window.useSolarGps = function () {
    weatherCache = null;
    renderSolarTabBody();
    fetchWeatherAndAqi(true);
  };

  window.openWeatherRadarTab = function () {
    window.closeSolarModal();
    const radarNav = Array.from(document.querySelectorAll('nav button, button, a'))
      .find(el => !el.closest('#tc-solar-modal, #tc-sos-modal, #tc-ticker-modal') && (el.textContent || '').trim().toLowerCase() === 'radar');
    if (radarNav) radarNav.click();

    setTimeout(() => {
      const btns = Array.from(document.querySelectorAll('button, a'));
      const weatherSub = btns.find(b => {
        if (b.closest('nav, header, #tc-solar-modal, #tc-sos-modal, #tc-ticker-modal')) return false;
        const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
        return /^weather$/i.test(txt);
      });
      if (weatherSub) weatherSub.click();
    }, 160);
  };

  /* ---------- Moon Phase & Next-Day Sky Prediction ---------- */
  function getMoonPhaseInfo(date) {
    const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
    const synodicMonth = 29.530588853;
    const daysSince = (date.getTime() - knownNewMoon) / 86400000;
    const lunations = daysSince / synodicMonth;
    const frac = lunations - Math.floor(lunations);
    const ageDays = frac * synodicMonth;
    const illumPct = Math.round(((1 - Math.cos(frac * 2 * Math.PI)) / 2) * 100);

    const daysToFull = frac <= 0.5 ? (0.5 - frac) * synodicMonth : (1.5 - frac) * synodicMonth;
    const daysToNew = (1.0 - frac) * synodicMonth;
    const fullDate = new Date(date.getTime() + daysToFull * 86400000);
    const newDate = new Date(date.getTime() + daysToNew * 86400000);
    const fmtShort = (d) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(d);

    let name = 'New Moon', emoji = '🌑';
    if (frac < 0.03 || frac > 0.97) { name = 'New Moon'; emoji = '🌑'; }
    else if (frac < 0.22) { name = 'Waxing Crescent'; emoji = '🌒'; }
    else if (frac < 0.28) { name = 'First Quarter'; emoji = '🌓'; }
    else if (frac < 0.47) { name = 'Waxing Gibbous'; emoji = '🌔'; }
    else if (frac < 0.53) { name = 'Full Moon'; emoji = '🌕'; }
    else if (frac < 0.72) { name = 'Waning Gibbous'; emoji = '🌖'; }
    else if (frac < 0.78) { name = 'Last Quarter'; emoji = '🌗'; }
    else { name = 'Waning Crescent'; emoji = '🌘'; }

    return {
      name,
      emoji,
      illumPct,
      ageDays: ageDays.toFixed(1),
      daysToFull: Math.round(daysToFull),
      fullDateStr: fmtShort(fullDate),
      daysToNew: Math.round(daysToNew),
      newDateStr: fmtShort(newDate)
    };
  }

  /* ---------- Global Day/Night Clock ---------- */
  function getCityClockStatus(zone) {
    const now = new Date();
    const timeStr = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: true }).format(now);
    const dayStr = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: '2-digit', month: 'short' }).format(now);
    const hour24 = parseInt(new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hour12: false }).format(now), 10) % 24;

    let badge = ' Night', badgeCls = 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30', note = 'Sleeping hours';
    if (hour24 >= 6 && hour24 < 9) { badge = ' Morning'; badgeCls = 'bg-amber-500/15 text-amber-500 border-amber-500/30'; note = 'Morning start'; }
    else if (hour24 >= 9 && hour24 < 18) { badge = ' Daytime'; badgeCls = 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'; note = 'Active / Office hours'; }
    else if (hour24 >= 18 && hour24 < 22) { badge = ' Evening'; badgeCls = 'bg-orange-500/15 text-orange-500 border-orange-500/30'; note = 'Evening hours'; }

    return { timeStr, dayStr, badge, badgeCls, note };
  }

  /* ---------- Tab Rendering ---------- */
  function renderSolarTabBody() {
    const body = document.getElementById('tc-solar-tab-body');
    if (!body) return;

    if (activeSolarTab === 'weather') {
      const activeLoc = getActiveWeatherLocation();
      const prefCity = localStorage.getItem('tc_pref_weather-city') || (activeLoc.name === 'Your Location' ? 'GPS_Auto' : 'Hyderabad');
      const citySelector = `
        <div class="flex items-center justify-between gap-2 mb-3 flex-wrap">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${Object.keys(CITY_PRESETS).map(c => `
              <button type="button" onclick="switchSolarCity('${c}')" class="px-2 py-1 rounded-lg text-[10.5px] font-bold border ${prefCity === c ? 'bg-blue-600 text-white border-blue-600' : ''}" style="${prefCity !== c ? 'background-color: var(--bg-sub); color: var(--text-sub); border-color: var(--border-color);' : ''}">${c}</button>
            `).join('')}
          </div>
          <button type="button" onclick="useSolarGps()" class="px-2.5 py-1 rounded-lg ${prefCity === 'GPS_Auto' ? 'bg-blue-600 text-white' : 'bg-blue-600/15 text-blue-500 border border-blue-500/25'} text-[10.5px] font-bold"><i class="fa-solid fa-crosshairs mr-1"></i>Use GPS</button>
        </div>
      `;

      if (!weatherCache) {
        body.innerHTML = `${citySelector}<div class="p-6 text-center text-xs rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Fetching live weather &amp; AQI...</div>`;
        return;
      }

      const cur = weatherCache.weather?.current;
      const daily = weatherCache.weather?.daily;
      if (!cur) {
        body.innerHTML = `${citySelector}<div class="p-4 text-center text-xs rounded-2xl border text-amber-500 mb-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">Weather feed offline right now. Daylight bar, Moon &amp; World Clock still work!</div><button type="button" onclick="openWeatherRadarTab()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold">🗺️ Open Weather Radar ↗</button>`;
        return;
      }

      const wMeta = decodeWeatherCode(cur.weather_code);
      const hrIdx = new Date().getHours();
      const rainProb = weatherCache.weather?.hourly?.precipitation_probability?.[hrIdx] ?? 0;
      const usAqi = weatherCache.aqi?.current?.us_aqi;
      const pm25 = weatherCache.aqi?.current?.pm2_5;
      const aqiInfo = describeAqi(usAqi);

      const forecastDays = Array.isArray(daily?.time) ? daily.time.slice(0, 3).map((iso, i) => {
        const dLabel = i === 0 ? 'Today' : (i === 1 ? 'Tomorrow' : new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' }).format(new Date(iso + 'T12:00:00')));
        const dm = decodeWeatherCode(daily.weather_code?.[i] ?? 0);
        const hi = Math.round(daily.temperature_2m_max?.[i] ?? cur.temperature_2m);
        const lo = Math.round(daily.temperature_2m_min?.[i] ?? cur.temperature_2m);
        const rp = daily.precipitation_probability_max?.[i] ?? 0;
        return { dLabel, dm, hi, lo, rp };
      }) : [];

      body.innerHTML = `
        ${citySelector}
        <div class="p-3.5 rounded-2xl border mb-2.5 flex items-center justify-between gap-3 flex-wrap" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center gap-3">
            <i class="fa-solid ${wMeta.icon} text-3xl"></i>
            <div>
              <div class="text-xl font-black" style="color: var(--text-main);">${Math.round(cur.temperature_2m)}°C <span class="text-xs font-bold" style="color: var(--text-sub);">(${esc(wMeta.label)})</span></div>
              <div class="text-[11px]" style="color: var(--text-sub);">${esc(weatherCache.loc.name)} • Feels like ${Math.round(cur.apparent_temperature)}°C</div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-bold" style="color: var(--text-main);">
            <span> Rain: ${rainProb}%</span>
            <span> Humidity: ${cur.relative_humidity_2m}%</span>
            <span> Wind: ${Math.round(cur.wind_speed_10m)} km/h</span>
            <span> UV Index: ${cur.uv_index ?? '—'}</span>
          </div>
        </div>

        <div class="p-3 rounded-2xl border mb-2.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-xs font-extrabold" style="color: var(--text-main);">
            Air Quality (AQI): <span class="${aqiInfo.cls} font-black">${Number.isFinite(Number(usAqi)) ? Math.round(usAqi) : '—'} (${aqiInfo.label})</span>
          </div>
          <div class="text-[11px] mt-0.5" style="color: var(--text-sub);">${aqiInfo.tip}${pm25 != null ? ` • PM2.5: ${pm25} µg/m³` : ''}</div>
        </div>

        ${forecastDays.length > 0 ? `
          <div class="grid grid-cols-3 gap-2 mb-3">
            ${forecastDays.map(d => `
              <div class="p-2.5 rounded-2xl border text-center" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                <div class="text-[10.5px] font-extrabold" style="color: var(--text-sub);">${esc(d.dLabel)}</div>
                <i class="fa-solid ${d.dm.icon} text-lg my-1"></i>
                <div class="text-xs font-black" style="color: var(--text-main);">${d.hi}° / <span style="color: var(--text-sub);">${d.lo}°</span></div>
                <div class="text-[10px] font-bold text-blue-500"> ${d.rp}%</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <button type="button" onclick="openWeatherRadarTab()" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-cloud-sun-rain"></i> Open Weather Radar ↗
        </button>
      `;
      return;
    }

    if (activeSolarTab === 'sky') {
      const moon = getMoonPhaseInfo(new Date());
      const setTxt = (document.getElementById('pill-sunset')?.textContent || '').trim();
      const setMins = parseTimeToTodayMinutes(/AM|PM/i.test(setTxt) ? setTxt : '05:46 PM', 17, 46);
      const darkMins = setMins + 26;
      const dh = Math.floor(darkMins / 60) % 24;
      const dm = String(darkMins % 60).padStart(2, '0');
      const darkStr = `${String(dh % 12 || 12).padStart(2, '0')}:${dm} ${dh >= 12 ? 'PM' : 'AM'}`;

      const daily = weatherCache?.weather?.daily;
      const tmrRise = daily?.sunrise?.[1] ? formatIsoTime12h(daily.sunrise[1]) : null;
      const tmrSet = daily?.sunset?.[1] ? formatIsoTime12h(daily.sunset[1]) : null;
      const tmrMax = daily?.temperature_2m_max?.[1] != null ? Math.round(daily.temperature_2m_max[1]) : null;
      const tmrMin = daily?.temperature_2m_min?.[1] != null ? Math.round(daily.temperature_2m_min[1]) : null;
      const tmrRain = daily?.precipitation_probability_max?.[1] ?? null;
      const cloudPct = weatherCache?.weather?.current?.cloud_cover;

      let skyVisText = 'Connect online for cloud cover';
      if (Number.isFinite(Number(cloudPct))) {
        const c = Math.round(cloudPct);
        skyVisText = c <= 25 ? `Clear Sky (${c}% clouds) • Ideal for moon viewing` : (c <= 60 ? `Partly Clear (${c}% clouds)` : `Overcast (${c}% clouds)`);
      }

      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="p-3.5 rounded-2xl border flex flex-col justify-between" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div>
              <div class="text-[10.5px] font-extrabold uppercase tracking-wider mb-1.5" style="color: var(--text-sub);">Tonight's Moon Phase</div>
              <div class="flex items-center gap-3">
                <span class="text-3xl">${moon.emoji}</span>
                <div>
                  <div class="text-xs font-black" style="color: var(--text-main);">${esc(moon.name)}</div>
                  <div class="text-[11px]" style="color: var(--text-sub);">${moon.illumPct}% Illuminated • Age ${moon.ageDays}d</div>
                </div>
              </div>
            </div>
            <div class="text-[10.5px] mt-3 pt-2 border-t space-y-1" style="border-color: var(--border-color); color: var(--text-sub);">
              <div> Full Moon: <b style="color: var(--text-main);">${moon.daysToFull === 0 ? 'Tonight!' : `in ${moon.daysToFull}d (${esc(moon.fullDateStr)})`}</b></div>
              <div> New Moon: <b style="color: var(--text-main);">${moon.daysToNew === 0 ? 'Tonight!' : `in ${moon.daysToNew}d (${esc(moon.newDateStr)})`}</b></div>
              <div> Dark Sky starts: <b style="color: var(--text-main);">${esc(darkStr)}</b></div>
            </div>
          </div>

          <div class="p-3.5 rounded-2xl border flex flex-col justify-between" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div>
              <div class="text-[10.5px] font-extrabold uppercase tracking-wider mb-1.5" style="color: var(--text-sub);">Tomorrow's Sun &amp; Sky</div>
              ${tmrRise ? `
                <div class="text-xs font-extrabold space-y-1" style="color: var(--text-main);">
                  <div> Tomorrow Sunrise: <span class="text-amber-500">${esc(tmrRise)}</span></div>
                  <div> Tomorrow Sunset: <span class="text-orange-500">${esc(tmrSet)}</span></div>
                  ${tmrMax !== null ? `<div> Forecast: ${tmrMax}° / ${tmrMin}°C •  ${tmrRain}%</div>` : ''}
                </div>
              ` : `<div class="text-[11px]" style="color: var(--text-sub);">Connect online to load tomorrow's exact sunrise &amp; weather prediction.</div>`}
            </div>
            <div class="text-[10.5px] mt-3 pt-2 border-t" style="border-color: var(--border-color); color: var(--text-sub);">
               <b style="color: var(--text-main);">Visibility:</b> ${esc(skyVisText)}
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (activeSolarTab === 'world') {
      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${WORLD_CITIES.map(c => {
            const st = getCityClockStatus(c.zone);
            return `
              <div class="p-3 rounded-2xl border flex items-center justify-between gap-2" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                <div>
                  <div class="text-xs font-extrabold" style="color: var(--text-main);">${esc(c.name)} <span class="text-[10px] font-semibold" style="color: var(--text-sub);">(${esc(c.code)})</span></div>
                  <div class="text-[10.5px]" style="color: var(--text-sub);">${esc(st.dayStr)} • ${esc(st.note)}</div>
                </div>
                <div class="text-right">
                  <div class="text-sm font-black" style="color: var(--text-main);">${esc(st.timeStr)}</div>
                  <span class="inline-block px-2 py-0.5 rounded-full border text-[9.5px] font-bold ${st.badgeCls}">${st.badge}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
  }

  window.setSolarTab = function (tab) {
    activeSolarTab = tab;
    document.querySelectorAll('#tc-solar-modal .tc-solar-tab').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-stab') === tab);
    });
    renderSolarTabBody();
    if ((tab === 'weather' || tab === 'sky') && !weatherCache) fetchWeatherAndAqi(false);
  };

  window.openSolarModal = function () {
    document.querySelectorAll('#tc-solar-modal .tc-solar-tab').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-stab') === activeSolarTab);
    });
    renderDaylightBar();
    renderSolarTabBody();
    document.getElementById('tc-solar-modal')?.classList.remove('hidden');

    if (!weatherCache) fetchWeatherAndAqi(false);

    clearInterval(clockInterval);
    clockInterval = setInterval(() => {
      if (document.getElementById('tc-solar-modal')?.classList.contains('hidden')) return;
      renderDaylightBar();
      if (activeSolarTab === 'world') renderSolarTabBody();
    }, 10000);
  };

  window.closeSolarModal = function () {
    clearInterval(clockInterval);
    clockInterval = null;
    document.getElementById('tc-solar-modal')?.classList.add('hidden');
  };

  function init() {
    injectSolarStyles();
    injectSolarModalAndTicker();
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.closeSolarModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
