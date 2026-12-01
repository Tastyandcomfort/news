/* T&C News Hub — Bulletins, Live Press Releases & Most Wanted (12h Auto-Sync / Manual Refresh, No Cache/Fallbacks), Apple Reader & Share */
(function () {
  const GOV_API_BASE = 'https://news-lemon-two.vercel.app';
  const AUTO_SYNC_MS = 12 * 60 * 60 * 1000; // 12 hours
  window.tcNewsRegistry = window.tcNewsRegistry || {};

  let currentReaderStory = null;
  let bulletinsDataset = [];
  let currentBulletin = null;
  let isBulletinArchiveView = false;

  // Press Releases Live State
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

  // Most Wanted & Missing Live State
  let lastWantedSyncAt = 0;
  let wantedAutoSyncTimer = null;
  const liveWantedBuckets = { nia: [], ed: [], cbi: [], interpol: [], fbi: [] };
  let liveNiaStatus = { ok: false, error: '' };
  let liveInterpolStatus = { ok: false, error: '' };
  let liveEdStatus = { ok: false, error: '' };
  let liveCbiData = { ok: false, directAccessible: false, items: [], redNotices: [], error: '' };
  let missingDataset = [];
  let missingSourcesMeta = {};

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
    .shorts-viewport {
      height: 540px;
      overflow-y: auto;
      scroll-snap-type: y mandatory;
      scroll-behavior: smooth;
      overscroll-behavior: contain;
      touch-action: pan-y;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
    }
    .shorts-viewport::-webkit-scrollbar { display: none; }
    .short-card {
      height: 100%;
      scroll-snap-align: start;
      scroll-snap-stop: always;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .short-media-slot {
      position: relative;
      width: 100%;
      height: 44%;
      min-height: 165px;
      max-height: 270px;
      flex-shrink: 0;
      overflow: hidden;
    }
    .short-body-slot {
      flex: 1 1 auto;
      min-height: 0;
      overflow: hidden;
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .short-foot-slot {
      flex-shrink: 0;
      padding: 10px 16px;
      border-top: 1px solid var(--border-color);
      background-color: var(--bg-sub);
    }
    @keyframes tcEndBounce {
      0%, 100% { transform: translateY(0); }
      40% { transform: translateY(-10px); }
      75% { transform: translateY(3px); }
    }
    .shorts-end-bounce { animation: tcEndBounce 0.38s cubic-bezier(0.34, 1.56, 0.64, 1); }

    /* OPTION B FOCUS MODE: Keep header + tab menu, hide ticker + flash bar + right sidebar */
    body.tc-shorts-focus > div.sticky > div:nth-child(2),
    body.tc-shorts-focus > div.sticky > div:nth-child(3) {
      display: none !important;
    }
    body.tc-shorts-focus main {
      padding-top: 10px !important;
      padding-bottom: 12px !important;
    }
    body.tc-shorts-focus main > div.grid > div:last-child {
      display: none !important;
    }
    body.tc-shorts-focus main > div.grid > div:first-child {
      grid-column: span 12 / span 12 !important;
      max-width: 780px;
      width: 100%;
      margin: 0 auto;
    }
  `;
  
  document.head.appendChild(addonStyle);

  function injectAddonUI() {
    document.querySelectorAll('a[href*="nia.mha.gov.in/wanted.htm"]').forEach((a) => {
      a.href = 'https://nia.mha.gov.in/most-wanted';
    });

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

  // 2. Bulletins Engine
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

  // 3. Apple In-App News & Official Document Reader + Deep-Link Share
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
    else if (link.includes('tv9')) sourceName = 'TV9 Telugu';
    else if (link.includes('news.google')) sourceName = 'Google News';

    const formattedTime = pubDateStr ? formatPrettyDate(pubDateStr) : 'Live Feed';

    // Check for real video enclosure or YouTube link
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

    // Check all possible real image tags (namespace-safe) & skip 1x1 tracking pixels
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

    return { rawTitle, link, sourceName, formattedTime, cleanDesc, image, videoUrl, scope: scopeLabel };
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
    const token = encodeStoryPayload({
      t: String(story.title || '').slice(0, 180),
      d: String(story.summary || '').slice(0, 260),
      u: story.link || 'https://tastyandcomfort.github.io/news/',
      s: story.source || 'T&C News Hub',
      c: story.scope || 'NEWS',
      p: story.time || ''
    });
    const shareUrl = `https://tastyandcomfort.github.io/news/?story=${token}`;
    const shareText = `📰 T&C News Hub — ${story.title}`;

    if (navigator.share) {
      try { await navigator.share({ title: `T&C News Hub: ${story.title}`, text: shareText, url: shareUrl }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      if (btnEl) {
        const oldHtml = btnEl.innerHTML;
        btnEl.innerHTML = '<i class="fa-solid fa-check text-green-500"></i> <span>Link Copied!</span>';
        setTimeout(() => { btnEl.innerHTML = oldHtml; }, 1800);
      }
    } catch { prompt('Copy this T&C News link:', shareUrl); }
  }

  window.shareCurrentReaderStory = function () {
    if (currentReaderStory) shareStoryObject(currentReaderStory, document.getElementById('reader-share-btn'));
  };

  window.shareNewsCardById = function (id, btnEl) {
    const story = window.tcNewsRegistry[id];
    if (story) shareStoryObject(story, btnEl);
  };

  // 4. LIVE PRESS RELEASES HUB ENGINE (No Cache, No Fallbacks, 12h Auto-Sync + Manual Refresh)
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

  // 5. Flash Scroller, Headlines & World Highlights
  window.refreshLiveFlashTicker = async function () {
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const scopes = [
      { key: 'local', label: 'TELANGANA', badgeClass: 'bg-blue-500/15 text-blue-500 border-blue-500/30' },
      { key: 'national', label: 'INDIA', badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
      { key: 'world', label: 'WORLD', badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' }
    ];

    const collected = [];
    await Promise.allSettled([
      ...scopes.map(async (s) => {
        try {
          const res = await fetch(`${GOV_API_BASE}/api/news?scope=${s.key}&_ts=${Date.now()}`, { cache: 'no-store' });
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

    if (refreshIcon) refreshIcon.classList.add('fa-spin');
    badge.textContent = "Updating...";
    feedContainer.innerHTML = '<div class="text-center py-8 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading stories...</div>';

    try {
      const res = await fetch(`${GOV_API_BASE}/api/news?scope=${scope}&date=${selectedDateStr}&_ts=${Date.now()}`, { cache: 'no-store' });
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
        const scopeLabel = scope === 'local' ? 'Telangana State' : (scope === 'national' ? 'India' : 'World');
        const googleArchiveUrl = `https://www.google.com/search?q=${encodeURIComponent(scopeLabel + ' news ' + selectedDateStr)}&tbm=nws`;
        feedContainer.innerHTML = `<div class="p-6 rounded-xl text-center flex flex-col items-center gap-3" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);"><i class="fa-solid fa-calendar-xmark text-2xl text-amber-500"></i><div><h4 class="text-xs font-bold" style="color: var(--text-main);">No Stories Found for ${selectedDateStr}</h4><p class="text-[11px] mt-1" style="color: var(--text-sub);">No direct RSS records matched this exact date. Check the official news archive source below:</p></div><a href="${googleArchiveUrl}" target="_blank" rel="noopener" class="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shadow-md hover:bg-blue-500 transition-all flex items-center gap-1.5"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open News Source Archive (${selectedDateStr})</a></div>`;
        badge.textContent = "No Records for Date";
        return;
      }

      const cards = await Promise.all(filteredItems.map(async (item) => {
        const meta = extractRssMeta(item, scope);
        const title = await smartTranslate(meta.rawTitle, lang);
        const storyId = registerNewsStory({
          scope, source: meta.sourceName, title,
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
                  <span class="bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded font-bold uppercase">${scope} • ${lang.toUpperCase()}</span>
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

  // 6. LIVE MOST WANTED (NIA, INTERPOL, ED, CBI, FBI) + MISSING PERSONS (12h Auto-Sync + Browser INTERPOL Check)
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
    if (stripPill && syncClock) {
      stripPill.textContent = `Live ${syncClock}`;
    }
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
      // 1. Live NIA, INTERPOL, ED Proclamations, CBI from /api/gov
      (async () => {
        try {
          const res = await fetch(`${GOV_API_BASE}/api/gov?source=nia,interpol,ed_proclamation,cbi&_ts=${Date.now()}`, { cache: 'no-store' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();

          // NIA (auto-translate if page returned Hindi while user is viewing in English/other lang)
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

          // ED Proclamations
          const edData = data?.sources?.ed_proclamation;
          if (edData) {
            liveEdStatus = { ok: !!edData.ok, error: edData.error || '' };
            liveWantedBuckets.ed = Array.isArray(edData.items) ? edData.items : [];
          }

          // CBI Red Notices
          if (data?.sources?.cbi) {
            liveCbiData = data.sources.cbi;
            liveWantedBuckets.cbi = Array.isArray(liveCbiData.redNotices) ? liveCbiData.redNotices : [];
          }

          // INTERPOL Red Notices (server first, browser-direct attempt if server got 403)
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
      // 2. Live FBI Wanted directly from api.fbi.gov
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

  // Override fetchWantedAlerts so 30-min interval or manual refresh in index.html stays 100% live & keeps NIA/INTERPOL/ED/CBI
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

  const origChangeLanguage = window.changeLanguage;
  window.changeLanguage = function (langCode) {
    if (typeof origChangeLanguage === 'function') origChangeLanguage(langCode);
    window.fetchPinnedWorldNews();
    window.refreshLiveFlashTicker();
    fetchLiveWantedExtras();
    const pressView = document.getElementById('view-press');
    if (pressInitialized && pressView && !pressView.classList.contains('hidden')) {
      window.manualPressSync();
    } else {
      lastPressSyncAt = 0;
    }
    const shortsView = document.getElementById('view-shorts');
    if (shortsInitialized && shortsView && !shortsView.classList.contains('hidden')) {
      window.fetchShortsFeed(true);
    } else {
      lastShortsSyncAt = 0;
    }
  };
  
  const origManualRefresh = window.manualHubRefresh;
  window.manualHubRefresh = async function () {
    if (typeof origManualRefresh === 'function') await origManualRefresh();
    const tasks = [window.fetchBulletins(), window.refreshLiveFlashTicker(), fetchLiveWantedExtras()];
    if (pressInitialized) tasks.push(window.manualPressSync());
    if (shortsInitialized) tasks.push(window.fetchShortsFeed(true));
    await Promise.allSettled(tasks);
  };
    
  // 7. LIVE TRAFFIC, DEVICE FINGERPRINT & FEATURE TIMELINE TRACKER (Direct REST + 7d TTL, No WebChannel/QUIC Errors)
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
    const FS_KEY = 'AIzaSyAOn8eFL_CMGuYVeEa9hfpdkHRxZpjacqU';
    const FS_DOC_PATH = 'projects/news-61e62/databases/(default)/documents';
    const FS_BASE = `https://firestore.googleapis.com/v1/${FS_DOC_PATH}`;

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

      // Atomic daily visit & pageview increment via REST
      const fieldTransforms = [
        { fieldPath: 'pageviews', increment: { integerValue: '1' } },
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
      ];
      if (isNewDailyVisit) fieldTransforms.push({ fieldPath: 'visits', increment: { integerValue: '1' } });

      fetch(`${FS_BASE}:commit?key=${FS_KEY}`, {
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

        fetch(`${FS_BASE}/active_sessions/${encodeURIComponent(sid)}?key=${FS_KEY}`, {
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
      wrapFn('selectShortsCategory', (cat) => logActivity(`News Swipe: ${cat}`, 'News'));
      wrapFn('setNewsScope', (scope) => logActivity(`Headlines Scope: ${scope}`, 'Headlines'));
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
  

  // 8. WAY2NEWS-STYLE VERTICAL SWIPE NEWS ENGINE (50 Live Cards + 90%+ Real/Topic Pics + Option B Focus + End-of-Feed)
  let shortsInitialized = false;
  let lastShortsSyncAt = 0;
  let currentShortsCategory = 'all';
  let shortsCardsData = [];
  let isShortsFocusMode = false;
  let shortsWheelLock = false;
  const topicPhotoCache = {};

  function truncateShortSummary(text, maxChars = 420) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    return clean.length > maxChars ? clean.slice(0, maxChars - 3).trim() + '...' : clean;
  }

  function sizeShortsViewport() {
    const vp = document.getElementById('shorts-swipe-viewport');
    const sec = document.getElementById('view-shorts');
    if (!vp || !sec || sec.classList.contains('hidden')) return;
    const isMobile = window.innerWidth < 768;
    const rect = vp.getBoundingClientRect();
    const avail = Math.floor(window.innerHeight - rect.top - (isMobile ? 12 : 20));
    if (isShortsFocusMode) {
      vp.style.height = `${Math.max(420, Math.min(720, avail))}px`;
    } else if (isMobile) {
      vp.style.height = `${Math.max(390, Math.min(620, avail))}px`;
    } else {
      vp.style.height = `${Math.max(520, Math.min(620, avail > 520 ? avail : 550))}px`;
    }
  }

  window.setShortsFocusMode = function (enabled) {
    isShortsFocusMode = Boolean(enabled);
    document.body.classList.toggle('tc-shorts-focus', isShortsFocusMode);
    const btn = document.getElementById('shorts-focus-btn');
    const icon = document.getElementById('shorts-focus-icon');
    const lbl = document.getElementById('shorts-focus-label');
    if (btn) {
      btn.style.backgroundColor = isShortsFocusMode ? '#0071e3' : 'var(--bg-sub)';
      btn.style.color = isShortsFocusMode ? '#ffffff' : 'var(--text-main)';
      btn.style.borderColor = isShortsFocusMode ? '#0071e3' : 'var(--border-color)';
    }
    if (icon) icon.className = isShortsFocusMode ? 'fa-solid fa-compress text-[10px]' : 'fa-solid fa-expand text-blue-500 text-[10px]';
    if (lbl) lbl.textContent = isShortsFocusMode ? 'Exit' : 'Expand';
    requestAnimationFrame(sizeShortsViewport);
  };

  window.toggleShortsFocusMode = function () {
    window.setShortsFocusMode(!isShortsFocusMode);
  };

  function detectCardTopic(card) {
    const text = `${card.scope || ''} ${card.title || ''} ${card.summary || ''} ${card.source || ''}`.toLowerCase();
    if (/\b(cricket|ipl|bcci|t20|odi|test match|football|fifa|olympic|hockey|tennis|kohli|rohit|sports)\b/i.test(text)) {
      return { wiki: 'Cricket', label: 'SPORTS', grad: 'linear-gradient(135deg, #15803d, #052e16)', icon: 'fa-trophy', accent: 'rgba(74,222,128,0.22)' };
    }
    if (/\b(isro|nasa|spacex|rocket|satellite|moon|mars|orbit|launch|space)\b/i.test(text)) {
      return { wiki: 'Indian_Space_Research_Organisation', label: 'SPACE & SCIENCE', grad: 'linear-gradient(135deg, #1e1b4b, #0f172a)', icon: 'fa-rocket', accent: 'rgba(56,189,248,0.22)' };
    }
    if (/\b(supreme court|high court|judge|justice|verdict|bail|petition|cji|tribunal|legal|law)\b/i.test(text)) {
      return { wiki: 'Supreme_Court_of_India', label: 'COURTS & LAW', grad: 'linear-gradient(135deg, #312e81, #0f172a)', icon: 'fa-scale-balanced', accent: 'rgba(165,180,252,0.22)' };
    }
    if (/\b(parliament|lok sabha|rajya sabha|sansad|bill|minister|cabinet|pm modi|modi)\b/i.test(text)) {
      return { wiki: 'Parliament_of_India', label: 'PARLIAMENT & GOVT', grad: 'linear-gradient(135deg, #9a3412, #431407)', icon: 'fa-landmark', accent: 'rgba(251,146,60,0.22)' };
    }
    if (/\b(election|eci|ballot|voter|poll)\b/i.test(text)) {
      return { wiki: 'Election_Commission_of_India', label: 'ELECTIONS', grad: 'linear-gradient(135deg, #0e7490, #083344)', icon: 'fa-check-to-slot', accent: 'rgba(34,211,238,0.22)' };
    }
    if (/\b(rain|cyclone|weather|imd|flood|heatwave|storm|monsoon|temperature)\b/i.test(text)) {
      return { wiki: 'Monsoon', label: 'WEATHER ALERT', grad: 'linear-gradient(135deg, #0369a1, #082f49)', icon: 'fa-cloud-sun-rain', accent: 'rgba(125,211,252,0.22)' };
    }
    if (/\b(rupee|dollar|rbi|sensex|nifty|stock|market|bank|inflation|economy|budget|tax|gst|gold)\b/i.test(text)) {
      return { wiki: 'Reserve_Bank_of_India', label: 'MARKETS & ECONOMY', grad: 'linear-gradient(135deg, #b45309, #451a03)', icon: 'fa-chart-line', accent: 'rgba(251,191,36,0.22)' };
    }
    if (/\b(police|arrest|cbi|ed |nia|crime|investigation|raid|cyber|fraud|passport)\b/i.test(text)) {
      return { wiki: 'Indian_Police_Service', label: 'ENFORCEMENT & CIVIC', grad: 'linear-gradient(135deg, #991b1b, #450a0a)', icon: 'fa-shield-halved', accent: 'rgba(248,113,113,0.22)' };
    }
    if (/\b(hyderabad|secunderabad)\b/i.test(text)) {
      return { wiki: 'Hyderabad', label: 'HYDERABAD', grad: 'linear-gradient(135deg, #0284c7, #0c4a6e)', icon: 'fa-location-dot', accent: 'rgba(56,189,248,0.22)' };
    }
    if (/\b(telangana|warangal|karimnagar|khammam|nizamabad|revanth)\b/i.test(text) || card.scope === 'TELANGANA') {
      return { wiki: 'Telangana', label: 'TELANGANA', grad: 'linear-gradient(135deg, #0284c7, #0c4a6e)', icon: 'fa-location-dot', accent: 'rgba(56,189,248,0.22)' };
    }
    if (/\b(us|iran|gaza|israel|ukraine|russia|china|un |global|trump|europe|world)\b/i.test(text) || card.scope === 'WORLD') {
      return { wiki: 'United_Nations', label: 'WORLD AFFAIRS', grad: 'linear-gradient(135deg, #047857, #022c22)', icon: 'fa-earth-americas', accent: 'rgba(52,211,153,0.22)' };
    }
    return { wiki: 'New_Delhi', label: card.scope || 'INDIA', grad: card.gradCss || 'linear-gradient(135deg, #ea580c, #431407)', icon: 'fa-newspaper', accent: 'rgba(255,255,255,0.18)' };
  }

  async function resolveTopicPhotoUrl(wikiTitle) {
    if (!wikiTitle) return '';
    if (topicPhotoCache[wikiTitle] !== undefined) return topicPhotoCache[wikiTitle];
    try {
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`);
      if (!res.ok) { topicPhotoCache[wikiTitle] = ''; return ''; }
      const d = await res.json();
      const src = d?.thumbnail?.source || d?.originalimage?.source || '';
      topicPhotoCache[wikiTitle] = src;
      return src;
    } catch {
      topicPhotoCache[wikiTitle] = '';
      return '';
    }
  }

  function buildTopicVisualArtwork(card, theme) {
    return `
      <div class="w-full h-full relative flex flex-col items-center justify-center p-4 text-center overflow-hidden" style="background:${theme.grad};">
        <svg class="absolute inset-0 w-full h-full opacity-20 pointer-events-none" viewBox="0 0 400 200" preserveAspectRatio="none">
          <circle cx="340" cy="40" r="90" fill="white" fill-opacity="0.18"/>
          <circle cx="60" cy="170" r="110" fill="white" fill-opacity="0.12"/>
          <path d="M0 155 Q120 115 240 150 T400 135 L400 200 L0 200 Z" fill="white" fill-opacity="0.14"/>
        </svg>
        <div class="relative z-10 w-12 h-12 rounded-2xl flex items-center justify-center text-white text-xl mb-2 border border-white/25 shadow-lg" style="background:${theme.accent};">
          <i class="fa-solid ${theme.icon}"></i>
        </div>
        <span class="relative z-10 px-2.5 py-0.5 rounded-full bg-black/30 text-white text-[10px] font-black tracking-widest uppercase border border-white/20">${escapeHtml(card.scope)} • ${escapeHtml(theme.label)}</span>
        <div class="relative z-10 text-white/85 text-[11px] font-bold mt-1.5 truncate max-w-[90%]">${escapeHtml(card.source)}</div>
      </div>
    `;
  }

  function updateShortsCounter() {
    const vp = document.getElementById('shorts-swipe-viewport');
    const pill = document.getElementById('shorts-counter-pill');
    if (!vp || !pill) return;
    const total = shortsCardsData.length;
    if (!total) { pill.textContent = '0 / 0'; return; }
    const h = vp.clientHeight || 1;
    const idx = Math.min(total + 1, Math.max(1, Math.round(vp.scrollTop / h) + 1));

    if (idx > total) {
      pill.textContent = `Caught Up (${total})`;
      pill.className = 'text-[10.5px] bg-green-500/15 text-green-500 border border-green-500/30 px-2 py-0.5 rounded-full font-bold';
    } else if (idx === total) {
      pill.textContent = `${total} / ${total} • Last`;
      pill.className = 'text-[10.5px] bg-amber-500/15 text-amber-500 border border-amber-500/30 px-2 py-0.5 rounded-full font-bold';
    } else {
      pill.textContent = `${idx} / ${total}`;
      pill.className = 'text-[10.5px] bg-blue-500/10 text-blue-500 border border-blue-500/30 px-2 py-0.5 rounded-full font-bold';
    }
  }

  window.stepShortCard = function (delta) {
    const vp = document.getElementById('shorts-swipe-viewport');
    if (!vp) return;
    const h = vp.clientHeight || 1;
    const maxTop = vp.scrollHeight - h;
    if (delta > 0 && vp.scrollTop >= maxTop - 10) {
      const endCard = vp.querySelector('#shorts-end-card');
      if (endCard) {
        endCard.classList.remove('shorts-end-bounce');
        void endCard.offsetWidth;
        endCard.classList.add('shorts-end-bounce');
      }
      return;
    }
    const targetIdx = Math.max(0, Math.round(vp.scrollTop / h) + delta);
    vp.scrollTo({ top: targetIdx * h, behavior: 'smooth' });
  };

  window.scrollShortsToTop = function () {
    const vp = document.getElementById('shorts-swipe-viewport');
    if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.nextShortsCategory = function () {
    const order = ['all', 'local', 'national', 'world', 'bulletins', 'press'];
    const nextIdx = (order.indexOf(currentShortsCategory) + 1) % order.length;
    const nextCat = order[nextIdx];
    const btns = Array.from(document.querySelectorAll('#shorts-category-pills .choice-pill'));
    window.selectShortsCategory(nextCat, btns[nextIdx] || null);
  };

  window.whatsappShareCardById = function (id) {
    const story = window.tcNewsRegistry[id];
    if (!story) return;
    const token = encodeStoryPayload({
      t: String(story.title || '').slice(0, 180),
      d: String(story.summary || '').slice(0, 260),
      u: story.link || 'https://tastyandcomfort.github.io/news/',
      s: story.source || 'T&C News Hub',
      c: story.scope || 'NEWS',
      p: story.time || ''
    });
    const shareUrl = `https://tastyandcomfort.github.io/news/?story=${token}`;
    const snippet = truncateShortSummary(story.summary, 160);
    const msg = `*${story.title}*\n\n${snippet}\n\nRead live on T&C News Hub:\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };

  window.initOrRefreshShortsTab = async function () {
    requestAnimationFrame(sizeShortsViewport);
    const needsSync = !shortsInitialized || !lastShortsSyncAt || (Date.now() - lastShortsSyncAt >= AUTO_SYNC_MS);
    if (!shortsInitialized) {
      shortsInitialized = true;
      const vp = document.getElementById('shorts-swipe-viewport');
      if (vp) {
        vp.addEventListener('scroll', updateShortsCounter, { passive: true });
        vp.addEventListener('wheel', (e) => {
          if (Math.abs(e.deltaY) < 10) return;
          e.preventDefault();
          if (shortsWheelLock) return;
          shortsWheelLock = true;
          window.stepShortCard(e.deltaY > 0 ? 1 : -1);
          setTimeout(() => { shortsWheelLock = false; }, 340);
        }, { passive: false });
      }
      window.addEventListener('resize', sizeShortsViewport);
      document.addEventListener('keydown', (e) => {
        const sec = document.getElementById('view-shorts');
        if (!sec || sec.classList.contains('hidden')) return;
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (e.key === 'Escape' && isShortsFocusMode) window.setShortsFocusMode(false);
        else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); window.stepShortCard(1); }
        else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); window.stepShortCard(-1); }
      });
    }
    if (needsSync) await window.fetchShortsFeed(true);
  };

  // Auto-exit Focus Mode if user switches to another tab
  const _origSwitchForFocus = window.switchMainTab;
  if (typeof _origSwitchForFocus === 'function') {
    window.switchMainTab = function (tab) {
      if (tab !== 'shorts' && isShortsFocusMode) window.setShortsFocusMode(false);
      return _origSwitchForFocus.apply(this, arguments);
    };
  }

  window.selectShortsCategory = function (cat, btnEl) {
    currentShortsCategory = cat;
    document.querySelectorAll('#shorts-category-pills .choice-pill').forEach(b => b.classList.remove('selected'));
    if (btnEl) btnEl.classList.add('selected');
    window.fetchShortsFeed(true);
  };

  window.fetchShortsFeed = async function () {
    const vp = document.getElementById('shorts-swipe-viewport');
    const icon = document.getElementById('shorts-refresh-icon');
    const pill = document.getElementById('shorts-counter-pill');
    if (!vp) return;

    requestAnimationFrame(sizeShortsViewport);
    const lang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    if (icon) icon.classList.add('fa-spin');
    if (pill) pill.textContent = 'Syncing...';
    vp.innerHTML = '<div class="p-10 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading 50 live swipe cards...</div>';

    const fetchScopeCards = async (scopeKey, label, gradCss, maxTake = 30) => {
      try {
        const res = await fetch(`${GOV_API_BASE}/api/news?scope=${scopeKey}&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return [];
        const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
        const items = Array.from(xml.querySelectorAll('item')).map(it => {
          const meta = extractRssMeta(it, label);
          return {
            scope: label, gradCss, source: meta.sourceName, title: meta.rawTitle,
            summary: meta.cleanDesc, time: meta.formattedTime, link: meta.link,
            image: meta.image, videoUrl: meta.videoUrl || ''
          };
        });
        // Put items that already carry real photos/videos first, then the rest
        items.sort((a, b) => ((b.image || b.videoUrl) ? 1 : 0) - ((a.image || a.videoUrl) ? 1 : 0));
        return items.slice(0, maxTake);
      } catch { return []; }
    };

    const fetchBulletinCards = async () => {
      try {
        const res = await fetch(`./bulletins.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return [];
        const raw = await res.json();
        const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.bulletins) ? raw.bulletins : []);
        return arr.slice(0, 12).map(b => ({
          scope: 'BULLETIN', gradCss: 'linear-gradient(135deg, #d97706, #92400e)',
          source: 'T&C Official Bulletin', title: b.title,
          summary: (b.paragraphs || []).join(' ') || b.closingNote || b.title,
          time: b.dateText || b.dateBadge || 'Official Bulletin',
          link: `https://tastyandcomfort.github.io/news/?bulletin=${encodeURIComponent(b.id)}`,
          image: '', videoUrl: '', bulletinId: b.id
        }));
      } catch { return []; }
    };

    const fetchPressCards = async () => {
      try {
        const res = await fetch(`${GOV_API_BASE}/api/gov?source=pib,ed_press,cbi,space&regid=3&lang=${encodeURIComponent(lang)}&_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return [];
        const d = await res.json();
        const combined = [
          ...(d?.sources?.pib?.items || []).slice(0, 18),
          ...(d?.sources?.nasa?.items || []).slice(0, 10),
          ...(d?.sources?.isro?.items || []).slice(0, 8),
          ...(d?.sources?.ed_press?.items || []).slice(0, 8),
          ...(d?.sources?.cbi?.items || []).slice(0, 8)
        ];
        return combined.slice(0, 50).map(it => ({
          scope: it.agency || 'OFFICIAL', gradCss: 'linear-gradient(135deg, #1d4ed8, #0f172a)',
          source: it.verifiedBy || it.department, title: it.title, summary: it.summary || it.title,
          time: it.publishedAt ? formatPrettyDate(it.publishedAt) : (it.dateText || 'Official Release'),
          link: it.link, pageUrl: it.link, image: it.image || '', videoUrl: '', isOfficialDoc: true
        }));
      } catch { return []; }
    };

    let rawList = [];
    if (currentShortsCategory === 'local') rawList = await fetchScopeCards('local', 'TELANGANA', 'linear-gradient(135deg, #0284c7, #0f172a)', 50);
    else if (currentShortsCategory === 'national') rawList = await fetchScopeCards('national', 'INDIA', 'linear-gradient(135deg, #ea580c, #431407)', 50);
    else if (currentShortsCategory === 'world') rawList = await fetchScopeCards('world', 'WORLD', 'linear-gradient(135deg, #059669, #022c22)', 50);
    else if (currentShortsCategory === 'bulletins') rawList = await fetchBulletinCards();
    else if (currentShortsCategory === 'press') rawList = await fetchPressCards();
    else {
      const [loc, nat, wld, bul] = await Promise.all([
        fetchScopeCards('local', 'TELANGANA', 'linear-gradient(135deg, #0284c7, #0f172a)', 20),
        fetchScopeCards('national', 'INDIA', 'linear-gradient(135deg, #ea580c, #431407)', 18),
        fetchScopeCards('world', 'WORLD', 'linear-gradient(135deg, #059669, #022c22)', 22),
        fetchBulletinCards()
      ]);
      const maxLen = Math.max(loc.length, nat.length, wld.length, bul.length);
      for (let i = 0; i < maxLen; i++) {
        if (wld[i]) rawList.push(wld[i]);
        if (loc[i]) rawList.push(loc[i]);
        if (nat[i]) rawList.push(nat[i]);
        if (i < 4 && bul[i]) rawList.push(bul[i]);
      }
      rawList = rawList.slice(0, 50);
    }

    // Resolve relevant topic photos once per unique topic for cards without RSS photos
    const cardsWithTopics = rawList.map(c => ({ ...c, theme: detectCardTopic(c) }));
    const neededWikiTopics = [...new Set(cardsWithTopics.filter(c => !c.image && !c.videoUrl).map(c => c.theme.wiki))];
    await Promise.allSettled(neededWikiTopics.map(w => resolveTopicPhotoUrl(w)));

    const translated = await Promise.all(cardsWithTopics.map(async (c) => {
      const title = await smartTranslate(c.title, lang);
      const rawBrief = c.summary && c.summary.toLowerCase() !== c.title.toLowerCase()
        ? c.summary
        : `Reported by ${c.source} (${c.time}). Tap "Read Full" below to read the complete release or forward on WhatsApp.`;
      const summary = await smartTranslate(truncateShortSummary(rawBrief, 420), lang);

      let finalImage = c.image;
      let isTopicPhoto = false;
      if (!finalImage && !c.videoUrl && topicPhotoCache[c.theme.wiki]) {
        finalImage = topicPhotoCache[c.theme.wiki];
        isTopicPhoto = true;
      }

      const storyId = registerNewsStory({
        scope: c.scope, source: c.source, title, summary, time: c.time,
        link: c.link, pageUrl: c.pageUrl || c.link, image: finalImage || '', isOfficialDoc: !!c.isOfficialDoc
      });
      return { ...c, title, summary, image: finalImage, isTopicPhoto, storyId };
    }));

    shortsCardsData = translated;
    lastShortsSyncAt = Date.now();
    if (icon) icon.classList.remove('fa-spin');

    if (translated.length === 0) {
      vp.innerHTML = '<div class="p-8 text-center text-xs" style="color: var(--text-sub);">No live news cards available right now. Tap Refresh to try again.</div>';
      updateShortsCounter();
      return;
    }

    const totalCards = translated.length;
    const cardsHtml = translated.map((c, idx) => {
      const topicArtHtml = buildTopicVisualArtwork(c, c.theme);
      const isLast = idx === totalCards - 1;
      let mediaHtml = '';

      if (c.videoUrl && c.videoUrl.includes('youtube.com/embed/')) {
        mediaHtml = `
          <div class="short-media-slot bg-black">
            <iframe src="${escapeHtml(c.videoUrl)}" class="w-full h-full border-0" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
            <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-red-600 text-white text-[9.5px] font-black uppercase pointer-events-none">VIDEO • ${escapeHtml(c.scope)}</span>
          </div>`;
      } else if (c.videoUrl) {
        mediaHtml = `
          <div class="short-media-slot bg-black">
            <video src="${escapeHtml(c.videoUrl)}" poster="${escapeHtml(c.image || '')}" controls playsinline preload="metadata" class="w-full h-full object-cover"></video>
            <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-red-600 text-white text-[9.5px] font-black uppercase pointer-events-none">VIDEO • ${escapeHtml(c.scope)}</span>
          </div>`;
      } else if (c.image) {
        mediaHtml = `
          <div class="short-media-slot" style="background:${c.theme.grad};">
            <img src="${escapeHtml(c.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" class="w-full h-full object-cover">
            <div style="display:none;" class="w-full h-full">${topicArtHtml}</div>
            <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-black/65 backdrop-blur-md text-white text-[9.5px] font-black tracking-wider uppercase border border-white/15 pointer-events-none">${escapeHtml(c.scope)}</span>
            ${c.isTopicPhoto ? `<span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/55 text-white/90 text-[9px] font-semibold pointer-events-none">${escapeHtml(c.theme.label)}</span>` : ''}
            <span class="absolute bottom-2 right-2.5 px-2 py-0.5 rounded-md bg-black/60 text-white/90 text-[9.5px] font-semibold pointer-events-none">T&amp;C News Hub</span>
          </div>`;
      } else {
        mediaHtml = `<div class="short-media-slot">${topicArtHtml}</div>`;
      }

      const readClick = c.bulletinId
        ? `openBulletinById('${escapeHtml(c.bulletinId)}')`
        : `openNewsReaderById('${escapeHtml(c.storyId)}')`;

      return `
        <article class="short-card" style="background-color: var(--bg-card);">
          ${mediaHtml}
          <div class="short-body-slot">
            <div class="flex items-center justify-between gap-2 text-[10.5px]" style="color: var(--text-sub);">
              <span class="font-bold text-blue-500 truncate">${escapeHtml(c.source)}</span>
              <div class="flex items-center gap-2 flex-shrink-0">
                ${isLast ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[9px] font-black uppercase">Last Card</span>` : ''}
                <span class="whitespace-nowrap"><i class="fa-regular fa-clock mr-1"></i>${escapeHtml(c.time)}</span>
              </div>
            </div>
            <h3 onclick="${readClick}" class="text-[15px] sm:text-lg font-extrabold leading-snug cursor-pointer hover:text-blue-500 transition-colors" style="color: var(--text-main);">${escapeHtml(c.title)}</h3>
            <p class="text-[13px] sm:text-sm leading-relaxed" style="color: var(--text-sub);">${escapeHtml(c.summary)}</p>
          </div>

          <div class="short-foot-slot flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <button type="button" onclick="whatsappShareCardById('${escapeHtml(c.storyId)}')" class="px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-[11px] font-bold shadow-sm transition-all flex items-center gap-1.5">
                <i class="fa-brands fa-whatsapp text-xs"></i> <span>WhatsApp</span>
              </button>
              <button type="button" onclick="shareNewsCardById('${escapeHtml(c.storyId)}', this)" class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Copy / Share link">
                <i class="fa-solid fa-share-nodes text-blue-500 text-[10px]"></i>
              </button>
            </div>
            <div class="flex items-center gap-2">
              ${isLast ? `<span class="text-[10px] font-bold text-amber-500 hidden sm:inline">Swipe up for summary ↓</span>` : (idx === 0 ? `<span class="text-[10px] font-semibold hidden sm:inline" style="color: var(--text-sub);">Swipe up ↓</span>` : '')}
              <button type="button" onclick="${readClick}" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-sm transition-all">Read Full</button>
              <a href="${escapeHtml(c.link)}" target="_blank" rel="noopener" class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Source ↗</a>
            </div>
          </div>
        </article>
      `;
    }).join('');

    const endCardHtml = `
      <article id="shorts-end-card" class="short-card items-center justify-center p-6 text-center" style="background-color: var(--bg-card);">
        <div class="max-w-sm mx-auto space-y-4">
          <div class="w-16 h-16 mx-auto rounded-3xl bg-green-500/15 text-green-500 border border-green-500/30 flex items-center justify-center text-2xl shadow-lg">
            <i class="fa-solid fa-circle-check"></i>
          </div>
          <div class="space-y-1.5">
            <span class="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[10px] font-black tracking-wider uppercase">End of Live Feed</span>
            <h3 class="text-lg font-extrabold" style="color: var(--text-main);">You&apos;re All Caught Up!</h3>
            <p class="text-xs leading-relaxed" style="color: var(--text-sub);">You reached the end of all <b>${totalCards}</b> live stories in this category.</p>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button type="button" onclick="scrollShortsToTop()" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5">
              <i class="fa-solid fa-arrow-up text-[10px]"></i> Back to Story #1
            </button>
            <button type="button" onclick="fetchShortsFeed(true)" class="px-4 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
              <i class="fa-solid fa-arrows-rotate text-blue-500 text-[10px]"></i> Check Newer
            </button>
            <button type="button" onclick="nextShortsCategory()" class="px-4 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
              <span>Next Category</span> <i class="fa-solid fa-arrow-right text-amber-500 text-[10px]"></i>
            </button>
          </div>
        </div>
      </article>
    `;

    vp.innerHTML = cardsHtml + endCardHtml;
    vp.scrollTop = 0;
    sizeShortsViewport();
    updateShortsCounter();
  };
  
  
  document.addEventListener('DOMContentLoaded', () => {
    injectAddonUI();
    initLiveTrafficTracker();
    window.fetchBulletins();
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
        if (pressInitialized && pressView && !pressView.classList.contains('hidden') && Date.now() - lastPressSyncAt >= AUTO_SYNC_MS) {
          window.manualPressSync();
        }
        if (lastWantedSyncAt && Date.now() - lastWantedSyncAt >= AUTO_SYNC_MS) {
          fetchLiveWantedExtras();
        }
      }
    });
    window.addEventListener('pageshow', ensureFlashPlaying);
    window.addEventListener('focus', ensureFlashPlaying);

    const urlParams = new URLSearchParams(window.location.search);
    const sharedStoryParam = urlParams.get('story');
    if (sharedStoryParam) {
      const decoded = decodeStoryPayload(sharedStoryParam);
      if (decoded && decoded.t) {
        window.openNewsReader({
          scope: decoded.c || 'NEWS', source: decoded.s || 'T&C News Hub',
          title: decoded.t, summary: decoded.d || '',
          time: decoded.p || 'Shared via T&C News Hub',
          link: decoded.u || 'https://tastyandcomfort.github.io/news/', image: decoded.i || ''
        });
      }
    }
    const sharedBulletinId = urlParams.get('bulletin');
    if (sharedBulletinId) setTimeout(() => window.openBulletinById(sharedBulletinId), 400);
  });
})();
