/* sos.js — Offline-Ready India & Telangana Emergency Contacts + GPS Readout + 3 ICE Contacts & Medical ID */
(function () {
  const ICE_STORAGE_KEY = 'tc_ice_contacts_v1';
  const MAX_ICE_CONTACTS = 3;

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
  let cachedAreaName = '';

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

            <!-- My Current Location Readout -->
            <div class="p-3 rounded-2xl border mb-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[11px] font-extrabold text-blue-500 flex items-center gap-1.5"><i class="fa-solid fa-location-crosshairs"></i> My Current Location (Read to 112 / 108)</span>
                <button type="button" onclick="refreshSosLocation(this)" id="tc-sos-loc-btn" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold flex items-center gap-1">
                  <i class="fa-solid fa-crosshairs text-[9px]"></i> Get GPS
                </button>
              </div>
              <div id="tc-sos-loc-box" class="mt-1.5 text-[11px]" style="color: var(--text-sub);">
                Tap "Get GPS" to read your exact coordinates &amp; nearby landmark.
              </div>
            </div>

            <!-- Private Family ICE Section (Up to 3 Contacts + Blood Group / Medical Note) -->
            <div class="p-3 rounded-2xl border border-red-500/25 bg-red-500/5 mb-3.5">
              <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <span class="text-[11px] font-extrabold text-red-500 flex items-center gap-1.5">
                  <i class="fa-solid fa-heart-pulse"></i> Family ICE (<span id="tc-ice-count">0</span>/3) &amp; Medical ID
                </span>
                <div class="flex items-center gap-2.5">
                  <button type="button" onclick="toggleMedicalForm()" class="text-[10.5px] font-bold text-rose-500 hover:underline">Blood / Note</button>
                  <button type="button" onclick="toggleIceForm()" id="tc-ice-add-btn" class="text-[10.5px] font-bold text-blue-500 hover:underline">+ Add Contact</button>
                </div>
              </div>

              <!-- Medical ID Display & Form -->
              <div id="tc-ice-medical-display" class="mb-2"></div>
              <form id="tc-ice-medical-form" onsubmit="saveMedicalInfo(event)" class="hidden mb-2.5 p-2 rounded-xl border grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs" style="background-color: var(--bg-card); border-color: var(--border-color);">
                <select id="tc-ice-blood" class="px-2 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                  <option value="">Blood Group</option>
                  <option value="A+">A+</option><option value="A-">A-</option>
                  <option value="B+">B+</option><option value="B-">B-</option>
                  <option value="O+">O+</option><option value="O-">O-</option>
                  <option value="AB+">AB+</option><option value="AB-">AB-</option>
                </select>
                <input type="text" id="tc-ice-note" maxlength="90" placeholder="Medical note / allergy (optional)" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                <button type="submit" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">Save Info</button>
              </form>

              <!-- Contacts List & Add Form -->
              <div id="tc-ice-display" class="space-y-2"></div>
              <form id="tc-ice-form" onsubmit="saveIceContact(event)" class="hidden mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input type="text" id="tc-ice-name" required placeholder="Name (e.g. Mom)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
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

            <div id="tc-sos-list" class="space-y-2.5 max-h-[40vh] overflow-y-auto pr-1"></div>
          </div>
        </div>
      `);
    }
  }

  /* ---------- Location Readout Helpers ---------- */
  function renderLocationBox(errorMsg) {
    const box = document.getElementById('tc-sos-loc-box');
    const btn = document.getElementById('tc-sos-loc-btn');
    if (!box) return;

    if (errorMsg) {
      box.innerHTML = `<span class="text-amber-500 font-semibold">${esc(errorMsg)}</span>`;
      return;
    }

    if (!cachedCoords) {
      box.innerHTML = `Tap "Get GPS" to read your exact coordinates &amp; nearby landmark.`;
      return;
    }

    if (btn) btn.innerHTML = `<i class="fa-solid fa-rotate text-[9px]"></i> Refresh`;

    const lat = cachedCoords.latitude.toFixed(6);
    const lng = cachedCoords.longitude.toFixed(6);
    const acc = cachedCoords.accuracy ? `±${Math.round(cachedCoords.accuracy)}m` : '';
    const mapUrl = `https://maps.google.com/?q=${lat},${lng}`;
    const copyPayload = `${lat}, ${lng}${cachedAreaName ? ' (' + cachedAreaName + ')' : ''} - ${mapUrl}`;

    box.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="min-w-0">
          <div class="font-extrabold text-xs" style="color: var(--text-main);">
            ${esc(lat)}, ${esc(lng)} ${acc ? `<span class="text-[10px] font-semibold" style="color: var(--text-sub);">(${esc(acc)})</span>` : ''}
          </div>
          ${cachedAreaName ? `<div class="text-[10.5px] mt-0.5 leading-snug" style="color: var(--text-sub);"><i class="fa-solid fa-map-pin text-red-500 mr-1"></i>${esc(cachedAreaName)}</div>` : ''}
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" onclick="copySosLocation('${esc(copyPayload)}', this)" class="px-2 py-1 rounded-lg border text-[10.5px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Copy</button>
          <a href="${esc(mapUrl)}" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-blue-600/15 text-blue-500 border border-blue-500/25 text-[10.5px] font-bold">Map ↗</a>
        </div>
      </div>
    `;
  }

  async function resolveAreaName(lat, lng) {
    if (!navigator.onLine) return;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`, {
        signal: ctrl.signal,
        headers: { 'Accept': 'application/json' }
      });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        const a = data.address || {};
        const parts = [a.suburb || a.neighbourhood || a.road, a.city || a.town || a.village || a.state_district, a.state].filter(Boolean);
        cachedAreaName = parts.join(', ') || (data.display_name ? data.display_name.split(',').slice(0, 3).join(',') : '');
        renderLocationBox();
      }
    } catch {}
  }

  window.refreshSosLocation = function (btnEl) {
    if (!navigator.geolocation) {
      renderLocationBox('GPS is not supported on this browser.');
      return;
    }
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[9px]"></i> Locating...';
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        cachedCoords = pos.coords;
        if (btnEl) btnEl.disabled = false;
        renderLocationBox();
        resolveAreaName(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.innerHTML = '<i class="fa-solid fa-crosshairs text-[9px]"></i> Retry GPS';
        }
        renderLocationBox('Location permission denied or GPS unavailable.');
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
    );
  };

  window.copySosLocation = async function (text, btnEl) {
    try {
      await navigator.clipboard.writeText(text);
      const old = btnEl.textContent;
      btnEl.textContent = 'Copied ✓';
      setTimeout(() => { btnEl.textContent = old; }, 1400);
    } catch {}
  };

  /* ---------- Multiple ICE Contacts (Up to 3) + Medical ID ---------- */
  function loadIceData() {
    try {
      const raw = JSON.parse(localStorage.getItem(ICE_STORAGE_KEY) || 'null');
      if (!raw) return { bloodGroup: '', medicalNote: '', contacts: [] };
      // Migrate old single-contact format { name, phone } -> new structure
      if (raw.phone && !Array.isArray(raw.contacts)) {
        return { bloodGroup: '', medicalNote: '', contacts: [{ name: raw.name || 'Family', phone: raw.phone }] };
      }
      return {
        bloodGroup: String(raw.bloodGroup || ''),
        medicalNote: String(raw.medicalNote || ''),
        contacts: Array.isArray(raw.contacts) ? raw.contacts.slice(0, MAX_ICE_CONTACTS) : []
      };
    } catch {
      return { bloodGroup: '', medicalNote: '', contacts: [] };
    }
  }

  function saveIceData(data) {
    localStorage.setItem(ICE_STORAGE_KEY, JSON.stringify({
      bloodGroup: data.bloodGroup || '',
      medicalNote: data.medicalNote || '',
      contacts: (data.contacts || []).slice(0, MAX_ICE_CONTACTS)
    }));
  }

  function renderIceSection() {
    const data = loadIceData();
    const box = document.getElementById('tc-ice-display');
    const medBox = document.getElementById('tc-ice-medical-display');
    const countEl = document.getElementById('tc-ice-count');
    const addBtn = document.getElementById('tc-ice-add-btn');
    if (!box) return;

    if (countEl) countEl.textContent = String(data.contacts.length);
    if (addBtn) addBtn.classList.toggle('hidden', data.contacts.length >= MAX_ICE_CONTACTS);

    if (medBox) {
      if (data.bloodGroup || data.medicalNote) {
        medBox.innerHTML = `
          <div class="flex items-center gap-2 flex-wrap text-[11px] p-2 rounded-xl border" style="background-color: var(--bg-card); border-color: var(--border-color);">
            ${data.bloodGroup ? `<span class="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 border border-rose-500/30 font-black">Blood: ${esc(data.bloodGroup)}</span>` : ''}
            ${data.medicalNote ? `<span style="color: var(--text-main);"><b>Note:</b> ${esc(data.medicalNote)}</span>` : ''}
          </div>
        `;
      } else {
        medBox.innerHTML = '';
      }
    }

    if (data.contacts.length === 0) {
      box.innerHTML = `<p class="text-[11px]" style="color: var(--text-sub);">Save up to 3 personal emergency contacts locally on this device for 1-tap calling &amp; SOS messaging.</p>`;
      return;
    }

    box.innerHTML = data.contacts.map((c, idx) => {
      const tel = String(c.phone).replace(/[^\d+]/g, '');
      return `
        <div class="flex items-center justify-between gap-2 flex-wrap p-2 rounded-xl border" style="background-color: var(--bg-card); border-color: var(--border-color);">
          <div class="text-xs font-bold min-w-0" style="color: var(--text-main);">
            ${esc(c.name)} • <span class="text-red-500">${esc(c.phone)}</span>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <a href="tel:${esc(tel)}" class="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold flex items-center gap-1"><i class="fa-solid fa-phone text-[9px]"></i> Call</a>
            <button type="button" onclick="sendIceSos(${idx}, 'sms', this)" class="px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[10.5px] font-bold flex items-center gap-1" title="Send SMS with location"><i class="fa-solid fa-comment-sms text-[9px]"></i> SMS</button>
            <button type="button" onclick="sendIceSos(${idx}, 'whatsapp', this)" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center gap-1" title="Send WhatsApp with location"><i class="fa-brands fa-whatsapp text-[10px]"></i> WA</button>
            <button type="button" onclick="deleteIceContact(${idx})" class="w-6 h-6 rounded-lg border text-red-500 hover:bg-red-500/10 flex items-center justify-center text-[10px]" style="border-color: var(--border-color);" title="Delete contact"><i class="fa-solid fa-trash-can"></i></button>
          </div>
        </div>
      `;
    }).join('');
  }

  function buildSosMessage(coords, bloodGroup) {
    let msg = 'SOS! Emergency — I need urgent help. Please contact me immediately.';
    if (bloodGroup) msg += `\nBlood Group: ${bloodGroup}`;
    if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
      msg += `\nMy location: https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`;
    }
    return msg;
  }

  function openSosLink(mode, rawPhone, coords, bloodGroup) {
    const tel = String(rawPhone).replace(/[^\d+]/g, '');
    const encoded = encodeURIComponent(buildSosMessage(coords, bloodGroup));

    if (mode === 'whatsapp') {
      let digits = tel.replace(/\D/g, '');
      if (digits.length === 10) digits = '91' + digits;
      const waUrl = `https://wa.me/${digits}?text=${encoded}`;
      const win = window.open(waUrl, '_blank', 'noopener');
      if (!win) window.location.href = waUrl;
      return;
    }

    const sep = /iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?';
    window.location.href = `sms:${tel}${sep}body=${encoded}`;
  }

  window.sendIceSos = function (idx, mode, btnEl) {
    const data = loadIceData();
    const contact = data.contacts[idx];
    if (!contact || !contact.phone) return;

    if (cachedCoords || !navigator.geolocation) {
      openSosLink(mode, contact.phone, cachedCoords, data.bloodGroup);
      return;
    }

    const oldHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[9px]"></i>';
    }

    let done = false;
    const finish = (coords) => {
      if (done) return;
      done = true;
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = oldHtml;
      }
      openSosLink(mode, contact.phone, coords, data.bloodGroup);
    };

    const timer = setTimeout(() => finish(null), 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        cachedCoords = pos.coords;
        renderLocationBox();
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
    if (form) form.classList.toggle('hidden');
  };

  window.toggleMedicalForm = function () {
    const form = document.getElementById('tc-ice-medical-form');
    if (!form) return;
    form.classList.toggle('hidden');
    if (!form.classList.contains('hidden')) {
      const data = loadIceData();
      document.getElementById('tc-ice-blood').value = data.bloodGroup || '';
      document.getElementById('tc-ice-note').value = data.medicalNote || '';
    }
  };

  window.saveMedicalInfo = function (e) {
    e.preventDefault();
    const data = loadIceData();
    data.bloodGroup = document.getElementById('tc-ice-blood').value;
    data.medicalNote = document.getElementById('tc-ice-note').value.trim();
    saveIceData(data);
    document.getElementById('tc-ice-medical-form').classList.add('hidden');
    renderIceSection();
  };

  window.saveIceContact = function (e) {
    e.preventDefault();
    const name = document.getElementById('tc-ice-name').value.trim();
    const phone = document.getElementById('tc-ice-phone').value.trim();
    if (!name || !phone) return;
    const data = loadIceData();
    if (data.contacts.length >= MAX_ICE_CONTACTS) return;
    data.contacts.push({ name, phone });
    saveIceData(data);
    document.getElementById('tc-ice-name').value = '';
    document.getElementById('tc-ice-phone').value = '';
    document.getElementById('tc-ice-form').classList.add('hidden');
    renderIceSection();
  };

  window.deleteIceContact = function (idx) {
    const data = loadIceData();
    data.contacts.splice(idx, 1);
    saveIceData(data);
    renderIceSection();
  };

  /* ---------- Helplines List ---------- */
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
    renderIceSection();
    renderLocationBox();
    window.renderSosList();
    document.getElementById('tc-sos-modal')?.classList.remove('hidden');

    if (navigator.permissions && navigator.geolocation) {
      navigator.permissions.query({ name: 'geolocation' }).then((res) => {
        if (res.state === 'granted') {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              cachedCoords = pos.coords;
              renderLocationBox();
              resolveAreaName(pos.coords.latitude, pos.coords.longitude);
            },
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
