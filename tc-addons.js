
/* T&C News Hub — Bulletins, State Selector, Live Press Releases, Most Wanted, Apple Reader & Way2News 3D Quick News */
(function () {
  const GOV_API_BASE = 'https://news-lemon-two.vercel.app';
  const SHARE_LINK_BASE = 'https://tc-news.vercel.app';
  const FS_API_KEY = 'AIzaSyAOn8eFL_CMGuYVeEa9hfpdkHRxZpjacqU';
  const FS_DOC_PATH = 'projects/news-61e62/databases/(default)/documents';
  const FS_BASE = `https://firestore.googleapis.com/v1/${FS_DOC_PATH}`;
  const AUTO_SYNC_MS = 12 * 60 * 60 * 1000;
  window.tcNewsRegistry = window.tcNewsRegistry || {};

  // Selected State for Headlines ("local" scope) — defaults to Telangana
  const INDIAN_STATES_AND_UTS = [
    'Telangana', 'Andhra Pradesh', 'Karnataka', 'Tamil Nadu', 'Kerala',
    'Maharashtra', 'Delhi', 'Uttar Pradesh', 'West Bengal', 'Gujarat',
    'Rajasthan', 'Bihar', 'Madhya Pradesh', 'Punjab', 'Haryana',
    'Odisha', 'Assam', 'Jharkhand', 'Chhattisgarh', 'Uttarakhand',
    'Himachal Pradesh', 'Goa', 'Jammu & Kashmir', 'Chandigarh',
    'Puducherry', 'Tripura', 'Manipur', 'Meghalaya', 'Nagaland',
    'Arunachal Pradesh', 'Mizoram', 'Sikkim', 'Ladakh',
    'Andaman & Nicobar Islands', 'Lakshadweep', 'Dadra & Nagar Haveli and Daman & Diu'
  ];
  let currentSelectedState = localStorage.getItem('tc_selected_state') || 'Telangana';
  if (!INDIAN_STATES_AND_UTS.includes(currentSelectedState)) currentSelectedState = 'Telangana';

  const headlinesSeenNorms = new Set();
  const headlinesSeenLinks = new Set();

  let currentReaderStory = null;
  let bulletinsDataset = [];
  let currentBulletin = null;
  let isBulletinArchiveView = false;

  let pressInitialized = false;
  let lastPressSyncAt = 0;
  let pressAutoSyncTimer = null;
  let currentPressCategory = 'all';
  let currentPibRegid = '3';
  let currentMinistryId = '';
  let currentSpaceFilter = 'ALL';
  let currentPoliceState = 'ALL';
  let customPressReleases = [];
  let pressLiveItems = [];
  let pressStatusNotes = [];
  let pibRegionsList = [];
  let pibMinistriesList = [];

  let lastWantedSyncAt = 0;
  let wantedAutoSyncTimer = null;
  const liveWantedBuckets = { nia: [], ed: [], cbi: [], interpol: [], fbi: [] };
  let liveNiaStatus = { ok: false, error: '' };
  let liveInterpolStatus = { ok: false, error: '' };
  let liveEdStatus = { ok: false, error: '' };
  let liveCbiData = { ok: false, directAccessible: false, items: [], redNotices: [], error: '' };
  let missingDataset = [];
  let missingSourcesMeta = {};

  function normalizeHeadlineKey(title) {
    return String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 72);
  }

  function recordExternalStorySeen(title, link) {
    const k = normalizeHeadlineKey(title);
    if (k) headlinesSeenNorms.add(k);
    if (link && link !== '#') headlinesSeenLinks.add(String(link).trim());
  }

  function countryNameBrowser(code) {
    if (!code) return '';
    try {
      if (typeof Intl !== 'undefined' && Intl.DisplayNames) {
        return new Intl.DisplayNames(['en'], { type: 'region' }).of(String(code).toUpperCase()) || code;
      }
    } catch {}
    return code;
  }

  const STATE_POLICE_PORTALS = [
    { key: 'ALL', name: 'All Live Police Feeds (Delhi, Kerala & Chandigarh)', url: 'https://digitalpolice.gov.in/', live: true },
    { key: 'DELHI', name: 'Delhi Police (Live Official Feed)', url: 'https://delhipolice.gov.in/newpressrelease.aspx', live: true },
    { key: 'KERALA', name: 'Kerala Police (Live Official Feed)', url: 'https://keralapolice.gov.in/page/press-releases', live: true },
    { key: 'CHANDIGARH', name: 'Chandigarh Police (Live Official Feed)', url: 'https://chandigarhpolice.gov.in/press-release.html', live: true },
    { key: 'ANDAMAN', name: 'Andaman & Nicobar Islands Police', url: 'https://police.andaman.gov.in/' },
    { key: 'ANDHRA PRADESH', name: 'Andhra Pradesh Police', url: 'https://citizen.appolice.gov.in/' },
    { key: 'ARUNACHAL PRADESH', name: 'Arunachal Pradesh Police', url: 'https://arunpol.nic.in/' },
    { key: 'ASSAM', name: 'Assam Police', url: 'https://assampolice.gov.in/' },
    { key: 'BIHAR', name: 'Bihar Police', url: 'https://police.bihar.gov.in/' },
    { key: 'CHHATTISGARH', name: 'Chhattisgarh Police', url: 'https://cgpolice.gov.in/' },
    { key: 'DNHDD', name: 'Dadra & Nagar Haveli and Daman & Diu Police', url: 'https://dnhddpolice.gov.in/' },
    { key: 'GOA', name: 'Goa Police', url: 'https://citizen.goapolice.gov.in/' },
    { key: 'GUJARAT', name: 'Gujarat Police', url: 'https://gujhome.gujarat.gov.in/portal/' },
    { key: 'HARYANA', name: 'Haryana Police', url: 'https://haryanapolice.gov.in/' },
    { key: 'HIMACHAL PRADESH', name: 'Himachal Pradesh Police', url: 'https://citizenportal.hppolice.gov.in/' },
    { key: 'JAMMU & KASHMIR', name: 'Jammu & Kashmir Police', url: 'https://jkpolice.gov.in/' },
    { key: 'JHARKHAND', name: 'Jharkhand Police', url: 'https://jhpolice.gov.in/' },
    { key: 'KARNATAKA', name: 'Karnataka State Police', url: 'https://ksp.karnataka.gov.in/' },
    { key: 'LADAKH', name: 'Ladakh Police', url: 'https://police.ladakh.gov.in/' },
    { key: 'LAKSHADWEEP', name: 'Lakshadweep Police', url: 'https://lakshadweeppolice.gov.in/' },
    { key: 'MADHYA PRADESH', name: 'Madhya Pradesh Police', url: 'https://citizen.mppolice.gov.in/' },
    { key: 'MAHARASHTRA', name: 'Maharashtra Police', url: 'https://citizen.mahapolice.gov.in/' },
    { key: 'MANIPUR', name: 'Manipur Police', url: 'https://manipurpolice.gov.in/' },
    { key: 'MEGHALAYA', name: 'Meghalaya Police', url: 'https://megpolice.gov.in/' },
    { key: 'MIZORAM', name: 'Mizoram Police', url: 'https://police.mizoram.gov.in/' },
    { key: 'NAGALAND', name: 'Nagaland Police', url: 'https://police.nagaland.gov.in/' },
    { key: 'ODISHA', name: 'Odisha Police', url: 'https://citizenportal-op.gov.in/' },
    { key: 'PUDUCHERRY', name: 'Puducherry Police', url: 'https://police.py.gov.in/' },
    { key: 'PUNJAB', name: 'Punjab Police', url: 'https://punjabpolice.gov.in/' },
    { key: 'RAJASTHAN', name: 'Rajasthan Police', url: 'https://police.rajasthan.gov.in/' },
    { key: 'SIKKIM', name: 'Sikkim Police', url: 'https://police.sikkim.gov.in/' },
    { key: 'TAMIL NADU', name: 'Tamil Nadu Police', url: 'https://eservices.tnpolice.gov.in/' },
    { key: 'TELANGANA', name: 'Telangana Police', url: 'https://www.tspolice.gov.in/' },
    { key: 'TRIPURA', name: 'Tripura Police', url: 'https://tripurapolice.gov.in/' },
    { key: 'UTTAR PRADESH', name: 'Uttar Pradesh Police', url: 'https://uppolice.gov.in/' },
    { key: 'UTTARAKHAND', name: 'Uttarakhand Police', url: 'https://uttarakhandpolice.uk.gov.in/' },
    { key: 'WEST BENGAL', name: 'West Bengal Police', url: 'https://wbpolice.gov.in/' }
  ];

  const INDIA_OFFICIAL_MISSING_PORTALS = [
    { state: 'National — TrackChild (Missing Children, All States)', url: 'https://trackthemissingchild.gov.in/trackchild/index.php' },
    { state: 'National — Khoya-Paya (Citizen Missing Children Portal)', url: 'https://khoyapaya.gov.in/mpp/home' },
    { state: 'National — Digital Police (CCTNS Citizen Services)', url: 'https://digitalpolice.gov.in/' },
    { state: 'National — ZIPNET (8 North/Central States Live)', url: 'https://zipnet.delhipolice.gov.in/victims/missingpersons/' },
    ...STATE_POLICE_PORTALS.filter(s => s.key !== 'ALL').map(s => ({ state: s.name.replace(/\s*\(Live Official Feed\)/i, ''), url: s.url }))
  ];

  const addonStyle = document.createElement('style');
  addonStyle.textContent = `
    .flash-ticker-viewport:hover .flash-ticker-track { animation-play-state: running !important; }
    @media (hover: hover) and (pointer: fine) {
      .flash-ticker-viewport:hover .flash-ticker-track { animation-play-state: paused !important; }
    }
    .flash-ticker-track.ticker-paused { animation-play-state: paused !important; }
    body.tc-way2news-open { overflow: hidden !important; overscroll-behavior: none !important; }
    body.tc-way2news-open #installBtn { display: none !important; }
    #w2n-fullscreen-stage {
      position: fixed; inset: 0; z-index: 95; width: 100vw; height: 100dvh; background-color: #0b0d12;
      display: none; align-items: center; justify-content: center; overflow: hidden;
      user-select: none; -webkit-user-select: none; touch-action: none;
    }
    #w2n-fullscreen-stage.w2n-active { display: flex; }
    #w2n-ambient-bg {
      position: absolute; inset: -30px; background-size: cover; background-position: center;
      filter: blur(42px) brightness(0.38) saturate(1.25); transform: scale(1.1);
      pointer-events: none; transition: background-image 0.35s ease;
    }
    .w2n-deck-wrap {
      position: relative; z-index: 2; width: 100%; height: 100%;
      perspective: 1500px; -webkit-perspective: 1500px;
      background-color: var(--bg-card); overflow: hidden;
    }
    .w2n-card {
      position: absolute; inset: 0; width: 100%; height: 100%;
      display: flex; flex-direction: column; background-color: var(--bg-card); overflow: hidden;
    }
    .w2n-media-box { position: relative; width: 100%; height: 44%; flex-shrink: 0; overflow: hidden; background-color: #0b0f19; }
    .w2n-media-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .w2n-media-gradient {
      position: absolute; inset: 0;
      background: linear-gradient(to bottom, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.58) 100%);
      pointer-events: none;
    }
    .w2n-content-box {
      position: relative; flex: 1 1 auto; height: 56%;
      padding: 18px 18px calc(14px + env(safe-area-inset-bottom));
      display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; background-color: var(--bg-card);
    }
    .w2n-headline { font-size: 19px; line-height: 1.32; font-weight: 800; color: var(--text-main); margin: 0 0 11px 0; }
    .w2n-summary { font-size: 15px; line-height: 1.62; font-weight: 400; color: var(--text-sub); margin: 0; }
    .w2n-meta-footer {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding-top: 10px; border-top: 1px solid var(--border-color); font-size: 11px; color: var(--text-sub); flex-shrink: 0;
    }
    .w2n-desktop-nav { display: none; }
    @media (min-width: 768px) {
      .w2n-deck-wrap {
        width: min(1180px, calc(100vw - 110px)); height: min(650px, 86dvh);
        border-radius: 26px; border: 1px solid rgba(255,255,255,0.16); box-shadow: 0 32px 90px rgba(0,0,0,0.68);
      }
      .w2n-card { flex-direction: row; }
      .w2n-media-box { width: 47%; height: 100%; }
      .w2n-content-box { width: 53%; height: 100%; padding: 32px 36px 22px; }
      .w2n-headline { font-size: clamp(21px, 2.1vw, 26px); line-height: 1.28; margin-bottom: 16px; }
      .w2n-summary { font-size: clamp(15.5px, 1.35vw, 18px); line-height: 1.66; }
      .w2n-meta-footer { font-size: 12.5px; padding-top: 14px; }
      .w2n-desktop-nav { position: relative; z-index: 3; display: flex; flex-direction: column; gap: 14px; margin-left: 18px; }
      .w2n-desktop-arrow {
        width: 48px; height: 48px; border-radius: 9999px; background: rgba(255,255,255,0.14);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.24);
        color: #ffffff; font-size: 15px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s ease;
      }
      .w2n-desktop-arrow:hover { background: #0071e3; border-color: #0071e3; transform: scale(1.06); }
    }
    #w2n-flip-stage { position: absolute; inset: 0; z-index: 15; pointer-events: none; perspective: 1500px; -webkit-perspective: 1500px; transform: translateZ(0); }
    .w2n-half-slot { position: absolute; left: 0; width: 100%; height: 50%; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
    .w2n-half-top { top: 0; }
    .w2n-half-bottom { top: 50%; }
    .w2n-half-inner { position: relative; width: 100%; height: 200%; }
    .w2n-half-bottom .w2n-half-inner { transform: translateY(-50%); }
    .w2n-flip-leaf { position: absolute; left: 0; width: 100%; height: 50%; transform-style: preserve-3d; -webkit-transform-style: preserve-3d; will-change: transform; z-index: 20; }
    .w2n-leaf-face { position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; background-color: var(--bg-card); }
    .w2n-leaf-back { transform: rotateX(180deg); }
    .w2n-shade { position: absolute; inset: 0; background: #000000; opacity: 0; pointer-events: none; }
    .w2n-hud-top {
      position: absolute; top: 0; left: 0; right: 0; z-index: 40;
      padding: calc(12px + env(safe-area-inset-top)) 14px 18px;
      background: linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.38) 65%, rgba(0,0,0,0) 100%);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      transition: opacity 0.25s ease, transform 0.25s ease;
    }
    .w2n-hud-bottom {
      position: absolute; left: 0; right: 0; bottom: 0; z-index: 40;
      padding: 18px 14px calc(14px + env(safe-area-inset-bottom));
      background: linear-gradient(to top, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.48) 70%, rgba(0,0,0,0) 100%);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      transition: opacity 0.25s ease, transform 0.25s ease;
    }
    @media (min-width: 768px) { .w2n-hud-top { padding: 14px 18px 18px; } .w2n-hud-bottom { padding: 18px 18px 14px; } }
    .w2n-hud-hidden .w2n-hud-top { opacity: 0; transform: translateY(-16px); pointer-events: none; }
    .w2n-hud-hidden .w2n-hud-bottom { opacity: 0; transform: translateY(16px); pointer-events: none; }
    #w2n-cat-popover {
      position: absolute; top: calc(56px + env(safe-area-inset-top)); right: 14px; z-index: 50; width: 220px;
      max-height: 70dvh; overflow-y: auto; background: rgba(18, 18, 22, 0.94); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255,255,255,0.16); border-radius: 16px; padding: 6px; box-shadow: 0 18px 45px rgba(0,0,0,0.55); display: none;
    }
    @media (min-width: 768px) { #w2n-cat-popover { top: 58px; right: 18px; } }
    #w2n-cat-popover.open { display: block; }
    .w2n-cat-item {
      width: 100%; text-align: left; padding: 8px 11px; border-radius: 11px; font-size: 12px; font-weight: 600; color: #f5f5f7;
      display: flex; align-items: center; justify-content: space-between; transition: background 0.15s ease;
    }
    .w2n-cat-item:hover { background: rgba(255,255,255,0.1); }
    .w2n-cat-item.active { background: #0071e3; color: #ffffff; font-weight: 700; }
    .w2n-hud-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 9999px;
      background: rgba(20, 20, 24, 0.78); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.22); color: #ffffff; font-size: 11.5px; font-weight: 700; cursor: pointer;
    }
    .w2n-ad-shorts-card { position: absolute; inset: 0; perspective: 1400px; -webkit-perspective: 1400px; background: #07090f; }
    .w2n-ad-flip-inner {
      position: relative; width: 100%; height: 100%; transform-style: preserve-3d; -webkit-transform-style: preserve-3d;
      transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .w2n-ad-flip-inner.is-flipped { transform: rotateY(180deg); }
    .w2n-ad-face { position: absolute; inset: 0; width: 100%; height: 100%; backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; }
    .w2n-ad-face-front { background: #000; }
    .w2n-ad-face-back {
      transform: rotateY(180deg); background: var(--bg-card); padding: 20px 18px calc(16px + env(safe-area-inset-bottom));
      display: flex; flex-direction: column; justify-content: space-between; overflow-y: auto;
    }
    .w2n-ad-flip-inner.is-flipped .w2n-ad-face-front { pointer-events: none; }
    .w2n-ad-flip-inner:not(.is-flipped) .w2n-ad-face-back { pointer-events: none; }
    .w2n-ad-shorts-overlay {
      position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; padding: 64px 16px calc(16px + env(safe-area-inset-bottom));
      background: linear-gradient(to top, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.66) 55%, rgba(0,0,0,0) 100%);
    }
    @media (min-width: 768px) { .w2n-ad-shorts-overlay { padding: 68px 28px 22px; } .w2n-ad-face-back { padding: 28px 34px 24px; } }
  `;
  document.head.appendChild(addonStyle);

  /* =========================================================================
     STATE SELECTOR FOR HEADLINES (All 28 States + 8 UTs, Default: Telangana)
     ========================================================================= */
  async function updateSelectedStateTitles() {
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const stateLabelEl = document.getElementById('tc-state-btn-label');
    const titleEl = document.getElementById('active-scope-title');
    const translatedState = await smartTranslate(currentSelectedState, lang);

    if (stateLabelEl) stateLabelEl.textContent = translatedState;
    if (titleEl && (typeof currentScope === 'undefined' || currentScope === 'local')) {
      const headingRaw = `${currentSelectedState} State Live Headlines`;
      titleEl.textContent = lang === 'en' ? headingRaw : await smartTranslate(headingRaw, lang);
    }
  }

  function renderStatePickerList() {
    const listEl = document.getElementById('tc-state-list');
    if (!listEl) return;
    const q = (document.getElementById('tc-state-search')?.value || '').trim().toLowerCase();
    const filtered = INDIAN_STATES_AND_UTS.filter((s) => !q || s.toLowerCase().includes(q));
    listEl.innerHTML = filtered.length
      ? filtered.map((st) => {
          const active = st === currentSelectedState;
          return `
            <button type="button" onclick="window.selectNewsState('${escapeHtml(st)}')" class="w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-between ${active ? 'bg-blue-600 text-white font-bold' : 'hover:bg-blue-600/15'}" style="${active ? '' : 'color: var(--text-main);'}">
              <span>${escapeHtml(st)}</span>
              ${active ? '<i class="fa-solid fa-check text-[10px]"></i>' : ''}
            </button>
          `;
        }).join('')
      : `<div class="p-3 text-center text-[11px]" style="color: var(--text-sub);">No matching state found</div>`;
  }

  function positionStatePopover() {
    const btn = document.getElementById('scope-btn-local');
    const pop = document.getElementById('tc-state-popover');
    if (!btn || !pop) return;
    const r = btn.getBoundingClientRect();
    const w = Math.min(250, window.innerWidth - 20);
    const left = Math.max(10, Math.min(r.left, window.innerWidth - w - 10));
    const top = Math.min(r.bottom + 8, window.innerHeight - 330);
    pop.style.width = `${w}px`;
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  window.toggleStatePicker = function (e) {
    if (e) e.stopPropagation();
    const pop = document.getElementById('tc-state-popover');
    if (!pop) return;
    const willOpen = pop.classList.contains('hidden');
    if (willOpen) {
      positionStatePopover();
      renderStatePickerList();
      pop.classList.remove('hidden');
      const s = document.getElementById('tc-state-search');
      if (s) { s.value = ''; renderStatePickerList(); setTimeout(() => s.focus(), 40); }
    } else {
      pop.classList.add('hidden');
    }
  };

  window.selectNewsState = function (stateName) {
    if (!INDIAN_STATES_AND_UTS.includes(stateName)) return;
    currentSelectedState = stateName;
    localStorage.setItem('tc_selected_state', stateName);
    document.getElementById('tc-state-popover')?.classList.add('hidden');
    updateSelectedStateTitles();

    if (typeof window.setNewsScope === 'function') {
      window.setNewsScope('local');
    } else {
      window.fetchPortalNews();
    }
    if (typeof window.refreshLiveFlashTicker === 'function') {
      window.refreshLiveFlashTicker();
    }
  };

  window.detectStateViaGps = function (btnEl) {
    if (!navigator.geolocation) return;
    const oldHtml = btnEl.innerHTML;
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i>Detecting...';
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          localStorage.setItem('tc_gps_lat', pos.coords.latitude.toFixed(4));
          localStorage.setItem('tc_gps_lon', pos.coords.longitude.toFixed(4));
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
          const data = await res.json();
          const detected = String(data?.address?.state || '').trim();
          const match = INDIAN_STATES_AND_UTS.find(
            (st) => st.toLowerCase() === detected.toLowerCase() ||
              st.toLowerCase().replace(/&/g, 'and') === detected.toLowerCase().replace(/&/g, 'and')
          );
          if (match) {
            window.selectNewsState(match);
          } else {
            btnEl.innerHTML = 'Outside India';
            setTimeout(() => { btnEl.innerHTML = oldHtml; }, 1800);
          }
        } catch {
          btnEl.innerHTML = 'Retry GPS';
          setTimeout(() => { btnEl.innerHTML = oldHtml; }, 1800);
        } finally {
          btnEl.disabled = false;
        }
      },
      () => {
        btnEl.disabled = false;
        btnEl.innerHTML = 'GPS Denied';
        setTimeout(() => { btnEl.innerHTML = oldHtml; }, 1800);
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  function setupStateSelectorControl() {
    const localBtn = document.getElementById('scope-btn-local');
    if (!localBtn || localBtn.dataset.tcStateInit === '1') return;
    localBtn.dataset.tcStateInit = '1';
    localBtn.removeAttribute('onclick');

    localBtn.innerHTML = `
      <i class="fa-solid fa-location-dot mr-1.5"></i>
      <span id="tc-state-btn-label">${escapeHtml(currentSelectedState)}</span>
      <i id="tc-state-caret" class="fa-solid fa-chevron-down text-[9px] ml-1.5 opacity-80"></i>
    `;

    localBtn.addEventListener('click', (e) => {
      const caretClicked = Boolean(e.target.closest('#tc-state-caret'));
      if (caretClicked || (typeof currentScope !== 'undefined' && currentScope === 'local')) {
        window.toggleStatePicker(e);
      } else if (typeof window.setNewsScope === 'function') {
        window.setNewsScope('local');
      }
    });

    if (!document.getElementById('tc-state-popover')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="tc-state-popover" class="hidden fixed z-[99992] apple-card p-2 shadow-2xl border flex flex-col gap-2" style="background-color: var(--bg-card); border-color: var(--border-color);">
          <div class="flex items-center gap-1.5">
            <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl flex-1 border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
              <i class="fa-solid fa-magnifying-glass text-[10px]" style="color: var(--text-sub);"></i>
              <input id="tc-state-search" type="text" placeholder="Search state or UT..." oninput="window._renderStatePickerList()" class="bg-transparent text-xs focus:outline-none w-full" style="color: var(--text-main);">
            </div>
            <button type="button" onclick="window.detectStateViaGps(this)" class="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold whitespace-nowrap" title="Detect State via GPS">GPS</button>
          </div>
          <div id="tc-state-list" class="max-h-60 overflow-y-auto space-y-0.5 pr-0.5"></div>
        </div>
      `);
      window._renderStatePickerList = renderStatePickerList;
    }

    document.addEventListener('click', (e) => {
      const pop = document.getElementById('tc-state-popover');
      const btn = document.getElementById('scope-btn-local');
      if (pop && !pop.classList.contains('hidden')) {
        if (!pop.contains(e.target) && (!btn || !btn.contains(e.target))) {
          pop.classList.add('hidden');
        }
      }
    });

    window.addEventListener('resize', () => {
      const pop = document.getElementById('tc-state-popover');
      if (pop && !pop.classList.contains('hidden')) positionStatePopover();
    });

    const origSetScope = window.setNewsScope;
    if (typeof origSetScope === 'function') {
      window.setNewsScope = function (scope) {
        const res = origSetScope.apply(this, arguments);
        if (scope === 'local') updateSelectedStateTitles();
        return res;
      };
    }

    updateSelectedStateTitles();
  }

  function injectAddonUI() {
    document.querySelectorAll('a[href*="nia.mha.gov.in/wanted.htm"]').forEach((a) => {
      a.href = 'https://nia.mha.gov.in/most-wanted';
    });

    setupStateSelectorControl();

    if (!document.getElementById('news-reader-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="news-reader-modal" class="hidden fixed inset-0 z-[124] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md transition-all overflow-y-auto">
          <div class="apple-card max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative border border-blue-500/25 my-auto">
            <div class="flex items-center justify-between pb-3 border-b mb-4" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2 flex-wrap">
                <span id="reader-modal-scope" class="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-500/15 text-blue-500 border border-blue-500/30">NEWS</span>
                <span id="reader-modal-source" class="text-xs font-bold" style="color: var(--text-main);">T&amp;C News Hub</span>
              </div>
              <button onclick="closeNewsReader()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="space-y-3.5 max-h-[65vh] overflow-y-auto pr-1">
              <img id="reader-modal-img" src="" alt="" referrerpolicy="no-referrer" class="hidden w-full max-h-56 object-cover rounded-2xl border" style="border-color: var(--border-color);" onerror="this.classList.add('hidden')">
              <h3 id="reader-modal-title" class="text-base sm:text-lg font-extrabold leading-snug" style="color: var(--text-main);">Headline</h3>
              <p id="reader-modal-time" class="text-[11px] flex items-center gap-1.5" style="color: var(--text-sub);"><i class="fa-regular fa-clock text-blue-500"></i> <span>Live Feed</span></p>
              <div class="p-3.5 rounded-2xl border text-xs sm:text-[13px] leading-relaxed" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
                <div id="reader-modal-summary" class="space-y-2.5 whitespace-pre-line">Loading story brief...</div>
              </div>
            </div>
            <div class="mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2 flex-wrap">
                <button onclick="shareCurrentReaderStory()" id="reader-share-btn" class="px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                  <i class="fa-solid fa-share-nodes text-blue-500"></i> <span>Share</span>
                </button>
              </div>
              <a id="reader-modal-origin-link" href="#" target="_blank" rel="noopener" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2">
                <span>Open Original Source</span> <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
              </a>
            </div>
          </div>
        </div>
      `);
    }

    if (!document.getElementById('bulletin-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="bulletin-modal" class="hidden fixed inset-0 z-[126] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md transition-all overflow-y-auto">
          <div class="apple-card max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative border border-amber-500/30 my-auto">
            <div class="flex items-center justify-between pb-3 border-b mb-4" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-sm font-bold"><i class="fa-solid fa-file-shield"></i></div>
                <div>
                  <h3 id="bulletin-modal-header" class="text-sm font-extrabold tracking-wide" style="color: var(--text-main);">T&amp;C NEWS | BULLETIN</h3>
                  <p id="bulletin-modal-date" class="text-[10px] font-bold text-amber-500"></p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button onclick="toggleBulletinArchiveView()" id="bulletin-archive-toggle-btn" class="px-2.5 py-1 rounded-lg text-[10.5px] font-bold border" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">All Bulletins</button>
                <button onclick="closeBulletinModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
              </div>
            </div>
            <div id="bulletin-modal-body" class="space-y-3 text-xs max-h-[66vh] overflow-y-auto pr-1"></div>
            <div id="bulletin-modal-footer" class="mt-4 pt-3 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5" style="border-color: var(--border-color);">
              <button onclick="shareCurrentBulletin()" id="bulletin-share-btn" class="px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                <i class="fa-solid fa-share-nodes text-amber-500"></i> <span>Share T&amp;C Bulletin</span>
              </button>
              <a id="bulletin-pdf-link" href="#" target="_blank" rel="noopener" class="hidden px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md transition-all items-center justify-center gap-2">
                <i class="fa-solid fa-file-pdf"></i> <span>Open Bulletin PDF</span>
              </a>
            </div>
          </div>
        </div>
      `);
    }

    const newsView = document.getElementById('view-news');
    if (newsView && !document.getElementById('bulletin-home-section')) {
      const firstCard = newsView.firstElementChild;
      if (firstCard) {
        firstCard.insertAdjacentHTML('afterend', `
          <div id="bulletin-home-section" class="apple-card p-4 border border-amber-500/25">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 mb-3" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2 flex-wrap">
                <i class="fa-solid fa-file-shield text-amber-500 text-sm"></i>
                <h2 class="text-xs font-extrabold uppercase tracking-wider text-amber-500">T&amp;C News | Bulletins</h2>
                <span id="bulletin-count-pill" class="text-[10px] bg-amber-500/10 text-amber-500 border border-amber-500/25 px-2 py-0.5 rounded-full font-bold">Latest</span>
              </div>
              <button onclick="openBulletinArchive()" class="self-start sm:self-auto px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold shadow-sm transition-all flex items-center gap-1.5">
                <span>All Bulletins</span> <i class="fa-solid fa-arrow-right text-[9px]"></i>
              </button>
            </div>
            <div id="bulletin-home-card">
              <div class="text-xs italic py-2" style="color: var(--text-sub);">Loading T&amp;C News Bulletins...</div>
            </div>
          </div>
        `);
      }
    }

    const wantedDir = document.getElementById('wanted-directory-container');
    if (wantedDir && !document.getElementById('missing-controls-bar')) {
      wantedDir.insertAdjacentHTML('beforebegin', `
        <div id="missing-controls-bar" class="hidden mb-4 p-3.5 rounded-2xl border border-blue-500/25 space-y-3" style="background-color: var(--bg-sub);">
          <div>
            <h4 class="text-xs font-extrabold text-blue-500 flex items-center gap-1.5"><i class="fa-solid fa-landmark"></i> Search Indian Missing Persons on Official Govt Portals (All 36 States &amp; UTs A–Z)</h4>
            <p class="text-[10.5px] mt-0.5" style="color: var(--text-sub);">Indian state police &amp; TrackChild missing-person searches open on official .gov.in portals. Pick any state below and tap <b>Open</b>:</p>
          </div>
          <div class="flex items-center gap-2">
            <select id="india-state-portal-select" class="w-full px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none cursor-pointer" style="background-color: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color);">
              ${INDIA_OFFICIAL_MISSING_PORTALS.map((p, idx) => `<option value="${idx}">${escapeHtml(p.state)}</option>`).join('')}
            </select>
            <button type="button" onclick="openSelectedStatePortal()" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap shadow-sm">Open ↗</button>
          </div>
          <div id="missing-source-status" class="text-[10.5px] pt-1 border-t leading-relaxed" style="border-color: var(--border-color); color: var(--text-sub);"></div>
        </div>
      `);
    }
  }

  window.openSelectedStatePortal = function () {
    const sel = document.getElementById('india-state-portal-select');
    const idx = Number(sel?.value || 0);
    const entry = INDIA_OFFICIAL_MISSING_PORTALS[idx];
    if (entry?.url) window.open(entry.url, '_blank', 'noopener');
  };

  async function smartTranslate(text, targetLang) {
    if (!text) return '';
    if (targetLang === 'en') {
      if (!/[\u0900-\u0D7F]/.test(text)) return text;
      const key = `auto-en:${text.slice(0, 120)}`;
      if (typeof translationCache !== 'undefined' && translationCache[key]) return translationCache[key];
      try {
        const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text.slice(0, 1800))}`);
        const data = await res.json();
        if (data && data[0]) {
          const out = data[0].map(s => s[0]).join('');
          if (typeof translationCache !== 'undefined') translationCache[key] = out;
          return out;
        }
      } catch {}
      return text;
    }
    return typeof translateText === 'function' ? await translateText(text.slice(0, 1800), targetLang) : text;
  }

  function resolveRelativePdf(folderName, raw) {
    if (!raw) return '';
    const val = String(raw).trim();
    if (/^https?:\/\//i.test(val)) return val;
    if (val.includes('/')) {
      const parts = val.split('/');
      const file = parts.pop();
      return `${parts.join('/')}/${encodeURIComponent(file)}`;
    }
    return `./${folderName}/${encodeURIComponent(val)}`;
  }

  window.fetchBulletins = async function () {
    try {
      const res = await fetch(`./bulletins.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        bulletinsDataset = Array.isArray(data) ? data : (Array.isArray(data?.bulletins) ? data.bulletins : []);
      }
    } catch {}
    renderBulletinHomeCard();
  };

  function renderBulletinHomeCard() {
    const box = document.getElementById('bulletin-home-card');
    const pill = document.getElementById('bulletin-count-pill');
    if (!box) return;
    if (!bulletinsDataset.length) {
      if (pill) pill.textContent = '0 Published';
      box.innerHTML = `<div class="text-xs py-2" style="color: var(--text-sub);">No bulletins published yet.</div>`;
      return;
    }
    const latest = bulletinsDataset[0];
    if (pill) pill.textContent = `${bulletinsDataset.length} Published`;
    const previewText = latest.paragraphs?.[0] || latest.closingNote || '';

    box.innerHTML = `
      <div class="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:border-amber-500/40" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="min-w-0 flex-grow cursor-pointer" onclick="openBulletinById('${escapeHtml(latest.id)}')">
          <div class="flex items-center gap-2 flex-wrap mb-1">
            <span class="px-2 py-0.5 rounded bg-amber-500 text-white text-[9.5px] font-black">${escapeHtml(latest.dateBadge || latest.dateText || 'BULLETIN')}</span>
            <span class="text-[10px] font-extrabold text-amber-500 uppercase">${escapeHtml(latest.city || '')}${latest.category ? ' • ' + escapeHtml(latest.category) : ''}</span>
          </div>
          <h4 class="text-xs sm:text-sm font-extrabold leading-snug" style="color: var(--text-main);">${escapeHtml(latest.title)}</h4>
          <p class="text-[11px] mt-1 line-clamp-2" style="color: var(--text-sub);">${escapeHtml(previewText)}</p>
        </div>
        <button type="button" onclick="openBulletinById('${escapeHtml(latest.id)}')" class="self-end sm:self-center px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold shadow-sm transition-all whitespace-nowrap flex-shrink-0">Read Bulletin</button>
      </div>
    `;
  }

  window.openBulletinById = function (id) {
    if (!bulletinsDataset.length) return;
    currentBulletin = bulletinsDataset.find((b) => b.id === id) || bulletinsDataset[0];
    isBulletinArchiveView = false;
    renderBulletinModalContent();
    document.getElementById('bulletin-modal').classList.remove('hidden');
  };

  window.openBulletinArchive = function () {
    if (!currentBulletin && bulletinsDataset.length) currentBulletin = bulletinsDataset[0];
    isBulletinArchiveView = true;
    renderBulletinModalContent();
    document.getElementById('bulletin-modal').classList.remove('hidden');
  };

  window.toggleBulletinArchiveView = function () {
    isBulletinArchiveView = !isBulletinArchiveView;
    renderBulletinModalContent();
  };

  function renderBulletinModalContent() {
    const body = document.getElementById('bulletin-modal-body');
    const header = document.getElementById('bulletin-modal-header');
    const dateEl = document.getElementById('bulletin-modal-date');
    const toggleBtn = document.getElementById('bulletin-archive-toggle-btn');
    const footer = document.getElementById('bulletin-modal-footer');
    const pdfLink = document.getElementById('bulletin-pdf-link');

    if (isBulletinArchiveView) {
      header.textContent = 'T&C NEWS | BULLETIN ARCHIVE';
      dateEl.textContent = `${bulletinsDataset.length} Publications`;
      toggleBtn.textContent = bulletinsDataset.length ? 'Back to Reader' : 'Close';
      footer.classList.add('hidden');
      body.innerHTML = bulletinsDataset.length ? bulletinsDataset.map((b) => `
        <div onclick="openBulletinById('${escapeHtml(b.id)}')" class="p-3.5 rounded-2xl border cursor-pointer transition-all hover:border-amber-500/40 space-y-1" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded bg-amber-500 text-white text-[9.5px] font-black">${escapeHtml(b.dateBadge || b.dateText)}</span>
            <span class="text-[10px] font-bold text-amber-500">${escapeHtml(b.city || '')} • ${escapeHtml(b.category || '')}</span>
          </div>
          <h4 class="text-xs sm:text-sm font-extrabold" style="color: var(--text-main);">${escapeHtml(b.title)}</h4>
          <p class="text-[11px] line-clamp-2" style="color: var(--text-sub);">${escapeHtml(b.paragraphs?.[0] || '')}</p>
        </div>
      `).join('') : '<p class="text-center py-6">No bulletins published yet.</p>';
      return;
    }

    const b = currentBulletin || bulletinsDataset[0];
    if (!b) return;
    header.textContent = 'T&C NEWS | BULLETIN';
    dateEl.textContent = `${b.dateBadge || b.dateText}${b.city ? ' • ' + b.city : ''}`;
    toggleBtn.textContent = 'All Bulletins';
    footer.classList.remove('hidden');

    const resolvedPdf = resolveRelativePdf('Bulletin-files', b.pdfUrl);
    if (resolvedPdf) {
      pdfLink.href = resolvedPdf;
      pdfLink.classList.remove('hidden'); pdfLink.classList.add('inline-flex');
    } else {
      pdfLink.classList.add('hidden'); pdfLink.classList.remove('inline-flex');
    }

    body.innerHTML = `
      <div class="p-4 rounded-2xl border space-y-1.5 text-center" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <p class="text-[10px] font-bold tracking-widest uppercase text-amber-500">${escapeHtml(b.city || '')}${b.category ? ' • ' + escapeHtml(b.category) : ''}</p>
        <h4 class="text-sm sm:text-base font-extrabold" style="color: var(--text-main);">${escapeHtml(b.title)}</h4>
        <p class="text-[11px] font-semibold" style="color: var(--text-sub);">Date: ${escapeHtml(b.dateText || b.dateBadge || '')}</p>
      </div>
      <div class="p-4 rounded-2xl border space-y-2.5 leading-relaxed" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
        ${(b.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      </div>
      ${(b.checklist && b.checklist.length) ? `
        <div class="p-4 rounded-2xl border space-y-1.5" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
          <p class="font-extrabold text-amber-500 text-xs">${escapeHtml(b.checklistTitle || 'CITIZEN ADVISORY')}</p>
          <ul class="space-y-1">${b.checklist.map((c) => `<li><i class="fa-solid fa-check text-green-500 mr-1.5 text-[10px]"></i>${escapeHtml(c)}</li>`).join('')}</ul>
        </div>
      ` : ''}
      ${b.contacts ? `<div class="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 font-bold text-center">${escapeHtml(b.contacts)}</div>` : ''}
      ${b.closingNote ? `<p class="text-[11px] leading-relaxed px-1" style="color: var(--text-main);">${escapeHtml(b.closingNote)}</p>` : ''}
      ${b.disclaimer ? `<p class="text-[10px] italic border-t pt-2.5" style="border-color: var(--border-color); color: var(--text-sub);">${escapeHtml(b.disclaimer)}</p>` : ''}
    `;
  }

  window.closeBulletinModal = function () {
    document.getElementById('bulletin-modal').classList.add('hidden');
    if (window.location.search.includes('bulletin=')) window.history.replaceState({}, '', window.location.pathname);
  };

  window.shareCurrentBulletin = async function () {
    if (!currentBulletin) return;
    const url = `https://tastyandcomfort.github.io/news/?bulletin=${encodeURIComponent(currentBulletin.id)}`;
    const text = `📢 T&C News Bulletin (${currentBulletin.dateBadge || ''}): ${currentBulletin.city ? currentBulletin.city + ' — ' : ''}${currentBulletin.title}`;
    const btnEl = document.getElementById('bulletin-share-btn');
    if (navigator.share) {
      try { await navigator.share({ title: 'T&C News Bulletin', text, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      if (btnEl) { const old = btnEl.innerHTML; btnEl.innerHTML = '<i class="fa-solid fa-check text-green-500"></i> <span>Bulletin Link Copied!</span>'; setTimeout(() => { btnEl.innerHTML = old; }, 1800); }
    } catch { prompt('Copy Bulletin link:', url); }
  };

  function encodeStoryPayload(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeStoryPayload(str) {
    try {
      let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch { return null; }
  }

  function generateShortId(len = 8) {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  async function createShortShareLink(story) {
    if (story.shortUrl) return story.shortUrl;
    const shortId = generateShortId(8);
    try {
      const expireIso = new Date(Date.now() + 30 * 86400000).toISOString();
      const res = await fetch(`${FS_BASE}/shared_stories?documentId=${shortId}&key=${FS_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            title: { stringValue: String(story.title || '').slice(0, 220) },
            summary: { stringValue: String(story.summary || '').slice(0, 500) },
            image: { stringValue: String(story.image || '') },
            source: { stringValue: String(story.source || 'T&C News Hub') },
            category: { stringValue: String(story.category || story.scope || 'News') },
            time: { stringValue: String(story.time || 'Latest') },
            relTime: { stringValue: String(story.relTime || 'Just now') },
            link: { stringValue: String(story.link || 'https://tastyandcomfort.github.io/news/') },
            expireAt: { timestampValue: expireIso }
          }
        })
      });
      if (res.ok) {
        story.shortUrl = `${SHARE_LINK_BASE}/s/${shortId}`;
        return story.shortUrl;
      }
    } catch {}

    const token = encodeStoryPayload({
      t: String(story.title || '').slice(0, 180),
      d: String(story.summary || '').slice(0, 260),
      u: story.link || 'https://tastyandcomfort.github.io/news/',
      s: story.source || 'T&C News Hub',
      c: story.category || story.scope || 'NEWS',
      p: story.time || '',
      i: story.image || ''
    });
    return `https://tastyandcomfort.github.io/news/?story=${token}`;
  }

  function formatPrettyDate(isoOrStr) {
    if (!isoOrStr) return 'Latest Official Release';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const ord = (day) => (day > 3 && day < 21) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
    const dateOnly = String(isoOrStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) {
      const y = Number(dateOnly[1]), m = Number(dateOnly[2]) - 1, d = Number(dateOnly[3]);
      return `${d}${ord(d)} ${months[m]} ${y}`;
    }
    const d = new Date(isoOrStr);
    if (isNaN(d.getTime())) return String(isoOrStr);
    const day = d.getDate();
    if (!String(isoOrStr).includes('T') && !/\d{1,2}:\d{2}/.test(String(isoOrStr))) {
      return `${day}${ord(day)} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
    return `Published at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}, ${day}${ord(day)} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatRelativeTime(isoOrTs) {
    const ts = typeof isoOrTs === 'number' ? isoOrTs : Date.parse(isoOrTs || '');
    if (!ts || isNaN(ts)) return 'Just now';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return formatPrettyDate(new Date(ts).toISOString());
  }

  function extractRssMeta(item, scopeLabel) {
    const rawTitle = item.querySelector('title')?.textContent?.trim() || 'News Story';
    const link = item.querySelector('link')?.textContent?.trim() || '#';
    const pubDateStr = item.querySelector('pubDate')?.textContent || '';
    const rawDesc = item.querySelector('description')?.textContent || '';
    const encodedEl = item.getElementsByTagNameNS('*', 'encoded')[0] || item.getElementsByTagName('content:encoded')[0];
    const rawContent = encodedEl?.textContent || '';
    const combinedHtml = `${rawDesc} ${rawContent}`;
    const explicitSource = item.querySelector('source')?.textContent?.trim() || '';

    let sourceName = explicitSource || 'Official Feed';
    if (link.includes('bbc.co') || link.includes('bbc.com')) sourceName = 'BBC News';
    else if (link.includes('france24')) sourceName = 'France24';
    else if (link.includes('skynews')) sourceName = 'Sky News';
    else if (link.includes('aljazeera')) sourceName = 'Al Jazeera';
    else if (link.includes('thehindu')) sourceName = 'The Hindu';
    else if (link.includes('indiatimes')) sourceName = 'Times of India';
    else if (link.includes('ndtv')) sourceName = 'NDTV';
    else if (link.includes('hindustantimes')) sourceName = 'Hindustan Times';
    else if (link.includes('telanganatoday')) sourceName = 'Telangana Today';
    else if (link.includes('indianexpress')) sourceName = 'Indian Express';
    else if (link.includes('livemint')) sourceName = 'LiveMint';
    else if (link.includes('deccanherald')) sourceName = 'Deccan Herald';
    else if (link.includes('tv9')) sourceName = 'TV9 Telugu';
    else if (link.includes('news.google') && !explicitSource) sourceName = 'Google News';

    const formattedTime = pubDateStr ? formatPrettyDate(pubDateStr) : 'Live Feed';
    const ts = pubDateStr ? (Date.parse(pubDateStr) || 0) : 0;

    const encEl = item.querySelector('enclosure[url]');
    const encUrl = encEl?.getAttribute('url') || '';
    const encType = (encEl?.getAttribute('type') || '').toLowerCase();
    let videoUrl = '';
    if (encUrl && (encType.startsWith('video/') || /\.(mp4|webm|m3u8)(\?|$)/i.test(encUrl))) {
      videoUrl = encUrl.replace(/^http:\/\//i, 'https://');
    } else {
      const ytMatch = `${link} ${combinedHtml}`.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
      if (ytMatch?.[1]) videoUrl = `https://www.youtube.com/embed/${ytMatch[1]}?playsinline=1`;
    }

    const mediaNodes = [
      ...Array.from(item.getElementsByTagNameNS('*', 'content')),
      ...Array.from(item.getElementsByTagNameNS('*', 'thumbnail')),
      ...Array.from(item.getElementsByTagName('media:content')),
      ...Array.from(item.getElementsByTagName('media:thumbnail'))
    ];
    let image = '';
    for (const mn of mediaNodes) {
      const u = mn?.getAttribute('url') || '';
      const mType = (mn?.getAttribute('type') || '').toLowerCase();
      if (u && (!mType || mType.startsWith('image/'))) { image = u; break; }
    }
    if (!image && encUrl && (encType.startsWith('image/') || /\.(jpg|jpeg|png|webp|avif)(\?|$)/i.test(encUrl))) {
      image = encUrl;
    }
    if (!image) {
      const imgMatch = combinedHtml.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i);
      if (imgMatch?.[1]) image = imgMatch[1];
    }
    if (!image && videoUrl.includes('youtube.com/embed/')) {
      const vidId = videoUrl.split('/embed/')[1]?.split('?')[0];
      if (vidId) image = `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`;
    }
    if (image) {
      image = image.trim();
      if (image.startsWith('//')) image = 'https:' + image;
      else if (image.startsWith('http://')) image = image.replace(/^http:\/\//i, 'https://');
      if (!/^https:\/\//i.test(image) || /(?:1x1|pixel|feedburner|scorecardresearch|doubleclick|blank\.gif)/i.test(image)) {
        image = '';
      }
    }

    const cleanDesc = rawDesc
      .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"').replace(/&#039;|&apos;/gi, "'").replace(/\s+/g, ' ').trim();

    return { rawTitle, link, sourceName, formattedTime, ts, cleanDesc, image, videoUrl, scope: scopeLabel };
  }

  function registerNewsStory(story) {
    const id = 'st_' + Math.random().toString(36).slice(2, 10);
    window.tcNewsRegistry[id] = story;
    return id;
  }

  window.openNewsReaderById = function (id) {
    const story = window.tcNewsRegistry[id];
    if (story) window.openNewsReader(story);
  };

  window.openNewsReader = async function (story) {
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const title = await smartTranslate(story.title, lang);
    let summary = story.summary ? await smartTranslate(story.summary, lang) : '';
    if (!summary || summary.toLowerCase() === title.toLowerCase()) {
      summary = `Official release from ${story.source || 'the publisher'}. Tap "Open Original Source" below to view the source page.`;
    }

    currentReaderStory = { ...story, title, summary };
    document.getElementById('reader-modal-scope').textContent = (story.scope || 'NEWS').toUpperCase();
    document.getElementById('reader-modal-source').textContent = story.source || 'T&C News Hub';
    document.getElementById('reader-modal-title').textContent = title;
    document.getElementById('reader-modal-time').querySelector('span').textContent = story.time || 'Live Feed';
    document.getElementById('reader-modal-summary').textContent = summary;

    const originLink = document.getElementById('reader-modal-origin-link');
    originLink.href = story.link || 'https://tastyandcomfort.github.io/news/';
    const originBtnText = originLink.querySelector('span');
    if (originBtnText) originBtnText.textContent = story.isPdf ? 'Open Official PDF' : `${story.source || 'Original'}`;

    const imgEl = document.getElementById('reader-modal-img');
    if (story.image && story.image.startsWith('http')) { imgEl.src = story.image; imgEl.classList.remove('hidden'); }
    else { imgEl.classList.add('hidden'); }

    document.getElementById('news-reader-modal').classList.remove('hidden');

    const docTarget = story.pageUrl || story.link;
    if (story.isOfficialDoc && docTarget && /^https?:\/\//i.test(docTarget)) {
      const summaryBox = document.getElementById('reader-modal-summary');
      const loadingNote = document.createElement('p');
      loadingNote.className = 'text-[11px] italic opacity-75 pt-2';
      loadingNote.textContent = 'Loading full official release document...';
      summaryBox.appendChild(loadingNote);

      try {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=read_article&url=${encodeURIComponent(docTarget)}&_ts=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const doc = await res.json();
          if (currentReaderStory?.link !== story.link) return;
          if (doc?.publishedAt) {
            const pretty = formatPrettyDate(doc.publishedAt);
            document.getElementById('reader-modal-time').querySelector('span').textContent = pretty;
            currentReaderStory.time = pretty;
          }
          if (doc?.pdfUrl) {
            originLink.href = doc.pdfUrl;
            if (originBtnText) originBtnText.textContent = 'Open Official PDF';
            currentReaderStory.link = doc.pdfUrl;
          }
          if (doc?.ok && doc.text) {
            const fullText = await smartTranslate(doc.text, lang);
            summaryBox.textContent = fullText;
            currentReaderStory.summary = fullText;
          } else {
            loadingNote.remove();
          }
        } else {
          loadingNote.remove();
        }
      } catch {
        loadingNote.remove();
      }
    }
  };

  window.closeNewsReader = function () {
    document.getElementById('news-reader-modal').classList.add('hidden');
    if (window.location.search.includes('story=')) window.history.replaceState({}, '', window.location.pathname);
  };

  async function shareStoryObject(story, btnEl) {
    const oldHtml = btnEl ? btnEl.innerHTML : '';
    if (story.isAd) {
      const targetUrl = story.url && story.url !== '#' && story.url !== '#advertise'
        ? story.url
        : 'https://tastyandcomfort.github.io/news/';
      const shareText = `📢 ${story.title}\n${story.summary ? story.summary + '\n' : ''}${targetUrl}`;
      if (navigator.share) {
        try { await navigator.share({ title: story.title, text: story.summary || story.title, url: targetUrl }); return; }
        catch (err) { if (err && err.name === 'AbortError') return; }
      }
      try {
        await navigator.clipboard.writeText(shareText);
        if (btnEl) {
          btnEl.innerHTML = '<i class="fa-solid fa-check text-green-500"></i> <span>Link Copied!</span>';
          setTimeout(() => { btnEl.innerHTML = oldHtml; }, 1800);
        }
      } catch { prompt('Copy offer link:', targetUrl); }
      return;
    }

    if (btnEl) btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-blue-400"></i> <span>Preparing...</span>';
    const shareUrl = await createShortShareLink(story);
    if (btnEl) btnEl.innerHTML = oldHtml;

    const shareText = `📰 ${story.title}\n${shareUrl}`;
    if (navigator.share) {
      try { await navigator.share({ title: story.title, text: story.title, url: shareUrl }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      if (btnEl) {
        btnEl.innerHTML = '<i class="fa-solid fa-check text-green-500"></i> <span>Short Link Copied!</span>';
        setTimeout(() => { btnEl.innerHTML = oldHtml; }, 1800);
      }
    } catch { prompt('Copy this short T&C News link:', shareUrl); }
  }

  window.shareCurrentReaderStory = function () {
    if (currentReaderStory) shareStoryObject(currentReaderStory, document.getElementById('reader-share-btn'));
  };

  window.shareNewsCardById = function (id, btnEl) {
    const story = window.tcNewsRegistry[id];
    if (story) shareStoryObject(story, btnEl);
  };

  async function loadCustomPressReleases() {
    try {
      const res = await fetch(`./press-releases.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) { customPressReleases = []; return; }
      const raw = await res.json();
      const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : []);
      customPressReleases = arr.map((it, idx) => {
        const pdfLink = resolveRelativePdf('press-release', it.pdfUrl || it.pdf || '');
        const link = pdfLink || it.link || 'https://tastyandcomfort.github.io/news/';
        return {
          id: it.id || `custom-pr-${idx}`,
          agency: (it.agency || 'T&C RELEASE').toUpperCase(),
          verifiedBy: it.source || 'T&C Verified',
          department: it.department || it.category || 'Posted by T&C',
          title: it.title || 'Press Release',
          summary: it.summary || it.text || it.title || '',
          publishedAt: it.publishedAt || null,
          dateText: it.dateText || it.date || 'T&C Press Release',
          link,
          pdfUrl: pdfLink,
          image: it.image || '',
          isCustom: true
        };
      });
    } catch {
      customPressReleases = [];
    }
  }

  async function loadPibListsForPressHub() {
    const [regRes, minRes] = await Promise.allSettled([
      fetch(`${GOV_API_BASE}/api/gov?source=pib_regions&_ts=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null),
      fetch(`${GOV_API_BASE}/api/gov?source=pib_ministries&_ts=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
    ]);

    pibRegionsList = (regRes.status === 'fulfilled' && Array.isArray(regRes.value?.regions)) ? regRes.value.regions : [];
    if (pibRegionsList.length > 0 && !pibRegionsList.some(r => r.regid === currentPibRegid)) {
      currentPibRegid = pibRegionsList[0].regid;
    }

    pibMinistriesList = (minRes.status === 'fulfilled' && Array.isArray(minRes.value?.ministries))
      ? minRes.value.ministries.filter(m => m.minid !== '0')
      : [];
    if (pibMinistriesList.length > 0 && !pibMinistriesList.some(m => m.minid === currentMinistryId)) {
      currentMinistryId = pibMinistriesList[0].minid;
    }

    renderPressSubcontrols();
  }

  function renderPressSubcontrols() {
    const box = document.getElementById('press-subcontrols');
    if (!box) return;

    let extraHtml = '';
    if (currentPressCategory === 'all') {
      extraHtml = pibRegionsList.length > 0
        ? `<select id="press-pib-region-select" onchange="onPressPibRegionChange(this.value)" class="px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none cursor-pointer flex-1" style="background-color: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color);">${pibRegionsList.map(r => `<option value="${escapeHtml(r.regid)}" ${r.regid === currentPibRegid ? 'selected' : ''}>PIB Region: ${escapeHtml(r.name)}</option>`).join('')}</select>`
        : `<span class="text-[11px] px-3 py-2 rounded-xl border flex-1" style="background-color: var(--bg-card); color: var(--text-sub); border-color: var(--border-color);">PIB Regions: Waiting for live server list...</span>`;
    } else if (currentPressCategory === 'ministries') {
      extraHtml = pibMinistriesList.length > 0
        ? `<select id="press-ministry-select" onchange="onPressMinistryChange(this.value)" class="px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none cursor-pointer flex-1" style="background-color: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color);">${pibMinistriesList.map(m => `<option value="${escapeHtml(m.minid)}" ${m.minid === currentMinistryId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}</select>`
        : `<span class="text-[11px] px-3 py-2 rounded-xl border flex-1" style="background-color: var(--bg-card); color: var(--text-sub); border-color: var(--border-color);">Ministries: Waiting for live PIB dropdown...</span>`;
    } else if (currentPressCategory === 'space') {
      extraHtml = `
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" onclick="onPressSpaceFilter('ALL', this)" class="choice-pill ${currentSpaceFilter === 'ALL' ? 'selected' : ''}">All Space</button>
          <button type="button" onclick="onPressSpaceFilter('ISRO', this)" class="choice-pill ${currentSpaceFilter === 'ISRO' ? 'selected' : ''}">ISRO</button>
          <button type="button" onclick="onPressSpaceFilter('NASA', this)" class="choice-pill ${currentSpaceFilter === 'NASA' ? 'selected' : ''}">NASA</button>
          <button type="button" onclick="onPressSpaceFilter('SPACEX', this)" class="choice-pill ${currentSpaceFilter === 'SPACEX' ? 'selected' : ''}">SpaceX</button>
        </div>
      `;
    } else if (currentPressCategory === 'police') {
      const selStateObj = STATE_POLICE_PORTALS.find(s => s.key === currentPoliceState);
      extraHtml = `
        <div class="flex items-center gap-2 flex-1">
          <select id="press-police-select" onchange="onPressPoliceStateChange(this.value)" class="px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none cursor-pointer w-full" style="background-color: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color);">
            ${STATE_POLICE_PORTALS.map(s => `<option value="${escapeHtml(s.key)}" ${s.key === currentPoliceState ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
          </select>
          ${selStateObj ? `<a href="${escapeHtml(selStateObj.url)}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap">Portal ↗</a>` : ''}
        </div>
      `;
    }

    const searchVal = document.getElementById('press-search-input')?.value || '';
    box.innerHTML = `
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        ${extraHtml}
        <div class="flex items-center gap-2 px-3 py-2 rounded-xl flex-1" style="background-color: var(--bg-card); border: 1px solid var(--border-color);">
          <i class="fa-solid fa-magnifying-glass text-xs" style="color: var(--text-sub);"></i>
          <input type="text" id="press-search-input" value="${escapeHtml(searchVal)}" oninput="renderPressFeed()" placeholder="Search press releases, dates, departments..." class="bg-transparent text-xs focus:outline-none w-full" style="color: var(--text-main);">
        </div>
        <button type="button" onclick="manualPressSync()" class="px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Fetch fresh live data now (also auto-syncs every 12h)">
          <i id="press-refresh-icon" class="fa-solid fa-arrows-rotate text-blue-500"></i> <span>Sync Live</span>
        </button>
      </div>
    `;
  }

  function startPressAutoSyncScheduler() {
    if (pressAutoSyncTimer) clearInterval(pressAutoSyncTimer);
    pressAutoSyncTimer = setInterval(() => {
      const pressView = document.getElementById('view-press');
      if (pressView && !pressView.classList.contains('hidden')) {
        window.manualPressSync();
      }
    }, AUTO_SYNC_MS);
  }

  window.manualPressSync = async function () {
    await loadPibListsForPressHub();
    await window.fetchPressCategory(true);
  };

  window.initOrRefreshPressTab = async function () {
    const needsSync = !pressInitialized || !lastPressSyncAt || (Date.now() - lastPressSyncAt >= AUTO_SYNC_MS);
    if (!pressInitialized) {
      pressInitialized = true;
      startPressAutoSyncScheduler();
      renderPressSubcontrols();
    }
    if (needsSync) {
      await loadPibListsForPressHub();
      await window.fetchPressCategory(true);
    }
  };

  window.selectPressCategory = function (cat, btnEl) {
    currentPressCategory = cat;
    document.querySelectorAll('#press-category-pills .choice-pill').forEach(b => b.classList.remove('selected'));
    if (btnEl) btnEl.classList.add('selected');
    renderPressSubcontrols();
    window.fetchPressCategory(true);
  };

  window.onPressPibRegionChange = function (val) { currentPibRegid = val || '3'; window.fetchPressCategory(true); };
  window.onPressMinistryChange = function (val) { currentMinistryId = val || ''; window.fetchPressCategory(true); };
  window.onPressSpaceFilter = function (val) { currentSpaceFilter = val; renderPressSubcontrols(); window.renderPressFeed(); };
  window.onPressPoliceStateChange = function (val) {
    currentPoliceState = val || 'ALL';
    renderPressSubcontrols();
    if (val === 'ALL' || val === 'DELHI' || val === 'KERALA' || val === 'CHANDIGARH') {
      window.fetchPressCategory(true);
    } else {
      pressLiveItems = [];
      pressStatusNotes = [];
      window.renderPressFeed();
    }
  };

  window.fetchPressCategory = async function () {
    const container = document.getElementById('press-feed-container');
    const badge = document.getElementById('press-count-badge');
    const icon = document.getElementById('press-refresh-icon');
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';

    if (icon) icon.classList.add('fa-spin');
    if (badge) badge.textContent = 'Syncing Live...';
    if (container) container.innerHTML = '<div class="text-center py-10 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Fetching live official press releases...</div>';

    await loadCustomPressReleases();
    const collected = [];
    const notes = [];

    try {
      if (currentPressCategory === 'custom') {
        collected.push(...customPressReleases);
      } else if (currentPressCategory === 'all') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=pib,ed_press,cbi&regid=${encodeURIComponent(currentPibRegid || '3')}&lang=${encodeURIComponent(lang)}&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...customPressReleases);
        if (d?.sources?.pib?.items) collected.push(...d.sources.pib.items);
        if (d?.sources?.ed_press?.items) collected.push(...d.sources.ed_press.items);
        if (d?.sources?.cbi?.items) collected.push(...d.sources.cbi.items);
        if (d?.sources?.pib && !d.sources.pib.ok && d.sources.pib.error) notes.push(`<b>PIB:</b> ${escapeHtml(d.sources.pib.error)}`);
        if (d?.sources?.ed_press && !d.sources.ed_press.ok && d.sources.ed_press.error) notes.push(`<b>ED:</b> ${escapeHtml(d.sources.ed_press.error)}`);
        if (d?.sources?.cbi && !d.sources.cbi.ok && d.sources.cbi.error) notes.push(`<b>CBI:</b> ${escapeHtml(d.sources.cbi.error)}`);
      } else if (currentPressCategory === 'ministries') {
        if (!currentMinistryId) {
          notes.push('<b>Ministries:</b> Live PIB ministries list is unavailable right now. <a href="https://www.pib.gov.in/AllRel.aspx?reg=3&lang=1" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Open PIB Archive ↗</a>');
        } else {
          const res = await fetch(`${GOV_API_BASE}/api/gov?source=pib_ministry&minid=${encodeURIComponent(currentMinistryId)}&_ts=${Date.now()}`, { cache: 'no-store' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const d = await res.json();
          const mData = d?.sources?.pib_ministry;
          collected.push(...(mData?.items || []));
          if (mData && !mData.ok) notes.push(`<b>${escapeHtml(mData.ministryName || 'Ministry')}:</b> ${escapeHtml(mData.error || 'No recent releases found')}. <a href="https://www.pib.gov.in/AllRel.aspx?reg=3&lang=1" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Open PIB Archive ↗</a>`);
        }
      } else if (currentPressCategory === 'parliament') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=parliament&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...customPressReleases.filter(x => /RAJYA|LOK|PARLIAMENT|SANSAD/i.test(`${x.agency} ${x.department}`)));
        collected.push(...(d?.sources?.rajya_sabha?.items || []));
        collected.push(...(d?.sources?.lok_sabha?.items || []));
        if (!d?.sources?.rajya_sabha?.ok && d?.sources?.rajya_sabha?.error) notes.push(`<b>Rajya Sabha:</b> ${escapeHtml(d.sources.rajya_sabha.error)}`);
        if (!d?.sources?.lok_sabha?.ok && d?.sources?.lok_sabha?.error) notes.push(`<b>Lok Sabha:</b> ${escapeHtml(d.sources.lok_sabha.error)}`);
        notes.push(`<b>Parliament Portals:</b> <a href="https://sansad.in/rs" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Rajya Sabha (sansad.in/rs) ↗</a> • <a href="https://sansad.in/ls" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Lok Sabha (sansad.in/ls) ↗</a>`);
      } else if (currentPressCategory === 'sci') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=sci&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...customPressReleases.filter(x => /SUPREME|COURT|SCI/i.test(`${x.agency} ${x.department}`)));
        collected.push(...(d?.sources?.sci?.items || []));
        if (!d?.sources?.sci?.ok) notes.push(`<b>Supreme Court:</b> ${escapeHtml(d?.sources?.sci?.error || 'Unavailable')} — <a href="https://www.sci.gov.in/press-release/" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">sci.gov.in ↗</a>`);
      } else if (currentPressCategory === 'eci') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=eci&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...customPressReleases.filter(x => /ECI|ELECTION/i.test(`${x.agency} ${x.department}`)));
        collected.push(...(d?.sources?.eci?.items || []));
        if (!d?.sources?.eci?.ok && d?.sources?.eci?.error) notes.push(`<b>ECI:</b> ${escapeHtml(d.sources.eci.error)}`);
        notes.push(`<b>Election Commission Direct:</b> <a href="https://www.eci.gov.in/press-releases" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Open ECI Press Releases (eci.gov.in) ↗</a>`);
      } else if (currentPressCategory === 'ed') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=ed_press&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...(d?.sources?.ed_press?.items || []));
        if (!d?.sources?.ed_press?.ok && d?.sources?.ed_press?.error) notes.push(`<b>ED:</b> ${escapeHtml(d.sources.ed_press.error)}`);
      } else if (currentPressCategory === 'cbi') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=cbi&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...(d?.sources?.cbi?.items || []));
        if (!d?.sources?.cbi?.ok && d?.sources?.cbi?.error) notes.push(`<b>CBI:</b> ${escapeHtml(d.sources.cbi.error)}`);
      } else if (currentPressCategory === 'space') {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=space&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...(d?.sources?.isro?.items || []));
        collected.push(...(d?.sources?.nasa?.items || []));
        collected.push(...(d?.sources?.spacex?.items || []));
        if (d?.sources?.isro && !d.sources.isro.ok) notes.push(`<b>ISRO:</b> ${escapeHtml(d.sources.isro.error || 'Unavailable')}`);
        if (d?.sources?.nasa && !d.sources.nasa.ok) notes.push(`<b>NASA:</b> ${escapeHtml(d.sources.nasa.error || 'Unavailable')}`);
        if (d?.sources?.spacex && !d.sources.spacex.ok) notes.push(`<b>SpaceX:</b> ${escapeHtml(d.sources.spacex.error || 'Unavailable')}`);
      } else if (currentPressCategory === 'police') {
        const st = (currentPoliceState === 'DELHI' || currentPoliceState === 'KERALA' || currentPoliceState === 'CHANDIGARH') ? currentPoliceState : 'ALL';
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=police&state=${encodeURIComponent(st)}&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        collected.push(...(d?.sources?.police?.items || []));
        if (d?.sources?.police?.error) notes.push(`<b>State Police Status:</b> ${escapeHtml(d.sources.police.error)}`);
      }

      lastPressSyncAt = Date.now();
    } catch (err) {
      notes.push(`<b>Live Server Error:</b> ${escapeHtml(err.message || 'Unable to reach /api/gov')}`);
    }

    collected.forEach((it) => recordExternalStorySeen(it.title, it.link));
    pressLiveItems = collected;
    pressStatusNotes = notes;
    if (icon) icon.classList.remove('fa-spin');
    await window.renderPressFeed();
  };

  window.renderPressFeed = async function () {
    const container = document.getElementById('press-feed-container');
    const badge = document.getElementById('press-count-badge');
    const banner = document.getElementById('press-status-banner');
    if (!container) return;

    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const query = (document.getElementById('press-search-input')?.value || '').trim().toLowerCase();

    let list = [...pressLiveItems];
    if (currentPressCategory === 'space' && currentSpaceFilter !== 'ALL') {
      list = list.filter(it => it.agency === currentSpaceFilter);
    }
    if (currentPressCategory === 'police' && currentPoliceState !== 'ALL') {
      const selObj = STATE_POLICE_PORTALS.find(s => s.key === currentPoliceState);
      list = selObj?.live ? list.filter(it => it.stateName === currentPoliceState) : [];
    }
    if (query) {
      list = list.filter(it => `${it.title} ${it.summary} ${it.department} ${it.agency} ${it.verifiedBy}`.toLowerCase().includes(query));
    }

    if (currentPressCategory !== 'space') {
      list.sort((a, b) => (b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0) || new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
    }

    if (banner) {
      const notes = [...pressStatusNotes];
      if (currentPressCategory === 'police') {
        const selObj = STATE_POLICE_PORTALS.find(s => s.key === currentPoliceState);
        if (selObj && !selObj.live) {
          notes.push(`<b>${escapeHtml(selObj.name)}:</b> This state portal does not publish an open unauthenticated press-release API/table (login/CAPTCHA-gated citizen portal). <a href="${escapeHtml(selObj.url)}" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Open Official ${escapeHtml(selObj.name)} Portal ↗</a>`);
        }
      }
      banner.innerHTML = notes.join(' • ');
      banner.classList.toggle('hidden', notes.length === 0);
    }

    const syncClock = lastPressSyncAt
      ? new Date(lastPressSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    if (badge) {
      badge.textContent = syncClock
        ? `${list.length} Live • Synced ${syncClock} (12h Auto)`
        : `${list.length} Live Releases`;
    }

    if (list.length === 0) {
      if (currentPressCategory === 'custom') {
        container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-2 border" style="background-color: var(--bg-sub); border-color: var(--border-color);"><i class="fa-solid fa-file-pdf text-2xl text-amber-500"></i><h4 class="text-xs font-bold" style="color: var(--text-main);">No T&amp;C Custom Press Releases Yet</h4><p class="text-[11px] max-w-md mx-auto" style="color: var(--text-sub);">Upload PDF files to the <b>press-release/</b> folder in your repo root and add entries to <b>press-releases.json</b> — your custom <b>source</b> name will appear automatically.</p></div>`;
      } else {
        container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-2 border" style="background-color: var(--bg-sub); border-color: var(--border-color);"><i class="fa-solid fa-landmark text-2xl text-blue-500"></i><p class="text-xs font-bold" style="color: var(--text-main);">No live releases returned for this selection right now.</p><p class="text-[11px]" style="color: var(--text-sub);">Click <b>Sync Live</b> to retry immediately or check the official portal links above.</p></div>`;
      }
      return;
    }

    const badgeColors = {
      PIB: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
      MINISTRY: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
      'RAJYA SABHA': 'bg-rose-500/15 text-rose-500 border-rose-500/30',
      'LOK SABHA': 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
      'SUPREME COURT': 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
      ECI: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
      ED: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
      CBI: 'bg-red-500/15 text-red-500 border-red-500/30',
      ISRO: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
      NASA: 'bg-blue-500/15 text-blue-500 border-blue-500/30',
      SPACEX: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
      POLICE: 'bg-sky-500/15 text-sky-400 border-sky-500/30'
    };

    const cards = await Promise.all(list.slice(0, 45).map(async (item) => {
      const title = await smartTranslate(item.title, lang);
      const timeStr = item.publishedAt ? formatPrettyDate(item.publishedAt) : (item.dateText || 'Official Release');
      const isPdf = Boolean(item.pdfUrl || /\.pdf$/i.test(item.link || ''));
      const storyId = registerNewsStory({
        scope: item.agency || 'OFFICIAL',
        source: item.verifiedBy || item.department,
        title,
        summary: item.summary || title,
        time: timeStr,
        link: item.link,
        pageUrl: item.pageUrl || item.link,
        image: item.image || '',
        isPdf,
        isOfficialDoc: !item.isCustom && item.agency !== 'SPACEX'
      });
      const thumbHtml = item.image
        ? `<img src="${escapeHtml(item.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" class="w-16 h-14 sm:w-20 sm:h-16 rounded-xl object-cover border flex-shrink-0" style="border-color: var(--border-color);">`
        : '';

      return `
        <div class="p-3.5 rounded-xl transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-blue-500/35" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
          <div class="flex items-start gap-3 flex-grow min-w-0 cursor-pointer" onclick="openNewsReaderById('${storyId}')">
            ${thumbHtml}
            <div class="min-w-0 flex-grow">
              <div class="flex items-center gap-2 flex-wrap mb-1.5">
                <span class="px-2 py-0.5 rounded text-[9.5px] font-black border uppercase ${badgeColors[item.agency] || 'bg-amber-500/15 text-amber-500 border-amber-500/30'}">${escapeHtml(item.agency)}</span>
                <span class="text-[10px] font-bold" style="color: var(--text-sub);">${escapeHtml(item.department)}</span>
              </div>
              <h4 class="text-xs md:text-sm font-semibold line-clamp-2 hover:text-blue-500 transition-colors" style="color: var(--text-main);">${escapeHtml(title)}</h4>
              <div class="flex items-center gap-3 mt-2 text-[10px]" style="color: var(--text-sub);">
                <span><i class="fa-regular fa-clock mr-1"></i>${escapeHtml(timeStr)}</span>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-2 self-end md:self-center flex-shrink-0">
            <button type="button" onclick="shareNewsCardById('${storyId}', this)" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border flex items-center gap-1" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Share via T&C News"><i class="fa-solid fa-share-nodes text-blue-500 text-[10px]"></i></button>
            <a href="${escapeHtml(item.link)}" target="_blank" rel="noopener" class="px-3 py-1.5 bg-blue-500/10 text-blue-500 hover:bg-blue-600 hover:text-white rounded-lg text-[11px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 border border-blue-500/30"><i class="fa-solid ${isPdf ? 'fa-file-pdf' : 'fa-circle-check'} text-[10px]"></i> ${escapeHtml(item.verifiedBy || 'Official')}</a>
          </div>
        </div>
      `;
    }));

    container.innerHTML = cards.join('');
  };

  window.refreshLiveFlashTicker = async function () {
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const scopes = [
      { key: 'local', state: currentSelectedState, label: currentSelectedState.toUpperCase(), badgeClass: 'bg-blue-500/15 text-blue-500 border-blue-500/30' },
      { key: 'national', label: 'INDIA', badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
      { key: 'world', label: 'WORLD', badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' }
    ];

    const collected = [];
    await Promise.allSettled([
      ...scopes.map(async (s) => {
        try {
          const stateQ = s.state ? `&state=${encodeURIComponent(s.state)}` : '';
          const res = await fetch(`${GOV_API_BASE}/api/news?scope=${s.key}${stateQ}&_ts=${Date.now()}`, { cache: 'no-store' });
          if (!res.ok) return;
          const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
          const items = Array.from(xml.querySelectorAll('item')).slice(0, 4);
          for (const item of items) {
            const meta = extractRssMeta(item, s.label);
            const title = await smartTranslate(meta.rawTitle, lang);
            const storyId = registerNewsStory({
              scope: s.label, source: meta.sourceName, title,
              summary: meta.cleanDesc, time: meta.formattedTime, link: meta.link, image: meta.image
            });
            collected.push({ type: 'news', storyId, label: s.label, badgeClass: s.badgeClass, text: title });
          }
        } catch {}
      }),
      (async () => {
        try {
          const res = await fetch(`${GOV_API_BASE}/api/gov?source=pib,ed_press,cbi&regid=3&lang=${encodeURIComponent(lang)}&_ts=${Date.now()}`, { cache: 'no-store' });
          if (!res.ok) return;
          const data = await res.json();
          const govSlice = [
            ...(data?.sources?.pib?.items || []).slice(0, 2),
            ...(data?.sources?.ed_press?.items || []).slice(0, 2),
            ...(data?.sources?.cbi?.items || []).slice(0, 2)
          ];
          for (const g of govSlice) {
            const title = await smartTranslate(g.title, lang);
            const storyId = registerNewsStory({
              scope: g.agency, source: g.verifiedBy, title,
              summary: g.summary, time: g.publishedAt ? formatPrettyDate(g.publishedAt) : g.dateText,
              link: g.link, pageUrl: g.link, image: '', isOfficialDoc: true
            });
            collected.push({
              type: 'news', storyId, label: g.agency,
              badgeClass: g.agency === 'CBI' ? 'bg-red-500/15 text-red-500 border-red-500/30' : (g.agency === 'ED' ? 'bg-purple-500/15 text-purple-400 border-purple-500/30' : 'bg-amber-500/15 text-amber-500 border-amber-500/30'),
              text: title
            });
          }
        } catch {}
      })()
    ]);

    if (collected.length > 0 && typeof flashNewsEntries !== 'undefined') flashNewsEntries = collected;
    window.renderLiveFlashTrack();
  };

  window.renderLiveFlashTrack = function () {
    const track = document.getElementById('live-flash-track');
    if (!track) return;

    const wList = (typeof wantedDataset !== 'undefined' ? wantedDataset : []) || [];
    const alertEntries = wList.slice(0, 3).map((item) => ({
      type: 'wanted', id: item.id, label: 'ALERT',
      badgeClass: 'bg-red-500/15 text-red-500 border-red-500/30',
      text: `${item.name} • ${item.department}`
    }));

    const fList = (typeof flashNewsEntries !== 'undefined' ? flashNewsEntries : []) || [];
    const combined = [...fList, ...alertEntries];
    if (combined.length === 0) return;

    const buildItemHtml = (entry) => {
      if (entry.type === 'wanted') {
        return `<button type="button" onclick="openWantedDossier('${escapeHtml(entry.id)}')" class="inline-flex items-center gap-2 px-4 text-[11.5px] font-semibold hover:text-red-500 transition-colors whitespace-nowrap" style="color: var(--text-main);"><span class="px-1.5 py-0.5 rounded text-[9px] font-black border ${entry.badgeClass}">${entry.label}</span><span>${escapeHtml(entry.text)}</span><span class="opacity-30 pl-2">•</span></button>`;
      }
      return `<button type="button" onclick="openNewsReaderById('${escapeHtml(entry.storyId)}')" class="inline-flex items-center gap-2 px-4 text-[11.5px] font-semibold hover:text-blue-500 transition-colors whitespace-nowrap" style="color: var(--text-main);"><span class="px-1.5 py-0.5 rounded text-[9px] font-black border ${entry.badgeClass}">${entry.label}</span><span>${escapeHtml(entry.text)}</span><span class="opacity-30 pl-2">•</span></button>`;
    };

    const singlePassHtml = combined.map(buildItemHtml).join('');
    track.innerHTML = singlePassHtml + singlePassHtml;

    const totalChars = combined.reduce((sum, e) => sum + e.text.length + 14, 0);
    track.style.setProperty('--ticker-duration', `${Math.max(30, Math.min(120, Math.round(totalChars * 0.14)))}s`);
    if (typeof isFlashPaused !== 'undefined' && !isFlashPaused) track.classList.remove('ticker-paused');
  };

  window.fetchPortalNews = async function () {
    const scope = typeof currentScope !== 'undefined' ? currentScope : 'local';
    const feedContainer = document.getElementById('news-feed-container');
    const badge = document.getElementById('news-status-badge');
    const selectedDateStr = document.getElementById('news-date-picker')?.value || REAL_TODAY_DATE;
    const refreshIcon = document.getElementById('refresh-icon');
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';

    if (scope === 'local') updateSelectedStateTitles();
    if (refreshIcon) refreshIcon.classList.add('fa-spin');
    badge.textContent = "Updating...";
    feedContainer.innerHTML = '<div class="text-center py-8 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading stories...</div>';

    try {
      const stateParam = scope === 'local' ? `&state=${encodeURIComponent(currentSelectedState)}` : '';
      const res = await fetch(`${GOV_API_BASE}/api/news?scope=${scope}${stateParam}&date=${selectedDateStr}&_ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error("API error");
      const xml = new DOMParser().parseFromString(await res.text(), "text/xml");
      let items = Array.from(xml.querySelectorAll("item"));
      items.sort((a, b) => new Date(b.querySelector("pubDate")?.textContent || 0) - new Date(a.querySelector("pubDate")?.textContent || 0));

      let filteredItems = items.filter(item => {
        const pubDate = item.querySelector("pubDate")?.textContent;
        return pubDate ? getLocalDateStr(new Date(pubDate)) === selectedDateStr : false;
      });
      if (filteredItems.length < 10 && selectedDateStr === REAL_TODAY_DATE && items.length > 0) filteredItems = items.slice(0, 24);

      if (filteredItems.length === 0) {
        const scopeLabel = scope === 'local' ? currentSelectedState : (scope === 'national' ? 'India' : 'World');
        const googleArchiveUrl = `https://www.google.com/search?q=${encodeURIComponent(scopeLabel + ' news ' + selectedDateStr)}&tbm=nws`;
        feedContainer.innerHTML = `<div class="p-6 rounded-xl text-center flex flex-col items-center gap-3" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);"><i class="fa-solid fa-calendar-xmark text-2xl text-amber-500"></i><div><h4 class="text-xs font-bold" style="color: var(--text-main);">No Stories Found for ${escapeHtml(scopeLabel)} on ${selectedDateStr}</h4><p class="text-[11px] mt-1" style="color: var(--text-sub);">No direct RSS records matched this exact date. Check the official news archive source below:</p></div><a href="${googleArchiveUrl}" target="_blank" rel="noopener" class="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shadow-md hover:bg-blue-500 transition-all flex items-center gap-1.5"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open News Source Archive (${selectedDateStr})</a></div>`;
        badge.textContent = "No Records for Date";
        return;
      }

      const scopeBadgeName = scope === 'local' ? currentSelectedState : scope;
      const cards = await Promise.all(filteredItems.map(async (item) => {
        const meta = extractRssMeta(item, scopeBadgeName);
        recordExternalStorySeen(meta.rawTitle, meta.link);
        const title = await smartTranslate(meta.rawTitle, lang);
        const storyId = registerNewsStory({
          scope: scopeBadgeName, source: meta.sourceName, title,
          summary: meta.cleanDesc, time: meta.formattedTime, link: meta.link, image: meta.image
        });
        const thumbHtml = meta.image
          ? `<img src="${escapeHtml(meta.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" class="w-16 h-14 sm:w-20 sm:h-16 rounded-xl object-cover border flex-shrink-0" style="border-color: var(--border-color);">`
          : '';

        return `
          <div class="p-3.5 rounded-xl transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-blue-500/35" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
            <div class="flex items-start gap-3 flex-grow min-w-0 cursor-pointer" onclick="openNewsReaderById('${storyId}')">
              ${thumbHtml}
              <div class="min-w-0 flex-grow">
                <h4 class="text-xs md:text-sm font-semibold line-clamp-2 hover:text-blue-500 transition-colors" style="color: var(--text-main);">${escapeHtml(title)}</h4>
                <div class="flex items-center gap-2.5 flex-wrap mt-2 text-[10px]" style="color: var(--text-sub);">
                  <span class="bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded font-bold uppercase">${escapeHtml(scopeBadgeName)} • ${lang.toUpperCase()}</span>
                  <span><i class="fa-regular fa-clock mr-1"></i>${meta.formattedTime}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 self-end md:self-center flex-shrink-0">
              <button type="button" onclick="shareNewsCardById('${storyId}', this)" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border flex items-center gap-1" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Share via T&C News"><i class="fa-solid fa-share-nodes text-blue-500 text-[10px]"></i></button>
              <a href="${escapeHtml(meta.link)}" target="_blank" rel="noopener" class="px-3 py-1.5 bg-blue-500/10 text-blue-500 hover:bg-blue-600 hover:text-white rounded-lg text-[11px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 border border-blue-500/30"><i class="fa-solid fa-circle-check text-[10px]"></i> ${escapeHtml(meta.sourceName)}</a>
            </div>
          </div>
        `;
      }));

      feedContainer.innerHTML = cards.join('');
      badge.textContent = `Live (${filteredItems.length} Stories)`;
    } catch {
      feedContainer.innerHTML = `<div class="p-4 text-center text-xs text-red-500 font-semibold">News feed temporarily unavailable.</div>`;
      badge.textContent = "Error";
    } finally {
      if (refreshIcon) refreshIcon.classList.remove('fa-spin');
    }
  };

  window.fetchPinnedWorldNews = async function () {
    const container = document.getElementById('pinned-world-news');
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    try {
      const res = await fetch(`${GOV_API_BASE}/api/news?scope=world&_ts=${Date.now()}`, { cache: 'no-store' });
      const xml = new DOMParser().parseFromString(await res.text(), "text/xml");
      let items = Array.from(xml.querySelectorAll("item"));
      items.sort((a, b) => new Date(b.querySelector("pubDate")?.textContent || 0) - new Date(a.querySelector("pubDate")?.textContent || 0));

      const cards = await Promise.all(items.slice(0, 3).map(async (item) => {
        const meta = extractRssMeta(item, 'world');
        recordExternalStorySeen(meta.rawTitle, meta.link);
        const title = await smartTranslate(meta.rawTitle, lang);
        const storyId = registerNewsStory({
          scope: 'world', source: meta.sourceName, title,
          summary: meta.cleanDesc, time: meta.formattedTime, link: meta.link, image: meta.image
        });
        const thumbHtml = meta.image
          ? `<img src="${escapeHtml(meta.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" class="w-12 h-10 rounded-lg object-cover border flex-shrink-0" style="border-color: var(--border-color);">`
          : '';
        return `<button type="button" onclick="openNewsReaderById('${storyId}')" class="text-left p-2.5 rounded-xl text-xs transition-all hover:border-amber-500/40 flex items-center gap-2.5" style="background-color: var(--bg-sub); color: var(--text-main); border: 1px solid var(--border-color);">${thumbHtml}<span class="line-clamp-2 min-w-0">• ${escapeHtml(title)}</span></button>`;
      }));
      container.innerHTML = cards.join('');
    } catch {
      container.innerHTML = '<div class="text-xs" style="color: var(--text-sub);">Highlights loading...</div>';
    }
  };

  function rebuildWantedDataset() {
    const combined = [
      ...liveWantedBuckets.nia,
      ...liveWantedBuckets.ed,
      ...liveWantedBuckets.cbi,
      ...liveWantedBuckets.interpol,
      ...liveWantedBuckets.fbi
    ];
    if (combined.length > 0 && typeof wantedDataset !== 'undefined') {
      wantedDataset = combined;
    }

    const activeSources = [];
    if (liveWantedBuckets.nia.length) activeSources.push('NIA India');
    if (liveWantedBuckets.ed.length) activeSources.push('ED India');
    if (liveWantedBuckets.cbi.length) activeSources.push('CBI');
    if (liveWantedBuckets.interpol.length) activeSources.push('INTERPOL');
    if (liveWantedBuckets.fbi.length) activeSources.push('FBI');

    const syncClock = lastWantedSyncAt
      ? new Date(lastWantedSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    const syncLabel = document.getElementById('wanted-last-synced');
    const stripPill = document.getElementById('wanted-strip-sync-pill');
    const countBadge = document.getElementById('wanted-count-badge');

    if (syncLabel && syncClock) {
      syncLabel.textContent = `Live Synced ${syncClock} (Auto 12h) • Active: ${activeSources.join(', ') || 'Checking...'}`;
    }
    if (stripPill && syncClock) stripPill.textContent = `Live ${syncClock}`;
    if (countBadge && typeof wantedDataset !== 'undefined') {
      countBadge.innerHTML = `<i class="fa-solid fa-shield-halved text-[10px]"></i> ${wantedDataset.length} Live Records`;
    }

    if (typeof window.renderWantedHomeStrip === 'function') window.renderWantedHomeStrip();
    window.renderWantedDirectory();
    if (typeof window.renderLiveFlashTrack === 'function') window.renderLiveFlashTrack();
  }

  async function tryBrowserInterpolDirect(type = 'red') {
    const url = `https://ws-public.interpol.int/notices/v1/${type}?resultPerPage=20`;
    const portalUrl = type === 'yellow'
      ? 'https://www.interpol.int/How-we-work/Notices/Yellow-Notices/View-Yellow-Notices'
      : 'https://www.interpol.int/How-we-work/Notices/Red-Notices/View-Red-Notices';
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const notices = data?._embedded?.notices || [];
      return {
        ok: notices.length > 0,
        error: null,
        items: notices.map((n) => {
          const fullName = [n.forename, n.name].filter(Boolean).join(' ').trim();
          const natList = (n.nationalities || []).map(countryNameBrowser).filter(Boolean);
          const yearMatch = String(n.entity_id || '').match(/^(\d{4})\//);
          return {
            id: `interpol-${type}-${String(n.entity_id).replace(/[^a-zA-Z0-9-]/g, '-')}`,
            agency: type === 'yellow' ? 'MISSING' : 'INTERPOL',
            ...(type === 'yellow' ? { missingSource: 'INTERPOL_YELLOW', stateName: 'Global (INTERPOL)' } : {}),
            verifiedBy: 'INTERPOL Official',
            department: type === 'yellow' ? 'INTERPOL Yellow Notice (Global Missing Persons)' : 'INTERPOL Official Red Notice',
            location: natList.length ? `Nationality: ${natList.join(', ')}` : 'International',
            name: fullName || `Notice ${n.entity_id}`,
            aliases: [],
            photo: n._links?.thumbnail?.href || '',
            charges: type === 'yellow'
              ? `Active INTERPOL Yellow Notice — Missing Person Alert (Notice ID: ${n.entity_id})`
              : `Active INTERPOL Red Notice — Arrest Warrant Issued (Notice ID: ${n.entity_id})`,
            description: `INTERPOL Official Notice ID: ${n.entity_id}`,
            caution: 'Report verified information to national police or INTERPOL via the official notice link.',
            rewardText: '', rewardValue: 0,
            publishedAt: yearMatch ? `Notice Year: ${yearMatch[1]}` : null,
            updatedAt: null,
            dob: n.date_of_birth || '',
            nationality: natList.join(', ') || 'Not Specified',
            noticeType: type === 'yellow' ? 'YELLOW NOTICE' : 'RED NOTICE',
            sourceUrl: `${portalUrl}#${String(n.entity_id).replace('/', '-')}`
          };
        })
      };
    } catch (err) {
      return { ok: false, items: [], error: err.message || 'Blocked by browser/Akamai' };
    }
  }

  async function fetchLiveWantedExtras() {
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    await Promise.allSettled([
      (async () => {
        try {
          const res = await fetch(`${GOV_API_BASE}/api/gov?source=nia,interpol,ed_proclamation,cbi&_ts=${Date.now()}`, { cache: 'no-store' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();

          const niaData = data?.sources?.nia;
          if (niaData) {
            liveNiaStatus = { ok: !!niaData.ok, error: niaData.error || '' };
            const rawNia = Array.isArray(niaData.items) ? niaData.items : [];
            liveWantedBuckets.nia = await Promise.all(rawNia.map(async (item) => ({
              ...item,
              name: await smartTranslate(item.name, lang),
              charges: await smartTranslate(item.charges, lang),
              description: await smartTranslate(item.description, lang)
            })));
          }

          const edData = data?.sources?.ed_proclamation;
          if (edData) {
            liveEdStatus = { ok: !!edData.ok, error: edData.error || '' };
            liveWantedBuckets.ed = Array.isArray(edData.items) ? edData.items : [];
          }

          if (data?.sources?.cbi) {
            liveCbiData = data.sources.cbi;
            liveWantedBuckets.cbi = Array.isArray(liveCbiData.redNotices) ? liveCbiData.redNotices : [];
          }

          const intData = data?.sources?.interpol;
          if (intData && Array.isArray(intData.items) && intData.items.length > 0) {
            liveWantedBuckets.interpol = intData.items;
            liveInterpolStatus = { ok: true, error: '' };
          } else {
            const directInt = await tryBrowserInterpolDirect('red');
            if (directInt.ok) {
              liveWantedBuckets.interpol = directInt.items;
              liveInterpolStatus = { ok: true, error: '' };
            } else {
              liveWantedBuckets.interpol = [];
              liveInterpolStatus = {
                ok: false,
                error: intData?.error || `INTERPOL blocked automated server & browser CORS (${directInt.error})`
              };
            }
          }
        } catch (err) {
          liveNiaStatus = { ok: false, error: err.message };
        }
      })(),
      (async () => {
        try {
          const fbiRes = await fetch(`https://api.fbi.gov/wanted/v1/list?page=1&_ts=${Date.now()}`, { cache: 'no-store' });
          if (fbiRes.ok) {
            const fbiData = await fbiRes.json();
            if (Array.isArray(fbiData.items) && typeof normalizeFbiDirectItem === 'function') {
              liveWantedBuckets.fbi = fbiData.items.slice(0, 24).map(normalizeFbiDirectItem);
            }
          }
        } catch {}
      })(),
      fetchLiveMissingPersons()
    ]);

    lastWantedSyncAt = Date.now();
    rebuildWantedDataset();
  }

  async function fetchLiveMissingPersons() {
    try {
      const res = await fetch(`${GOV_API_BASE}/api/missing?source=all&_ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      missingSourcesMeta = data?.sources || {};
      const zip = missingSourcesMeta.zipnet?.items || [];
      const fbiM = missingSourcesMeta.fbi_missing?.items || [];
      let intY = missingSourcesMeta.interpol_yellow?.items || [];

      if (intY.length === 0) {
        const directY = await tryBrowserInterpolDirect('yellow');
        if (directY.ok) {
          intY = directY.items;
          missingSourcesMeta.interpol_yellow = { ok: true, count: intY.length, items: intY };
        }
      }
      missingDataset = [...zip, ...fbiM, ...intY];
    } catch {}
    window.renderWantedDirectory();
  }

  window.fetchWantedAlerts = async function () {
    await fetchLiveWantedExtras();
  };

  function startWantedAutoSyncScheduler() {
    if (wantedAutoSyncTimer) clearInterval(wantedAutoSyncTimer);
    wantedAutoSyncTimer = setInterval(() => {
      fetchLiveWantedExtras();
    }, AUTO_SYNC_MS);
  }

  const origOpenDossier = window.openWantedDossier;
  window.openWantedDossier = function (id) {
    const foundMissing = missingDataset.find(x => x.id === id);
    if (foundMissing && typeof wantedDataset !== 'undefined' && !wantedDataset.some(x => x.id === id)) {
      wantedDataset.push(foundMissing);
    }
    if (typeof origOpenDossier === 'function') origOpenDossier(id);
  };

  const origRenderWantedDir = window.renderWantedDirectory;
  window.renderWantedDirectory = function () {
    const agency = typeof currentWantedAgency !== 'undefined' ? currentWantedAgency : 'all';
    const missingBar = document.getElementById('missing-controls-bar');
    if (missingBar) missingBar.classList.toggle('hidden', agency !== 'MISSING');

    if (agency === 'MISSING') { renderMissingDirectoryView(); return; }
    if (typeof origRenderWantedDir === 'function') origRenderWantedDir();

    const niaBanner = document.getElementById('wanted-nia-status-note');
    if (niaBanner) {
      niaBanner.querySelectorAll('a').forEach((a) => { a.href = 'https://nia.mha.gov.in/most-wanted'; });
    }

    const container = document.getElementById('wanted-directory-container');
    if (!container) return;

    if (agency === 'NIA' && liveWantedBuckets.nia.length === 0) {
      container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-3 border border-amber-500/30" style="background-color: var(--bg-sub);"><i class="fa-solid fa-shield-halved text-2xl text-amber-500"></i><h4 class="text-xs sm:text-sm font-extrabold" style="color: var(--text-main);">NIA India Live Data Temporarily Unavailable</h4><p class="text-[11px] max-w-md mx-auto leading-relaxed" style="color: var(--text-sub);">${escapeHtml(liveNiaStatus.error || 'Live NIA records are temporarily unreachable. Open the official NIA portal directly:')}</p><a href="https://nia.mha.gov.in/most-wanted" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open Official NIA Most Wanted</a></div>`;
    } else if (agency === 'INTERPOL' && liveWantedBuckets.interpol.length === 0) {
      container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-3 border border-amber-500/30" style="background-color: var(--bg-sub);"><i class="fa-solid fa-globe text-2xl text-amber-500"></i><h4 class="text-xs sm:text-sm font-extrabold" style="color: var(--text-main);">Global INTERPOL API Protected by Akamai WAF</h4><p class="text-[11px] max-w-md mx-auto leading-relaxed" style="color: var(--text-sub);">${escapeHtml(liveInterpolStatus.error || 'INTERPOL blocks automated server requests. Check CBI / Red Notices for Indian INTERPOL Red Notices, or open INTERPOL directly:')}</p><a href="https://www.interpol.int/How-we-work/Notices/Red-Notices/View-Red-Notices" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open Official INTERPOL Red Notices</a></div>`;
    } else if (agency === 'ED' && liveWantedBuckets.ed.length === 0) {
      container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-3 border border-amber-500/30" style="background-color: var(--bg-sub);"><i class="fa-solid fa-scale-balanced text-2xl text-amber-500"></i><h4 class="text-xs sm:text-sm font-extrabold" style="color: var(--text-main);">ED Proclamation Data Temporarily Unavailable</h4><p class="text-[11px] max-w-md mx-auto leading-relaxed" style="color: var(--text-sub);">${escapeHtml(liveEdStatus.error || 'Could not load ED proclamations right now. Check the official ED portal directly:')}</p><a href="https://enforcementdirectorate.gov.in/wanted/notice-for-proclamation/" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open Official ED Proclamation Notices</a></div>`;
    } else if (agency === 'CBI' && (!liveCbiData.redNotices || liveCbiData.redNotices.length === 0)) {
      container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-3 border border-amber-500/30" style="background-color: var(--bg-sub);"><i class="fa-solid fa-shield-halved text-2xl text-amber-500"></i><h4 class="text-xs sm:text-sm font-extrabold" style="color: var(--text-main);">CBI Red Notices Temporarily Unavailable</h4><p class="text-[11px] max-w-md mx-auto leading-relaxed" style="color: var(--text-sub);">Could not load CBI's Red Notice table right now. View directly on CBI's official portal:</p><a href="https://cbi.gov.in/interpol-red-notice" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open Official CBI Red Notices</a></div>`;
    }
  };

  function renderMissingDirectoryView() {
    const container = document.getElementById('wanted-directory-container');
    const countBadge = document.getElementById('wanted-count-badge');
    const statusBox = document.getElementById('missing-source-status');
    if (!container) return;

    const query = (document.getElementById('wanted-search-input')?.value || '').trim().toLowerCase();
    const sortMode = document.getElementById('wanted-sort-select')?.value || 'latest';

    let list = missingDataset.filter(item =>
      !query || [item.name, ...(item.aliases || []), item.department, item.location, item.charges, item.stateName].join(' ').toLowerCase().includes(query)
    );

    if (sortMode === 'latest') list.sort((a, b) => new Date(b.updatedAt || b.publishedAt || 0) - new Date(a.updatedAt || a.publishedAt || 0));
    else if (sortMode === 'name') list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    if (countBadge) countBadge.innerHTML = `<i class="fa-solid fa-shield-halved text-[10px]"></i> ${list.length} Live Missing Records`;

    if (statusBox) {
      const fbiMeta = missingSourcesMeta.fbi_missing;
      const intMeta = missingSourcesMeta.interpol_yellow;
      statusBox.innerHTML = [
        `<b>Live Feed — FBI Missing:</b> ${fbiMeta?.ok ? `${fbiMeta.count} live records` : escapeHtml(fbiMeta?.error || 'Unavailable')}`,
        `<b>INTERPOL Yellow:</b> ${intMeta?.ok ? `${intMeta.count} live` : `Restricted by server — <a href="https://www.interpol.int/How-we-work/Notices/Yellow-Notices/View-Yellow-Notices" target="_blank" rel="noopener" class="text-blue-500 underline font-bold">Open INTERPOL ↗</a>`}`
      ].join(' • ');
    }

    if (list.length === 0) {
      container.innerHTML = `<div class="p-6 rounded-2xl text-center space-y-2 border" style="background-color: var(--bg-sub); border-color: var(--border-color);"><i class="fa-solid fa-magnifying-glass text-xl text-blue-500"></i><p class="text-xs font-bold" style="color: var(--text-main);">No matching missing person records found.</p><p class="text-[11px]" style="color: var(--text-sub);">Clear your search box or use the All-India State Portal selector above.</p></div>`;
      return;
    }

    container.innerHTML = list.map(item => {
      const photoHtml = item.photo
        ? `<img src="${escapeHtml(item.photo)}" alt="${escapeHtml(item.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" class="w-16 h-20 sm:w-20 sm:h-24 rounded-xl object-cover border flex-shrink-0" style="border-color: var(--border-color);"><div style="display:none; border-color: var(--border-color);" class="w-16 h-20 sm:w-20 sm:h-24 rounded-xl bg-blue-500/10 text-blue-500 border items-center justify-center flex-shrink-0"><i class="fa-solid fa-person-circle-question text-2xl"></i></div>`
        : `<div class="w-16 h-20 sm:w-20 sm:h-24 rounded-xl bg-blue-500/10 text-blue-500 border flex items-center justify-center flex-shrink-0" style="border-color: var(--border-color);"><i class="fa-solid fa-person-circle-question text-2xl"></i></div>`;

      return `
        <div class="p-4 rounded-2xl border transition-all hover:border-blue-500/40" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-start gap-3.5">
            ${photoHtml}
            <div class="min-w-0 flex-grow">
              <div class="flex items-center gap-1.5 flex-wrap mb-1">
                <span class="text-[9.5px] font-black px-2 py-0.5 rounded bg-blue-600 text-white uppercase">${escapeHtml(item.noticeType || 'MISSING')}</span>
                ${item.stateName ? `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">${escapeHtml(item.stateName)}</span>` : ''}
              </div>
              <h4 class="text-sm font-extrabold leading-snug" style="color: var(--text-main);">${escapeHtml(item.name)}</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2 text-[11px]" style="color: var(--text-sub);">
                <p class="truncate"><i class="fa-solid fa-building-shield mr-1.5 text-blue-500"></i><b>Dept:</b> <span style="color: var(--text-main);">${escapeHtml(item.department)}</span></p>
                <p class="truncate"><i class="fa-solid fa-location-dot mr-1.5 text-red-500"></i><b>Area:</b> <span style="color: var(--text-main);">${escapeHtml(item.location)}</span></p>
              </div>
              <p class="text-[11px] mt-1.5 line-clamp-2" style="color: var(--text-sub);">${escapeHtml(item.charges)}</p>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5" style="border-color: var(--border-color);">
            <span class="text-[10px]" style="color: var(--text-sub);"><i class="fa-regular fa-clock mr-1 text-blue-500"></i><b>Reported:</b> ${escapeHtml(formatAgencyTimestamp(item.publishedAt || item.updatedAt))}</span>
            <div class="flex items-center gap-2 self-end sm:self-auto flex-wrap">
              <button onclick="openWantedDossier('${escapeHtml(item.id)}')" class="px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all border" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);"><i class="fa-solid fa-file-lines mr-1 text-[10px]"></i> Full Dossier</button>
              <a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener" class="px-3 py-1.5 bg-blue-500/10 text-blue-500 hover:bg-blue-600 hover:text-white rounded-lg text-[11px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 border border-blue-500/30"><i class="fa-solid fa-circle-check text-[10px]"></i> Verified by ${escapeHtml(item.verifiedBy)}</a>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  const origCloseActivePlayer = window.closeActivePlayer;
  window.closeActivePlayer = function () {
    if (typeof origCloseActivePlayer === 'function') origCloseActivePlayer();
    if (window.tcPendingReload) { window.tcPendingReload = false; window.location.reload(); }
  };

  function getIstDayKey(offsetDays = 0) {
    const d = new Date(Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  }

  async function detectVisitorDevice() {
    const ua = navigator.userAgent || '';
    const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    const screenSize = `${window.screen?.width || 0}x${window.screen?.height || 0}`;

    let browser = 'Browser';
    if (/EdgA?|Edge/i.test(ua)) browser = 'Edge';
    else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
    else if (/OPR|Opera/i.test(ua)) browser = 'Opera';
    else if (/CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
    else if (/FxiOS|Firefox/i.test(ua)) browser = 'Firefox';
    else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

    let deviceName = '';
    try {
      if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
        const hints = await navigator.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
        const plat = hints.platform || '';
        const model = (hints.model || '').trim();
        if (model) {
          deviceName = `${plat ? plat + ' • ' : ''}${model} • ${browser}`;
        } else if (plat === 'Windows') {
          const major = parseInt((hints.platformVersion || '0').split('.')[0], 10);
          deviceName = `${major >= 13 ? 'Windows 11' : 'Windows'} • ${browser}`;
        } else if (plat) {
          deviceName = `${plat} • ${browser}`;
        }
      }
    } catch {}

    if (!deviceName) {
      if (/iPhone/i.test(ua)) deviceName = `Apple iPhone • ${browser}`;
      else if (/iPad/i.test(ua)) deviceName = `Apple iPad • ${browser}`;
      else if (/Macintosh|Mac OS X/i.test(ua)) deviceName = `Apple Mac • ${browser}`;
      else if (/Android/i.test(ua)) {
        const m = ua.match(/Android\s*([\d.]+);\s*([^;)]+)/i);
        const rawModel = m?.[2] && !/^K$/i.test(m[2].trim()) ? m[2].trim() : `Android ${m?.[1] || ''}`.trim();
        deviceName = `${rawModel} • ${browser}`;
      } else if (/Windows/i.test(ua)) deviceName = `Windows PC • ${browser}`;
      else if (/Linux/i.test(ua)) deviceName = `Linux PC • ${browser}`;
      else deviceName = `${isMobile ? 'Mobile' : 'Desktop'} • ${browser}`;
    }

    return { deviceName, deviceType: isMobile ? 'mobile' : 'desktop', screenSize };
  }

  function initLiveTrafficTracker() {
    try {
      let sid = sessionStorage.getItem('tc_session_id');
      if (!sid) {
        sid = 's_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
        sessionStorage.setItem('tc_session_id', sid);
      }

      let startedAtMs = Number(sessionStorage.getItem('tc_session_start') || 0);
      if (!startedAtMs) {
        startedAtMs = Math.floor(Date.now());
        sessionStorage.setItem('tc_session_start', String(startedAtMs));
      }

      const todayKey = getIstDayKey(0);
      const isNewDailyVisit = localStorage.getItem('tc_last_visit_day') !== todayKey;
      if (isNewDailyVisit) localStorage.setItem('tc_last_visit_day', todayKey);

      const fieldTransforms = [
        { fieldPath: 'pageviews', increment: { integerValue: '1' } },
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
      ];
      if (isNewDailyVisit) fieldTransforms.push({ fieldPath: 'visits', increment: { integerValue: '1' } });

      fetch(`${FS_BASE}:commit?key=${FS_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          writes: [{ transform: { document: `${FS_DOC_PATH}/traffic_daily/${todayKey}`, fieldTransforms } }]
        })
      }).catch(() => {});

      let deviceMeta = {
        deviceName: /iPhone/i.test(navigator.userAgent) ? 'Apple iPhone' : (/Android/i.test(navigator.userAgent) ? 'Android Device' : 'Desktop Browser'),
        deviceType: /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
        screenSize: `${window.screen?.width || 0}x${window.screen?.height || 0}`
      };

      let currentTab = 'Headlines';
      let actions = [];
      try {
        actions = JSON.parse(sessionStorage.getItem('tc_session_actions') || '[]');
        if (!Array.isArray(actions)) actions = [];
      } catch { actions = []; }

      let writeTimer = null;
      const flushSession = (isClosing = false) => {
        const nowMs = Math.floor(Date.now());
        const expireIso = new Date(nowMs + 7 * 86400000).toISOString();
        const fields = {
          dayKey: { stringValue: getIstDayKey(0) },
          startedAtMs: { integerValue: String(startedAtMs) },
          lastSeenMs: { integerValue: String(nowMs) },
          expireAt: { timestampValue: expireIso },
          device: { stringValue: deviceMeta.deviceType },
          deviceName: { stringValue: deviceMeta.deviceName },
          screen: { stringValue: deviceMeta.screenSize },
          lang: { stringValue: (typeof currentLanguage !== 'undefined' ? currentLanguage : 'en').toUpperCase() },
          currentTab: { stringValue: currentTab },
          lastAction: { stringValue: actions.length ? actions[actions.length - 1].label : 'Opened Website' },
          isOnline: { booleanValue: !isClosing },
          actionsJson: { stringValue: JSON.stringify(actions.slice(-25)) }
        };
        if (isClosing) fields.closedAtMs = { integerValue: String(nowMs) };

        fetch(`${FS_BASE}/active_sessions/${encodeURIComponent(sid)}?key=${FS_API_KEY}`, {
          method: 'PATCH',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields })
        }).catch(() => {});
      };

      const logActivity = (label, tabName = null, immediate = false) => {
        if (tabName) currentTab = tabName;
        const timeStr = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
        const cleanLabel = String(label || '').slice(0, 90);
        const prev = actions[actions.length - 1];
        if (!prev || prev.label !== cleanLabel) {
          actions.push({ time: timeStr, tab: currentTab, label: cleanLabel });
          if (actions.length > 25) actions = actions.slice(-25);
          try { sessionStorage.setItem('tc_session_actions', JSON.stringify(actions)); } catch {}
        }
        if (immediate) {
          if (writeTimer) { clearTimeout(writeTimer); writeTimer = null; }
          flushSession(false);
        } else if (!writeTimer) {
          writeTimer = setTimeout(() => { writeTimer = null; flushSession(false); }, 2500);
        }
      };

      const wrapFn = (fnName, handler) => {
        const orig = window[fnName];
        if (typeof orig !== 'function') return;
        window[fnName] = function (...args) {
          try { handler(...args); } catch {}
          return orig.apply(this, args);
        };
      };

      const tabLabels = { news: 'Headlines', shorts: 'News', press: 'Press Releases', wanted: 'Most Wanted', video: 'TV & Media', osint: 'Radar', jobs: 'Find Jobs' };
      wrapFn('switchMainTab', (tab) => logActivity(`Opened ${tabLabels[tab] || tab}`, tabLabels[tab] || tab));
      wrapFn('selectShortsCategory', (cat) => logActivity(`Quick News: ${cat}`, 'News'));
      wrapFn('setNewsScope', (scope) => logActivity(`Headlines Scope: ${scope === 'local' ? currentSelectedState : scope}`, 'Headlines'));
      wrapFn('selectNewsState', (st) => logActivity(`Selected State: ${st}`, 'Headlines'));
      wrapFn('selectPressCategory', (cat) => logActivity(`Press Category: ${cat}`, 'Press Releases'));
      wrapFn('setWantedFilter', (ag) => logActivity(`Wanted Filter: ${ag}`, 'Most Wanted'));
      wrapFn('setMode', (mode) => logActivity(`TV Channel: ${mode}`, 'TV & Media'));
      wrapFn('switchRadarMap', (mode) => logActivity(`Radar Mode: ${mode}`, 'Radar'));
      wrapFn('filterJobs', (sec) => logActivity(`Jobs Filter: ${sec}`, 'Find Jobs'));
      wrapFn('openBulletinById', (id) => logActivity(`Read Bulletin (${id})`));
      wrapFn('openWantedDossier', () => logActivity('Opened Wanted Dossier', 'Most Wanted'));
      wrapFn('openNewsReader', (st) => logActivity(`Read: ${String(st?.title || 'Story').slice(0, 55)}`));
      wrapFn('changeLanguage', (lang) => logActivity(`Language: ${String(lang).toUpperCase()}`));

      detectVisitorDevice().then((meta) => {
        deviceMeta = meta;
        if (actions.length === 0) logActivity('Opened Website', 'Headlines', true);
        else flushSession(false);
      });

      setInterval(() => {
        const playingMedia = typeof isVideoPlaying !== 'undefined' && isVideoPlaying;
        if (document.visibilityState === 'visible' || playingMedia) flushSession(false);
      }, 90000);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') flushSession(false);
      });
      window.addEventListener('pagehide', () => flushSession(true));
    } catch {}
  }

  const QUICK_CATEGORIES = [
    { id: 'all', label: 'All (Latest)' },
    { id: 'business', label: 'Business & Economy' },
    { id: 'tech', label: 'Tech & AI' },
    { id: 'sports', label: 'Sports' },
    { id: 'entertainment', label: 'Entertainment' },
    { id: 'science', label: 'Science & Health' },
    { id: 'india', label: 'India' },
    { id: 'world', label: 'World' },
    { id: 'telangana', label: 'Telangana' }
  ];

  let w2nInitialized = false;
  let w2nOpen = false;
  let currentShortsCategory = 'all';
  let w2nDeck = [];
  let w2nIndex = 0;
  let w2nPage = 1;
  let w2nNewsCount = 0;
  let w2nAdCursor = 0;
  const W2N_AD_EVERY_N = 4;
  let w2nHasMore = true;
  let w2nLoadingInitial = false;
  let w2nLoadingMore = false;
  let w2nLastSyncAt = 0;
  let w2nHudVisible = false;
  let w2nHudOpenedAt = 0;
  let w2nHudTimer = null;
  let w2nFlipping = false;
  let w2nWheelLock = false;
  const w2nSeenLinksSession = new Set();
  const w2nSeenNormsSession = new Set();

  function makeQuickAdCard(ad) {
    return {
      isAd: true,
      adId: String(ad.id || ad.title),
      scope: 'SPONSORED',
      category: ad.badge || 'Sponsored',
      source: ad.title,
      title: ad.title,
      summary: ad.text || '',
      backText: ad.backText || ad.text || '',
      tag: ad.tag || 'T&C apply',
      cta: ad.cta || 'Enquire Now',
      url: ad.resolvedUrl || '#',
      secondaryCta: ad.secondaryCta || '',
      secondaryUrl: ad.resolvedSecondaryUrl || '#',
      phone: ad.safePhone || '',
      promoCode: ad.promoCode || '',
      mediaType: ad.resolvedMediaType || 'image',
      mediaUrl: ad.resolvedMediaUrl || '',
      posterUrl: ad.resolvedPosterUrl || '',
      youtubeId: ad.youtubeId || '',
      aspect: ad.aspect || 'auto',
      muteButton: ad.muteButton !== false,
      image: ad.resolvedPosterUrl || ad.resolvedMediaUrl || '',
      relTime: ad.badge || 'Sponsored',
      link: ad.resolvedUrl || 'https://tastyandcomfort.github.io/news/'
    };
  }

  function spliceQuickNewsAds(newsItems) {
    const ads = typeof window.tcGetQuickNewsAds === 'function' ? window.tcGetQuickNewsAds() : [];
    if (!ads.length) {
      w2nNewsCount += newsItems.length;
      return newsItems;
    }
    const cfg = typeof window.tcGetAdSettings === 'function' ? window.tcGetAdSettings() : {};
    const everyN = Math.max(1, Number(cfg.quickNewsEveryCards || W2N_AD_EVERY_N));
    const out = [];
    for (const item of newsItems) {
      out.push(item);
      w2nNewsCount += 1;
      if (w2nNewsCount % everyN === 0) {
        out.push(makeQuickAdCard(ads[w2nAdCursor % ads.length]));
        w2nAdCursor += 1;
      }
    }
    return out;
  }

  function format60WordsClient(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const words = clean.split(' ');
    if (words.length <= 60) return clean;
    const slice = words.slice(0, 60);
    for (let i = slice.length - 1; i >= 45; i--) {
      if (/[.!?]["'”’)]?$/.test(slice[i])) return slice.slice(0, i + 1).join(' ');
    }
    return slice.join(' ').replace(/[,;:\-–—]+$/, '') + '...';
  }

  function getCategoryTheme(catText, titleText = '') {
    const s = `${catText || ''} ${titleText || ''}`.toLowerCase();
    if (/business|economy|market|rupee|sensex|nifty|bank|gst/.test(s)) return { label: 'Business & Economy', grad: 'linear-gradient(135deg, #b45309, #451a03)', icon: 'fa-chart-line' };
    if (/tech|ai|gadget|software|cyber|apple|google|startup/.test(s)) return { label: 'Tech & AI', grad: 'linear-gradient(135deg, #1d4ed8, #0f172a)', icon: 'fa-microchip' };
    if (/sport|cricket|ipl|football|tennis|olympic|match/.test(s)) return { label: 'Sports', grad: 'linear-gradient(135deg, #15803d, #052e16)', icon: 'fa-trophy' };
    if (/entertain|film|cinema|movie|actor|music|bollywood|tollywood/.test(s)) return { label: 'Entertainment', grad: 'linear-gradient(135deg, #9d174d, #500724)', icon: 'fa-film' };
    if (/science|health|medical|space|nasa|isro|climate|doctor/.test(s)) return { label: 'Science & Health', grad: 'linear-gradient(135deg, #0e7490, #083344)', icon: 'fa-flask' };
    if (/telangana|hyderabad|warangal|karimnagar|khammam/.test(s)) return { label: 'Telangana', grad: 'linear-gradient(135deg, #0284c7, #0c4a6e)', icon: 'fa-location-dot' };
    if (/world|global|us|europe|china|ukraine|gaza|un/.test(s)) return { label: 'World', grad: 'linear-gradient(135deg, #047857, #022c22)', icon: 'fa-earth-americas' };
    return { label: catText || 'India', grad: 'linear-gradient(135deg, #c2410c, #431407)', icon: 'fa-newspaper' };
  }

  function loadSeenQuickHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem('tc_w2n_seen_v1') || '[]');
      const cutoff = Date.now() - 12 * 3600 * 1000;
      const valid = Array.isArray(raw) ? raw.filter(x => x && x.t > cutoff) : [];
      return new Set(valid.map(x => x.k));
    } catch { return new Set(); }
  }

  function markQuickStorySeen(card) {
    if (!card?.normKey || card.isAd) return;
    try {
      const raw = JSON.parse(localStorage.getItem('tc_w2n_seen_v1') || '[]');
      const cutoff = Date.now() - 12 * 3600 * 1000;
      const map = new Map();
      (Array.isArray(raw) ? raw : []).forEach(x => { if (x && x.t > cutoff) map.set(x.k, x.t); });
      map.set(card.normKey, Date.now());
      const arr = Array.from(map.entries()).slice(-350).map(([k, t]) => ({ k, t }));
      localStorage.setItem('tc_w2n_seen_v1', JSON.stringify(arr));
    } catch {}
  }

  function updateAmbientBackdrop(card) {
    const bg = document.getElementById('w2n-ambient-bg');
    if (!bg) return;
    if (card?.image) bg.style.backgroundImage = `url("${card.image.replace(/"/g, '%22')}")`;
    else bg.style.backgroundImage = getCategoryTheme(card?.category, card?.title).grad;
  }

  function buildCardHtml(card, idx, total, isFlipPreview = false) {
    if (!card) return '';

    if (card.isAd) {
      const hasPrimary = card.url && card.url !== '#';
      const hasSecondary = card.secondaryUrl && card.secondaryUrl !== '#';
      const hasPhone = Boolean(card.phone);
      const hasPromo = Boolean(card.promoCode);
      const isAdvertise = card.url === '#advertise';
      const isSlow = document.body.classList.contains('net-slow') || document.body.classList.contains('net-offline');
      const aspect = String(card.aspect || 'auto').toLowerCase();
      const isPortrait = aspect === 'portrait';
      const isSquare = aspect === 'square';
      const videoBoxClass = isPortrait
        ? 'w2n-ad-box relative h-full w-auto max-w-full aspect-[9/16] mx-auto shadow-2xl overflow-hidden bg-black'
        : (isSquare
          ? 'w2n-ad-box relative h-full w-auto max-w-full aspect-square mx-auto shadow-2xl overflow-hidden bg-black'
          : 'w2n-ad-box relative w-full h-full overflow-hidden bg-black');

      let adMediaHtml = '';
      if (card.mediaType === 'video' && card.mediaUrl && !isFlipPreview) {
        adMediaHtml = `
          <video class="w2n-ad-video w-full h-full object-cover pointer-events-none" muted loop playsinline disablepictureinpicture controlslist="nodownload noplaybackrate" preload="${isSlow ? 'none' : 'metadata'}" ${card.posterUrl ? `poster="${escapeHtml(card.posterUrl)}"` : ''} ${aspect === 'auto' ? `onloadedmetadata="if(this.videoHeight>this.videoWidth){this.parentElement.className='w2n-ad-box relative h-full w-auto max-w-full aspect-[9/16] mx-auto shadow-2xl overflow-hidden bg-black';const ab=this.parentElement.previousElementSibling;if(ab)ab.style.display='block';}"` : ''} src="${escapeHtml(card.mediaUrl)}"></video>
          <div style="position:absolute;top:0;left:0;right:0;height:3px;background:rgba(255,255,255,0.22);z-index:8;"><div class="w2n-ad-prog" style="height:100%;width:0%;background:#f59e0b;transition:width 0.15s linear;"></div></div>
          <button type="button" class="w2n-ad-play-overlay ${isSlow ? 'flex' : 'hidden'}" style="position:absolute;inset:0;z-index:9;align-items:center;justify-content:center;background:rgba(0,0,0,0.45);color:#fff;"><span style="padding:10px 18px;border-radius:9999px;background:rgba(0,0,0,0.8);border:1px solid rgba(255,255,255,0.3);font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:8px;"><i class="fa-solid fa-play"></i> Play Short Video</span></button>
        `;
      } else if (card.mediaType === 'youtube' && card.youtubeId && !isFlipPreview) {
        adMediaHtml = `<iframe class="w-full h-full border-0" src="https://www.youtube.com/embed/${escapeHtml(card.youtubeId)}?rel=0&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      } else if (card.posterUrl || (card.mediaType === 'image' && card.mediaUrl)) {
        const imgSrc = card.posterUrl || card.mediaUrl;
        adMediaHtml = `
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(card.title)}" class="w-full h-full object-cover" ${aspect === 'auto' ? `onload="if(this.naturalHeight>this.naturalWidth*1.15){this.parentElement.className='w2n-ad-box relative h-full w-auto max-w-full aspect-[9/16] mx-auto shadow-2xl overflow-hidden bg-black';const ab=this.parentElement.previousElementSibling;if(ab)ab.style.display='block';}"` : ''}>
          ${card.mediaType === 'video' ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;"><span style="width:52px;height:52px;border-radius:9999px;background:rgba(0,0,0,0.65);color:#fff;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,0.3);"><i class="fa-solid fa-play"></i></span></span>` : ''}
        `;
      } else {
        adMediaHtml = `<div class="w-full h-full flex flex-col items-center justify-center p-6 text-center" style="background:linear-gradient(135deg,#b45309,#1e1b4b);"><i class="fa-solid fa-bullhorn text-white text-4xl mb-3"></i><span class="text-white text-xs font-extrabold uppercase tracking-wider">${escapeHtml(card.category)}</span></div>`;
      }

      const ambientBg = card.posterUrl
        ? `<div class="w2n-ad-ambient" style="display:${isPortrait || isSquare ? 'block' : 'none'};position:absolute;inset:-24px;background:url('${escapeHtml(card.posterUrl)}') center/cover no-repeat;filter:blur(32px) brightness(0.45);pointer-events:none;"></div>`
        : `<div class="w2n-ad-ambient" style="display:none;"></div>`;

      const promoFrontHtml = hasPromo
        ? `<button type="button" onclick="event.stopPropagation(); window.tcCopyPromoCode && tcCopyPromoCode(this, '${escapeHtml(card.promoCode)}')" style="margin-bottom:10px;display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:8px;border:1px dashed rgba(251,191,36,0.75);background:rgba(245,158,11,0.2);color:#fde68a;font-size:11px;font-weight:800;cursor:pointer;"><i class="fa-solid fa-tag" style="font-size:10px;"></i><span>Code: ${escapeHtml(card.promoCode)}</span><i class="fa-regular fa-copy" style="font-size:10px;"></i></button>`
        : '';

      const promoBackHtml = hasPromo
        ? `<button type="button" onclick="event.stopPropagation(); window.tcCopyPromoCode && tcCopyPromoCode(this, '${escapeHtml(card.promoCode)}')" style="margin-top:12px;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:10px;border:1px dashed rgba(245,158,11,0.65);background:rgba(245,158,11,0.12);color:#d97706;font-size:11.5px;font-weight:800;cursor:pointer;"><i class="fa-solid fa-tag" style="font-size:10px;"></i><span>Promo Code: ${escapeHtml(card.promoCode)}</span><i class="fa-regular fa-copy" style="font-size:10px;"></i></button>`
        : '';

      const primaryOnclick = isAdvertise
        ? `event.preventDefault(); window.tcTrackAdClick && tcTrackAdClick('${escapeHtml(card.adId)}'); window.openAdvertiseModal && openAdvertiseModal();`
        : `window.tcTrackAdClick && tcTrackAdClick('${escapeHtml(card.adId)}')`;

      return `
        <div class="w2n-card w2n-ad-shorts-card">
          <div class="w2n-ad-flip-inner">
            <div class="w2n-ad-face w2n-ad-face-front">
              ${ambientBg}
              <div class="${videoBoxClass}">${adMediaHtml}</div>
              <div style="position:absolute;top:14px;left:14px;right:14px;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="padding:4px 10px;border-radius:9999px;background:rgba(245,158,11,0.95);color:#111827;font-size:10px;font-weight:900;letter-spacing:0.4px;text-transform:uppercase;">${escapeHtml(card.category)}</span>
                  <span style="padding:4px 9px;border-radius:9999px;background:rgba(0,0,0,0.62);backdrop-filter:blur(8px);color:#fde68a;font-size:10px;font-weight:700;border:1px solid rgba(255,255,255,0.16);">${escapeHtml(card.tag)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  ${card.mediaType === 'video' && !isFlipPreview && card.muteButton !== false ? `
                    <button type="button" class="w2n-ad-play-btn" style="width:34px;height:34px;border-radius:9999px;background:rgba(0,0,0,0.65);backdrop-filter:blur(8px);color:#fff;border:1px solid rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;font-size:12px;cursor:pointer;" title="Play / Pause"><i class="fa-solid fa-pause"></i></button>
                    <button type="button" class="w2n-ad-mute-btn" style="width:34px;height:34px;border-radius:9999px;background:rgba(0,0,0,0.65);backdrop-filter:blur(8px);color:#fff;border:1px solid rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;font-size:12px;cursor:pointer;" title="Mute / Unmute"><i class="fa-solid fa-volume-xmark"></i></button>
                  ` : ''}
                </div>
              </div>
              <div class="w2n-ad-shorts-overlay">
                <h2 style="font-size:20px;line-height:1.25;font-weight:800;color:#ffffff;margin:0 0 6px 0;text-shadow:0 2px 10px rgba(0,0,0,0.6);">${escapeHtml(card.title)}</h2>
                <p style="font-size:13.5px;line-height:1.45;color:rgba(255,255,255,0.88);margin:0 0 12px 0;max-width:680px;text-shadow:0 1px 6px rgba(0,0,0,0.6);">${escapeHtml(card.summary)}</p>
                ${promoFrontHtml}
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap-reverse;">
                  <span style="font-size:11.5px;font-weight:700;color:rgba(255,255,255,0.78);">Swipe up for next • <b style="color:#fff;">${idx + 1} / ${total}${w2nHasMore ? '+' : ''}</b></span>
                  <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto;flex-wrap:wrap;">
                    <button type="button" class="w2n-ad-flip-btn" style="padding:10px 14px;border-radius:12px;background:rgba(255,255,255,0.16);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.32);color:#ffffff;font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><span>Details</span> <i class="fa-solid fa-rotate" style="font-size:11px;"></i></button>
                    ${hasPhone ? `<a href="${escapeHtml(card.phone)}" onclick="window.tcTrackAdClick && tcTrackAdClick('${escapeHtml(card.adId)}')" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 15px;border-radius:12px;background:#16a34a;color:#ffffff;font-size:12.5px;font-weight:800;text-decoration:none;box-shadow:0 6px 18px rgba(22,163,74,0.4);"><i class="fa-solid fa-phone" style="font-size:10.5px;"></i><span>Call Now</span></a>` : ''}
                    ${hasPrimary ? `<a href="${escapeHtml(card.url)}" ${isAdvertise ? '' : 'target="_blank" rel="noopener sponsored"'} onclick="${primaryOnclick}" style="display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 18px;border-radius:12px;background:#0071e3;color:#ffffff;font-size:12.5px;font-weight:800;text-decoration:none;box-shadow:0 6px 20px rgba(0,113,227,0.45);"><span>${escapeHtml(card.cta)}</span><i class="fa-solid ${isAdvertise ? 'fa-bullhorn' : 'fa-arrow-up-right-from-square'}" style="font-size:10.5px;"></i></a>` : ''}
                  </div>
                </div>
              </div>
            </div>
            <div class="w2n-ad-face w2n-ad-face-back">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:18px;">
                  <span style="padding:4px 10px;border-radius:9999px;background:rgba(245,158,11,0.16);color:#d97706;font-size:10.5px;font-weight:800;border:1px solid rgba(245,158,11,0.35);">${escapeHtml(card.category)} • OFFER DETAILS</span>
                  <button type="button" class="w2n-ad-unflip-btn" style="padding:7px 13px;border-radius:9999px;background:var(--bg-sub);border:1px solid var(--border-color);color:var(--text-main);font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><i class="fa-solid fa-rotate-left" style="font-size:10px;"></i> <span>Back to Ad</span></button>
                </div>
                <h2 class="w2n-headline" style="margin-bottom:12px;">${escapeHtml(card.title)}</h2>
                <div style="padding:14px 16px;border-radius:16px;background:var(--bg-sub);border:1px solid var(--border-color);max-width:720px;"><p class="w2n-summary">${escapeHtml(card.backText || card.summary)}</p></div>
                ${promoBackHtml}
                <p style="margin-top:12px;font-size:12px;color:var(--text-sub);"><i class="fa-solid fa-circle-info" style="color:#f59e0b;margin-right:6px;"></i>${escapeHtml(card.tag)}</p>
              </div>
              <div class="w2n-meta-footer" style="padding-top:14px;flex-wrap:wrap-reverse;gap:10px;align-items:center;">
                <span>Sponsored • <b style="color:var(--text-main);">${idx + 1} / ${total}${w2nHasMore ? '+' : ''}</b></span>
                <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto;flex-wrap:wrap;">
                  ${hasSecondary ? `<a href="${escapeHtml(card.secondaryUrl)}" target="_blank" rel="noopener sponsored" onclick="window.tcTrackAdClick && tcTrackAdClick('${escapeHtml(card.adId)}')" style="display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;border-radius:12px;background:var(--bg-sub);color:var(--text-main);border:1px solid var(--border-color);font-size:12.5px;font-weight:800;text-decoration:none;"><span>${escapeHtml(card.secondaryCta || 'Visit Website')}</span><i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10.5px;"></i></a>` : ''}
                  ${hasPhone ? `<a href="${escapeHtml(card.phone)}" onclick="window.tcTrackAdClick && tcTrackAdClick('${escapeHtml(card.adId)}')" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 15px;border-radius:12px;background:#16a34a;color:#ffffff;font-size:12.5px;font-weight:800;text-decoration:none;"><i class="fa-solid fa-phone" style="font-size:10.5px;"></i><span>Call Now</span></a>` : ''}
                  ${hasPrimary ? `<a href="${escapeHtml(card.url)}" ${isAdvertise ? '' : 'target="_blank" rel="noopener sponsored"'} onclick="${primaryOnclick}" style="display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 18px;border-radius:12px;background:#0071e3;color:#ffffff;font-size:12.5px;font-weight:800;text-decoration:none;box-shadow:0 6px 18px rgba(0,113,227,0.35);"><span>${escapeHtml(card.cta)}</span><i class="fa-solid ${isAdvertise ? 'fa-bullhorn' : 'fa-arrow-up-right-from-square'}" style="font-size:10.5px;"></i></a>` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const theme = getCategoryTheme(card.category, card.title);
    const fallbackArt = `
      <div class="w-full h-full flex flex-col items-center justify-center p-5 text-center relative" style="background:${theme.grad};">
        <div class="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-white text-2xl mb-2.5 shadow-lg"><i class="fa-solid ${theme.icon}"></i></div>
        <span class="px-3 py-1 rounded-full bg-black/30 border border-white/20 text-white text-[10px] font-black tracking-widest uppercase">${escapeHtml(theme.label)}</span>
        <span class="text-white/80 text-xs font-bold mt-2">${escapeHtml(card.source)}</span>
      </div>
    `;

    const mediaBlock = card.image
      ? `<img src="${escapeHtml(card.image)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='block';"><div style="display:none;width:100%;height:100%;">${fallbackArt}</div>`
      : fallbackArt;

    return `
      <div class="w2n-card">
        <div class="w2n-media-box">
          ${mediaBlock}
          <div class="w2n-media-gradient"></div>
          <span style="position:absolute;bottom:10px;left:14px;padding:3px 9px;border-radius:8px;background:rgba(0,0,0,0.62);backdrop-filter:blur(8px);color:#fff;font-size:10px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;border:1px solid rgba(255,255,255,0.16);">${escapeHtml(card.category || theme.label)}</span>
          <span style="position:absolute;bottom:10px;right:14px;padding:3px 8px;border-radius:8px;background:rgba(0,0,0,0.55);color:rgba(255,255,255,0.92);font-size:10px;font-weight:700;">T&amp;C News Hub</span>
        </div>
        <div class="w2n-content-box">
          <div style="min-height:0;overflow:hidden;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;">
              <span style="display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:6px;background:rgba(0,113,227,0.12);color:#0071e3;font-size:10.5px;font-weight:800;border:1px solid rgba(0,113,227,0.25);max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                <i class="fa-solid fa-circle-check" style="font-size:9px;"></i> ${escapeHtml(card.source)}
              </span>
              <span style="font-size:11px;font-weight:700;color:var(--text-sub);white-space:nowrap;">
                <i class="fa-regular fa-clock" style="margin-right:4px;color:#0071e3;"></i>${escapeHtml(card.relTime)}
              </span>
            </div>
            <h2 class="w2n-headline">${escapeHtml(card.title)}</h2>
            <p class="w2n-summary">${escapeHtml(card.summary)}</p>
          </div>
          <div class="w2n-meta-footer">
            <span>Tap card for menu • Swipe up for next</span>
            <span style="font-weight:800;color:var(--text-main);">${idx + 1} / ${total}${w2nHasMore ? '+' : ''}</span>
          </div>
        </div>
      </div>
    `;
  }

  function ensureWay2NewsStageDom() {
    if (document.getElementById('w2n-fullscreen-stage')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="w2n-fullscreen-stage" class="w2n-hud-hidden">
        <div id="w2n-ambient-bg"></div>
        <div class="w2n-deck-wrap" id="w2n-deck-wrap">
          <div id="w2n-base-card-slot" style="position:absolute;inset:0;z-index:5;"></div>
          <div id="w2n-flip-stage" style="display:none;"></div>
          <div class="w2n-hud-top" id="w2n-hud-top">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="w2n-exit-btn" class="w2n-hud-pill" title="Back to T&amp;C News Hub"><i class="fa-solid fa-arrow-left"></i> <span>Home</span></button>
              <button type="button" id="w2n-refresh-btn" class="w2n-hud-pill" title="Fetch Latest"><i id="w2n-refresh-icon" class="fa-solid fa-arrows-rotate" style="color:#60a5fa;"></i></button>
            </div>
            <button type="button" id="w2n-cat-btn" class="w2n-hud-pill" style="background:rgba(0,113,227,0.92);border-color:rgba(255,255,255,0.35);">
              <i class="fa-solid fa-layer-group" style="font-size:10px;"></i>
              <span id="w2n-cat-btn-label">All</span>
              <i class="fa-solid fa-chevron-down" style="font-size:9px;"></i>
            </button>
          </div>
          <div id="w2n-cat-popover">
            ${QUICK_CATEGORIES.map(c => `
              <button type="button" class="w2n-cat-item ${c.id === 'all' ? 'active' : ''}" data-cat="${c.id}">
                <span>${escapeHtml(c.label)}</span>
                <i class="fa-solid fa-check" style="font-size:10px;opacity:${c.id === 'all' ? '1' : '0'};"></i>
              </button>
            `).join('')}
          </div>
          <div class="w2n-hud-bottom" id="w2n-hud-bottom">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="w2n-wa-btn" class="w2n-hud-pill" style="background:#16a34a;border-color:rgba(255,255,255,0.25);"><i class="fa-brands fa-whatsapp"></i> <span>WhatsApp</span></button>
              <button type="button" id="w2n-share-btn" class="w2n-hud-pill"><i class="fa-solid fa-share-nodes" style="color:#60a5fa;"></i> <span>Share</span></button>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="w2n-read-btn" class="w2n-hud-pill" style="background:#0071e3;border-color:rgba(255,255,255,0.3);"><i class="fa-solid fa-book-open"></i> <span>Read Full</span></button>
            </div>
          </div>
        </div>
        <div class="w2n-desktop-nav">
          <button type="button" id="w2n-prev-arrow" class="w2n-desktop-arrow" title="Previous Story (Up)"><i class="fa-solid fa-chevron-up"></i></button>
          <button type="button" id="w2n-next-arrow" class="w2n-desktop-arrow" title="Next Story (Down)"><i class="fa-solid fa-chevron-down"></i></button>
        </div>
      </div>
    `);

    bindWay2NewsEvents();
  }

  function resetHudAutoHideTimer() {
    if (w2nHudTimer) clearTimeout(w2nHudTimer);
    if (w2nHudVisible) w2nHudTimer = setTimeout(() => hideHud(), 5000);
  }

  function showHud() {
    const wasHidden = !w2nHudVisible;
    w2nHudVisible = true;
    if (wasHidden) w2nHudOpenedAt = Date.now();
    const stage = document.getElementById('w2n-fullscreen-stage');
    if (stage) stage.classList.remove('w2n-hud-hidden');
    resetHudAutoHideTimer();
  }

  function hideHud() {
    w2nHudVisible = false;
    if (w2nHudTimer) { clearTimeout(w2nHudTimer); w2nHudTimer = null; }
    const stage = document.getElementById('w2n-fullscreen-stage');
    const pop = document.getElementById('w2n-cat-popover');
    if (stage) stage.classList.add('w2n-hud-hidden');
    if (pop) pop.classList.remove('open');
  }

  function pauseAnyActiveQuickVideo() {
    const slot = document.getElementById('w2n-base-card-slot');
    slot?.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
  }

  function wireActiveAdControls(slot) {
    const flipInner = slot.querySelector('.w2n-ad-flip-inner');
    const flipBtn = slot.querySelector('.w2n-ad-flip-btn');
    const unflipBtn = slot.querySelector('.w2n-ad-unflip-btn');
    const vid = slot.querySelector('.w2n-ad-video');
    const prog = slot.querySelector('.w2n-ad-prog');
    const playOverlay = slot.querySelector('.w2n-ad-play-overlay');
    const playBtn = slot.querySelector('.w2n-ad-play-btn');
    const muteBtn = slot.querySelector('.w2n-ad-mute-btn');
    const isSlow = () => document.body.classList.contains('net-slow') || document.body.classList.contains('net-offline');

    flipBtn?.addEventListener('click', (e) => { e.stopPropagation(); flipInner?.classList.add('is-flipped'); });
    unflipBtn?.addEventListener('click', (e) => { e.stopPropagation(); flipInner?.classList.remove('is-flipped'); });

    if (!vid) return;
    const syncPlayIcon = () => { if (playBtn) playBtn.innerHTML = vid.paused ? '<i class="fa-solid fa-play"></i>' : '<i class="fa-solid fa-pause"></i>'; };

    vid.addEventListener('error', () => {
      if (vid.poster) {
        const img = document.createElement('img');
        img.src = vid.poster;
        img.className = 'w-full h-full object-cover';
        vid.replaceWith(img);
      }
    });
    vid.addEventListener('timeupdate', () => { if (prog && vid.duration) prog.style.width = `${Math.min(100, (vid.currentTime / vid.duration) * 100)}%`; });
    vid.addEventListener('play', syncPlayIcon);
    vid.addEventListener('pause', syncPlayIcon);

    playOverlay?.addEventListener('click', (e) => {
      e.stopPropagation(); playOverlay.classList.add('hidden'); playOverlay.classList.remove('flex'); vid.play().catch(() => {});
    });
    playBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (vid.paused) { playOverlay?.classList.add('hidden'); playOverlay?.classList.remove('flex'); vid.play().catch(() => {}); }
      else vid.pause();
    });
    muteBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      vid.muted = !vid.muted;
      muteBtn.innerHTML = vid.muted ? '<i class="fa-solid fa-volume-xmark"></i>' : '<i class="fa-solid fa-volume-high"></i>';
    });

    if (!isSlow()) vid.play().catch(() => { playOverlay?.classList.remove('hidden'); playOverlay?.classList.add('flex'); syncPlayIcon(); });
    else syncPlayIcon();
  }

  function renderCurrentRestingCard() {
    const slot = document.getElementById('w2n-base-card-slot');
    if (!slot) return;
    pauseAnyActiveQuickVideo();

    if (w2nLoadingInitial && w2nDeck.length === 0) {
      slot.innerHTML = `<div class="w2n-card" style="align-items:center;justify-content:center;padding:32px;text-align:center;"><i class="fa-solid fa-spinner fa-spin" style="font-size:24px;color:#0071e3;margin-bottom:12px;"></i><p style="font-size:13px;font-weight:700;color:var(--text-main);">Loading T&C News flip-cards</p><p style="font-size:11px;color:var(--text-sub);margin-top:4px;">please wait...</p></div>`;
      return;
    }
    if (w2nDeck.length === 0) {
      slot.innerHTML = `<div class="w2n-card" style="align-items:center;justify-content:center;padding:32px;text-align:center;"><i class="fa-solid fa-newspaper" style="font-size:28px;color:#f59e0b;margin-bottom:12px;"></i><p style="font-size:14px;font-weight:800;color:var(--text-main);">No fresh stories returned right now</p><button type="button" onclick="fetchShortsFeed(true)" style="margin-top:12px;padding:9px 18px;border-radius:12px;background:#0071e3;color:#fff;font-size:12px;font-weight:700;">Tap to Retry</button></div>`;
      return;
    }

    const card = w2nDeck[w2nIndex];
    slot.innerHTML = buildCardHtml(card, w2nIndex, w2nDeck.length, false);
    updateAmbientBackdrop(card);
    if (card.isAd) {
      wireActiveAdControls(slot);
      if (w2nOpen && typeof window.tcTrackAdImpression === 'function') window.tcTrackAdImpression(card.adId);
    } else {
      markQuickStorySeen(card);
    }

    const readLbl = document.querySelector('#w2n-read-btn span');
    if (readLbl) readLbl.textContent = card.isAd ? 'Open Offer' : 'Read Full';

    if (w2nIndex >= w2nDeck.length - 4 && w2nHasMore && !w2nLoadingMore) loadMoreQuickNewsBatch();
  }

  function mount3DFlipStage(dir, currentCard, targetCard) {
    const stage = document.getElementById('w2n-flip-stage');
    if (!stage || !currentCard || !targetCard) return null;
    pauseAnyActiveQuickVideo();
    const curHtml = buildCardHtml(currentCard, w2nIndex, w2nDeck.length, true);
    const tgtIdx = dir > 0 ? w2nIndex + 1 : w2nIndex - 1;
    const tgtHtml = buildCardHtml(targetCard, tgtIdx, w2nDeck.length, true);

    if (dir > 0) {
      stage.innerHTML = `
        <div class="w2n-half-slot w2n-half-top"><div class="w2n-half-inner">${curHtml}</div><div class="w2n-shade" id="w2n-shade-under"></div></div>
        <div class="w2n-half-slot w2n-half-bottom"><div class="w2n-half-inner">${tgtHtml}</div><div class="w2n-shade" id="w2n-shade-next"></div></div>
        <div class="w2n-flip-leaf" id="w2n-leaf" style="top:50%;transform-origin:top center;transform:rotateX(0deg);">
          <div class="w2n-leaf-face"><div class="w2n-half-inner" style="transform:translateY(-50%);">${curHtml}</div><div class="w2n-shade" id="w2n-shade-front"></div></div>
          <div class="w2n-leaf-face w2n-leaf-back"><div class="w2n-half-inner">${tgtHtml}</div><div class="w2n-shade" id="w2n-shade-back"></div></div>
        </div>
      `;
    } else {
      stage.innerHTML = `
        <div class="w2n-half-slot w2n-half-top"><div class="w2n-half-inner">${tgtHtml}</div><div class="w2n-shade" id="w2n-shade-next"></div></div>
        <div class="w2n-half-slot w2n-half-bottom"><div class="w2n-half-inner">${curHtml}</div><div class="w2n-shade" id="w2n-shade-under"></div></div>
        <div class="w2n-flip-leaf" id="w2n-leaf" style="top:0;transform-origin:bottom center;transform:rotateX(0deg);">
          <div class="w2n-leaf-face"><div class="w2n-half-inner">${curHtml}</div><div class="w2n-shade" id="w2n-shade-front"></div></div>
          <div class="w2n-leaf-face w2n-leaf-back"><div class="w2n-half-inner" style="transform:translateY(-50%);">${tgtHtml}</div><div class="w2n-shade" id="w2n-shade-back"></div></div>
        </div>
      `;
    }
    stage.style.display = 'block';
    return stage;
  }

  function applyFlipProgress(dir, progress) {
    const p = Math.max(0, Math.min(1, progress));
    const leaf = document.getElementById('w2n-leaf');
    if (!leaf) return;
    leaf.style.transform = `rotateX(${(dir > 0 ? p * 180 : -p * 180).toFixed(2)}deg)`;

    const sFront = document.getElementById('w2n-shade-front');
    const sBack = document.getElementById('w2n-shade-back');
    const sNext = document.getElementById('w2n-shade-next');
    const sUnder = document.getElementById('w2n-shade-under');
    if (sFront) sFront.style.opacity = String((Math.min(0.5, p) * 0.55).toFixed(2));
    if (sBack) sBack.style.opacity = String((Math.max(0, 1 - p) * 0.45).toFixed(2));
    if (sNext) sNext.style.opacity = String(((1 - p) * 0.35).toFixed(2));
    if (sUnder) sUnder.style.opacity = String((p * 0.25).toFixed(2));
  }

  function animateFlipTo(dir, fromProgress, toProgress, commitMove) {
    const leaf = document.getElementById('w2n-leaf');
    const stage = document.getElementById('w2n-flip-stage');
    if (!leaf || !stage) { w2nFlipping = false; return; }

    w2nFlipping = true;
    const startTime = performance.now();
    const duration = Math.max(170, Math.round(360 * Math.abs(toProgress - fromProgress)));

    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      applyFlipProgress(dir, fromProgress + (toProgress - fromProgress) * eased);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        if (commitMove) { w2nIndex += dir; renderCurrentRestingCard(); }
        stage.style.display = 'none';
        stage.innerHTML = '';
        w2nFlipping = false;
      }
    }
    requestAnimationFrame(frame);
  }

  function triggerProgrammaticFlip(dir) {
    if (w2nFlipping || w2nDeck.length === 0) return;
    if (dir > 0 && w2nIndex >= w2nDeck.length - 1) return;
    if (dir < 0 && w2nIndex <= 0) return;
    const cur = w2nDeck[w2nIndex];
    const tgt = w2nDeck[w2nIndex + dir];
    if (!mount3DFlipStage(dir, cur, tgt)) return;
    applyFlipProgress(dir, 0);
    animateFlipTo(dir, 0, 1, true);
  }

  function exitWay2NewsFullscreen() {
    if (!w2nOpen) return;
    w2nOpen = false;
    pauseAnyActiveQuickVideo();
    hideHud();
    document.body.classList.remove('tc-way2news-open');
    const stage = document.getElementById('w2n-fullscreen-stage');
    if (stage) stage.classList.remove('w2n-active');
    if (window.location.search.includes('qn=')) window.history.replaceState({}, '', window.location.pathname);
    if (typeof window.switchMainTab === 'function') window.switchMainTab('news');
  }

  function bindWay2NewsEvents() {
    const deckWrap = document.getElementById('w2n-deck-wrap');
    const exitBtn = document.getElementById('w2n-exit-btn');
    const refreshBtn = document.getElementById('w2n-refresh-btn');
    const catBtn = document.getElementById('w2n-cat-btn');
    const catPopover = document.getElementById('w2n-cat-popover');
    const waBtn = document.getElementById('w2n-wa-btn');
    const shareBtn = document.getElementById('w2n-share-btn');
    const readBtn = document.getElementById('w2n-read-btn');
    const prevArrow = document.getElementById('w2n-prev-arrow');
    const nextArrow = document.getElementById('w2n-next-arrow');

    const guardHudButtonClick = () => (Date.now() - w2nHudOpenedAt) < 280;

    exitBtn.addEventListener('click', (e) => { e.stopPropagation(); if (!guardHudButtonClick()) exitWay2NewsFullscreen(); });
    refreshBtn.addEventListener('click', (e) => { e.stopPropagation(); if (!guardHudButtonClick()) { resetHudAutoHideTimer(); window.fetchShortsFeed(true); } });
    catBtn.addEventListener('click', (e) => { e.stopPropagation(); if (!guardHudButtonClick()) { catPopover.classList.toggle('open'); resetHudAutoHideTimer(); } });
    catPopover.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest('.w2n-cat-item');
      if (!btn) return;
      window.selectShortsCategory(btn.dataset.cat);
      catPopover.classList.remove('open');
      resetHudAutoHideTimer();
    });
    catPopover.addEventListener('scroll', () => resetHudAutoHideTimer(), { passive: true });
    catPopover.addEventListener('touchstart', () => resetHudAutoHideTimer(), { passive: true });

    waBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (guardHudButtonClick()) return;
      resetHudAutoHideTimer();
      const c = w2nDeck[w2nIndex];
      if (!c) return;
      if (c.isAd) {
        const adUrl = c.url && c.url !== '#' && c.url !== '#advertise' ? c.url : 'https://tastyandcomfort.github.io/news/';
        window.open(`https://wa.me/?text=${encodeURIComponent(`*${c.title}*\n\n${c.summary}\n\n${adUrl}`)}`, '_blank', 'noopener');
        return;
      }
      const oldHtml = waBtn.innerHTML;
      waBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Link...</span>';
      const shortUrl = await createShortShareLink(c);
      waBtn.innerHTML = oldHtml;
      resetHudAutoHideTimer();
      window.open(`https://wa.me/?text=${encodeURIComponent(`*${c.title}*\n\n${c.summary}\n\n${shortUrl}`)}`, '_blank', 'noopener');
    });

    shareBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (guardHudButtonClick()) return;
      resetHudAutoHideTimer();
      const c = w2nDeck[w2nIndex];
      if (c) { await shareStoryObject(c, shareBtn); resetHudAutoHideTimer(); }
    });

    readBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (guardHudButtonClick()) return;
      resetHudAutoHideTimer();
      const c = w2nDeck[w2nIndex];
      if (!c) return;
      if (c.isAd) {
        if (c.url === '#advertise') {
          if (typeof window.tcTrackAdClick === 'function') window.tcTrackAdClick(c.adId);
          if (typeof window.openAdvertiseModal === 'function') window.openAdvertiseModal();
        } else if (c.url && c.url !== '#') {
          if (typeof window.tcTrackAdClick === 'function') window.tcTrackAdClick(c.adId);
          window.open(c.url, '_blank', 'noopener');
        }
      } else {
        window.openNewsReader(c);
      }
    });

    if (prevArrow) prevArrow.addEventListener('click', (e) => { e.stopPropagation(); triggerProgrammaticFlip(-1); });
    if (nextArrow) nextArrow.addEventListener('click', (e) => { e.stopPropagation(); triggerProgrammaticFlip(1); });

    let dragActive = false, startX = 0, startY = 0, startTime = 0, dragDir = 0, currentProgress = 0, stageMounted = false, lastTouchTime = 0;
    const isInteractiveTarget = (el) => Boolean(el && el.closest('#w2n-hud-top, #w2n-hud-bottom, #w2n-cat-popover, button, a'));

    const onStart = (x, y, target) => {
      if (w2nFlipping || isInteractiveTarget(target)) return;
      dragActive = true; startX = x; startY = y; startTime = performance.now();
      dragDir = 0; currentProgress = 0; stageMounted = false;
    };
    const onMove = (x, y) => {
      if (!dragActive || w2nFlipping) return;
      const dy = y - startY, dx = x - startX;
      if (Math.abs(dy) < 8 && !stageMounted) return;
      if (!stageMounted && Math.abs(dx) > Math.abs(dy) * 1.4) { dragActive = false; return; }
      const newDir = dy < 0 ? 1 : -1;
      if (newDir > 0 && w2nIndex >= w2nDeck.length - 1) return;
      if (newDir < 0 && w2nIndex <= 0) return;
      if (!stageMounted || newDir !== dragDir) {
        dragDir = newDir;
        stageMounted = Boolean(mount3DFlipStage(dragDir, w2nDeck[w2nIndex], w2nDeck[w2nIndex + dragDir]));
      }
      if (!stageMounted) return;
      const span = Math.max(220, deckWrap.clientHeight * 0.48);
      currentProgress = Math.max(0, Math.min(0.98, Math.abs(dy) / span));
      applyFlipProgress(dragDir, currentProgress);
    };
    const onEnd = (x, y) => {
      if (!dragActive) return;
      dragActive = false;
      const dist = Math.hypot(x - startX, y - startY), elapsed = performance.now() - startTime;
      if (!stageMounted) {
        if (dist < 12 && elapsed < 400) {
          document.getElementById('w2n-cat-popover')?.classList.remove('open');
          showHud();
        }
        return;
      }
      const velocity = Math.abs(y - startY) / Math.max(1, elapsed);
      const shouldCommit = currentProgress >= 0.22 || (velocity > 0.45 && currentProgress > 0.06);
      animateFlipTo(dragDir, currentProgress, shouldCommit ? 1 : 0, shouldCommit);
    };

    deckWrap.addEventListener('touchstart', (e) => { lastTouchTime = Date.now(); if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true });
    deckWrap.addEventListener('touchmove', (e) => { lastTouchTime = Date.now(); if (dragActive && e.touches.length === 1) { if (Math.abs(e.touches[0].clientY - startY) > 8) e.preventDefault(); onMove(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
    deckWrap.addEventListener('touchend', (e) => { lastTouchTime = Date.now(); const t = e.changedTouches[0]; if (t) onEnd(t.clientX, t.clientY); }, { passive: true });
    deckWrap.addEventListener('touchcancel', () => { lastTouchTime = Date.now(); if (stageMounted) animateFlipTo(dragDir, currentProgress, 0, false); dragActive = false; });

    deckWrap.addEventListener('mousedown', (e) => { if (Date.now() - lastTouchTime < 700) return; if (e.button === 0) onStart(e.clientX, e.clientY, e.target); });
    window.addEventListener('mousemove', (e) => { if (Date.now() - lastTouchTime < 700) return; if (dragActive && w2nOpen) onMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', (e) => { if (Date.now() - lastTouchTime < 700) return; if (dragActive && w2nOpen) onEnd(e.clientX, e.clientY); });

    deckWrap.addEventListener('wheel', (e) => {
      if (!w2nOpen || Math.abs(e.deltaY) < 12) return;
      e.preventDefault();
      if (w2nWheelLock || w2nFlipping) return;
      w2nWheelLock = true;
      triggerProgrammaticFlip(e.deltaY > 0 ? 1 : -1);
      setTimeout(() => { w2nWheelLock = false; }, 380);
    }, { passive: false });

    document.addEventListener('keydown', (e) => {
      if (!w2nOpen) return;
      if (e.key === 'Escape') exitWay2NewsFullscreen();
      else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); triggerProgrammaticFlip(1); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); triggerProgrammaticFlip(-1); }
    });

    window.addEventListener('popstate', () => { if (w2nOpen) exitWay2NewsFullscreen(); });
  }

  async function fetchQuickPageData(category, page) {
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const url = `${GOV_API_BASE}/api/news?scope=quick&category=${encodeURIComponent(category)}&page=${page}&pageSize=20&_ts=${Date.now()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    let rawItems = [];
    let hasMore = false;

    if (ct.includes('application/json')) {
      const data = await res.json();
      rawItems = Array.isArray(data?.items) ? data.items : [];
      hasMore = Boolean(data?.hasMore);
    } else {
      const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
      rawItems = Array.from(xml.querySelectorAll('item')).map((it) => {
        const meta = extractRssMeta(it, category);
        return {
          title: meta.rawTitle, link: meta.link, pubDate: it.querySelector('pubDate')?.textContent || '',
          ts: meta.ts, summary: meta.cleanDesc, image: meta.image, publisher: meta.sourceName, category
        };
      });
      hasMore = false;
    }

    rawItems.sort((a, b) => (b.ts || 0) - (a.ts || 0));

    const seenHistory = loadSeenQuickHistory();
    const freshUnseen = [];
    const backfillSeen = [];

    for (const item of rawItems) {
      const normKey = normalizeHeadlineKey(item.title);
      const linkStr = String(item.link || '').trim();
      if (!item.title || !linkStr) continue;
      if (w2nSeenLinksSession.has(linkStr) || (normKey && w2nSeenNormsSession.has(normKey))) continue;
      if (category === 'all' && (headlinesSeenLinks.has(linkStr) || (normKey && headlinesSeenNorms.has(normKey)))) continue;

      w2nSeenLinksSession.add(linkStr);
      if (normKey) w2nSeenNormsSession.add(normKey);

      const entry = { ...item, normKey };
      if (seenHistory.has(normKey)) backfillSeen.push(entry);
      else freshUnseen.push(entry);
    }

    const ordered = freshUnseen.length >= 6 ? freshUnseen : [...freshUnseen, ...backfillSeen];

    const translated = await Promise.all(ordered.map(async (it) => {
      const title = await smartTranslate(it.title, lang);
      const baseSummary = it.summary && it.summary.toLowerCase() !== it.title.toLowerCase()
        ? it.summary
        : `Reported by ${it.publisher || 'T&C News Hub'}. Tap Read Full for complete coverage.`;
      const summary = format60WordsClient(await smartTranslate(baseSummary, lang));
      const ts = it.ts || (it.pubDate ? Date.parse(it.pubDate) : 0) || Date.now();
      return {
        scope: it.category || category.toUpperCase(),
        category: it.category || category.toUpperCase(),
        source: it.publisher || 'T&C News Hub',
        title,
        summary,
        time: it.pubDate ? formatPrettyDate(it.pubDate) : 'Latest',
        relTime: formatRelativeTime(ts),
        link: it.link,
        image: it.image || '',
        normKey: it.normKey
      };
    }));

    return { items: translated, hasMore };
  }

  function updateRestingFooterCounter() {
    const slot = document.getElementById('w2n-base-card-slot');
    if (!slot || w2nDeck.length === 0) return;
    const footerCount = slot.querySelector('.w2n-meta-footer span:last-child, .w2n-ad-shorts-overlay span b, .w2n-ad-face-back .w2n-meta-footer span b');
    if (footerCount) footerCount.textContent = `${w2nIndex + 1} / ${w2nDeck.length}${w2nHasMore ? '+' : ''}`;
  }

  async function loadMoreQuickNewsBatch() {
    if (w2nLoadingMore || !w2nHasMore) return;
    w2nLoadingMore = true;
    try {
      const nextPage = w2nPage + 1;
      const { items, hasMore } = await fetchQuickPageData(currentShortsCategory, nextPage);
      w2nPage = nextPage;
      w2nHasMore = hasMore;
      if (items.length > 0) {
        w2nDeck.push(...spliceQuickNewsAds(items));
        if (!w2nFlipping) updateRestingFooterCounter();
      }
    } catch {
      w2nHasMore = false;
    } finally {
      w2nLoadingMore = false;
    }
  }

  window.selectShortsCategory = function (cat) {
    currentShortsCategory = cat || 'all';
    const meta = QUICK_CATEGORIES.find(c => c.id === currentShortsCategory) || QUICK_CATEGORIES[0];
    const lbl = document.getElementById('w2n-cat-btn-label');
    if (lbl) lbl.textContent = currentShortsCategory === 'all' ? 'All' : meta.label;

    document.querySelectorAll('#w2n-cat-popover .w2n-cat-item').forEach((btn) => {
      const isAct = btn.dataset.cat === currentShortsCategory;
      btn.classList.toggle('active', isAct);
      const check = btn.querySelector('i');
      if (check) check.style.opacity = isAct ? '1' : '0';
    });

    window.fetchShortsFeed(true);
  };

  window.fetchShortsFeed = async function () {
    const icon = document.getElementById('w2n-refresh-icon');
    if (icon) icon.classList.add('fa-spin');

    w2nDeck = [];
    w2nIndex = 0;
    w2nPage = 1;
    w2nNewsCount = 0;
    w2nAdCursor = 0;
    w2nHasMore = true;
    w2nLoadingInitial = true;
    w2nSeenLinksSession.clear();
    w2nSeenNormsSession.clear();
    renderCurrentRestingCard();

    try {
      const { items, hasMore } = await fetchQuickPageData(currentShortsCategory, 1);
      w2nDeck = spliceQuickNewsAds(items);
      w2nHasMore = hasMore;
      w2nLastSyncAt = Date.now();
    } catch {
      w2nDeck = [];
      w2nHasMore = false;
    } finally {
      w2nLoadingInitial = false;
      if (icon) icon.classList.remove('fa-spin');
      renderCurrentRestingCard();
    }
  };

  window.initOrRefreshShortsTab = async function (openMenuDefault = false) {
    ensureWay2NewsStageDom();
    w2nOpen = true;
    document.body.classList.add('tc-way2news-open');
    const stage = document.getElementById('w2n-fullscreen-stage');
    if (stage) stage.classList.add('w2n-active');

    if (openMenuDefault) showHud();
    else hideHud();

    if (!window.history.state?.tcQuickNews) {
      try { window.history.pushState({ tcQuickNews: true }, ''); } catch {}
    }

    const needsSync = !w2nInitialized || !w2nLastSyncAt || (Date.now() - w2nLastSyncAt >= AUTO_SYNC_MS) || w2nDeck.length === 0;
    w2nInitialized = true;
    if (needsSync) await window.fetchShortsFeed(true);
    else renderCurrentRestingCard();
  };

  async function openSharedQuickNewsById(shortId) {
    ensureWay2NewsStageDom();
    w2nOpen = true;
    document.body.classList.add('tc-way2news-open');
    const stage = document.getElementById('w2n-fullscreen-stage');
    if (stage) stage.classList.add('w2n-active');
    showHud();

    w2nDeck = [];
    w2nIndex = 0;
    w2nPage = 1;
    w2nNewsCount = 0;
    w2nAdCursor = 0;
    w2nHasMore = true;
    w2nLoadingInitial = true;
    w2nInitialized = true;
    renderCurrentRestingCard();

    let sharedCard = null;
    try {
      const fsRes = await fetch(`${FS_BASE}/shared_stories/${encodeURIComponent(shortId)}?key=${FS_API_KEY}`, { cache: 'no-store' });
      if (fsRes.ok) {
        const doc = await fsRes.json();
        const f = doc?.fields || {};
        if (f.title?.stringValue) {
          const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
          const title = await smartTranslate(f.title.stringValue, lang);
          const summary = format60WordsClient(await smartTranslate(f.summary?.stringValue || title, lang));
          sharedCard = {
            scope: f.category?.stringValue || 'NEWS',
            category: f.category?.stringValue || 'News',
            source: f.source?.stringValue || 'T&C News Hub',
            title,
            summary,
            time: f.time?.stringValue || 'Latest',
            relTime: f.relTime?.stringValue || 'Shared',
            link: f.link?.stringValue || 'https://tastyandcomfort.github.io/news/',
            image: f.image?.stringValue || '',
            normKey: normalizeHeadlineKey(f.title.stringValue),
            shortUrl: `${SHARE_LINK_BASE}/s/${shortId}`
          };
          w2nSeenNormsSession.add(sharedCard.normKey);
          w2nSeenLinksSession.add(sharedCard.link);
        }
      }
    } catch {}

    try {
      const { items, hasMore } = await fetchQuickPageData('all', 1);
      const splicedItems = spliceQuickNewsAds(items);
      w2nDeck = sharedCard ? [sharedCard, ...splicedItems] : splicedItems;
      w2nHasMore = hasMore;
      w2nLastSyncAt = Date.now();
    } catch {
      w2nDeck = sharedCard ? [sharedCard] : [];
      w2nHasMore = false;
    } finally {
      w2nLoadingInitial = false;
      renderCurrentRestingCard();
    }
  }

  window.addEventListener('tc-ads-ready', () => {
    if (!w2nDeck.length || w2nDeck.some((c) => c.isAd)) return;
    const ads = typeof window.tcGetQuickNewsAds === 'function' ? window.tcGetQuickNewsAds() : [];
    if (!ads.length) return;
    const head = w2nDeck.slice(0, w2nIndex + 1);
    const tail = w2nDeck.slice(w2nIndex + 1);
    w2nNewsCount = head.filter((c) => !c.isAd).length;
    w2nDeck = [...head, ...spliceQuickNewsAds(tail)];
    if (w2nOpen && !w2nFlipping) updateRestingFooterCounter();
  });

  const origChangeLanguage = window.changeLanguage;
  window.changeLanguage = function (langCode) {
    if (typeof origChangeLanguage === 'function') origChangeLanguage(langCode);
    updateSelectedStateTitles();
    window.fetchPinnedWorldNews();
    window.refreshLiveFlashTicker();
    fetchLiveWantedExtras();
    const pressView = document.getElementById('view-press');
    if (pressInitialized && pressView && !pressView.classList.contains('hidden')) {
      window.manualPressSync();
    } else {
      lastPressSyncAt = 0;
    }
    if (w2nOpen) window.fetchShortsFeed(true);
    else w2nLastSyncAt = 0;
  };

  const origManualRefresh = window.manualHubRefresh;
  window.manualHubRefresh = async function () {
    if (typeof origManualRefresh === 'function') await origManualRefresh();
    const tasks = [window.fetchBulletins(), window.refreshLiveFlashTicker(), fetchLiveWantedExtras()];
    if (pressInitialized) tasks.push(window.manualPressSync());
    if (w2nOpen) tasks.push(window.fetchShortsFeed(true));
    await Promise.allSettled(tasks);
  };

  async function handleDeepLinkUrl(rawUrl) {
    let urlParams;
    try { urlParams = new URL(rawUrl, window.location.origin).searchParams; }
    catch { return; }

    const sharedQuickId = urlParams.get('qn');
    if (sharedQuickId) { openSharedQuickNewsById(sharedQuickId); return; }

    const sharedStoryParam = urlParams.get('story');
    if (sharedStoryParam) {
      const decoded = decodeStoryPayload(sharedStoryParam);
      if (decoded && decoded.t) {
        window.openNewsReader({
          scope: decoded.c || 'NEWS', source: decoded.s || 'T&C News Hub', title: decoded.t,
          summary: decoded.d || '', time: decoded.p || 'T&C News Hub',
          link: decoded.u || 'https://tastyandcomfort.github.io/news/', image: decoded.i || ''
        });
      }
      return;
    }

    const sharedBulletinId = urlParams.get('bulletin');
    if (sharedBulletinId) {
      if (!bulletinsDataset.length) await window.fetchBulletins();
      window.openBulletinById(sharedBulletinId);
      return;
    }

    if (urlParams.get('announcement') === '1' && typeof window.openAnnouncementModal === 'function') {
      window.openAnnouncementModal();
      return;
    }

    const wantedId = urlParams.get('wanted');
    if (wantedId) {
      if (typeof window.switchMainTab === 'function') window.switchMainTab('wanted');
      if (typeof window.openWantedDossier === 'function') window.openWantedDossier(wantedId);
      return;
    }

    const targetTab = urlParams.get('tab');
    if (targetTab && typeof window.switchMainTab === 'function') {
      window.switchMainTab(targetTab);
      const radarMode = urlParams.get('radar');
      if (targetTab === 'osint' && radarMode && typeof window.switchRadarMap === 'function') window.switchRadarMap(radarMode);
      const pressCat = urlParams.get('cat');
      if (targetTab === 'press' && pressCat && typeof window.selectPressCategory === 'function') {
        setTimeout(() => window.selectPressCategory(pressCat), 150);
      }
    }
  }

  function showForegroundNotificationToast(title, body, targetUrl) {
    let toast = document.getElementById('tc-fg-push-toast');
    if (toast) toast.remove();
    toast = document.createElement('div');
    toast.id = 'tc-fg-push-toast';
    toast.className = 'fixed top-4 right-4 z-[140] max-w-sm w-[calc(100vw-2rem)] apple-card p-3.5 shadow-2xl border border-blue-500/40 cursor-pointer flex items-start gap-3';
    toast.innerHTML = `
      <div class="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0 text-xs"><i class="fa-solid fa-bell"></i></div>
      <div class="min-w-0 flex-grow">
        <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">${escapeHtml(title)}</div>
        <div class="text-[11px] line-clamp-2 mt-0.5" style="color: var(--text-sub);">${escapeHtml(body)}</div>
        <div class="text-[10px] font-bold text-blue-500 mt-1">Tap to open →</div>
      </div>
      <button type="button" onclick="event.stopPropagation(); this.parentElement.remove();" class="text-xs px-1" style="color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
    `;
    toast.addEventListener('click', () => { toast.remove(); if (targetUrl) handleDeepLinkUrl(targetUrl); });
    document.body.appendChild(toast);
    setTimeout(() => { if (toast && toast.parentElement) toast.remove(); }, 10000);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    injectAddonUI();
    initLiveTrafficTracker();
    const bulletinsReady = window.fetchBulletins();
    fetchLiveWantedExtras();
    startWantedAutoSyncScheduler();

    setTimeout(() => {
      if (typeof wantedDataset !== 'undefined' && !wantedDataset.some(i => i.agency === 'NIA' || i.agency === 'ED' || i.agency === 'CBI')) {
        rebuildWantedDataset();
      }
    }, 3500);

    const ensureFlashPlaying = () => {
      const t = document.getElementById('live-flash-track');
      if (t && (typeof isFlashPaused === 'undefined' || !isFlashPaused)) t.classList.remove('ticker-paused');
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        ensureFlashPlaying();
        const pressView = document.getElementById('view-press');
        if (pressInitialized && pressView && !pressView.classList.contains('hidden') && Date.now() - lastPressSyncAt >= AUTO_SYNC_MS) window.manualPressSync();
        if (lastWantedSyncAt && Date.now() - lastWantedSyncAt >= AUTO_SYNC_MS) fetchLiveWantedExtras();
      }
    });
    window.addEventListener('pageshow', ensureFlashPlaying);
    window.addEventListener('focus', ensureFlashPlaying);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'TC_OPEN_URL' && event.data.url) handleDeepLinkUrl(event.data.url);
      });
    }

    if (typeof messaging !== 'undefined' && typeof messaging.onMessage === 'function') {
      messaging.onMessage((payload) => {
        const title = payload.notification?.title || payload.data?.title || 'T&C News';
        const body = payload.notification?.body || payload.data?.body || '';
        const url = payload.data?.url || payload.fcmOptions?.link || '';
        showForegroundNotificationToast(title, body, url);
      });
    }

    let lastHandledDeepUrl = window.location.href;
    let lastHandledDeepAt = Date.now();

    await bulletinsReady;
    await handleDeepLinkUrl(window.location.href);
    if ('launchQueue' in window && typeof window.launchQueue.setConsumer === 'function') {
      window.launchQueue.setConsumer((launchParams) => {
        const u = launchParams?.targetURL;
        if (u && (u !== lastHandledDeepUrl || Date.now() - lastHandledDeepAt > 2000)) {
          lastHandledDeepUrl = u;
          lastHandledDeepAt = Date.now();
          handleDeepLinkUrl(u);
        }
      });
    }
  });
})();
