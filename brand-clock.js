/* brand-clock.js — Straight-On Rolled-Newspaper Brand with Glowing "/" RGB Status Seam + Mobile Date/Time & Desktop Clock Pill */
(function () {
  const CHANNELS = [
    { type: 'text', name: 'NEWS HUB',  holdMs: 6500 },
    { type: 'text', name: 'SPACE HUB', holdMs: 2600 },
    { type: 'text', name: 'CAFE',      holdMs: 2600 },
    { type: 'text', name: 'FARMER',    holdMs: 2600 },
    { type: 'text', name: 'LIFE LINE', holdMs: 2600 },
    { type: 'date',                    holdMs: 2800, mobileOnly: true },
    { type: 'time',                    holdMs: 3200, mobileOnly: true }
  ];

  // Verified 2026–2027 Telangana & India Public/Bank Holidays
  const INDIA_HOLIDAYS = [
    { date: '2026-12-25', name: 'Christmas' },
    { date: '2027-01-01', name: "New Year's Day" },
    { date: '2027-01-15', name: 'Makar Sankranti / Pongal' },
    { date: '2027-01-26', name: 'Republic Day' },
    { date: '2027-03-06', name: 'Maha Shivaratri' },
    { date: '2027-03-10', name: 'Eid-ul-Fitr (Ramzan)' },
    { date: '2027-03-22', name: 'Holi' },
    { date: '2027-03-26', name: 'Good Friday' },
    { date: '2027-04-01', name: 'Bank Annual Closing' },
    { date: '2027-04-05', name: 'Babu Jagjivan Ram Jayanti' },
    { date: '2027-04-07', name: 'Ugadi' },
    { date: '2027-04-14', name: 'Dr. B.R. Ambedkar Jayanti' },
    { date: '2027-04-15', name: 'Sri Rama Navami' },
    { date: '2027-05-01', name: 'May Day' },
    { date: '2027-05-17', name: 'Eid-ul-Azha (Bakrid)' },
    { date: '2027-06-15', name: 'Muharram' },
    { date: '2027-08-15', name: 'Independence Day / Milad-un-Nabi' },
    { date: '2027-08-26', name: 'Sri Krishnashtami' },
    { date: '2027-09-04', name: 'Vinayaka Chavithi' },
    { date: '2027-10-02', name: 'Mahatma Gandhi Jayanti' },
    { date: '2027-10-09', name: 'Vijayadashami / Dussehra' },
    { date: '2027-10-29', name: 'Diwali' },
    { date: '2027-11-14', name: 'Karthika Purnima / Guru Nanak Jayanti' },
    { date: '2027-12-25', name: 'Christmas' }
  ];

  let channelIdx = 0;
  let channelTimer = null;
  let clockTimer = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getActiveChannels() {
    const isMobile = window.innerWidth < 768;
    return isMobile ? CHANNELS : CHANNELS.filter((c) => !c.mobileOnly);
  }

  function injectBrandClockStyles() {
    if (document.getElementById('tc-brand-clock-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-brand-clock-styles';
    style.textContent = `
      /* Hide old circular beacon dot (replaced by the glowing "/" RGB seam) */
      .beacon-ring-wrap {
        display: none !important;
      }

      /* Straight-on Rolled Newspaper Two-Tone Cylinder */
      .tc-roll-pill {
        position: relative;
        display: inline-flex;
        align-items: stretch;
        height: 36px;
        border-radius: 7px;
        overflow: hidden;
        cursor: pointer;
        user-select: none;
        border: 1px solid rgba(15, 23, 42, 0.18);
        box-shadow:
          0 4px 12px rgba(15, 23, 42, 0.14),
          inset 0 2px 3px rgba(0, 0, 0, 0.08),
          inset 0 -3px 5px rgba(0, 0, 0, 0.16);
        transition: transform 0.14s ease, box-shadow 0.2s ease;
        flex-shrink: 0;
      }
      .dark .tc-roll-pill {
        border-color: rgba(255, 255, 255, 0.22);
      }
      .tc-roll-pill:hover {
        box-shadow:
          0 6px 16px rgba(0, 113, 227, 0.22),
          inset 0 2px 3px rgba(0, 0, 0, 0.08),
          inset 0 -3px 5px rgba(0, 0, 0, 0.18);
      }
      .tc-roll-pill:active {
        transform: scale(0.96);
      }

      /* Blue Cover Half with Diagonal "/" Cut */
      .tc-roll-left {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0 18px 0 13px;
        background: linear-gradient(180deg, #1d4ed8 0%, #2563eb 24%, #0071e3 50%, #005bb5 82%, #003b7a 100%);
        color: #ffffff;
        font-size: 13.5px;
        font-weight: 900;
        letter-spacing: 0.6px;
        line-height: 1;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
        clip-path: polygon(0 0, 100% 0, calc(100% - 11px) 100%, 0 100%);
        border-left: 3px double rgba(255, 255, 255, 0.35);
        z-index: 2;
      }

      /* Glowing Diagonal "/" RGB / Connection-Status Seam */
      .tc-roll-seam-wrap {
        position: relative;
        width: 0;
        flex-shrink: 0;
        z-index: 5;
        pointer-events: none;
      }
      @keyframes tcSeamRgb {
        0%   { background-position: 0% 0%; }
        100% { background-position: 0% 300%; }
      }
      @keyframes tcSeamSlowPulse {
        0%, 100% { opacity: 0.45; }
        50%      { opacity: 1; }
      }
      .tc-roll-seam {
        position: absolute;
        top: -2px;
        bottom: -2px;
        left: -7px;
        width: 3.5px;
        transform: skewX(-18deg);
        background: linear-gradient(180deg, #38bdf8, #3b82f6, #a855f7, #ec4899, #10b981, #38bdf8);
        background-size: 100% 300%;
        animation: tcSeamRgb 4.2s linear infinite;
        box-shadow: 0 0 8px rgba(56, 189, 248, 0.75), 0 0 14px rgba(168, 85, 247, 0.45);
      }
      body.net-slow .tc-roll-seam {
        background: #f59e0b;
        animation: tcSeamSlowPulse 1.8s ease-in-out infinite;
        box-shadow: 0 0 8px rgba(245, 158, 11, 0.85);
      }
      body.net-offline .tc-roll-seam {
        background: #ef4444;
        animation: none;
        box-shadow: 0 0 9px rgba(239, 68, 68, 0.95);
      }

      /* Newsprint Paper Right Half + Layered Sheet Edges */
      .tc-roll-right {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-left: -11px;
        padding: 0 18px 0 18px;
        min-width: 126px;
        background: linear-gradient(180deg, #e7e5dc 0%, #fffefb 28%, #f8f7f2 62%, #e2dfd5 88%, #cbc7bb 100%);
        color: #0f172a;
        font-size: 12.5px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.45px;
        line-height: 1;
        z-index: 1;
      }
      .tc-roll-right::before {
        content: '';
        position: absolute;
        inset: 0;
        background: repeating-linear-gradient(
          180deg,
          transparent 0px,
          transparent 5px,
          rgba(15, 23, 42, 0.04) 5px,
          rgba(15, 23, 42, 0.04) 6px
        );
        pointer-events: none;
      }
      .tc-roll-right::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        right: 0;
        width: 9px;
        background: repeating-linear-gradient(
          90deg,
          rgba(15, 23, 42, 0.14) 0px,
          rgba(15, 23, 42, 0.14) 1px,
          rgba(255, 255, 255, 0.65) 1px,
          rgba(255, 255, 255, 0.65) 3px
        );
        border-left: 1px solid rgba(15, 23, 42, 0.12);
        pointer-events: none;
      }
      .dark .tc-roll-right {
        background: linear-gradient(180deg, #27272a 0%, #3f3f46 28%, #2e2e33 65%, #18181b 100%);
        color: #f8fafc;
      }
      .dark .tc-roll-right::before {
        background: repeating-linear-gradient(
          180deg,
          transparent 0px,
          transparent 5px,
          rgba(255, 255, 255, 0.04) 5px,
          rgba(255, 255, 255, 0.04) 6px
        );
      }
      .dark .tc-roll-right::after {
        background: repeating-linear-gradient(
          90deg,
          rgba(255, 255, 255, 0.2) 0px,
          rgba(255, 255, 255, 0.2) 1px,
          rgba(24, 24, 27, 0.65) 1px,
          rgba(24, 24, 27, 0.65) 3px
        );
        border-left-color: rgba(255, 255, 255, 0.14);
      }

      @keyframes tcBrandChannelIn {
        0%   { opacity: 0; transform: translateY(6px); }
        100% { opacity: 1; transform: translateY(0); }
      }
      .tc-roll-channel {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        white-space: nowrap;
      }
      .tc-roll-channel.anim {
        animation: tcBrandChannelIn 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .tc-roll-icon {
        color: #0071e3;
        font-size: 11px;
        flex-shrink: 0;
      }
      .dark .tc-roll-icon {
        color: #60a5fa;
      }

      /* Animated Time + Date Capsule */
      .tc-clock-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 36px;
        padding: 0 14px;
        box-sizing: border-box;
        border-radius: 9999px;
        background: var(--bg-card, rgba(255, 255, 255, 0.8));
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.35));
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
        font-size: 12.5px;
        font-weight: 700;
        line-height: 1;
        color: var(--text-main, #0f172a);
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: transform 0.16s ease, box-shadow 0.2s ease;
      }
      .tc-clock-pill:hover {
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.16);
      }
      .tc-clock-pill:active {
        transform: scale(0.96);
      }
      .tc-clock-sep {
        width: 1px;
        height: 13px;
        background: var(--border-color, rgba(148, 163, 184, 0.4));
      }
      @keyframes tcSecPulseTick {
        0%   { opacity: 0.35; }
        100% { opacity: 1; }
      }
      .tc-clock-time {
        display: inline-flex;
        align-items: baseline;
        font-variant-numeric: tabular-nums;
        font-weight: 800;
        line-height: 1;
      }
      .tc-clock-sec {
        display: inline-block;
        min-width: 17px;
        text-align: center;
        vertical-align: baseline;
        font-variant-numeric: tabular-nums;
        color: #0071e3;
        font-weight: 900;
        animation: tcSecPulseTick 0.35s ease-out both;
      }
      .dark .tc-clock-sec { color: #60a5fa; }
      .tc-clock-ap {
        font-size: 11px;
        font-weight: 800;
        margin-left: 3px;
        opacity: 0.85;
      }
    `;
    document.head.appendChild(style);
  }

  /* ---------- IST Date/Time + Bank & Market Status ---------- */
  function getIstParts() {
    const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const yr = ist.getUTCFullYear();
    const monIdx = ist.getUTCMonth();
    const dateNum = ist.getUTCDate();
    const dayIdx = ist.getUTCDay();
    const h24 = ist.getUTCHours();
    const mins = ist.getUTCMinutes();
    const secs = ist.getUTCSeconds();

    const iso = `${yr}-${String(monIdx + 1).padStart(2, '0')}-${String(dateNum).padStart(2, '0')}`;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = String(h24 % 12 || 12).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');

    return { iso, weekday: days[dayIdx], dayIdx, dateNum, month: months[monIdx], year: yr, h24, mins, h12, mm, ss, ampm };
  }

  function getIndiaScheduleStatus(p) {
    const holidayToday = INDIA_HOLIDAYS.find(h => h.date === p.iso);
    const nthSat = p.dayIdx === 6 ? Math.ceil(p.dateNum / 7) : 0;

    let bankOpen = true;
    let bankReason = 'Working Day';
    if (p.dayIdx === 0) {
      bankOpen = false;
      bankReason = 'Sunday Holiday';
    } else if (nthSat === 2 || nthSat === 4) {
      bankOpen = false;
      bankReason = `${nthSat === 2 ? '2nd' : '4th'} Saturday`;
    } else if (holidayToday) {
      bankOpen = false;
      bankReason = holidayToday.name;
    }

    const totalMins = p.h24 * 60 + p.mins;
    const isWeekday = p.dayIdx >= 1 && p.dayIdx <= 5;
    const marketHoliday = Boolean(holidayToday && !/Bank Annual Closing|Select States/i.test(holidayToday.name));
    let nseOpen = false;
    let nseReason = 'Closed (Weekend)';
    if (marketHoliday) {
      nseReason = `Closed (${holidayToday.name})`;
    } else if (isWeekday) {
      if (totalMins >= 555 && totalMins < 930) {
        nseOpen = true;
        nseReason = 'Open (9:15 AM – 3:30 PM)';
      } else if (totalMins < 555) {
        nseReason = 'Opens at 09:15 AM IST';
      } else {
        nseReason = 'Closed for Today';
      }
    }

    const upcoming = INDIA_HOLIDAYS.filter(h => h.date >= p.iso).slice(0, 5);
    return { bankOpen, bankReason, nseOpen, nseReason, upcoming };
  }

  function renderRollChannelContent(slot, animate = true) {
    const el = document.getElementById('tc-roll-channel');
    if (!el || !slot) return;

    const p = getIstParts();
    if (slot.type === 'date') {
      el.innerHTML = `<i class="fa-regular fa-calendar tc-roll-icon"></i><span>${esc(p.weekday)}, ${String(p.dateNum).padStart(2, '0')} ${esc(p.month)}</span>`;
    } else if (slot.type === 'time') {
      el.innerHTML = `<i class="fa-regular fa-clock tc-roll-icon"></i><span id="tc-roll-live-time">${p.h12}:${p.mm}:${p.ss} ${p.ampm}</span>`;
    } else {
      el.textContent = slot.name;
    }

    if (animate) {
      el.classList.remove('anim');
      void el.offsetWidth;
      el.classList.add('anim');
    }
  }

  function renderClockCapsuleTick() {
    const p = getIstParts();

    const dateEl = document.getElementById('tc-clock-date');
    const hmEl = document.getElementById('tc-clock-hm');
    const secEl = document.getElementById('tc-clock-sec');
    const apEl = document.getElementById('tc-clock-ap');
    if (dateEl && hmEl && secEl && apEl) {
      dateEl.textContent = `${p.weekday}, ${String(p.dateNum).padStart(2, '0')} ${p.month}`;
      hmEl.textContent = `${p.h12}:${p.mm}:`;
      apEl.textContent = p.ampm;

      if (secEl.textContent !== p.ss) {
        secEl.textContent = p.ss;
        secEl.classList.remove('tc-clock-sec');
        void secEl.offsetWidth;
        secEl.classList.add('tc-clock-sec');
      }
    }

    // Live-tick seconds inside the brand capsule whenever the mobile Time slot is active
    const list = getActiveChannels();
    if (list[channelIdx]?.type === 'time') {
      const rollTime = document.getElementById('tc-roll-live-time');
      if (rollTime) rollTime.textContent = `${p.h12}:${p.mm}:${p.ss} ${p.ampm}`;
    }

    const modalTime = document.getElementById('tc-today-live-clock');
    if (modalTime) modalTime.textContent = `${p.h12}:${p.mm}:${p.ss} ${p.ampm} IST`;
  }

  /* ---------- Today in India Modal ---------- */
  function injectClockModal() {
    if (document.getElementById('tc-clock-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-clock-modal" class="hidden fixed inset-0 z-[135] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeClockModal()">
        <div class="apple-card p-4 sm:p-6 shadow-2xl border my-auto max-h-[92vh] overflow-y-auto" style="position: relative; width: min(94vw, 32rem); border-color: var(--border-color);">
          <button type="button" onclick="closeClockModal()" aria-label="Close" style="position: absolute; top: 16px; right: 16px; width: 28px; height: 28px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; font-size: 12px; background-color: var(--bg-sub); color: var(--text-sub); border: none; cursor: pointer;">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <div class="pb-3 border-b mb-3" style="display: flex; align-items: center; gap: 10px; padding-right: 40px; border-color: var(--border-color);">
            <div class="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-sm font-bold border border-blue-500/25" style="flex-shrink: 0;">
              <i class="fa-regular fa-clock"></i>
            </div>
            <div>
              <h3 class="text-sm font-extrabold" style="color: var(--text-main);">Today in India</h3>
              <p class="text-[10.5px]" style="color: var(--text-sub);">Live IST Clock • Banks • Markets • Holidays</p>
            </div>
          </div>
          <div id="tc-clock-modal-body"></div>
        </div>
      </div>
    `);
  }

  window.openClockModal = function () {
    const body = document.getElementById('tc-clock-modal-body');
    const modal = document.getElementById('tc-clock-modal');
    if (!body || !modal) return;

    const p = getIstParts();
    const st = getIndiaScheduleStatus(p);

    body.innerHTML = `
      <div class="p-3.5 rounded-2xl border mb-3 text-center" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="text-[11px] font-bold" style="color: var(--text-sub);">${esc(p.weekday)}, ${String(p.dateNum).padStart(2, '0')} ${esc(p.month)} ${p.year}</div>
        <div id="tc-today-live-clock" class="text-2xl font-black text-blue-500 mt-0.5" style="font-variant-numeric: tabular-nums;">${p.h12}:${p.mm}:${p.ss} ${p.ampm} IST</div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
        <div class="p-3 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-[10.5px] font-extrabold uppercase mb-1" style="color: var(--text-sub);">Indian Banks Today</div>
          <div class="text-xs font-black ${st.bankOpen ? 'text-emerald-600' : 'text-red-500'}">${st.bankOpen ? 'Open' : 'Closed'}</div>
          <div class="text-[10.5px] mt-0.5" style="color: var(--text-sub);">${esc(st.bankReason)}</div>
        </div>
        <div class="p-3 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-[10.5px] font-extrabold uppercase mb-1" style="color: var(--text-sub);">NSE / BSE Markets</div>
          <div class="text-xs font-black ${st.nseOpen ? 'text-emerald-600' : 'text-amber-500'}">${st.nseOpen ? 'Open Now' : 'Closed'}</div>
          <div class="text-[10.5px] mt-0.5" style="color: var(--text-sub);">${esc(st.nseReason)}</div>
        </div>
      </div>

      <div class="p-3 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);">
        <div class="text-[10.5px] font-extrabold uppercase mb-2" style="color: var(--text-sub);">Upcoming Holidays</div>
        <div class="space-y-1.5">
          ${st.upcoming.map(h => {
            const hd = new Date(h.date + 'T00:00:00Z');
            const label = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' }).format(hd);
            const diffDays = Math.round((hd.getTime() - Date.UTC(p.year, ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(p.month), p.dateNum)) / 86400000);
            const badge = diffDays === 0 ? 'Today' : (diffDays === 1 ? 'Tomorrow' : `in ${diffDays}d`);
            return `
              <div class="flex items-center justify-between gap-2 text-xs p-2 rounded-xl border" style="background-color: var(--bg-card); border-color: var(--border-color);">
                <div class="min-w-0">
                  <div class="font-extrabold truncate" style="color: var(--text-main);">${esc(h.name)}</div>
                  <div class="text-[10px]" style="color: var(--text-sub);">${esc(label)}</div>
                </div>
                <span class="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 text-[10px] font-extrabold flex-shrink-0">${esc(badge)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
  };

  window.closeClockModal = function () {
    document.getElementById('tc-clock-modal')?.classList.add('hidden');
  };

  /* ---------- Weighted Channel Rotation (Channels + Mobile-Only Date/Time) ---------- */
  function scheduleNextChannelStep() {
    clearTimeout(channelTimer);
    const list = getActiveChannels();
    if (channelIdx >= list.length) channelIdx = 0;
    const hold = list[channelIdx]?.holdMs || 2800;

    channelTimer = setTimeout(() => {
      if (!document.hidden) {
        const nextList = getActiveChannels();
        channelIdx = (channelIdx + 1) % nextList.length;
        renderRollChannelContent(nextList[channelIdx], true);
      }
      scheduleNextChannelStep();
    }, hold);
  }

  /* ---------- Mount Brand Rolled-Newspaper + Glowing "/" Seam + Time/Date ---------- */
  function setupBrandAndClock() {
    const beacon = document.querySelector('.beacon-ring-wrap');
    const brandWrapper = beacon ? beacon.parentElement : null;
    if (!brandWrapper || document.getElementById('tc-brand-roll')) return;

    const oldBrandBox = beacon.nextElementSibling;
    if (oldBrandBox) {
      oldBrandBox.outerHTML = `
        <div id="tc-brand-roll" class="tc-roll-pill" title="Click for full page refresh">
          <span class="tc-roll-left">T&amp;C</span>
          <span class="tc-roll-seam-wrap" aria-hidden="true"><span class="tc-roll-seam"></span></span>
          <span class="tc-roll-right"><span id="tc-roll-channel" class="tc-roll-channel">${esc(CHANNELS[0].name)}</span></span>
        </div>
      `;
    }

    if (brandWrapper.hasAttribute('onclick')) brandWrapper.removeAttribute('onclick');
    brandWrapper.classList.remove('gap-3');
    const rollPill = document.getElementById('tc-brand-roll');
    if (rollPill) {
      rollPill.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.location.search || window.location.hash) {
          window.location.href = window.location.pathname;
        } else {
          window.location.reload();
        }
      });
    }

    renderRollChannelContent(CHANNELS[0], false);
    scheduleNextChannelStep();

    const leftCluster = brandWrapper.parentElement;
    if (leftCluster && !document.getElementById('tc-clock-capsule')) {
      leftCluster.classList.remove('flex-wrap');
      leftCluster.classList.add('flex-col', 'sm:flex-row', 'items-center', 'gap-2', 'sm:gap-3');
      brandWrapper.insertAdjacentHTML('afterend', `
        <button type="button" id="tc-clock-capsule" onclick="openClockModal()" class="tc-clock-pill" title="Live IST Time, Bank Status &amp; Holidays">
          <i class="fa-regular fa-calendar text-blue-500 text-[12px]"></i>
          <span id="tc-clock-date"></span>
          <span class="tc-clock-sep"></span>
          <span class="tc-clock-time"><span id="tc-clock-hm"></span><span id="tc-clock-sec" class="tc-clock-sec">00</span><span id="tc-clock-ap" class="tc-clock-ap">AM</span></span>
        </button>
      `);
    }

    renderClockCapsuleTick();
    clearInterval(clockTimer);
    clockTimer = setInterval(renderClockCapsuleTick, 1000);
  }

  function init() {
    injectBrandClockStyles();
    injectClockModal();
    setupBrandAndClock();

    window.addEventListener('resize', () => {
      const list = getActiveChannels();
      if (channelIdx >= list.length) {
        channelIdx = 0;
        renderRollChannelContent(list[0], false);
        scheduleNextChannelStep();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        const list = getActiveChannels();
        if (channelIdx >= list.length) channelIdx = 0;
        renderRollChannelContent(list[channelIdx], false);
        renderClockCapsuleTick();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.closeClockModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
