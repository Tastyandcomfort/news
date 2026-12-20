/* ticker-hub.js — Staggered Multi-Animation Pills + Rich Popups (Quakes, FX Converter, Hub Pulse, Cricket, Flights & ISS) */
(function () {
  const DEFAULT_HYD = { name: 'Hyderabad', lat: 17.3850, lon: 78.4867 };

  let quakesCache = null;
  let fxCache = null;
  let hubCache = null;
  let issCache = null;
  let activeModalKind = '';
  let activeQuakeFilter = 'all';
  let fxAmount = 100;
  let fxFrom = 'USD';

  const pillRegistry = {};
  const pillTimers = [];

  const PILL_SCHEDULES = {
    update:  { delay: 1200, interval: 6200, anim: 'tc-anim-pop'   },
    fx:      { delay: 2300, interval: 4800, anim: 'tc-anim-slidex' },
    quakes:  { delay: 3400, interval: 5700, anim: 'tc-anim-zoom'  },
    cricket: { delay: 4100, interval: 5100, anim: 'tc-anim-slidey' },
    flights: { delay: 2900, interval: 6800, anim: 'tc-anim-drift' },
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

  function injectTickerStyles() {
    if (document.getElementById('tc-ticker-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-ticker-styles';
    style.textContent = `
      .tc-tick-bound {
        cursor: pointer;
        transition: opacity 0.15s ease, transform 0.15s ease;
      }
      .tc-tick-bound:active { transform: scale(0.97); }
      @keyframes tcAnimPop {
        0%   { opacity: 0; transform: scale(0.92); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes tcAnimSlideX {
        0%   { opacity: 0; transform: translateX(10px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      @keyframes tcAnimSlideY {
        0%   { opacity: 0; transform: translateY(7px); }
        100% { opacity: 1; transform: translateY(0); }
      }
      @keyframes tcAnimZoom {
        0%   { opacity: 0; transform: scale(1.06); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes tcAnimDrift {
        0%   { opacity: 0; transform: translateX(-8px); }
        100% { opacity: 1; transform: translateX(0); }
      }
      .tc-tick-slot {
        display: none;
        align-items: center;
        gap: 5px;
      }
      .tc-tick-slot.active { display: inline-flex; }
      .tc-tick-slot.active.tc-anim-pop    { animation: tcAnimPop    0.36s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .tc-tick-slot.active.tc-anim-slidex { animation: tcAnimSlideX 0.38s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .tc-tick-slot.active.tc-anim-slidey { animation: tcAnimSlideY 0.36s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .tc-tick-slot.active.tc-anim-zoom   { animation: tcAnimZoom   0.38s ease-out both; }
      .tc-tick-slot.active.tc-anim-drift  { animation: tcAnimDrift  0.40s ease-out both; }
    `;
    document.head.appendChild(style);
  }

  function injectTickerModal() {
    if (document.getElementById('tc-ticker-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-ticker-modal" class="hidden fixed inset-0 z-[135] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeTickerModal()">
        <div class="apple-card max-w-xl w-full p-4 sm:p-6 shadow-2xl border my-auto max-h-[92vh] overflow-y-auto" style="border-color: var(--border-color);">
          <div class="flex items-center justify-between pb-3 border-b mb-3" style="border-color: var(--border-color);">
            <div class="flex items-center gap-2.5">
              <div id="tc-ticker-modal-icon" class="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-sm font-bold border border-blue-500/25">
                <i class="fa-solid fa-bolt"></i>
              </div>
              <div>
                <h3 id="tc-ticker-modal-title" class="text-sm font-extrabold" style="color: var(--text-main);">Live Feed</h3>
                <p id="tc-ticker-modal-sub" class="text-[10.5px]" style="color: var(--text-sub);">Real-time telemetry</p>
              </div>
            </div>
            <button type="button" onclick="closeTickerModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div id="tc-ticker-modal-body"></div>
        </div>
      </div>
    `);
  }

  /* ---------- Safe Pill Finder & Non-Destructive Wrapper ---------- */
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

  function bindPill(key, el, modalKind) {
    if (!el || el.dataset.tcTickKey) return;
    el.dataset.tcTickKey = key;
    el.classList.add('tc-tick-bound');

    // Prevent legacy inline onclick (fixes double popup on T&C Update)
    if (el.hasAttribute('onclick')) el.removeAttribute('onclick');

    const sched = PILL_SCHEDULES[key] || { delay: 2000, interval: 5500, anim: 'tc-anim-slidey' };

    const nativeSlot = document.createElement('span');
    nativeSlot.className = `tc-tick-slot active ${sched.anim}`;
    nativeSlot.setAttribute('data-slot', 'native');
    while (el.firstChild) {
      nativeSlot.appendChild(el.firstChild);
    }
    const altSlot = document.createElement('span');
    altSlot.className = `tc-tick-slot text-[11px] font-bold ${sched.anim}`;
    altSlot.setAttribute('data-slot', 'alt');

    el.appendChild(nativeSlot);
    el.appendChild(altSlot);

    let paused = false;
    el.addEventListener('mouseenter', () => { paused = true; });
    el.addEventListener('mouseleave', () => { paused = false; });

    // Capture-phase listener stops any older JS click handlers on the pill itself
    el.addEventListener('click', (e) => {
      const innerBtn = e.target.closest('button, a');
      if (innerBtn && innerBtn !== el && el.contains(innerBtn)) return; // Keep inner refresh buttons working
      e.preventDefault();
      e.stopImmediatePropagation();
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

    // Start independent staggered timer for this pill
    const tId = setTimeout(() => {
      stepSinglePill(key);
      const iId = setInterval(() => stepSinglePill(key), sched.interval);
      pillTimers.push(iId);
    }, sched.delay);
    pillTimers.push(tId);
  }

  function bindAllPills() {
    bindPill('quakes',  findPillElement(/USGS Quakes/i, /USD\/INR|Live Cricket|Flights|ISS Cord/i), 'quakes');
    bindPill('fx',      findPillElement(/USD\/INR/i, /USGS Quakes|Live Cricket|Flights|ISS Cord|LIVE EXCHANGE/i), 'fx');
    bindPill('update',  findPillElement(/T&C Update/i, /NEWS HUB|SOS|Headlines|06:40/i), 'hub');
    bindPill('cricket', findPillElement(/Live Cricket/i, /USD\/INR|USGS Quakes|Flights|ISS Cord/i), 'cricket');
    bindPill('flights', findPillElement(/Flights\s*:/i, /USD\/INR|USGS Quakes|Live Cricket|ISS Cord/i), 'sky');
    bindPill('iss',     findPillElement(/ISS Cord/i, /USD\/INR|USGS Quakes|Live Cricket|Flights/i), 'sky');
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
      const [uRes, jRes, bRes] = await Promise.allSettled([
        fetch(`./tc-update.json?t=${t}`, { cache: 'no-store' }),
        fetch(`./manual-jobs.json?t=${t}`, { cache: 'no-store' }),
        fetch(`./bulletins.json?t=${t}`, { cache: 'no-store' })
      ]);
      const updates = (uRes.status === 'fulfilled' && uRes.value.ok) ? await uRes.value.json() : null;
      const jobsRaw = (jRes.status === 'fulfilled' && jRes.value.ok) ? await jRes.value.json() : [];
      const bulRaw  = (bRes.status === 'fulfilled' && bRes.value.ok) ? await bRes.value.json() : [];

      const jobsArr = Array.isArray(jobsRaw) ? jobsRaw : (Array.isArray(jobsRaw?.jobs) ? jobsRaw.jobs : []);
      const activeJobs = jobsArr.filter(j => !j?.status || String(j.status).toLowerCase() === 'active');
      const bulletins = Array.isArray(bulRaw) ? bulRaw : (Array.isArray(bulRaw?.bulletins) ? bulRaw.bulletins : []);

      hubCache = { updates, activeJobs, bulletins };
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

  /* ---------- Rotation Logic (Per Pill) ---------- */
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
      frames.push({ type: 'alt', html: `<span class="text-red-500">⚠️ Max M${esc(m)} • ${esc(place)}</span>` });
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

    if (key === 'update' && hubCache) {
      frames.push({ type: 'alt', html: `<span>💼 ${hubCache.activeJobs.length} T&amp;C Jobs Active</span>` });
      frames.push({ type: 'alt', html: `<span>📰 ${hubCache.bulletins.length} Bulletins Live</span>` });
    }

    if (key === 'cricket') {
      const parsed = parseCricketText(nativeTxt);
      if (parsed.parts.length >= 2) {
        frames.push({ type: 'alt', html: `<span class="text-emerald-600">🏏 ${esc(parsed.parts[0].slice(0, 34))}</span>` });
        frames.push({ type: 'alt', html: `<span class="text-blue-500">⚡ ${esc(parsed.parts[1].slice(0, 34))}</span>` });
      }
    }

    if (key === 'flights') {
      frames.push({ type: 'alt', html: `<span class="text-blue-500">✈️ Live Airspace • Tap for Sky</span>` });
    }

    if (key === 'iss' && issCache) {
      const dist = haversineKm(DEFAULT_HYD.lat, DEFAULT_HYD.lon, issCache.latitude, issCache.longitude);
      frames.push({ type: 'alt', html: `<span class="text-indigo-500">🛰️ Alt ${Math.round(issCache.altitude)} km • ${Math.round(issCache.velocity).toLocaleString()} km/h</span>` });
      frames.push({ type: 'alt', html: `<span class="text-blue-500">📍 ${dist.toLocaleString()} km from Hyd</span>` });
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
      subEl.textContent = 'Real-time Global & India Region Seismic Feed';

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
            const [lon, lat, depth] = f.geometry?.coordinates || [0, 0, 0];
            const magCls = mag >= 5 ? 'bg-red-600 text-white' : (mag >= 4 ? 'bg-amber-500 text-white' : 'bg-emerald-500/15 text-emerald-600');
            return `
              <div class="p-2.5 rounded-2xl border flex items-center justify-between gap-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="px-2 py-1 rounded-lg text-xs font-black flex-shrink-0 ${magCls}">M${esc(mag)}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">${esc(f.properties?.place || 'Unknown region')}</div>
                    <div class="text-[10.5px]" style="color: var(--text-sub);">${timeAgo(f.properties?.time)} • Depth: ${Math.round(depth)} km</div>
                  </div>
                </div>
                <a href="https://maps.google.com/?q=${lat},${lon}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-blue-600/15 text-blue-500 text-[10.5px] font-bold flex-shrink-0">Map ↗</a>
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
      iconEl.className = 'w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-sm font-bold border border-blue-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-bullhorn"></i>';
      titleEl.textContent = "Today on T&C News Hub";
      subEl.textContent = 'Latest Platform Notice • Bulletins • T&C Jobs';

      if (!hubCache) {
        body.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Loading hub digest...</div>`;
        return;
      }

      const updText = hubCache.updates?.message || hubCache.updates?.title || (Array.isArray(hubCache.updates) ? hubCache.updates[0]?.message || hubCache.updates[0]?.title : '') || 'All live news, radar & safety services active.';
      body.innerHTML = `
        <div class="space-y-3 text-xs">
          <div class="p-3 rounded-2xl border border-blue-500/30 bg-blue-500/10">
            <div class="text-[10.5px] font-extrabold text-blue-500 uppercase mb-1">Latest Notice</div>
            <div class="font-bold" style="color: var(--text-main);">${esc(updText)}</div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-[10.5px] font-extrabold uppercase" style="color: var(--text-sub);">Recent T&amp;C Bulletins (${hubCache.bulletins.length})</span>
              <button type="button" onclick="jumpToBulletin('')" class="text-[10.5px] font-bold text-amber-500 hover:underline">View Bulletins ↗</button>
            </div>
            <div class="space-y-1.5">
              ${hubCache.bulletins.slice(0, 3).map(b => {
                const bTitle = b.title || b.headline || 'Bulletin';
                return `
                  <button type="button" onclick="jumpToBulletin('${esc(bTitle)}')" class="w-full text-left p-2.5 rounded-xl border hover:border-amber-500/45 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-sub); border-color: var(--border-color);">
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

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-[10.5px] font-extrabold uppercase" style="color: var(--text-sub);">Latest Posted Jobs (${hubCache.activeJobs.length})</span>
              <button type="button" onclick="jumpToTabByName('find jobs')" class="text-[10.5px] font-bold text-blue-500 hover:underline">View All Jobs ↗</button>
            </div>
            <div class="space-y-1.5">
              ${hubCache.activeJobs.slice(0, 2).map(j => `
                <button type="button" onclick="jumpToSpecificJob('${esc(j.id || '')}')" class="w-full text-left p-2.5 rounded-xl border hover:border-blue-500/45 flex items-center justify-between gap-2 transition-colors" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                  <div class="min-w-0">
                    <div class="font-extrabold truncate" style="color: var(--text-main);">${esc(j.title)} <span class="text-blue-500">• ${esc(j.company)}</span></div>
                    <div class="text-[10.5px] truncate" style="color: var(--text-sub);">${esc(j.location)} • ${esc(j.salary || '')}</div>
                  </div>
                  <i class="fa-solid fa-chevron-right text-[10px] text-blue-500 flex-shrink-0"></i>
                </button>
              `).join('') || `<div class="text-[11px]" style="color: var(--text-sub);">No active manual jobs.</div>`}
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (activeModalKind === 'cricket') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-sm font-bold border border-emerald-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-baseball-bat-ball"></i>';
      titleEl.textContent = 'Live Cricket Match Center';
      subEl.textContent = 'Auto-Synced from T&C Cricket Feed';

      const nativeTxt = (pillRegistry.cricket?.nativeSlot?.textContent || '').trim();
      const parsed = parseCricketText(nativeTxt);
      body.innerHTML = `
        <div class="p-4 rounded-2xl border mb-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-[10.5px] font-extrabold uppercase text-emerald-600 mb-1.5">Live Match Status</div>
          <div class="text-sm font-black leading-snug" style="color: var(--text-main);">${esc(parsed.parts[0] || parsed.raw)}</div>
          ${parsed.parts[1] ? `<div class="text-xs font-bold text-blue-500 mt-1.5">${esc(parsed.parts[1])}</div>` : ''}
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="refreshCricketFromModal()" class="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"><i class="fa-solid fa-rotate mr-1"></i>Refresh Score</button>
          <a href="https://www.icc-cricket.com/fixtures-and-results" target="_blank" rel="noopener" class="py-2 rounded-xl border text-center text-xs font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">ICC Fixtures ↗</a>
        </div>
      `;
      return;
    }

    if (activeModalKind === 'sky') {
      iconEl.className = 'w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center text-sm font-bold border border-indigo-500/25';
      iconEl.innerHTML = '<i class="fa-solid fa-satellite"></i>';
      titleEl.textContent = 'Live Airspace & ISS Telemetry';
      subEl.textContent = 'Active Flights • International Space Station';

      const flightsTxt = (pillRegistry.flights?.nativeSlot?.textContent || 'Flights: Active').replace(/^Flights:\s*/i, '').trim();
      const issDist = issCache ? haversineKm(DEFAULT_HYD.lat, DEFAULT_HYD.lon, issCache.latitude, issCache.longitude) : null;

      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
          <div class="p-3.5 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div class="text-[10.5px] font-extrabold uppercase mb-1" style="color: var(--text-sub);">Airspace Monitor</div>
            <div class="text-lg font-black text-blue-500">✈️ ${esc(flightsTxt)}</div>
            <div class="text-[11px] mt-1" style="color: var(--text-sub);">Tracked flights across region</div>
          </div>
          <div class="p-3.5 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div class="text-[10.5px] font-extrabold uppercase mb-1" style="color: var(--text-sub);">ISS Live Telemetry</div>
            ${issCache ? `
              <div class="text-xs font-black" style="color: var(--text-main);">${issCache.latitude.toFixed(2)}°, ${issCache.longitude.toFixed(2)}°</div>
              <div class="text-[11px]" style="color: var(--text-sub);">Alt: ${Math.round(issCache.altitude)} km • ${Math.round(issCache.velocity).toLocaleString()} km/h</div>
              <div class="text-[11px] font-bold text-indigo-500 mt-0.5">${issDist.toLocaleString()} km from Hyderabad</div>
            ` : `<div class="text-xs" style="color: var(--text-sub);">Syncing live ISS coordinates...</div>`}
          </div>
        </div>
        <button type="button" onclick="jumpToTabByName('radar')" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold">Open Live Radar Tab ↗</button>
      `;
    }
  }

  window.setQuakeFilter = function (f) { activeQuakeFilter = f; renderTickerModalBody(); };
  window.updateFxAmount = function (val) { fxAmount = Math.max(0, parseFloat(val) || 0); renderTickerModalBody(); };
  window.updateFxFrom = function (cur) { fxFrom = cur; renderTickerModalBody(); };

  window.jumpToTabByName = function (name) {
    window.closeTickerModal();
    const btn = Array.from(document.querySelectorAll('button, a'))
      .find(el => (el.textContent || '').trim().toLowerCase() === name.toLowerCase());
    if (btn) btn.click();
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

  window.refreshCricketFromModal = function () {
    const crEl = pillRegistry.cricket?.el;
    const refreshBtn = crEl?.parentElement?.querySelector('button[onclick*="Cricket"], button[onclick*="cricket"], button i.fa-rotate, button i.fa-arrows-rotate')?.closest('button');
    if (refreshBtn) refreshBtn.click();
    setTimeout(renderTickerModalBody, 900);
  };

  window.openTickerModal = function (kind) {
    activeModalKind = kind;
    renderTickerModalBody();
    document.getElementById('tc-ticker-modal')?.classList.remove('hidden');
    if (kind === 'quakes' && !quakesCache) fetchQuakes();
    if (kind === 'fx' && !fxCache) fetchFxRates();
    if (kind === 'hub') fetchHubPulse();
    if (kind === 'sky' && !issCache) fetchIss();
  };

  window.closeTickerModal = function () {
    activeModalKind = '';
    document.getElementById('tc-ticker-modal')?.classList.add('hidden');
  };

  function init() {
    injectTickerStyles();
    injectTickerModal();
    setTimeout(() => {
      bindAllPills();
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
