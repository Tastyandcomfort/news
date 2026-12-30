/* india-flag-hub.js — Waving SVG India Flag + Global National Days Awareness + Security & Sovereignty Statement */
(function () {
  if (window.__TC_INDIA_FLAG_HUB_V1__) return;
  window.__TC_INDIA_FLAG_HUB_V1__ = true;

  /* Global National & Independence Days (MM-DD) */
  const GLOBAL_NATIONAL_DAYS = {
    '01-01': [{ country: 'Haiti', event: 'Independence Day' }, { country: 'Sudan', event: 'Independence Day' }, { country: 'Cuba', event: 'Liberation Day' }],
    '01-04': [{ country: 'Myanmar', event: 'Independence Day' }],
    '01-26': [{ country: 'India', event: 'Republic Day' }, { country: 'Australia', event: 'Australia Day' }],
    '02-04': [{ country: 'Sri Lanka', event: 'Independence Day' }],
    '02-06': [{ country: 'New Zealand', event: 'Waitangi Day' }],
    '02-11': [{ country: 'Japan', event: 'National Foundation Day' }, { country: 'Iran', event: 'National Day' }],
    '02-16': [{ country: 'Lithuania', event: 'Independence Day' }],
    '02-24': [{ country: 'Estonia', event: 'Independence Day' }],
    '02-25': [{ country: 'Kuwait', event: 'National Day' }],
    '02-27': [{ country: 'Dominican Republic', event: 'Independence Day' }],
    '03-03': [{ country: 'Bulgaria', event: 'Liberation Day' }],
    '03-06': [{ country: 'Ghana', event: 'Independence Day' }],
    '03-12': [{ country: 'Mauritius', event: 'Independence Day' }],
    '03-17': [{ country: 'Ireland', event: "St. Patrick's Day" }],
    '03-20': [{ country: 'Tunisia', event: 'Independence Day' }],
    '03-21': [{ country: 'Namibia', event: 'Independence Day' }],
    '03-23': [{ country: 'Pakistan', event: 'Pakistan Day' }],
    '03-25': [{ country: 'Greece', event: 'Independence Day' }],
    '03-26': [{ country: 'Bangladesh', event: 'Independence Day' }],
    '04-17': [{ country: 'Syria', event: 'Independence Day' }],
    '04-18': [{ country: 'Zimbabwe', event: 'Independence Day' }],
    '04-27': [{ country: 'South Africa', event: 'Freedom Day' }, { country: 'Netherlands', event: "King's Day" }],
    '05-03': [{ country: 'Poland', event: 'Constitution Day' }],
    '05-14': [{ country: 'Paraguay', event: 'Independence Day' }],
    '05-17': [{ country: 'Norway', event: 'Constitution Day' }],
    '05-25': [{ country: 'Argentina', event: 'May Revolution Day' }, { country: 'Jordan', event: 'Independence Day' }],
    '05-26': [{ country: 'Georgia', event: 'Independence Day' }],
    '05-28': [{ country: 'Azerbaijan', event: 'Independence Day' }, { country: 'Ethiopia', event: 'National Day' }],
    '06-02': [{ country: 'Italy', event: 'Republic Day' }],
    '06-06': [{ country: 'Sweden', event: 'National Day' }],
    '06-10': [{ country: 'Portugal', event: 'Portugal Day' }],
    '06-12': [{ country: 'Philippines', event: 'Independence Day' }, { country: 'Russia', event: 'Russia Day' }],
    '06-17': [{ country: 'Iceland', event: 'National Day' }],
    '06-23': [{ country: 'Luxembourg', event: 'National Day' }],
    '06-25': [{ country: 'Croatia', event: 'Statehood Day' }, { country: 'Mozambique', event: 'Independence Day' }],
    '06-30': [{ country: 'DR Congo', event: 'Independence Day' }],
    '07-01': [{ country: 'Canada', event: 'Canada Day' }, { country: 'Rwanda', event: 'Independence Day' }, { country: 'Somalia', event: 'Independence Day' }],
    '07-04': [{ country: 'United States', event: 'Independence Day' }],
    '07-05': [{ country: 'Venezuela', event: 'Independence Day' }, { country: 'Algeria', event: 'Independence Day' }],
    '07-09': [{ country: 'Argentina', event: 'Independence Day' }, { country: 'South Sudan', event: 'Independence Day' }],
    '07-11': [{ country: 'Mongolia', event: 'National Day' }],
    '07-14': [{ country: 'France', event: 'Bastille Day' }],
    '07-20': [{ country: 'Colombia', event: 'Independence Day' }],
    '07-21': [{ country: 'Belgium', event: 'National Day' }],
    '07-23': [{ country: 'Egypt', event: 'Revolution Day' }, { country: 'Oman', event: 'Renaissance Day' }],
    '07-28': [{ country: 'Peru', event: 'Independence Day' }],
    '07-30': [{ country: 'Morocco', event: 'Throne Day' }],
    '08-01': [{ country: 'Switzerland', event: 'Swiss National Day' }],
    '08-06': [{ country: 'Jamaica', event: 'Independence Day' }, { country: 'Bolivia', event: 'Independence Day' }],
    '08-09': [{ country: 'Singapore', event: 'National Day' }],
    '08-14': [{ country: 'Pakistan', event: 'Independence Day' }],
    '08-15': [{ country: 'India', event: 'Independence Day' }, { country: 'South Korea', event: 'Liberation Day' }],
    '08-17': [{ country: 'Indonesia', event: 'Independence Day' }],
    '08-19': [{ country: 'Afghanistan', event: 'Independence Day' }],
    '08-20': [{ country: 'Hungary', event: "St. Stephen's Day" }],
    '08-24': [{ country: 'Ukraine', event: 'Independence Day' }],
    '08-25': [{ country: 'Uruguay', event: 'Independence Day' }],
    '08-27': [{ country: 'Moldova', event: 'Independence Day' }],
    '08-31': [{ country: 'Malaysia', event: 'Hari Merdeka (National Day)' }, { country: 'Trinidad & Tobago', event: 'Independence Day' }],
    '09-01': [{ country: 'Uzbekistan', event: 'Independence Day' }],
    '09-02': [{ country: 'Vietnam', event: 'National Day' }],
    '09-07': [{ country: 'Brazil', event: 'Independence Day' }],
    '09-09': [{ country: 'Tajikistan', event: 'Independence Day' }],
    '09-15': [{ country: 'Costa Rica, Guatemala, Honduras, El Salvador & Nicaragua', event: 'Independence Day' }],
    '09-16': [{ country: 'Mexico', event: 'Independence Day' }, { country: 'Papua New Guinea', event: 'Independence Day' }],
    '09-18': [{ country: 'Chile', event: 'National Day' }],
    '09-21': [{ country: 'Armenia', event: 'Independence Day' }, { country: 'Malta', event: 'Independence Day' }],
    '09-23': [{ country: 'Saudi Arabia', event: 'National Day' }],
    '10-01': [{ country: 'Nigeria', event: 'Independence Day' }, { country: 'China', event: 'National Day' }, { country: 'Cyprus', event: 'Independence Day' }],
    '10-02': [{ country: 'India', event: 'Gandhi Jayanti' }, { country: 'Guinea', event: 'Independence Day' }],
    '10-03': [{ country: 'Germany', event: 'German Unity Day' }, { country: 'Iraq', event: 'National Day' }],
    '10-09': [{ country: 'Uganda', event: 'Independence Day' }],
    '10-10': [{ country: 'Fiji', event: 'Fiji Day' }],
    '10-12': [{ country: 'Spain', event: 'National Day' }],
    '10-24': [{ country: 'Zambia', event: 'Independence Day' }],
    '10-26': [{ country: 'Austria', event: 'National Day' }],
    '10-28': [{ country: 'Czechia', event: 'Independent State Day' }],
    '10-29': [{ country: 'Turkey', event: 'Republic Day' }],
    '11-01': [{ country: 'Algeria', event: 'Revolution Day' }],
    '11-03': [{ country: 'Panama', event: 'Independence Day' }],
    '11-09': [{ country: 'Cambodia', event: 'Independence Day' }],
    '11-11': [{ country: 'Poland', event: 'Independence Day' }, { country: 'Angola', event: 'Independence Day' }],
    '11-18': [{ country: 'Oman', event: 'National Day' }, { country: 'Latvia', event: 'Independence Day' }],
    '11-22': [{ country: 'Lebanon', event: 'Independence Day' }],
    '11-28': [{ country: 'Albania', event: 'Independence Day' }],
    '11-30': [{ country: 'Barbados', event: 'Independence Day' }],
    '12-01': [{ country: 'Romania', event: 'Great Union Day' }],
    '12-02': [{ country: 'UAE', event: 'National Day' }, { country: 'Laos', event: 'National Day' }],
    '12-05': [{ country: 'Thailand', event: 'National Day' }],
    '12-06': [{ country: 'Finland', event: 'Independence Day' }],
    '12-12': [{ country: 'Kenya', event: 'Jamhuri (Independence Day)' }],
    '12-16': [{ country: 'Bangladesh', event: 'Victory Day' }, { country: 'Bahrain', event: 'National Day' }, { country: 'Kazakhstan', event: 'Independence Day' }],
    '12-18': [{ country: 'Qatar', event: 'National Day' }],
    '12-30': [{ country: 'Philippines', event: 'Rizal Day (National Day)' }]
  };

  const TZ_TO_COUNTRY = {
    'Asia/Kolkata': 'India', 'Asia/Calcutta': 'India',
    'Asia/Dubai': 'UAE', 'Asia/Riyadh': 'Saudi Arabia', 'Asia/Qatar': 'Qatar',
    'Asia/Kuwait': 'Kuwait', 'Asia/Muscat': 'Oman', 'Asia/Bahrain': 'Bahrain',
    'Asia/Singapore': 'Singapore', 'Asia/Tokyo': 'Japan', 'Asia/Seoul': 'South Korea',
    'Asia/Manila': 'Philippines', 'Asia/Jakarta': 'Indonesia', 'Asia/Kuala_Lumpur': 'Malaysia',
    'Asia/Dhaka': 'Bangladesh', 'Asia/Colombo': 'Sri Lanka', 'Asia/Karachi': 'Pakistan',
    'Asia/Bangkok': 'Thailand', 'Asia/Ho_Chi_Minh': 'Vietnam',
    'Europe/London': 'United Kingdom', 'Europe/Paris': 'France', 'Europe/Berlin': 'Germany',
    'Europe/Rome': 'Italy', 'Europe/Madrid': 'Spain', 'Europe/Amsterdam': 'Netherlands',
    'Europe/Zurich': 'Switzerland', 'Europe/Warsaw': 'Poland', 'Europe/Stockholm': 'Sweden',
    'Europe/Oslo': 'Norway', 'Europe/Dublin': 'Ireland', 'Europe/Lisbon': 'Portugal',
    'Europe/Istanbul': 'Turkey', 'Europe/Kiev': 'Ukraine', 'Europe/Kyiv': 'Ukraine',
    'Australia/Sydney': 'Australia', 'Australia/Melbourne': 'Australia', 'Pacific/Auckland': 'New Zealand',
    'Africa/Johannesburg': 'South Africa', 'Africa/Lagos': 'Nigeria', 'Africa/Nairobi': 'Kenya',
    'Africa/Cairo': 'Egypt', 'America/Toronto': 'Canada', 'America/Vancouver': 'Canada',
    'America/Sao_Paulo': 'Brazil', 'America/Mexico_City': 'Mexico', 'America/Argentina/Buenos_Aires': 'Argentina'
  };

  const LOCALE_TO_COUNTRY = {
    IN: 'India', US: 'United States', GB: 'United Kingdom', AE: 'UAE', SA: 'Saudi Arabia',
    AU: 'Australia', CA: 'Canada', SG: 'Singapore', PH: 'Philippines', MY: 'Malaysia',
    JP: 'Japan', KR: 'South Korea', DE: 'Germany', FR: 'France', IT: 'Italy', ES: 'Spain',
    BR: 'Brazil', MX: 'Mexico', ZA: 'South Africa', NG: 'Nigeria', KE: 'Kenya', BD: 'Bangladesh',
    LK: 'Sri Lanka', PK: 'Pakistan', ID: 'Indonesia', QA: 'Qatar', KW: 'Kuwait', OM: 'Oman'
  };

  function detectVisitorCountry() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (TZ_TO_COUNTRY[tz]) return TZ_TO_COUNTRY[tz];
      if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit)/i.test(tz)) return 'United States';
    } catch {}
    const lang = (navigator.language || '').split('-')[1]?.toUpperCase();
    return LOCALE_TO_COUNTRY[lang] || '';
  }

  function getTodayKey() {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function buildChakraSpokesSvg() {
    let spokes = '';
    for (let i = 0; i < 24; i++) {
      const rad = (i * 15 * Math.PI) / 180;
      const x2 = (12 + 2.35 * Math.cos(rad)).toFixed(2);
      const y2 = (8 + 2.35 * Math.sin(rad)).toFixed(2);
      spokes += `<line x1="12" y1="8" x2="${x2}" y2="${y2}" stroke="#000080" stroke-width="0.28"/>`;
    }
    return spokes;
  }

  function getWavingFlagSvg(w = 24, h = 16) {
    return `
      <span class="tc-flag-wave-wrap" style="width:${w}px;height:${h}px;">
        <svg viewBox="0 0 24 16" width="${w}" height="${h}" class="tc-flag-svg" aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#FF9933"/>
          <rect width="24" height="5.34" y="5.33" fill="#FFFFFF"/>
          <rect width="24" height="5.34" y="10.66" fill="#138808"/>
          <circle cx="12" cy="8" r="2.4" fill="none" stroke="#000080" stroke-width="0.42"/>
          <circle cx="12" cy="8" r="0.42" fill="#000080"/>
          ${buildChakraSpokesSvg()}
        </svg>
        <span class="tc-flag-sheen" aria-hidden="true"></span>
      </span>
    `;
  }

  function injectStyles() {
    if (document.getElementById('tc-india-flag-css')) return;
    const style = document.createElement('style');
    style.id = 'tc-india-flag-css';
    style.textContent = `
      @keyframes tcFlagFlutter {
        0%   { transform: perspective(60px) rotateY(-5deg) skewY(0.8deg) scaleX(0.98); }
        50%  { transform: perspective(60px) rotateY(7deg) skewY(-1.2deg) scaleX(1.02); }
        100% { transform: perspective(60px) rotateY(-5deg) skewY(0.8deg) scaleX(0.98); }
      }
      @keyframes tcFlagSheen {
        0%   { transform: translateX(-110%); opacity: 0.15; }
        50%  { opacity: 0.45; }
        100% { transform: translateX(120%); opacity: 0.15; }
      }
      #tc-india-flag-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: 32px;
        padding: 0 9px;
        border-radius: 9999px;
        background: var(--bg-card, rgba(255, 255, 255, 0.85));
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.35));
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
        cursor: pointer;
        flex-shrink: 0;
        transition: transform 0.16s ease, box-shadow 0.2s ease;
      }
      #tc-india-flag-pill:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 18px rgba(255, 153, 51, 0.25);
      }
      #tc-india-flag-pill:active { transform: scale(0.94); }
      #tc-india-flag-pill.tc-flag-festive {
        border-color: rgba(245, 158, 11, 0.65);
        box-shadow: 0 0 12px rgba(245, 158, 11, 0.28);
      }

      /* Desktop: centered between Date/Time capsule & T&C Update capsule */
      @media (min-width: 768px) {
        #tc-india-flag-pill {
          margin: 0 auto;
        }
      }

      /* Mobile: tucked neatly right beside T&C NEWS HUB without shifting logo */
      @media (max-width: 767px) {
        .tc-mh-row1 {
          justify-content: flex-start !important;
          gap: 5px !important;
        }
        .tc-mh-brand {
          margin-right: 0 !important;
          flex-shrink: 0 !important;
        }
        #tc-india-flag-pill {
          height: 30px !important;
          padding: 0 7px !important;
          margin: 0 !important;
          flex-shrink: 0 !important;
        }
        .tc-mh-clock {
          margin-left: auto !important;
        }
      }

      .tc-flag-pole {
        width: 2px;
        height: 17px;
        border-radius: 2px;
        background: linear-gradient(180deg, #f59e0b, #94a3b8);
        flex-shrink: 0;
      }
      .tc-flag-wave-wrap {
        position: relative;
        display: inline-block;
        overflow: hidden;
        border-radius: 2px;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.22);
        transform-origin: left center;
        animation: tcFlagFlutter 2.6s ease-in-out infinite;
      }
      .tc-flag-svg { display: block; }
      .tc-flag-sheen {
        position: absolute;
        inset: 0;
        background: linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.55) 50%, transparent 80%);
        animation: tcFlagSheen 2.6s ease-in-out infinite;
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function ensureFlagModal() {
    if (document.getElementById('tc-india-flag-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-india-flag-modal" class="hidden fixed inset-0 z-[145] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeIndiaFlagModal()">
        <div class="apple-card max-w-md w-full p-5 sm:p-6 shadow-2xl border relative my-auto" style="border-color: var(--border-color);">
          <button type="button" onclick="closeIndiaFlagModal()" aria-label="Close" style="position:absolute;top:14px;right:14px;width:28px;height:28px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-size:12px;background-color:var(--bg-sub);color:var(--text-sub);border:none;cursor:pointer;">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <div id="tc-india-flag-modal-body"></div>
        </div>
      </div>
    `);
  }

  window.openIndiaFlagModal = function () {
    ensureFlagModal();
    const body = document.getElementById('tc-india-flag-modal-body');
    if (!body) return;

    const todayKey = getTodayKey();
    const todayEvents = GLOBAL_NATIONAL_DAYS[todayKey] || [];
    const visitorCountry = detectVisitorCountry();
    const visitorMatch = visitorCountry
      ? todayEvents.find((ev) => ev.country.toLowerCase().includes(visitorCountry.toLowerCase()))
      : null;

    const dateLabel = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

    body.innerHTML = `
      <div class="flex items-center gap-3 pb-3.5 mb-3.5 border-b" style="border-color: var(--border-color); padding-right: 28px;">
        <div class="px-2.5 py-2 rounded-2xl border flex items-center gap-1.5 flex-shrink-0" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <span class="tc-flag-pole" style="height:22px;"></span>
          ${getWavingFlagSvg(32, 21)}
        </div>
        <div>
          <h3 class="text-sm sm:text-base font-extrabold" style="color: var(--text-main);">Built &amp; Developed in India</h3>
          <p class="text-[11px]" style="color: var(--text-sub);">With Equal Respect for Every Nation</p>
        </div>
      </div>

      ${visitorMatch ? `
        <div class="p-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 mb-3 text-xs">
          <div class="font-extrabold text-amber-600 dark:text-amber-400">Warm Wishes on ${esc(visitorMatch.country)}'s ${esc(visitorMatch.event)}!</div>
          <div class="text-[11px] mt-0.5" style="color: var(--text-main);">T&amp;C News Hub wishes peace, safety, and prosperity to everyone celebrating today (${esc(dateLabel)}).</div>
        </div>
      ` : ''}

      <div class="space-y-3 text-xs leading-relaxed" style="color: var(--text-main);">
        <p>
          <b>T&amp;C News Hub</b> is independently built and developed by an Indian developer with deep respect for all nations, cultures, and global communities.
        </p>

        <div class="p-3 rounded-2xl border space-y-1.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
            <i class="fa-solid fa-shield-halved"></i> Security &amp; Sovereignty Commitment
          </div>
          <p class="text-[11.5px]" style="color: var(--text-sub);">
            We prioritize public safety, cybersecurity, and lawful compliance. Upon verified official security advisories or lawful directives regarding national or international security from India or any respected country's authorities, we remain open to promptly restricting or suspending affected feeds or services.
          </p>
        </div>

        <div class="p-3 rounded-2xl border space-y-1.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 flex items-center justify-between gap-2">
            <span><i class="fa-solid fa-earth-asia mr-1"></i> Today Around the World</span>
            <span class="font-bold opacity-80">${esc(dateLabel)}</span>
          </div>
          ${todayEvents.length > 0 ? `
            <div class="space-y-1 text-[11.5px]">
              ${todayEvents.map((ev) => `<div>• Respectful greetings to <b>${esc(ev.country)}</b> on <b>${esc(ev.event)}</b>.</div>`).join('')}
            </div>
          ` : `
            <p class="text-[11.5px]" style="color: var(--text-sub);">
              Every country's National &amp; Independence Day is automatically recognized and respected here on its calendar day${visitorCountry ? ` (Detected region: <b>${esc(visitorCountry)}</b>)` : ''}.
            </p>
          `}
        </div>

        <div class="pt-2 border-t flex items-center justify-between gap-2 flex-wrap text-[11px]" style="border-color: var(--border-color); color: var(--text-sub);">
          <span>By <b>Murali Manohar</b> • New Modern Mission</span>
          <a href="mailto:muralimanohar.in@gmail.com?subject=T%26C%20News%20Hub%20Security%20%2F%20Official%20Notice" class="font-bold text-blue-500 hover:underline">Official Contact ↗</a>
        </div>
      </div>
    `;

    document.getElementById('tc-india-flag-modal')?.classList.remove('hidden');
  };

  window.closeIndiaFlagModal = function () {
    document.getElementById('tc-india-flag-modal')?.classList.add('hidden');
  };

  function placeFlagResponsive() {
    const header = document.querySelector('header.apple-header');
    if (!header) return;
    const outer = header.firstElementChild;
    if (!outer) return;

    const rows = Array.from(outer.children).filter((el) => el.id !== 'tc-india-flag-pill');
    const row1 = outer.querySelector('.tc-mh-row1') || rows[0];
    const row2 = outer.querySelector('.tc-mh-row2') || rows[1];
    if (!row1) return;

    let pill = document.getElementById('tc-india-flag-pill');
    if (!pill) {
      const todayHasEvent = (GLOBAL_NATIONAL_DAYS[getTodayKey()] || []).length > 0;
      pill = document.createElement('button');
      pill.type = 'button';
      pill.id = 'tc-india-flag-pill';
      if (todayHasEvent) pill.classList.add('tc-flag-festive');
      pill.title = 'Built in India • Respecting All Nations (Tap for details)';
      pill.innerHTML = `<span class="tc-flag-pole" aria-hidden="true"></span>${getWavingFlagSvg(24, 16)}`;
      pill.addEventListener('click', window.openIndiaFlagModal);
    }

    if (window.innerWidth >= 768) {
      // Desktop: sit cleanly between Date/Time (row1) and T&C Update (row2)
      if (row2 && pill.parentElement !== outer) {
        outer.insertBefore(pill, row2);
      } else if (!row2 && pill.parentElement !== outer) {
        outer.appendChild(pill);
      }
    } else {
      // Mobile: sit right beside T&C NEWS HUB brand pill without pushing it aside
      const brand = row1.querySelector('[onclick*="switchMainTab"]') || row1.firstElementChild;
      if (brand && brand.nextElementSibling !== pill) {
        brand.insertAdjacentElement('afterend', pill);
      }
    }
  }

  function init() {
    injectStyles();
    ensureFlagModal();
    placeFlagResponsive();

    [150, 500, 1000].forEach((ms) => setTimeout(placeFlagResponsive, ms));
    window.addEventListener('resize', placeFlagResponsive);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.closeIndiaFlagModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
