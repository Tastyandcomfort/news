/* corporate/corporate.js — Self-Contained "C⭕RP⭕RATE MNC" 𝗖◉𝗥𝗣◉𝗥𝗔𝗧𝗘 𝗠𝗡𝗖 Tab (Local JSON + Live Search via /api/gov) */
(function () {
  const DATA_URLS = ['./corporate/corporate.json', './corporate.json'];
  const LIVE_SEARCH_API = 'https://news-lemon-two.vercel.app/api/gov?source=corporate_search';
  const RIGHT_OF_REPLY_EMAIL = 'muralimanohar.in@gmail.com';

  let allRecords = [];
  let liveSearchRecords = [];
  let liveSearchQuery = '';
  let liveSearchLoading = false;
  let liveSearchError = '';
  let liveDebounceTimer = null;
  let liveSearchSeq = 0;

  let loadedOnce = false;
  let activeStatusFilter = 'ALL';
  let activeModalCompany = null;
  let activeModalCategory = 'ALL';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resolvePdfUrl(raw) {
    if (!raw) return '';
    const v = String(raw).trim();
    if (/^https?:\/\//i.test(v)) return v;
    const cleaned = v.replace(/^\.?\//, '');
    if (cleaned.startsWith('corporate/')) return `./${cleaned}`;
    return `./corporate/${cleaned}`;
  }

  function statusMeta(status) {
    const s = String(status || '').toUpperCase();
    if (s === 'VERIFIED ORDER') {
      return { label: 'VERIFIED ORDER', isOfficial: true, badgeCls: 'bg-green-500/15 text-green-500 border-green-500/35' };
    }
    if (s === 'OFFICIAL FILING') {
      return { label: 'OFFICIAL FILING', isOfficial: true, badgeCls: 'bg-blue-500/15 text-blue-500 border-blue-500/35' };
    }
    if (s === 'REPORTED ALLEGATION') {
      return { label: 'REPORTED ALLEGATION', isOfficial: false, badgeCls: 'bg-amber-500/15 text-amber-500 border-amber-500/35' };
    }
    return { label: s || 'UNVERIFIED ALLEGATION', isOfficial: false, badgeCls: 'bg-slate-500/15 text-slate-400 border-slate-500/35' };
  }

  function injectCorporateUI() {
    const wantedBtn = document.getElementById('tab-btn-wanted');
    if (wantedBtn && !document.getElementById('tab-btn-corporate')) {
      wantedBtn.insertAdjacentHTML('afterend', `
        <button id="tab-btn-corporate" onclick="switchMainTab('corporate')" class="tab-btn sm:flex-1 px-3 sm:px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-center inline-flex items-center justify-center gap-1" style="color: var(--text-sub);">
          <i class="fa-solid fa-building-shield text-amber-500 text-[11px]"></i><span>𝗖◉𝗥𝗣◉𝗥𝗔𝗧𝗘 𝗠𝗡𝗖</span>
        </button>
      `);
    }

    const wantedSection = document.getElementById('view-wanted');
    if (wantedSection && !document.getElementById('view-corporate')) {
      wantedSection.insertAdjacentHTML('afterend', `
        <section id="view-corporate" class="hidden flex-col gap-6">
          <div class="apple-card p-4 sm:p-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 mb-4" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-sm font-bold shadow-sm border border-amber-500/20">
                  <i class="fa-solid fa-building-shield"></i>
                </div>
                <div>
                  <h2 class="text-base font-extrabold" style="color: var(--text-main);">𝗖◉𝗥𝗣◉𝗥𝗔𝗧𝗘 𝗠𝗡𝗖 Accountability Archive</h2>
                  <p class="text-[10.5px]" style="color: var(--text-sub);">Regulatory orders (SEBI &amp; SEC), labour filings, reported cases &amp; pre-filing employee records</p>
                </div>
              </div>
              <div class="flex items-center gap-2 self-start sm:self-auto">
                <span id="corp-count-badge" class="text-xs bg-amber-500/10 text-amber-500 border border-amber-500/30 px-3 py-1 rounded-full font-bold">Loading...</span>
                <button type="button" onclick="refreshCorporateTab()" class="px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1.5" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);" title="Reload corporate.json">
                  <i id="corp-refresh-icon" class="fa-solid fa-arrows-rotate text-blue-500 text-[10px]"></i> <span>Sync</span>
                </button>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl border border-amber-500/25 bg-amber-500/5 mb-4 space-y-1.5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 text-xs font-extrabold text-amber-500">
                  <i class="fa-solid fa-scale-balanced"></i>
                  <span>Verification &amp; Right-of-Reply Notice</span>
                </div>
                <a href="https://github.com/Tastyandcomfort/news/issues/new?template=new-case.yml" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold shadow-sm flex items-center gap-1">
                  <i class="fa-solid fa-plus text-[9px]"></i> Submit Tip / Record
                </a>
              </div>
              <p class="text-[11px] leading-relaxed" style="color: var(--text-main);">
                Records labeled <b>VERIFIED ORDER</b> or <b>OFFICIAL FILING</b> link directly to public regulatory/tribunal sources (SEBI, U.S. SEC, or courts). Records labeled <b>REPORTED ALLEGATION</b> or <b>UNVERIFIED ALLEGATION</b> are news reports or pre-filing employee submissions not adjudicated by a court.
              </p>
            </div>

            <!-- Search Bar + Live Search Button + Suggestions -->
            <div class="space-y-2 mb-3">
              <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
                <i class="fa-solid fa-magnifying-glass text-xs" style="color: var(--text-sub);"></i>
                <input type="text" id="corp-search-input" oninput="onCorporateSearchInput()" onkeydown="if(event.key==='Enter'){event.preventDefault();triggerCorporateLiveSearch(true);}" placeholder="Search any MNC (e.g. Tech Mahindra, Infosys, TCS) or category..." class="bg-transparent text-xs focus:outline-none w-full py-1" style="color: var(--text-main);">
                <button type="button" id="corp-clear-search" onclick="clearCorporateSearch()" class="hidden text-[10px] font-bold px-2 py-1 rounded bg-black/10 dark:bg-white/10" style="color: var(--text-sub);">Clear</button>
                <button type="button" onclick="triggerCorporateLiveSearch(true)" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold whitespace-nowrap flex items-center gap-1">
                  <i class="fa-solid fa-bolt text-[9px]"></i> Search Live
                </button>
              </div>
              <div id="corp-suggestions-bar" class="flex items-center gap-1.5 overflow-x-auto desktop-scrollbar pb-1" style="-webkit-overflow-scrolling: touch;"></div>
            </div>

            <div id="corp-status-pills" class="flex items-center gap-2 overflow-x-auto desktop-scrollbar pb-2 mb-4" style="-webkit-overflow-scrolling: touch;">
              <button type="button" onclick="setCorporateStatusFilter('ALL', this)" class="choice-pill selected">All Records</button>
              <button type="button" onclick="setCorporateStatusFilter('VERIFIED ORDER', this)" class="choice-pill">VERIFIED ORDER</button>
              <button type="button" onclick="setCorporateStatusFilter('OFFICIAL FILING', this)" class="choice-pill">OFFICIAL FILING</button>
              <button type="button" onclick="setCorporateStatusFilter('REPORTED ALLEGATION', this)" class="choice-pill">REPORTED ALLEGATION</button>
              <button type="button" onclick="setCorporateStatusFilter('UNVERIFIED ALLEGATION', this)" class="choice-pill">UNVERIFIED ALLEGATION</button>
            </div>

            <div class="flex items-center justify-between mb-3 pb-2 border-b" style="border-color: var(--border-color);">
              <h3 class="text-xs font-extrabold uppercase tracking-wider" style="color: var(--text-main);">Latest Companies (Grouped by Company)</h3>
              <span id="corp-groups-summary" class="text-[10.5px]" style="color: var(--text-sub);">Syncing...</span>
            </div>

            <div id="corp-live-search-banner" class="hidden mb-3 p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 flex-wrap" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-sub);"></div>

            <div id="corp-companies-container" class="space-y-3 max-h-[680px] overflow-y-auto pr-1">
              <div class="text-center py-10 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading corporate records...</div>
            </div>
          </div>
        </section>
      `);
    }

    if (!document.getElementById('corp-dossier-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="corp-dossier-modal" class="hidden fixed inset-0 z-[128] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md transition-all overflow-y-auto" onclick="if(event.target===this) closeCorporateDossier()">
          <div class="apple-card max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative border border-amber-500/30 my-auto">
            <div class="flex items-start justify-between gap-3 pb-3 border-b mb-3" style="border-color: var(--border-color);">
              <div class="min-w-0">
                <h3 id="corp-modal-company" class="text-base font-extrabold truncate" style="color: var(--text-main);">Company Dossier</h3>
                <p id="corp-modal-meta" class="text-[11px] mt-0.5" style="color: var(--text-sub);">Summary</p>
              </div>
              <button type="button" onclick="closeCorporateDossier()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div id="corp-modal-cat-pills" class="flex items-center gap-1.5 flex-wrap pb-3 mb-3 border-b" style="border-color: var(--border-color);"></div>
            <div id="corp-modal-cases-body" class="space-y-3 max-h-[64vh] overflow-y-auto pr-1"></div>
          </div>
        </div>
      `);
    }
  }

  async function loadCorporateData(force = false) {
    if (loadedOnce && !force && allRecords.length > 0) {
      renderCorporateDirectory();
      return;
    }

    const container = document.getElementById('corp-companies-container');
    const icon = document.getElementById('corp-refresh-icon');
    const summaryEl = document.getElementById('corp-groups-summary');
    if (icon) icon.classList.add('fa-spin');
    if (container && !allRecords.length) {
      container.innerHTML = '<div class="text-center py-10 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Fetching corporate.json...</div>';
    }

    let loaded = null;
    let lastErr = '';
    for (const url of DATA_URLS) {
      try {
        const res = await fetch(`${url}?_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) { lastErr = `HTTP ${res.status}`; continue; }
        const data = await res.json();
        if (Array.isArray(data)) { loaded = data; break; }
        if (Array.isArray(data?.items)) { loaded = data.items; break; }
      } catch (err) {
        lastErr = err.message || 'Fetch error';
      }
    }

    if (icon) icon.classList.remove('fa-spin');

    if (!loaded) {
      allRecords = [];
      if (summaryEl) summaryEl.textContent = 'Unavailable';
      if (container) {
        container.innerHTML = `
          <div class="p-6 rounded-2xl text-center space-y-2 border border-red-500/30" style="background-color: var(--bg-sub);">
            <i class="fa-solid fa-triangle-exclamation text-2xl text-red-500"></i>
            <h4 class="text-xs font-extrabold" style="color: var(--text-main);">Could not load corporate.json</h4>
            <p class="text-[11px]" style="color: var(--text-sub);">${esc(lastErr || 'File not found or invalid JSON.')}</p>
            <button type="button" onclick="refreshCorporateTab()" class="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">Retry</button>
          </div>
        `;
      }
      return;
    }

    allRecords = loaded;
    loadedOnce = true;
    renderSuggestions();
    renderCorporateDirectory();
  }

  function renderSuggestions() {
    const bar = document.getElementById('corp-suggestions-bar');
    if (!bar) return;

    const topCompanies = [];
    const seen = new Set();
    allRecords.forEach(r => {
      const c = (r.company_name || '').trim();
      if (c && !/sample/i.test(c) && !seen.has(c.toLowerCase()) && topCompanies.length < 3) {
        seen.add(c.toLowerCase());
        topCompanies.push(c);
      }
    });

    const defaults = ['Tech Mahindra', 'Infosys', 'TCS', 'Retaliation', 'Forced Resignation', 'Whistleblower', 'SEBI'];
    const suggestions = [...new Set([...topCompanies, ...defaults])].slice(0, 8);

    bar.innerHTML = `
      <span class="text-[10px] font-bold flex-shrink-0" style="color: var(--text-sub);">Try:</span>
      ${suggestions.map(s => `
        <button type="button" onclick="applyCorporateSuggestion('${esc(s)}')" class="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border whitespace-nowrap transition-all hover:border-blue-500" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">${esc(s)}</button>
      `).join('')}
    `;
  }

  window.applyCorporateSuggestion = function (term) {
    const inp = document.getElementById('corp-search-input');
    if (inp) {
      inp.value = term;
      renderCorporateDirectory();
      triggerCorporateLiveSearch(true);
    }
  };

  window.clearCorporateSearch = function () {
    const inp = document.getElementById('corp-search-input');
    if (inp) inp.value = '';
    liveSearchRecords = [];
    liveSearchQuery = '';
    liveSearchError = '';
    liveSearchLoading = false;
    if (liveDebounceTimer) clearTimeout(liveDebounceTimer);
    renderCorporateDirectory();
  };

  window.onCorporateSearchInput = function () {
    const q = (document.getElementById('corp-search-input')?.value || '').trim();
    if (!q || q.length < 2) {
      liveSearchRecords = [];
      liveSearchQuery = '';
      liveSearchError = '';
      liveSearchLoading = false;
    } else if (q.toLowerCase() !== liveSearchQuery.toLowerCase()) {
      if (liveDebounceTimer) clearTimeout(liveDebounceTimer);
      liveDebounceTimer = setTimeout(() => triggerCorporateLiveSearch(false), 650);
    }
    renderCorporateDirectory();
  };

  window.triggerCorporateLiveSearch = async function (force = false) {
    const q = (document.getElementById('corp-search-input')?.value || '').trim();
    if (q.length < 2) return;
    if (!force && q.toLowerCase() === liveSearchQuery.toLowerCase() && liveSearchRecords.length > 0) return;

    const seq = ++liveSearchSeq;
    liveSearchQuery = q;
    liveSearchLoading = true;
    liveSearchError = '';
    renderCorporateDirectory();

    try {
      const res = await fetch(`${LIVE_SEARCH_API}&q=${encodeURIComponent(q)}&_ts=${Date.now()}`, { cache: 'no-store' });
      if (seq !== liveSearchSeq) return;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      liveSearchRecords = Array.isArray(data?.items) ? data.items : [];
      liveSearchError = data?.ok ? '' : (data?.error || `No live regulatory/news records found for "${q}"`);
    } catch (err) {
      if (seq !== liveSearchSeq) return;
      liveSearchRecords = [];
      liveSearchError = `Live search unavailable (${err.message})`;
    } finally {
      if (seq === liveSearchSeq) {
        liveSearchLoading = false;
        renderCorporateDirectory();
      }
    }
  };

  window.refreshCorporateTab = function () {
    const q = (document.getElementById('corp-search-input')?.value || '').trim();
    loadCorporateData(true);
    if (q.length >= 2) triggerCorporateLiveSearch(true);
  };

  window.setCorporateStatusFilter = function (status, btnEl) {
    activeStatusFilter = status;
    document.querySelectorAll('#corp-status-pills .choice-pill').forEach(b => b.classList.remove('selected'));
    if (btnEl) btnEl.classList.add('selected');
    renderCorporateDirectory();
  };

  function getCombinedPool() {
    const q = (document.getElementById('corp-search-input')?.value || '').trim();
    if (!q || liveSearchRecords.length === 0) return allRecords;
    const seen = new Set(allRecords.map(r => String(r.source_url || '').trim().toLowerCase()).filter(Boolean));
    const extras = liveSearchRecords.filter(r => {
      const u = String(r.source_url || '').trim().toLowerCase();
      return !u || !seen.has(u);
    });
    return [...allRecords, ...extras];
  }

  function getFilteredRecords() {
    const q = (document.getElementById('corp-search-input')?.value || '').trim().toLowerCase();
    const clearBtn = document.getElementById('corp-clear-search');
    if (clearBtn) clearBtn.classList.toggle('hidden', !q);

    return getCombinedPool().filter(r => {
      const statusMatch = activeStatusFilter === 'ALL' || String(r.verification_status || '').toUpperCase() === activeStatusFilter;
      if (!statusMatch) return false;
      if (!q) return true;
      const haystack = [
        r.id, r.company_name, r.employee_name, r.category,
        r.verification_status, r.record_stage, r.unlawful_act,
        r.summary, r.source_name
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }

  function groupCompanies(records) {
    const groupsMap = new Map();
    for (const r of records) {
      const key = (r.company_name || 'Unspecified Entity').trim();
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          company_name: key,
          latestDate: r.case_date || '0000-00-00',
          records: [],
          categories: {},
          verifiedCount: 0,
          unverifiedCount: 0,
          hasLive: false
        });
      }
      const g = groupsMap.get(key);
      g.records.push(r);
      if (String(r.id || '').startsWith('LIVE-')) g.hasLive = true;
      if ((r.case_date || '') > g.latestDate) g.latestDate = r.case_date;
      const cat = (r.category || 'Other').trim();
      g.categories[cat] = (g.categories[cat] || 0) + 1;
      if (statusMeta(r.verification_status).isOfficial) g.verifiedCount++;
      else g.unverifiedCount++;
    }

    const groups = Array.from(groupsMap.values());
    groups.forEach(g => g.records.sort((a, b) => String(b.case_date || '').localeCompare(String(a.case_date || ''))));
    groups.sort((a, b) => String(b.latestDate || '').localeCompare(String(a.latestDate || '')));
    return groups;
  }

  window.renderCorporateDirectory = function () {
    const container = document.getElementById('corp-companies-container');
    const badge = document.getElementById('corp-count-badge');
    const summaryEl = document.getElementById('corp-groups-summary');
    const liveBanner = document.getElementById('corp-live-search-banner');
    if (!container) return;

    const rawQ = (document.getElementById('corp-search-input')?.value || '').trim();
    const filtered = getFilteredRecords();
    const groups = groupCompanies(filtered);

    if (badge) badge.textContent = `${filtered.length} Records`;
    if (summaryEl) summaryEl.textContent = `${groups.length} Companies • Sorted Latest First`;

    if (liveBanner) {
      if (!rawQ || rawQ.length < 2) {
        liveBanner.classList.add('hidden');
      } else if (liveSearchLoading) {
        liveBanner.classList.remove('hidden');
        liveBanner.innerHTML = `<span><i class="fa-solid fa-spinner fa-spin text-blue-500 mr-1.5"></i>Searching live SEBI, SEC &amp; News records for <b>"${esc(rawQ)}"</b>...</span>`;
      } else if (liveSearchRecords.length > 0) {
        liveBanner.classList.remove('hidden');
        liveBanner.innerHTML = `
          <span><i class="fa-solid fa-bolt text-green-500 mr-1.5"></i>Found <b>${liveSearchRecords.length} live external records</b> for <b>"${esc(rawQ)}"</b>.</span>
          <a href="https://indiankanoon.org/search/?formInput=${encodeURIComponent(rawQ)}" target="_blank" rel="noopener" class="text-blue-500 font-bold hover:underline">Also check Indian Kanoon ↗</a>
        `;
      } else if (liveSearchError) {
        liveBanner.classList.remove('hidden');
        liveBanner.innerHTML = `
          <span><i class="fa-solid fa-circle-info text-amber-500 mr-1.5"></i>${esc(liveSearchError)}</span>
          <div class="flex items-center gap-2">
            <a href="https://indiankanoon.org/search/?formInput=${encodeURIComponent(rawQ)}" target="_blank" rel="noopener" class="text-blue-500 font-bold hover:underline">Indian Kanoon ↗</a>
            <a href="https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=2&ssid=9&smid=0" target="_blank" rel="noopener" class="text-blue-500 font-bold hover:underline">SEBI Orders ↗</a>
          </div>
        `;
      } else {
        liveBanner.classList.add('hidden');
      }
    }

    if (groups.length === 0) {
      if (liveSearchLoading) {
        container.innerHTML = `<div class="p-6 text-center text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Searching live records for "${esc(rawQ)}"...</div>`;
        return;
      }
      container.innerHTML = `
        <div class="p-6 rounded-2xl text-center space-y-3 border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <i class="fa-solid fa-folder-open text-2xl text-amber-500"></i>
          <p class="text-xs font-bold" style="color: var(--text-main);">No matching corporate records found${rawQ ? ` for "${esc(rawQ)}"` : ''}.</p>
          ${rawQ ? `
            <div class="flex items-center justify-center gap-2 flex-wrap">
              <button type="button" onclick="triggerCorporateLiveSearch(true)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">Search Live Web &amp; Regulators</button>
              <a href="https://indiankanoon.org/search/?formInput=${encodeURIComponent(rawQ)}" target="_blank" rel="noopener" class="px-3.5 py-1.5 rounded-xl border text-xs font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Search Indian Kanoon ↗</a>
            </div>
          ` : `<p class="text-[11px]" style="color: var(--text-sub);">Try clearing the search box or switching status filter pills.</p>`}
        </div>
      `;
      return;
    }

    container.innerHTML = groups.map(g => {
      const catPills = Object.entries(g.categories)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, cnt]) => `<span class="px-2 py-0.5 rounded-md text-[10px] font-bold border" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">${esc(cat)} ${cnt}</span>`)
        .join('');

      return `
        <div onclick="openCorporateDossier('${esc(g.company_name)}')" class="p-4 rounded-2xl border cursor-pointer transition-all hover:border-amber-500/45 space-y-2.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h4 class="text-sm font-extrabold truncate" style="color: var(--text-main);">${esc(g.company_name)}</h4>
                ${g.hasLive ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-black bg-green-500/15 text-green-500 border border-green-500/30">LIVE</span>` : ''}
              </div>
              <p class="text-[10.5px] mt-0.5" style="color: var(--text-sub);">
                <i class="fa-regular fa-calendar mr-1 text-blue-500"></i>Latest Case: <b style="color: var(--text-main);">${esc(g.latestDate || 'N/A')}</b>
              </p>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap self-start sm:self-center">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-600 text-white">${g.records.length} ${g.records.length === 1 ? 'Record' : 'Records'}</span>
              ${g.verifiedCount > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/15 text-green-500 border border-green-500/30">${g.verifiedCount} Official/Verified</span>` : ''}
              ${g.unverifiedCount > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">${g.unverifiedCount} Allegation/Pre-Filing</span>` : ''}
            </div>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap">${catPills}</div>

          <div class="pt-2 border-t flex items-center justify-between text-[10.5px]" style="border-color: var(--border-color); color: var(--text-sub);">
            <span class="truncate pr-2">Latest: ${esc(g.records[0]?.unlawful_act || g.records[0]?.summary || '')}</span>
            <span class="text-blue-500 font-bold whitespace-nowrap">Open Dossier →</span>
          </div>
        </div>
      `;
    }).join('');
  };

  window.openCorporateDossier = function (companyName) {
    activeModalCompany = companyName;
    activeModalCategory = 'ALL';
    renderCorporateDossierModal();
    document.getElementById('corp-dossier-modal').classList.remove('hidden');
  };

  window.closeCorporateDossier = function () {
    document.getElementById('corp-dossier-modal').classList.add('hidden');
    activeModalCompany = null;
  };

  window.setModalCompanyCategory = function (cat) {
    activeModalCategory = cat;
    renderCorporateDossierModal();
  };

  window.toggleCorpPdfPreview = function (idx) {
    const el = document.getElementById(`corp-pdf-frame-${idx}`);
    if (el) el.classList.toggle('hidden');
  };

  function renderCorporateDossierModal() {
    if (!activeModalCompany) return;
    const companyRecords = getFilteredRecords()
      .filter(r => (r.company_name || 'Unspecified Entity').trim() === activeModalCompany)
      .sort((a, b) => String(b.case_date || '').localeCompare(String(a.case_date || '')));

    const catCounts = {};
    let verifiedCnt = 0, unverifiedCnt = 0;
    companyRecords.forEach(r => {
      const cat = (r.category || 'Other').trim();
      catCounts[cat] = (catCounts[cat] || 0) + 1;
      if (statusMeta(r.verification_status).isOfficial) verifiedCnt++;
      else unverifiedCnt++;
    });

    document.getElementById('corp-modal-company').textContent = activeModalCompany;
    document.getElementById('corp-modal-meta').textContent =
      `${companyRecords.length} total record(s) • ${verifiedCnt} Verified/Official • ${unverifiedCnt} Allegation/Pre-Filing`;

    const pillsBox = document.getElementById('corp-modal-cat-pills');
    pillsBox.innerHTML = [
      `<button type="button" onclick="setModalCompanyCategory('ALL')" class="choice-pill ${activeModalCategory === 'ALL' ? 'selected' : ''}" style="padding:4px 10px;font-size:10.5px;">All (${companyRecords.length})</button>`,
      ...Object.entries(catCounts).map(([cat, cnt]) =>
        `<button type="button" onclick="setModalCompanyCategory('${esc(cat)}')" class="choice-pill ${activeModalCategory === cat ? 'selected' : ''}" style="padding:4px 10px;font-size:10.5px;">${esc(cat)} (${cnt})</button>`
      )
    ].join('');

    const visibleCases = activeModalCategory === 'ALL'
      ? companyRecords
      : companyRecords.filter(r => (r.category || 'Other').trim() === activeModalCategory);

    const body = document.getElementById('corp-modal-cases-body');
    body.innerHTML = visibleCases.map((r, idx) => {
      const st = statusMeta(r.verification_status);
      const pdfLink = resolvePdfUrl(r.pdf_url);
      const isLocalPdf = pdfLink && !/^https?:\/\//i.test(pdfLink);
      const replySubject = encodeURIComponent(`Right of Reply / Correction: ${r.company_name} (${r.id})`);

      return `
        <div class="p-4 rounded-2xl border space-y-2.5 text-xs" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded text-[9.5px] font-black border uppercase ${st.badgeCls}">${esc(st.label)}</span>
              <span class="px-2 py-0.5 rounded text-[9.5px] font-bold border" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">${esc(r.record_stage || 'Record')}</span>
            </div>
            <span class="text-[10.5px] font-mono font-bold" style="color: var(--text-sub);">${esc(r.id || '')} • ${esc(r.case_date || '')}</span>
          </div>

          <div class="space-y-1">
            <p class="font-extrabold text-[13px]" style="color: var(--text-main);">${esc(r.unlawful_act || r.category)}</p>
            <p class="text-[11px]" style="color: var(--text-sub);">
              <b>Company:</b> ${esc(r.company_name)} &nbsp;•&nbsp; <b>Employee / Claimant:</b> ${esc(r.employee_name || 'Not Specified')} &nbsp;•&nbsp; <b>Category:</b> ${esc(r.category)}
            </p>
          </div>

          <p class="leading-relaxed text-[11.5px]" style="color: var(--text-main);">${esc(r.summary)}</p>

          <div class="p-2.5 rounded-xl border text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2" style="background-color: var(--bg-card); border-color: var(--border-color);">
            <span><b>Company Response:</b> ${esc(r.company_response || 'Pending / Right-of-reply open')}</span>
            <a href="mailto:${RIGHT_OF_REPLY_EMAIL}?subject=${replySubject}" class="text-blue-500 font-bold hover:underline whitespace-nowrap">Submit Response / Correction ↗</a>
          </div>

          <div class="pt-2 border-t flex items-center justify-between gap-2 flex-wrap" style="border-color: var(--border-color);">
            <a href="${esc(r.source_url || '#')}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-500 hover:bg-blue-600 hover:text-white border border-blue-500/30 font-bold text-[11px] transition-all flex items-center gap-1.5">
              <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Source: ${esc(r.source_name || 'View Source')}
            </a>
            ${pdfLink
              ? `<div class="flex items-center gap-2">
                   ${isLocalPdf ? `<button type="button" onclick="toggleCorpPdfPreview(${idx})" class="px-3 py-1.5 rounded-lg border font-bold text-[11px]" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);"><i class="fa-solid fa-eye text-[10px] mr-1"></i> Preview PDF</button>` : ''}
                   <a href="${esc(pdfLink)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] flex items-center gap-1.5"><i class="fa-solid fa-file-pdf text-[10px]"></i> Open PDF</a>
                 </div>`
              : `<span class="text-[10.5px] italic" style="color: var(--text-sub);">No PDF document attached</span>`
            }
          </div>

          ${(pdfLink && isLocalPdf)
            ? `<div id="corp-pdf-frame-${idx}" class="hidden pt-2"><iframe src="${esc(pdfLink)}" class="w-full h-72 rounded-xl border bg-white" style="border-color: var(--border-color);"></iframe></div>`
            : ''}
        </div>
      `;
    }).join('');
  }

  function initCorporateModule() {
    injectCorporateUI();

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab._corpWrapped) {
      const origSwitch = window.switchMainTab;
      const wrapped = function (tab) {
        const viewEl = document.getElementById('view-corporate');
        const btnEl = document.getElementById('tab-btn-corporate');

        if (tab === 'corporate') {
          origSwitch('news');
          const newsView = document.getElementById('view-news');
          const newsBtn = document.getElementById('tab-btn-news');
          if (newsView) newsView.classList.add('hidden');
          if (newsBtn) {
            newsBtn.classList.remove('active-tab', 'active-tab-red');
            newsBtn.style.backgroundColor = 'transparent';
            newsBtn.style.color = 'var(--text-sub)';
            newsBtn.style.boxShadow = 'none';
          }
          if (viewEl) {
            viewEl.classList.remove('hidden');
            viewEl.classList.add('flex');
          }
          if (btnEl) {
            btnEl.classList.add('active-tab-red');
            btnEl.style.backgroundColor = '#dc2626';
            btnEl.style.color = '#ffffff';
            btnEl.style.boxShadow = '0 2px 10px rgba(220, 38, 38, 0.35)';
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
          loadCorporateData();
          return;
        }

        if (viewEl) {
          viewEl.classList.add('hidden');
          viewEl.classList.remove('flex');
        }
        if (btnEl) {
          btnEl.classList.remove('active-tab', 'active-tab-red');
          btnEl.style.backgroundColor = 'transparent';
          btnEl.style.color = 'var(--text-sub)';
          btnEl.style.boxShadow = 'none';
        }
        origSwitch(tab);
      };
      wrapped._corpWrapped = true;
      window.switchMainTab = wrapped;
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeCorporateDossier();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCorporateModule);
  } else {
    initCorporateModule();
  }
})();
