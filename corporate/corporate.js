/* corporate/corporate.js — Plain-English Employment Records Lookup + Free File-Upload Tip Form */
(function () {
  const DATA_URLS = ['./corporate/corporate.json', './corporate.json'];
  const LIVE_SEARCH_API = 'https://news-lemon-two.vercel.app/api/gov?source=corporate_search';
  const CONTACT_EMAIL = 'muralimanohar.in@gmail.com';
  const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/${CONTACT_EMAIL}`;

  let curatedRecords = [];
  let liveRecords = [];
  let liveMeta = { query: '', ukTotal: 0, usCount: 0, error: '' };
  let isLoading = false;
  let loadedInitial = false;
  let searchSeq = 0;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectCorporateUI() {
    const wantedBtn = document.getElementById('tab-btn-wanted');
    if (wantedBtn && !document.getElementById('tab-btn-corporate')) {
      wantedBtn.insertAdjacentHTML('afterend', `
        <button id="tab-btn-corporate" onclick="switchMainTab('corporate')" class="tab-btn sm:flex-1 px-3 sm:px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-center inline-flex items-center justify-center gap-1" style="color: var(--text-sub);">
  <i class="fa-solid fa-building-shield text-amber-500 text-[11px]"></i>
  <span class="inline-flex items-center tracking-wider font-bold">
    C<span class="inline-flex items-center justify-center w-[0.75em] h-[0.75em] mx-[1px] rounded-full border-[1.5px] border-current"><span class="w-[0.28em] h-[0.28em] rounded-full bg-current"></span></span>RP<span class="inline-flex items-center justify-center w-[0.75em] h-[0.75em] mx-[1px] rounded-full border-[1.5px] border-current"><span class="w-[0.28em] h-[0.28em] rounded-full bg-current"></span></span>RATE
  </span>
</button>

      `);
    }

    const wantedSection = document.getElementById('view-wanted');
    if (wantedSection && !document.getElementById('view-corporate')) {
      wantedSection.insertAdjacentHTML('afterend', `
        <section id="view-corporate" class="hidden flex-col gap-5">
          <div class="apple-card p-4 sm:p-5">
            <!-- Header -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 mb-4" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-sm font-bold border border-amber-500/20">
                  <i class="fa-solid fa-briefcase"></i>
                </div>
                <div>
                  <h2 class="text-base font-extrabold" style="color: var(--text-main);">𝗖◎𝗥𝗣◎𝗥𝗔𝗧𝗘 𝗠𝗡𝗖 • Records</h2>
                  <p class="text-[11px]" style="color: var(--text-sub);">Search any company worldwide to check published government employment tribunal &amp; agency records</p>
                </div>
              </div>
              <button type="button" onclick="openCorporateTipModal()" class="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all">
                <i class="fa-solid fa-plus text-[10px]"></i> <span>Submit Tip / Record</span>
              </button>
            </div>

            <!-- Tip Sent Confirmation Banner -->
            <div id="corp-tip-sent-banner" class="hidden mb-4 p-3 rounded-2xl border border-green-500/35 bg-green-500/10 text-green-500 text-xs font-bold flex items-center justify-between gap-2">
              <span><i class="fa-solid fa-circle-check mr-1.5"></i>Your tip &amp; proof file were sent privately to T&amp;C Verification Team. It takes 24hrs to publish if genuine!</span>
              <button type="button" onclick="this.parentElement.classList.add('hidden')" class="text-xs px-2"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <!-- Search Bar -->
            <div class="space-y-2.5 mb-4">
              <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
                <i class="fa-solid fa-magnifying-glass text-xs" style="color: var(--text-sub);"></i>
                <input type="text" id="corp-search-input" onkeydown="if(event.key==='Enter'){event.preventDefault();runCorporateLookup();}" oninput="toggleCorpClearBtn()" placeholder="Type company name worldwide (e.g. Infosys, TCS, Amazon, Accenture, Tesco)..." class="bg-transparent text-xs focus:outline-none w-full py-1.5" style="color: var(--text-main);">
                <button type="button" id="corp-clear-search" onclick="clearCorporateLookup()" class="hidden text-[10.5px] font-bold px-2 py-1 rounded-lg" style="background-color: var(--bg-card); color: var(--text-sub);">Clear</button>
                <button type="button" onclick="runCorporateLookup()" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap flex items-center gap-1.5 shadow-sm">
                  <i class="fa-solid fa-search text-[10px]"></i> Check
                </button>
              </div>
              <div class="flex items-center gap-1.5 overflow-x-auto desktop-scrollbar pb-1" style="-webkit-overflow-scrolling: touch;">
                <span class="text-[10.5px] font-bold flex-shrink-0" style="color: var(--text-sub);">Try:</span>
                ${['Infosys', 'TCS', 'Wipro', 'Accenture', 'Amazon', 'Google', 'Tesco', 'HSBC'].map(c => `
                  <button type="button" onclick="quickSearchCompany('${c}')" class="px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap hover:border-blue-500 transition-all" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">${c}</button>
                `).join('')}
              </div>
            </div>

            <!-- Live Count & Summary Strip -->
            <div id="corp-summary-box" class="hidden mb-4 p-3.5 rounded-2xl border space-y-2" style="background-color: var(--bg-sub); border-color: var(--border-color);"></div>

            <!-- Official Registry Quick Links (India / US / UK) -->
            <div id="corp-portals-box" class="mb-4 p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
              <span class="text-[11px] font-bold" style="color: var(--text-main);"><i class="fa-solid fa-landmark text-blue-500 mr-1.5"></i>Public data is currently unavailable for Indian companies, please visit official portals:</span>
              <div id="corp-portal-links" class="flex items-center gap-1.5 flex-wrap text-[11px]"></div>
            </div>

            <!-- Results List -->
            <div id="corp-results-list" class="space-y-3 max-h-[640px] overflow-y-auto pr-1">
              <div class="text-center py-10 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading latest official employment tribunal decisions...</div>
            </div>

            <!-- Legal Safety & Right-of-Reply Notice -->
            <div class="mt-4 pt-3 border-t text-[10.5px] leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2" style="border-color: var(--border-color); color: var(--text-sub);">
              <span><b>Legal Notice:</b> Records come directly from public government tribunal &amp; agency registries (e.g., GOV.UK, U.S. EEOC) and verified public orders. Published decisions include cases won, settled, or dismissed and do not imply fault.</span>
              <a href="mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Corporate Record Correction / Removal Request')}" class="text-blue-500 font-bold hover:underline whitespace-nowrap">Request Correction ↗</a>
            </div>
          </div>
        </section>
      `);
    }

    // Record Detail Modal
    if (!document.getElementById('corp-detail-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="corp-detail-modal" class="hidden fixed inset-0 z-[128] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeCorpDetailModal()">
          <div class="apple-card max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-blue-500/25 my-auto">
            <div class="flex items-start justify-between gap-3 pb-3 border-b mb-3" style="border-color: var(--border-color);">
              <div>
                <span id="corp-det-badge" class="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-500/15 text-blue-500 border border-blue-500/30">OFFICIAL RECORD</span>
                <h3 id="corp-det-title" class="text-sm sm:text-base font-extrabold mt-2 leading-snug" style="color: var(--text-main);">Case Title</h3>
                <p id="corp-det-meta" class="text-[11px] mt-1" style="color: var(--text-sub);">Source &amp; Date</p>
              </div>
              <button type="button" onclick="closeCorpDetailModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div id="corp-det-summary" class="p-3.5 rounded-2xl border text-xs leading-relaxed mb-4" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);"></div>
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <a id="corp-det-reply" href="#" class="text-[11px] font-bold text-blue-500 hover:underline">Company Response / Correction ↗</a>
              <a id="corp-det-source" href="#" target="_blank" rel="noopener" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5">
                <span>Read Official Decision</span> <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
              </a>
            </div>
          </div>
        </div>
      `);
    }

    // Submit Tip / Record Modal (Native File Upload + Mandatory Full Name -> FormSubmit Free Email)
    if (!document.getElementById('corp-tip-modal')) {
      const returnUrl = `${window.location.origin}${window.location.pathname}?tip=submitted`;
      document.body.insertAdjacentHTML('beforeend', `
        <div id="corp-tip-modal" class="hidden fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeCorporateTipModal()">
          <div class="apple-card max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-blue-500/30 my-auto">
            <div class="flex items-center justify-between pb-3 border-b mb-4" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-sm font-bold"><i class="fa-solid fa-file-arrow-up"></i></div>
                <div>
                  <h3 class="text-sm font-extrabold" style="color: var(--text-main);">Submit Employment Record / Tip</h3>
                  <p class="text-[10.5px]" style="color: var(--text-sub);">Upload proof document directly (Sent privately to T&amp;C Verification Team)</p>
                </div>
              </div>
              <button type="button" onclick="closeCorporateTipModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <form id="corp-tip-form" action="${FORMSUBMIT_ENDPOINT}" method="POST" enctype="multipart/form-data" onsubmit="return prepareCorporateTipSubmit(event)" class="space-y-3 text-xs">
              <input type="hidden" name="_subject" id="tip-hidden-subject" value="[T&C Corporate Tip] New Submission">
              <input type="hidden" name="_template" value="table">
              <input type="hidden" name="_captcha" value="false">
              <input type="hidden" name="_next" value="${esc(returnUrl)}">
              <input type="hidden" name="Ready_To_Paste_JSON" id="tip-hidden-json" value="">

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block font-bold mb-1" style="color: var(--text-main);">Your Full Name <span class="text-red-500">*</span></label>
                  <input type="text" id="tip-name" name="Submitted_By_Name" required minlength="2" placeholder="Full legal name (no anonymous)" class="w-full px-3 py-2 rounded-xl border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                </div>
                <div>
                  <label class="block font-bold mb-1" style="color: var(--text-main);">Your Email <span class="text-red-500">*</span></label>
                  <input type="email" id="tip-email" name="email" required placeholder="you@example.com" class="w-full px-3 py-2 rounded-xl border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block font-bold mb-1" style="color: var(--text-main);">Company / MNC Name <span class="text-red-500">*</span></label>
                  <input type="text" id="tip-company" name="Company_Name" required minlength="2" placeholder="e.g. Infosys Ltd" class="w-full px-3 py-2 rounded-xl border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                </div>
                <div>
                  <label class="block font-bold mb-1" style="color: var(--text-main);">Country / Jurisdiction <span class="text-red-500">*</span></label>
                  <input type="text" id="tip-country" name="Jurisdiction" required value="India" placeholder="e.g. India, UK, USA" class="w-full px-3 py-2 rounded-xl border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                </div>
              </div>

              <div>
                <label class="block font-bold mb-1" style="color: var(--text-main);">Issue Category <span class="text-red-500">*</span></label>
                <select id="tip-category" name="Issue_Category" required class="w-full px-3 py-2 rounded-xl border focus:outline-none cursor-pointer" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                  <option value="Wrongful Termination">Wrongful Termination</option>
                  <option value="Forced Resignation">Forced Resignation</option>
                  <option value="Unpaid Salary / PF / Gratuity">Unpaid Salary / PF / Gratuity</option>
                  <option value="Workplace Harassment / Discrimination">Harassment / Discrimination</option>
                  <option value="Whistleblower Retaliation">Whistleblower Retaliation</option>
                  <option value="Other Employment Dispute">Other Employment Dispute</option>
                </select>
              </div>

              <div>
                <label class="block font-bold mb-1" style="color: var(--text-main);">Upload Official Proof File <span class="text-red-500">*</span> <span class="font-normal text-[10px]" style="color: var(--text-sub);">(PDF, Image, DOC — Max 10 MB)</span></label>
                <input type="file" id="tip-file" name="attachment" required accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" class="w-full px-3 py-2 rounded-xl border text-[11px] file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-bold cursor-pointer" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
              </div>

              <div>
                <label class="block font-bold mb-1" style="color: var(--text-main);">Official Link (Optional)</label>
                <input type="url" id="tip-proof-url" name="Optional_Reference_Link" placeholder="https://... (optional court/news link)" class="w-full px-3 py-2 rounded-xl border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
              </div>

              <div>
                <label class="block font-bold mb-1" style="color: var(--text-main);">Incident Date &amp; Summary <span class="text-red-500">*</span></label>
                <textarea id="tip-summary" name="Details" required minlength="20" rows="3" placeholder="Briefly describe what happened, date, and court/labour authority details..." class="w-full px-3 py-2 rounded-xl border focus:outline-none resize-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);"></textarea>
              </div>

              <label class="flex items-start gap-2 cursor-pointer text-[11px]" style="color: var(--text-sub);">
                <input type="checkbox" id="tip-declare" required class="mt-0.5 accent-blue-600">
                <span>I confirm my name and uploaded proof are genuine and accurate. I understand submissions are reviewed privately via email and never published without verification.</span>
              </label>

              <div id="tip-status-msg" class="hidden p-2.5 rounded-xl text-[11px] font-semibold"></div>

              <div class="flex items-center justify-end gap-2 pt-2">
                <button type="button" onclick="closeCorporateTipModal()" class="px-3.5 py-2 rounded-xl border font-bold" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">Cancel</button>
                <button type="submit" id="tip-submit-btn" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-md flex items-center gap-1.5">
                  <i class="fa-solid fa-paper-plane text-[10px]"></i> <span>Send for Verification</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      `);
    }
  }

  function updatePortalLinks(query) {
    const box = document.getElementById('corp-portal-links');
    if (!box) return;
    const qEnc = encodeURIComponent(query || 'employment');
    const links = [
      { label: 'India SAMADHAN', url: 'https://samadhan.labour.gov.in/' },
      { label: 'Indian Kanoon', url: `https://indiankanoon.org/search/?formInput=${encodeURIComponent((query ? query + ' ' : '') + 'labour employment')}` },
      { label: 'India NCLT', url: 'https://nclt.gov.in/' },
      { label: 'US DOL Wage/Hour', url: 'https://webapps.dol.gov/wow/' },
      { label: 'UK Tribunals', url: `https://www.gov.uk/employment-tribunal-decisions?keywords=${qEnc}` }
    ];
    box.innerHTML = links.map(l => `
      <a href="${l.url}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg border font-bold text-blue-500 hover:bg-blue-600 hover:text-white transition-all whitespace-nowrap" style="background-color: var(--bg-card); border-color: var(--border-color);">${esc(l.label)} ↗</a>
    `).join('');
  }

  async function loadCuratedJson() {
    for (const url of DATA_URLS) {
      try {
        const res = await fetch(`${url}?_ts=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) continue;
        const data = await res.json();
        const arr = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
        curatedRecords = arr.filter(r => r && !/sample/i.test(r.company_name || ''));
        return;
      } catch {}
    }
  }

  window.toggleCorpClearBtn = function () {
    const q = (document.getElementById('corp-search-input')?.value || '').trim();
    const btn = document.getElementById('corp-clear-search');
    if (btn) btn.classList.toggle('hidden', !q);
  };

  window.quickSearchCompany = function (name) {
    const inp = document.getElementById('corp-search-input');
    if (inp) inp.value = name;
    window.toggleCorpClearBtn();
    window.runCorporateLookup();
  };

  window.clearCorporateLookup = function () {
    const inp = document.getElementById('corp-search-input');
    if (inp) inp.value = '';
    window.toggleCorpClearBtn();
    window.runCorporateLookup();
  };

  window.runCorporateLookup = async function () {
    const q = (document.getElementById('corp-search-input')?.value || '').trim();
    const seq = ++searchSeq;
    isLoading = true;
    updatePortalLinks(q);
    renderCorporateResults();

    try {
      const res = await fetch(`${LIVE_SEARCH_API}&q=${encodeURIComponent(q)}&_ts=${Date.now()}`, { cache: 'no-store' });
      if (seq !== searchSeq) return;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      liveRecords = Array.isArray(data?.items) ? data.items : [];
      liveMeta = {
        query: q,
        ukTotal: Number(data?.ukTotal || 0),
        usCount: Number(data?.usCount || 0),
        error: data?.error || ''
      };
    } catch (err) {
      if (seq !== searchSeq) return;
      liveRecords = [];
      liveMeta = { query: q, ukTotal: 0, usCount: 0, error: `Live lookup unreachable (${err.message})` };
    } finally {
      if (seq === searchSeq) {
        isLoading = false;
        renderCorporateResults();
      }
    }
  };

  function getMergedDisplayRecords() {
    const q = (liveMeta.query || '').toLowerCase();
    const matchingCurated = curatedRecords.filter(r => {
      if (!q) return true;
      return `${r.company_name || ''} ${r.title || ''} ${r.summary || ''}`.toLowerCase().includes(q);
    }).map(r => ({
      id: r.id,
      company_name: r.company_name,
      case_date: r.case_date || '',
      jurisdiction: r.jurisdiction || 'India / Verified',
      status: r.status || 'Verified Record',
      title: r.title || r.unlawful_act || r.category || 'Verified Employment Record',
      summary: r.summary || '',
      source_name: r.source_name || 'Verified Official Source',
      source_url: r.source_url || '#'
    }));

    const seen = new Set(matchingCurated.map(x => x.source_url));
    const extras = liveRecords.filter(x => !seen.has(x.source_url));
    return [...matchingCurated, ...extras].sort((a, b) => String(b.case_date || '').localeCompare(String(a.case_date || '')));
  }

  function renderCorporateResults() {
    const listEl = document.getElementById('corp-results-list');
    const summaryBox = document.getElementById('corp-summary-box');
    if (!listEl) return;

    if (isLoading) {
      if (summaryBox) summaryBox.classList.add('hidden');
      listEl.innerHTML = `<div class="text-center py-10 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2 text-blue-500"></i>Checking official public registries${liveMeta.query ? ` for <b>"${esc(liveMeta.query)}"</b>` : ''}...</div>`;
      return;
    }

    const list = getMergedDisplayRecords();
    const q = (document.getElementById('corp-search-input')?.value || '').trim();

    if (summaryBox) {
      summaryBox.classList.remove('hidden');
      if (q) {
        summaryBox.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-extrabold" style="color: var(--text-main);">
              Results for <span class="text-blue-500">"${esc(q)}"</span>
            </div>
            <div class="flex items-center gap-2 flex-wrap text-[11px] font-bold">
              <span class="px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/30">UK Tribunals: ${liveMeta.ukTotal.toLocaleString()}</span>
              ${liveMeta.usCount > 0 ? `<span class="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">US EEOC: ${liveMeta.usCount}</span>` : ''}
            </div>
          </div>
          <p class="text-[10.5px]" style="color: var(--text-sub);">Showing the newest published official decisions matching this name. For Indian domestic courts/labour offices, use the <b>Indian Kanoon</b> or <b>India SAMADHAN</b> buttons below.</p>
        `;
      } else {
        summaryBox.innerHTML = `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-xs font-extrabold" style="color: var(--text-main);">Latest Published Employment Tribunal Decisions</span>
            <span class="text-[10.5px] font-bold text-blue-500">Live Official Feed • Type any company above</span>
          </div>
        `;
      }
    }

    if (list.length === 0) {
      listEl.innerHTML = `
        <div class="p-6 rounded-2xl text-center space-y-2 border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <i class="fa-solid fa-circle-info text-2xl text-blue-500"></i>
          <p class="text-xs font-bold" style="color: var(--text-main);">${esc(liveMeta.error || 'No official records found in UK/US live registries for this search.')}</p>
          <p class="text-[11px]" style="color: var(--text-sub);">Use the <b>Indian Kanoon</b> or <b>India SAMADHAN</b> links above to check domestic Indian cases directly.</p>
        </div>
      `;
      return;
    }

    window._corpRenderedList = list;
    listEl.innerHTML = list.map((item, idx) => `
      <div class="p-4 rounded-2xl border transition-all hover:border-blue-500/40 space-y-2" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded text-[9.5px] font-black uppercase bg-blue-500/15 text-blue-500 border border-blue-500/30">${esc(item.status)}</span>
            <span class="text-[10.5px] font-bold" style="color: var(--text-sub);">${esc(item.jurisdiction)}</span>
          </div>
          <span class="text-[10.5px] font-mono font-bold" style="color: var(--text-sub);">${esc(item.case_date || 'Recent')}</span>
        </div>

        <h4 onclick="openCorpDetailModal(${idx})" class="text-xs sm:text-sm font-extrabold leading-snug cursor-pointer hover:text-blue-500 transition-colors" style="color: var(--text-main);">${esc(item.title)}</h4>
        <p class="text-[11.5px] line-clamp-2 leading-relaxed" style="color: var(--text-sub);">${esc(item.summary)}</p>

        <div class="pt-2 border-t flex items-center justify-between gap-2 flex-wrap" style="border-color: var(--border-color);">
          <button type="button" onclick="openCorpDetailModal(${idx})" class="text-[11px] font-bold text-blue-500 hover:underline">View Details</button>
          <a href="${esc(item.source_url)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-500 hover:bg-blue-600 hover:text-white border border-blue-500/30 text-[11px] font-bold transition-all flex items-center gap-1.5">
            <i class="fa-solid fa-circle-check text-[10px]"></i> ${esc(item.source_name)} ↗
          </a>
        </div>
      </div>
    `).join('');
  }

  window.openCorpDetailModal = function (idx) {
    const item = (window._corpRenderedList || [])[idx];
    if (!item) return;
    document.getElementById('corp-det-badge').textContent = `${item.status} • ${item.jurisdiction}`;
    document.getElementById('corp-det-title').textContent = item.title;
    document.getElementById('corp-det-meta').textContent = `${item.source_name} • Date: ${item.case_date || 'Recent'}`;
    document.getElementById('corp-det-summary').textContent = item.summary;
    document.getElementById('corp-det-source').href = item.source_url;
    document.getElementById('corp-det-reply').href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Correction / Response: ${item.title}`)}`;
    document.getElementById('corp-detail-modal').classList.remove('hidden');
  };

  window.closeCorpDetailModal = function () {
    document.getElementById('corp-detail-modal').classList.add('hidden');
  };

  window.openCorporateTipModal = function () {
    const msg = document.getElementById('tip-status-msg');
    if (msg) msg.classList.add('hidden');
    document.getElementById('corp-tip-modal').classList.remove('hidden');
  };

  window.closeCorporateTipModal = function () {
    document.getElementById('corp-tip-modal').classList.add('hidden');
  };

  window.prepareCorporateTipSubmit = function (e) {
    const company = document.getElementById('tip-company').value.trim();
    const country = document.getElementById('tip-country').value.trim();
    const category = document.getElementById('tip-category').value;
    const summary = document.getElementById('tip-summary').value.trim();
    const refUrl = document.getElementById('tip-proof-url').value.trim();
    const fileInput = document.getElementById('tip-file');
    const msgEl = document.getElementById('tip-status-msg');
    const btn = document.getElementById('tip-submit-btn');

    const file = fileInput?.files?.[0];
    if (!file) {
      e.preventDefault();
      msgEl.textContent = 'Please attach a proof file (PDF, image, or document).';
      msgEl.className = 'p-2.5 rounded-xl text-[11px] font-semibold bg-red-500/15 text-red-500 border border-red-500/30';
      msgEl.classList.remove('hidden');
      return false;
    }

    if (file.size > 10 * 1024 * 1024) {
      e.preventDefault();
      msgEl.textContent = 'File size must be 10 MB or smaller.';
      msgEl.className = 'p-2.5 rounded-xl text-[11px] font-semibold bg-red-500/15 text-red-500 border border-red-500/30';
      msgEl.classList.remove('hidden');
      return false;
    }

    // Generate ready-to-paste JSON snippet inside the email for 1-click addition to corporate.json
    const today = new Date().toISOString().slice(0, 10);
    const idSlug = `TC-${today.slice(0, 4)}-${Math.floor(100 + Math.random() * 900)}`;
    const jsonSnippet = JSON.stringify({
      id: idSlug,
      company_name: company,
      case_date: today,
      jurisdiction: country || 'India',
      status: 'Verified Record',
      title: `${company} — ${category}`,
      summary,
      source_name: 'Verified Official / Court Record',
      source_url: refUrl || `./corporate/docs/${file.name}`
    }, null, 2);

    document.getElementById('tip-hidden-subject').value = `[T&C Corporate Tip] ${company} (${country}) — ${category}`;
    document.getElementById('tip-hidden-json').value = jsonSnippet;

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[10px]"></i> <span>Uploading Proof &amp; Sending...</span>';
    return true; // Allow native multipart/form-data POST to FormSubmit
  };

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

          if (!loadedInitial) {
            loadedInitial = true;
            loadCuratedJson().then(() => window.runCorporateLookup());
          }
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

    // If redirected back from FormSubmit after uploading a proof file
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('tip') === 'submitted') {
      window.history.replaceState({}, '', window.location.pathname);
      setTimeout(() => {
        if (typeof window.switchMainTab === 'function') window.switchMainTab('corporate');
        const banner = document.getElementById('corp-tip-sent-banner');
        if (banner) banner.classList.remove('hidden');
      }, 250);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCorpDetailModal();
        closeCorporateTipModal();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCorporateModule);
  } else {
    initCorporateModule();
  }
})();
