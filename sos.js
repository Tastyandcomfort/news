/* sos.js — Offline-Ready India & Telangana Emergency Contacts + Private Family ICE */
(function () {
  const ICE_STORAGE_KEY = 'tc_ice_contacts_v1';

  const HELPLINES = [
    // Immediate SOS
    { cat: 'sos', num: '112', name: 'National Emergency (All-in-One)', desc: 'Police, Fire & Ambulance integrated emergency response across India.' },
    { cat: 'sos', num: '108', name: 'Ambulance / Medical Emergency', desc: '24x7 emergency ambulance & trauma medical support.' },
    { cat: 'sos', num: '101', name: 'Fire Service', desc: 'Fire & rescue emergency response.' },
    { cat: 'sos', num: '100', name: 'Police Control Room', desc: 'Direct police emergency control room.' },

    // Cyber Fraud, Safety & Care
    { cat: 'safety', num: '1930', name: 'Cyber Crime & UPI Fraud', desc: 'Report online financial/UPI scams immediately.', url: 'https://cybercrime.gov.in/' },
    { cat: 'safety', num: '181', name: 'Women Helpline', desc: '24x7 support for women facing distress or domestic abuse.' },
    { cat: 'safety', num: '1091', name: 'Women Police Helpline', desc: 'Direct police assistance for women safety.' },
    { cat: 'safety', num: '1098', name: 'Child Helpline', desc: 'Emergency care & protection for children in distress.' },
    { cat: 'safety', num: '14567', name: 'Senior Citizen Helpline (Elder Line)', desc: 'Support, legal guidance & rescue for elderly citizens.' },
    { cat: 'safety', num: '14416', name: 'Mental Health (Tele-MANAS)', desc: 'Free 24x7 confidential mental health counselling.' },

    // Telangana / Hyderabad Civic
    { cat: 'civic', num: '1070', name: 'HYDRAA Disaster & Rain Alert', desc: 'Telangana/Hyderabad flooding, waterlogging & disaster response.', url: 'https://hydraa.telangana.gov.in/' },
    { cat: 'civic', num: '040-21111111', name: 'GHMC Municipal Helpline', desc: 'Greater Hyderabad civic issues, fallen trees & sanitation.' },
    { cat: 'civic', num: '155313', name: 'HMWSSB Water & Sewerage', desc: 'Hyderabad water supply, pipeline leaks & drainage complaints.' },
    { cat: 'civic', num: '1912', name: 'Electricity / Power (TGSPDCL)', desc: 'Power outage, transformer fault & downed wire emergency.' },

    // Travel, Gas & Consumer
    { cat: 'utility', num: '1906', name: 'LPG Gas Leak Emergency', desc: '24x7 emergency helpline for domestic LPG cylinder/pipe leaks.' },
    { cat: 'utility', num: '139', name: 'Indian Railways Helpline', desc: 'Train security, medical help & passenger complaints.' },
    { cat: 'utility', num: '1033', name: 'National Highway Accident', desc: '24x7 highway accident ambulance & crane rescue.' },
    { cat: 'utility', num: '1915', name: 'National Consumer Helpline', desc: 'Report consumer fraud & unfair trade practices.', url: 'https://consumerhelpline.gov.in/' }
  ];

  let activeCat = 'all';
  let cachedCoords = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectSosStyles() {
    if (document.getElementById('tc-sos-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-sos-styles';
    style.textContent = `
      .tc-sos-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 8px;
        border-radius: 9999px;
        background: transparent;
        border: none;
        color: #ef4444;
        font-size: 0.74rem;
        font-weight: 800;
        letter-spacing: 0.35px;
        line-height: 1.2;
        cursor: pointer;
        transition: transform 0.18s ease, background 0.18s ease;
        flex-shrink: 0;
      }
      .tc-sos-pill:hover { background: rgba(255, 59, 48, 0.12); }
      .tc-sos-pill:active { transform: scale(0.94); }
      .tc-sos-pill--standalone {
        padding: 5px 12px;
        background: rgba(255, 59, 48, 0.14);
        border: 1px solid rgba(255, 59, 48, 0.42);
      }
      .tc-sos-dot {
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: #ef4444;
        box-shadow: 0 0 6px rgba(239, 68, 68, 0.8);
        animation: tcSosPulse 1.6s infinite ease-in-out;
        flex-shrink: 0;
      }
      .tc-sos-divider {
        width: 1px;
        height: 14px;
        background: var(--border-color, rgba(148, 163, 184, 0.35));
        margin: 0 4px;
        flex-shrink: 0;
      }
      @keyframes tcSosPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.3); opacity: 0.65; }
      }
    `;
    document.head.appendChild(style);
  }

  function injectSosButtonAndModal() {
    if (!document.getElementById('tc-sos-pill')) {
      const speedLabel = document.getElementById('net-speed-label');
      const speedBtn = speedLabel ? (speedLabel.closest('button, [onclick]') || speedLabel.parentElement) : null;

      if (speedBtn) {
        speedBtn.insertAdjacentHTML('beforebegin', `
          <button type="button" id="tc-sos-pill" onclick="openSosModal()" class="tc-sos-pill" title="Emergency &amp; Civic Helplines (Works Offline)">
            <span class="tc-sos-dot"></span>
            <span>SOS</span>
          </button>
          <span class="tc-sos-divider" aria-hidden="true"></span>
        `);
      } else {
        const solarPill = document.getElementById('apple-solar-pill');
        if (solarPill) {
          solarPill.insertAdjacentHTML('beforebegin', `
            <button type="button" id="tc-sos-pill" onclick="openSosModal()" class="tc-sos-pill tc-sos-pill--standalone" title="Emergency &amp; Civic Helplines (Works Offline)">
              <span class="tc-sos-dot"></span>
              <span>SOS</span>
            </button>
          `);
        }
      }
    }

    if (!document.getElementById('tc-sos-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="tc-sos-modal" class="hidden fixed inset-0 z-[134] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeSosModal()">
          <div class="apple-card max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-red-500/30 my-auto">
            <div class="flex items-center justify-between pb-3 border-b mb-3.5" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center text-sm font-bold border border-red-500/25">
                  <i class="fa-solid fa-phone-volume"></i>
                </div>
                <div>
                  <h3 class="text-sm font-extrabold text-red-500">Emergency &amp; Civic Helplines</h3>
                  <p class="text-[10.5px]" style="color: var(--text-sub);">1-Tap Dial • India &amp; Telangana • Works Offline</p>
                </div>
              </div>
              <button type="button" onclick="closeSosModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <!-- Private Family ICE Section (Stored only in this browser) -->
            <div class="p-3 rounded-2xl border border-red-500/25 bg-red-500/5 mb-3.5">
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-[11px] font-extrabold text-red-500 flex items-center gap-1.5"><i class="fa-solid fa-heart-pulse"></i> My Family ICE Contact (Private to This Device)</span>
                <div class="flex items-center gap-2.5">
                  <button type="button" onclick="toggleIceForm()" id="tc-ice-edit-btn" class="text-[10.5px] font-bold text-blue-500 hover:underline">Edit</button>
                  <button type="button" onclick="deleteIceContact()" id="tc-ice-delete-btn" class="hidden text-[10.5px] font-bold text-red-500 hover:underline">Delete</button>
                </div>
              </div>
              <div id="tc-ice-display"></div>
              <form id="tc-ice-form" onsubmit="saveIceContact(event)" class="hidden mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input type="text" id="tc-ice-name" required placeholder="Family Name (e.g. Mom)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                <input type="tel" id="tc-ice-phone" required placeholder="+91 98XXXXXXXX" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                <button type="submit" class="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold">Save ICE</button>
              </form>
            </div>

            <!-- Search & Category Pills -->
            <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl mb-3" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
              <i class="fa-solid fa-magnifying-glass text-xs" style="color: var(--text-sub);"></i>
              <input type="text" id="tc-sos-search" oninput="renderSosList()" placeholder="Search police, cyber, 1930, water, gas, power..." class="bg-transparent text-xs focus:outline-none w-full py-1" style="color: var(--text-main);">
            </div>

            <div id="tc-sos-pills" class="flex items-center gap-1.5 overflow-x-auto desktop-scrollbar pb-2 mb-3" style="-webkit-overflow-scrolling: touch;">
              <button type="button" onclick="setSosCategory('all', this)" class="choice-pill selected-red">All</button>
              <button type="button" onclick="setSosCategory('sos', this)" class="choice-pill">Immediate SOS</button>
              <button type="button" onclick="setSosCategory('safety', this)" class="choice-pill">Cyber &amp; Care</button>
              <button type="button" onclick="setSosCategory('civic', this)" class="choice-pill">Telangana / Hyd</button>
              <button type="button" onclick="setSosCategory('utility', this)" class="choice-pill">Gas, Rail &amp; Consumer</button>
            </div>

            <div id="tc-sos-list" class="space-y-2.5 max-h-[48vh] overflow-y-auto pr-1"></div>
          </div>
        </div>
      `);
    }
  }

  function loadIceContact() {
    try {
      const raw = JSON.parse(localStorage.getItem(ICE_STORAGE_KEY) || 'null');
      return raw && raw.phone ? raw : null;
    } catch { return null; }
  }

  function renderIceContact() {
    const box = document.getElementById('tc-ice-display');
    const editBtn = document.getElementById('tc-ice-edit-btn');
    const delBtn = document.getElementById('tc-ice-delete-btn');
    if (!box) return;
    const ice = loadIceContact();
    if (!ice) {
      if (editBtn) editBtn.textContent = '+ Add Family Contact';
      if (delBtn) delBtn.classList.add('hidden');
      box.innerHTML = `<p class="text-[11px]" style="color: var(--text-sub);">Save a personal emergency contact locally on your device for 1-tap calling &amp; SOS messaging.</p>`;
      return;
    }
    if (editBtn) editBtn.textContent = 'Edit';
    if (delBtn) delBtn.classList.remove('hidden');
    const tel = String(ice.phone).replace(/[^\d+]/g, '');
    box.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="text-xs font-bold" style="color: var(--text-main);">${esc(ice.name)} • <span class="text-red-500">${esc(ice.phone)}</span></div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <a href="tel:${esc(tel)}" class="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm"><i class="fa-solid fa-phone text-[9px]"></i> Call</a>
          <button type="button" onclick="sendIceSos('sms', this)" class="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm" title="Open SMS app with pre-filled SOS + location"><i class="fa-solid fa-comment-sms text-[9px]"></i> SOS SMS</button>
          <button type="button" onclick="sendIceSos('whatsapp', this)" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm" title="Open WhatsApp with pre-filled SOS + location"><i class="fa-brands fa-whatsapp text-[10px]"></i> WhatsApp</button>
        </div>
      </div>
    `;
  }

  function buildSosMessage(coords) {
    let msg = 'SOS! Emergency — I need urgent help. Please contact me immediately.';
    if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
      msg += `\nMy location: https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`;
    }
    return msg;
  }

  function openSosLink(mode, rawPhone, coords) {
    const tel = String(rawPhone).replace(/[^\d+]/g, '');
    const msg = buildSosMessage(coords);
    const encoded = encodeURIComponent(msg);

    if (mode === 'whatsapp') {
      let digits = tel.replace(/\D/g, '');
      if (digits.length === 10) digits = '91' + digits; // Default India country code for 10-digit numbers
      const waUrl = `https://wa.me/${digits}?text=${encoded}`;
      const win = window.open(waUrl, '_blank', 'noopener');
      if (!win) window.location.href = waUrl;
      return;
    }

    const sep = /iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?';
    window.location.href = `sms:${tel}${sep}body=${encoded}`;
  }

  window.sendIceSos = function (mode, btnEl) {
    const ice = loadIceContact();
    if (!ice || !ice.phone) return;

    if (cachedCoords || !navigator.geolocation) {
      openSosLink(mode, ice.phone, cachedCoords);
      return;
    }

    const oldHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[9px]"></i> Locating...';
    }

    let done = false;
    const finish = (coords) => {
      if (done) return;
      done = true;
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = oldHtml;
      }
      openSosLink(mode, ice.phone, coords);
    };

    const timer = setTimeout(() => finish(null), 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        cachedCoords = pos.coords;
        finish(pos.coords);
      },
      () => {
        clearTimeout(timer);
        finish(null);
      },
      { enableHighAccuracy: true, timeout: 1900, maximumAge: 60000 }
    );
  };

  window.toggleIceForm = function () {
    const form = document.getElementById('tc-ice-form');
    if (!form) return;
    form.classList.toggle('hidden');
    const ice = loadIceContact();
    if (ice && !form.classList.contains('hidden')) {
      document.getElementById('tc-ice-name').value = ice.name || '';
      document.getElementById('tc-ice-phone').value = ice.phone || '';
    }
  };

  window.saveIceContact = function (e) {
    e.preventDefault();
    const name = document.getElementById('tc-ice-name').value.trim();
    const phone = document.getElementById('tc-ice-phone').value.trim();
    if (!name || !phone) return;
    localStorage.setItem(ICE_STORAGE_KEY, JSON.stringify({ name, phone }));
    document.getElementById('tc-ice-form').classList.add('hidden');
    renderIceContact();
  };

  window.deleteIceContact = function () {
    localStorage.removeItem(ICE_STORAGE_KEY);
    const form = document.getElementById('tc-ice-form');
    if (form) form.classList.add('hidden');
    const nameInput = document.getElementById('tc-ice-name');
    const phoneInput = document.getElementById('tc-ice-phone');
    if (nameInput) nameInput.value = '';
    if (phoneInput) phoneInput.value = '';
    renderIceContact();
  };

  window.setSosCategory = function (cat, btnEl) {
    activeCat = cat;
    document.querySelectorAll('#tc-sos-pills .choice-pill').forEach(b => b.classList.remove('selected-red', 'selected'));
    if (btnEl) btnEl.classList.add('selected-red');
    window.renderSosList();
  };

  window.copySosNumber = async function (num, btnEl) {
    try {
      await navigator.clipboard.writeText(num);
      const old = btnEl.innerHTML;
      btnEl.innerHTML = '<i class="fa-solid fa-check text-green-500 text-[10px]"></i>';
      setTimeout(() => { btnEl.innerHTML = old; }, 1400);
    } catch {}
  };

  window.renderSosList = function () {
    const box = document.getElementById('tc-sos-list');
    if (!box) return;
    const q = (document.getElementById('tc-sos-search')?.value || '').trim().toLowerCase();
    const filtered = HELPLINES.filter(h =>
      (activeCat === 'all' || h.cat === activeCat) &&
      (!q || `${h.num} ${h.name} ${h.desc}`.toLowerCase().includes(q))
    );

    if (filtered.length === 0) {
      box.innerHTML = `<div class="p-4 text-center text-xs" style="color: var(--text-sub);">No matching helpline found.</div>`;
      return;
    }

    box.innerHTML = filtered.map(h => {
      const tel = h.num.replace(/[^\d+]/g, '');
      return `
        <div class="p-3 rounded-2xl border flex items-center justify-between gap-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
          <div class="min-w-0 flex-grow">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md bg-red-500/15 text-red-500 border border-red-500/30 text-xs font-black">${esc(h.num)}</span>
              <h4 class="text-xs font-extrabold" style="color: var(--text-main);">${esc(h.name)}</h4>
            </div>
            <p class="text-[11px] mt-1 leading-snug" style="color: var(--text-sub);">${esc(h.desc)}</p>
            ${h.url ? `<a href="${esc(h.url)}" target="_blank" rel="noopener" class="inline-block mt-1 text-[10.5px] font-bold text-blue-500 hover:underline">Official Portal ↗</a>` : ''}
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" onclick="copySosNumber('${esc(h.num)}', this)" class="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Copy number"><i class="fa-regular fa-copy text-[10px]"></i></button>
            <a href="tel:${esc(tel)}" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold shadow-sm flex items-center gap-1"><i class="fa-solid fa-phone text-[9px]"></i> Call</a>
          </div>
        </div>
      `;
    }).join('');
  };

  window.openSosModal = function () {
    renderIceContact();
    window.renderSosList();
    document.getElementById('tc-sos-modal')?.classList.remove('hidden');

    // Silently pre-cache GPS only if permission was already granted
    if (navigator.permissions && navigator.geolocation) {
      navigator.permissions.query({ name: 'geolocation' }).then((res) => {
        if (res.state === 'granted') {
          navigator.geolocation.getCurrentPosition(
            (pos) => { cachedCoords = pos.coords; },
            () => {},
            { maximumAge: 60000, timeout: 3000 }
          );
        }
      }).catch(() => {});
    }
  };

  window.closeSosModal = function () {
    document.getElementById('tc-sos-modal')?.classList.add('hidden');
  };

  function init() {
    injectSosStyles();
    injectSosButtonAndModal();
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.closeSosModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
