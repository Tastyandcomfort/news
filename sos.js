
/* sos.js — Clean 3-Tab Offline-Ready Emergency Hub + Zero-Fail Storage + Bilingual ICE Card + 1-Tap Prepare for Offline Travel (Auto-Save ICE Card) */
(function () {
  const ICE_STORAGE_KEY = 'tc_ice_contacts_v1';
  const RIDE_STORAGE_KEY = 'tc_active_ride_v1';
  const TRIP_WP_FLAG_KEY = 'tc_trip_wp_used_v1';
  const LAST_LOC_STORAGE_KEY = 'tc_sos_last_loc_v1';
  const HIDE_NUMS_KEY = 'tc_ice_hide_nums_v1';
  const WP_POS_KEY = 'tc_wp_pos_v1';
  const WP_ALPHA_KEY = 'tc_wp_alpha_v1';
  const OFFLINE_PREP_KEY = 'tc_offline_travel_prep_v1';
  const DEFAULT_WALLPAPER_URL = './ice-bg.jpg';
  const DEFAULT_WP_CACHE_KEY = 'tc_ice_default_bg_v1';
  const CUSTOM_WP_BG_KEY = 'tc_ice_custom_bg_v1';
  const SAVED_CARD_CACHE_KEY = 'tc_ice_saved_card_v1';
  const WP_DB_NAME = 'tc_sos_media_db';
  const WP_STORE_NAME = 'wallpapers';
  const STATE_PREFIX = 'state:';
  const MAX_ICE_CONTACTS = 3;
  const SOS_TABS = ['call', 'ice', 'tools'];

  const SOS_STATE_KEYS = [
    ICE_STORAGE_KEY,
    RIDE_STORAGE_KEY,
    TRIP_WP_FLAG_KEY,
    LAST_LOC_STORAGE_KEY,
    HIDE_NUMS_KEY,
    WP_POS_KEY,
    WP_ALPHA_KEY,
    OFFLINE_PREP_KEY
  ];

  const PROTECTED_PREFIXES = [
    'tc_ice_', 'tc_active_ride_', 'tc_trip_', 'tc_sos_', 'tc_wp_',
    'tc_pref_', 'tc_ads_', 'tc_notif_', 'tc_offline_', 'firebase:'
  ];

  const PROTECTED_EXACT = new Set([
    ...SOS_STATE_KEYS,
    'theme', 'tc_theme', 'dark', 'lang', 'tc_lang'
  ]);

  const sosMemoryStore = Object.create(null);

  const ICE_LOCAL_LANGS = {
    te: { label: 'తెలుగు (Telugu)', prompt: 'అత్యవసర పరిస్థితి — దయచేసి కుటుంబానికి కాల్ చేయండి', blood: 'రక్త వర్గం' },
    hi: { label: 'हिन्दी (Hindi)', prompt: 'आपातकालीन स्थिति — कृपया परिवार को कॉल करें', blood: 'ब्लड ग्रुप' },
    ta: { label: 'தமிழ் (Tamil)', prompt: 'அவசர நிலை — தயவுசெய்து குடும்பத்திற்கு அழைக்கவும்', blood: 'ரத்த வகை' },
    kn: { label: 'ಕನ್ನಡ (Kannada)', prompt: 'ತುರ್ತು ಪರಿಸ್ಥಿತಿ — ದಯವಿಟ್ಟು ಕುಟುಂಬಕ್ಕೆ ಕರೆ ಮಾಡಿ', blood: 'ರಕ್ತದ ಗುಂಪು' },
    ml: { label: 'മലയാളം (Malayalam)', prompt: 'അടിയന്തര സാഹചര്യം — ദയവായി കുടുംബത്തെ വിളിക്കുക', blood: 'രക്തഗ്രൂപ്പ്' },
    mr: { label: 'मराठी (Marathi)', prompt: 'आणीबाणीची स्थिती — कृपया कुटुंबाला कॉल करा', blood: 'रक्तगट' },
    bn: { label: 'বাংলা (Bengali)', prompt: 'জরুরি অবস্থা — অনুগ্রহ করে পরিবারে কল করুন', blood: 'রক্তের গ্রুপ' }
  };

  const HELPLINES = [
    { cat: 'sos', num: '112', name: 'National Emergency (All-in-One)', desc: 'Police, Fire & Ambulance integrated emergency response across India.' },
    { cat: 'sos', num: '108', name: 'Ambulance / Medical Emergency', desc: '24x7 emergency ambulance & trauma medical support.' },
    { cat: 'sos', num: '101', name: 'Fire Service', desc: 'Fire & rescue emergency response.' },
    { cat: 'sos', num: '100', name: 'Police Control Room', desc: 'Direct police emergency control room.' },
    { cat: 'safety', num: '1930', name: 'Cyber Crime & UPI Fraud', desc: 'Report online financial/UPI scams immediately.', url: 'https://cybercrime.gov.in/' },
    { cat: 'safety', num: '181', name: 'Women Helpline', desc: '24x7 support for women facing distress or domestic abuse.' },
    { cat: 'safety', num: '1091', name: 'Women Police Helpline', desc: 'Direct police assistance for women safety.' },
    { cat: 'safety', num: '1098', name: 'Child Helpline', desc: 'Emergency care & protection for children in distress.' },
    { cat: 'safety', num: '14567', name: 'Senior Citizen Helpline (Elder Line)', desc: 'Support, legal guidance & rescue for elderly citizens.' },
    { cat: 'safety', num: '14416', name: 'Mental Health (Tele-MANAS)', desc: 'Free 24x7 confidential mental health counselling.' },
    { cat: 'civic', num: '1070', name: 'HYDRAA Disaster & Rain Alert', desc: 'Telangana/Hyderabad flooding, waterlogging & disaster response.', url: 'https://hydraa.telangana.gov.in/' },
    { cat: 'civic', num: '040-21111111', name: 'GHMC Municipal Helpline', desc: 'Greater Hyderabad civic issues, fallen trees & sanitation.' },
    { cat: 'civic', num: '155313', name: 'HMWSSB Water & Sewerage', desc: 'Hyderabad water supply, pipeline leaks & drainage complaints.' },
    { cat: 'civic', num: '1912', name: 'Electricity / Power (TGSPDCL)', desc: 'Power outage, transformer fault & downed wire emergency.' },
    { cat: 'utility', num: '1906', name: 'LPG Gas Leak Emergency', desc: '24x7 emergency helpline for domestic LPG cylinder/pipe leaks.' },
    { cat: 'utility', num: '139', name: 'Indian Railways Helpline', desc: 'Train security, medical help & passenger complaints.' },
    { cat: 'utility', num: '1033', name: 'National Highway Accident', desc: '24x7 highway accident ambulance & crane rescue.' },
    { cat: 'utility', num: '1915', name: 'National Consumer Helpline', desc: 'Report consumer fraud & unfair trade practices.', url: 'https://consumerhelpline.gov.in/' }
  ];

  const FIRST_AID_GUIDES = {
    cpr: {
      title: 'Cardiac Arrest / CPR (Adult)',
      dos: ['Call 108 / 112 immediately and put phone on speaker.', 'Place person flat on back on a firm surface.', 'Push hard & fast in center of chest: 100–120 pushes/min (depth ~2 inches).'],
      donts: ['Do NOT stop chest compressions until ambulance arrives or person breathes.', 'Do NOT give water or food to an unconscious person.']
    },
    snake: {
      title: 'Snakebite Emergency',
      dos: ['Keep the person calm and completely still; immobilize the bitten limb below heart level.', 'Remove rings, bangles, watches, or tight shoes near the bite immediately.', 'Rush to the nearest Govt/District Hospital with Anti-Snake Venom (call 108).'],
      donts: ['Do NOT cut the wound, suck out venom, or apply ice/herbs.', 'Do NOT tie a tight tourniquet (can cause limb loss).']
    },
    bleed: {
      title: 'Severe Bleeding & Choking',
      dos: ['Bleeding: Press firmly on wound with clean cloth/gauze for at least 10 minutes.', 'Choking (conscious adult): Give 5 firm back blows between shoulder blades, then 5 abdominal thrusts above navel.'],
      donts: ['Do NOT pull out any deeply stuck glass/metal object—pad around it.', 'Do NOT give water if someone is choking.']
    },
    burns: {
      title: 'Burns & Electric Shock',
      dos: ['Electric shock: Switch OFF main power or push wire away using dry wood/plastic BEFORE touching victim.', 'Burns: Cool under running room-temperature water for 15–20 minutes and cover loosely with clean cloth.'],
      donts: ['Do NOT apply toothpaste, butter, oil, ink, or ice on burns.', 'Do NOT burst burn blisters.']
    }
  };

  let activeSosTab = 'call';
  let activeCat = 'all';
  let activeToolCard = '';
  let activeFirstAidTab = 'cpr';
  let cachedCoords = null;
  let cachedAreaName = '';
  let cachedLocSavedAt = 0;
  let cachedLocIsStale = false;
  let cachedCustomBg = null;
  let cachedDefaultBg = null;
  let lastPrepReport = null;
  let offlineBoxHideTimer = null;
  let isCleanPreviewMode = false;
  let iceClockTimer = null;
  let whistleCtx = null;
  let whistleTimer = null;
  let isWhistleOn = false;
  let strobeTimer = null;
  let isStrobeOn = false;

  function isHideNumbersEnabled() {
    return safeStorageGet(HIDE_NUMS_KEY) !== 'false';
  }

  function buildBilingualIceLine(ice) {
    if (!ice) return '';
    const lang = ICE_LOCAL_LANGS[ice.localLang];
    const parts = [];
    if (lang) {
      parts.push(lang.prompt);
      if (ice.bloodGroup) parts.push(`${lang.blood}: ${ice.bloodGroup}`);
    }
    if (ice.localNote) parts.push(ice.localNote);
    return parts.join(' • ');
  }

  function updateIceLockClock() {
    const timeEl = document.getElementById('tc-ice-clock-time');
    const dateEl = document.getElementById('tc-ice-clock-date');
    if (!timeEl || !dateEl) return;
    const now = new Date();
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const h = now.getHours() % 12 || 12;
    const m = String(now.getMinutes()).padStart(2, '0');
    dateEl.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]}`;
    timeEl.textContent = `${h}:${m}`;
  }

  /* ---------- Offline ISO-18004 QR Encoder (EC Level L, Versions 1–16) ---------- */
  const QR_RS_L = [
    null,
    [7, 1, 19, 0, 0], [10, 1, 34, 0, 0], [15, 1, 55, 0, 0], [20, 1, 80, 0, 0],
    [26, 1, 108, 0, 0], [18, 2, 68, 0, 0], [20, 2, 78, 0, 0], [24, 2, 97, 0, 0],
    [30, 2, 116, 0, 0], [18, 2, 68, 2, 69], [20, 4, 81, 0, 0], [24, 2, 92, 2, 93],
    [26, 4, 107, 0, 0], [30, 3, 115, 1, 116], [22, 5, 87, 1, 88], [24, 5, 98, 1, 99]
  ];
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x; GF_LOG[x] = i;
      x <<= 1; if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();
  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }
  function rsGeneratorPoly(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0), factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= gfMul(poly[j], factor); }
      poly = next;
    }
    return poly;
  }
  function rsComputeEc(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount), res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
    }
    return res.slice(data.length);
  }
  function getAlignmentCoords(ver) {
    if (ver <= 1) return [];
    const intervals = Math.floor(ver / 7) + 1, distance = 4 * ver + 4;
    let step = Math.round(distance / intervals); step += (step & 1);
    const coords = [6];
    for (let i = 1; i <= intervals; i++) coords.push(6 + distance - step * (intervals - i));
    return coords;
  }
  function createQrMatrix(text) {
    const bytes = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(text)
      : Uint8Array.from(unescape(encodeURIComponent(text)).split('').map(c => c.charCodeAt(0)));
    let ver = 1;
    for (; ver <= 16; ver++) {
      const row = QR_RS_L[ver], totalData = row[1] * row[2] + row[3] * row[4];
      if (4 + (ver <= 9 ? 8 : 16) + bytes.length * 8 <= totalData * 8) break;
    }
    if (ver > 16) ver = 16;
    const [ecPerBlock, g1Count, g1Data, g2Count, g2Data] = QR_RS_L[ver];
    const totalData = g1Count * g1Data + g2Count * g2Data;
    const payload = bytes.slice(0, totalData - (ver <= 9 ? 2 : 3));
    const bits = [], pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(4, 4); pushBits(payload.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);
    const term = Math.min(4, totalData * 8 - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataBytes.push(b);
    }
    for (let p = 0; dataBytes.length < totalData; p++) dataBytes.push(p % 2 === 0 ? 0xec : 0x11);

    const dataBlocks = [], ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) { const blk = dataBytes.slice(offset, offset + g1Data); offset += g1Data; dataBlocks.push(blk); ecBlocks.push(rsComputeEc(blk, ecPerBlock)); }
    for (let i = 0; i < g2Count; i++) { const blk = dataBytes.slice(offset, offset + g2Data); offset += g2Data; dataBlocks.push(blk); ecBlocks.push(rsComputeEc(blk, ecPerBlock)); }
    const codewords = [], maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) for (let b = 0; b < dataBlocks.length; b++) if (i < dataBlocks[b].length) codewords.push(dataBlocks[b][i]);
    for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < ecBlocks.length; b++) codewords.push(ecBlocks[b][i]);

    const size = ver * 4 + 17;
    const baseMat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));
    const setFunc = (r, c, val) => { if (r >= 0 && r < size && c >= 0 && c < size) { baseMat[r][c] = val ? 1 : 0; reserved[r][c] = 1; } };
    const placeFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
        const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r0 + dr, c0 + dc, on);
      }
    };
    placeFinder(0, 0); placeFinder(0, size - 7); placeFinder(size - 7, 0);
    const align = getAlignmentCoords(ver);
    for (const rc of align) for (const cc of align) {
      if (reserved[rc][cc]) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setFunc(rc + dr, cc + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
    }
    for (let i = 8; i < size - 8; i++) { if (!reserved[6][i]) setFunc(6, i, i % 2 === 0); if (!reserved[i][6]) setFunc(i, 6, i % 2 === 0); }
    setFunc(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) { reserved[8][i] = 1; reserved[i][8] = 1; }
    for (let i = 0; i < 8; i++) { reserved[8][size - 1 - i] = 1; reserved[size - 1 - i][8] = 1; }
    if (ver >= 7) {
      let vd = ver << 12; for (let i = 5; i >= 0; i--) if ((vd >> (i + 12)) & 1) vd ^= (0x1f25 << i);
      const vBits = (ver << 12) | vd;
      for (let i = 0; i < 18; i++) { const bit = (vBits >> i) & 1, a = Math.floor(i / 3), b = size - 11 + (i % 3); setFunc(a, b, bit); setFunc(b, a, bit); }
    }
    let cwIdx = 0, bitIdx = 7, up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? (size - 1 - step) : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!reserved[r][c]) {
            let bit = 0;
            if (cwIdx < codewords.length) { bit = (codewords[cwIdx] >> bitIdx) & 1; bitIdx--; if (bitIdx < 0) { bitIdx = 7; cwIdx++; } }
            baseMat[r][c] = bit;
          }
        }
      }
      up = !up;
    }
    const applyMaskAndFormat = (maskId) => {
      const m = baseMat.map(row => Int8Array.from(row));
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (reserved[r][c]) continue;
        let inv = false;
        if (maskId === 0) inv = (r + c) % 2 === 0;
        else if (maskId === 1) inv = r % 2 === 0;
        else if (maskId === 2) inv = c % 3 === 0;
        else if (maskId === 3) inv = (r + c) % 3 === 0;
        else if (maskId === 4) inv = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        else if (maskId === 5) inv = ((r * c) % 2 + (r * c) % 3) === 0;
        else if (maskId === 6) inv = (((r * c) % 2 + (r * c) % 3) % 2) === 0;
        else inv = (((r + c) % 2 + (r * c) % 3) % 2) === 0;
        if (inv) m[r][c] ^= 1;
      }
      const fData = (1 << 3) | maskId;
      let fd = fData << 10; for (let i = 4; i >= 0; i--) if ((fd >> (i + 10)) & 1) fd ^= (0x537 << i);
      const fmt = ((fData << 10) | fd) ^ 0x5412;
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >> i) & 1;
        if (i < 6) m[i][8] = bit; else if (i < 8) m[i + 1][8] = bit; else m[size - 15 + i][8] = bit;
        if (i < 8) m[8][size - 1 - i] = bit; else if (i < 9) m[8][15 - i] = bit; else m[8][14 - i] = bit;
      }
      return m;
    };
    const scoreMatrix = (m) => {
      let pen = 0, dark = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 0; c < size; c++) {
          if (m[r][c]) dark++;
          if (c > 0) { if (m[r][c] === m[r][c - 1]) run++; else { if (run >= 5) pen += 3 + (run - 5); run = 1; } }
          if (r > 0 && c > 0 && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) pen += 3;
        }
        if (run >= 5) pen += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) { if (m[r][c] === m[r - 1][c]) run++; else { if (run >= 5) pen += 3 + (run - 5); run = 1; } }
        if (run >= 5) pen += 3 + (run - 5);
      }
      return pen + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
    };
    let bestMat = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) { const cand = applyMaskAndFormat(mask), s = scoreMatrix(cand); if (s < bestScore) { bestScore = s; bestMat = cand; } }
    return bestMat;
  }

  function drawQrOnCanvas(canvas, text, bg = '#ffffff', fg = '#0f172a') {
    if (!canvas || !text) return;
    const mat = createQrMatrix(text), n = mat.length, quiet = 4, total = n + quiet * 2;
    const scale = Math.max(4, Math.floor(340 / total)), pxSize = total * scale;
    canvas.width = pxSize; canvas.height = pxSize; canvas.style.imageRendering = 'pixelated';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, pxSize, pxSize);
    ctx.fillStyle = fg;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mat[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
  }

  function drawQrToCtx(ctx, text, x, y, sizePx) {
    const mat = createQrMatrix(text), n = mat.length, quiet = 4, total = n + quiet * 2;
    const scale = Math.max(2, Math.floor(sizePx / total)), drawSize = total * scale;
    const padX = Math.floor(x + (sizePx - drawSize) / 2), padY = Math.floor(y + (sizePx - drawSize) / 2);
    ctx.fillStyle = '#ffffff'; drawRoundRect(ctx, x, y, sizePx, sizePx, 16); ctx.fill();
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mat[r][c]) ctx.fillRect(padX + (c + quiet) * scale, padY + (r + quiet) * scale, scale, scale);
  }

  function encodeIceHash(obj) {
    const json = JSON.stringify(obj);
    const bytes = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(json)
      : Uint8Array.from(unescape(encodeURIComponent(json)).split('').map(c => c.charCodeAt(0)));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeIceHash(hashStr) {
    try {
      const b64 = hashStr.replace(/^#ice=/, '').replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '==='.slice((b64.length + 3) % 4);
      const bin = atob(pad), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      const json = typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(bytes) : decodeURIComponent(escape(bin));
      return JSON.parse(json);
    } catch { return null; }
  }

  function buildIceQrPayload(ice, ride) {
    const payload = {
      c: (ice.contacts || []).slice(0, 3).map(c => [String(c.name || 'ICE').slice(0, 24), String(c.phone || '').replace(/[^\d+]/g, '')])
    };
    if (ice.travellerName) payload.n = String(ice.travellerName).slice(0, 40);
    if (ice.travellerAge) payload.a = String(ice.travellerAge).slice(0, 4);
    if (ice.bloodGroup) payload.b = ice.bloodGroup;
    if (ice.medicalNote) payload.m = String(ice.medicalNote).slice(0, 80);
    if (ice.localLang && ICE_LOCAL_LANGS[ice.localLang]) payload.ll = ice.localLang;
    if (ice.localNote) payload.ln = String(ice.localNote).slice(0, 50);
    if (ride && (ride.vehicle || ride.from || ride.dest)) {
      if (ride.vehicle) payload.v = String(ride.vehicle).slice(0, 24);
      if (ride.from) payload.f = String(ride.from).split(',')[0].slice(0, 32);
      if (ride.dest) payload.d = String(ride.dest).split(',')[0].slice(0, 32);
      if (ride.startedAt) payload.t = ride.startedAt;
      if (ride.lat && ride.lng) payload.g = `${Number(ride.lat).toFixed(4)},${Number(ride.lng).toFixed(4)}`;
    }
    return `https://tastyandcomfort.github.io/news/#ice=${encodeIceHash(payload)}`;
  }

  function openScannedIceCardFromHash() {
    if (!window.location.hash || !window.location.hash.startsWith('#ice=')) return;
    const d = decodeIceHash(window.location.hash);
    if (!d) return;
    document.getElementById('tc-scanned-ice-modal')?.remove();
    const contacts = Array.isArray(d.c) ? d.c : [];
    const hasTraveller = Boolean(d.n || d.a);
    const hasTrip = Boolean(d.v || d.f || d.d);
    const hasMed = Boolean(d.b || d.m);
    const bilingualStr = buildBilingualIceLine({ localLang: d.ll || '', localNote: d.ln || '', bloodGroup: d.b || '' });
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-scanned-ice-modal" class="fixed inset-0 z-[200] flex items-center justify-center p-3 bg-slate-950/95 backdrop-blur-md overflow-y-auto">
        <div class="w-full max-w-md rounded-3xl bg-white text-slate-900 shadow-2xl border-2 border-red-600 overflow-hidden my-auto">
          <div class="bg-red-600 text-white px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <div class="text-sm font-black tracking-wide">IN CASE OF EMERGENCY (ICE)</div>
              <div class="text-[10px] text-red-100 font-extrabold">T&amp;C NEWS HUB • TRAVEL &amp; MEDICAL SAFETY</div>
            </div>
            <button type="button" onclick="document.getElementById('tc-scanned-ice-modal').remove(); history.replaceState(null, '', location.pathname + location.search);" class="w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center text-xs"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-4 space-y-3 text-xs">
            ${hasTraveller ? `
              <div class="p-3 rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div class="text-[9.5px] font-black uppercase tracking-wider text-slate-500">Traveller / Cardholder</div>
                  <div class="text-sm font-black text-slate-900">${esc(d.n || 'Not specified')}</div>
                </div>
                ${d.a ? `<span class="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-black">Age: ${esc(d.a)}</span>` : ''}
              </div>
            ` : ''}
            ${bilingualStr ? `
              <div class="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-extrabold text-amber-900 leading-snug">${esc(bilingualStr)}</div>
            ` : ''}
            ${hasTrip ? `
              <div class="p-3 rounded-2xl bg-red-50 border-2 border-red-300 space-y-1">
                ${d.t ? `<div class="text-[10px] font-black uppercase tracking-wider text-red-700">TRIP STARTED: ${esc(formatTripTimestamp(d.t))}</div>` : ''}
                ${d.f ? `<div class="text-xs font-black">From: <span>${esc(d.f)}</span></div>` : ''}
                ${d.d ? `<div class="text-xs font-black">To: <span>${esc(d.d)}</span></div>` : ''}
                ${d.v ? `<div class="text-sm font-black text-red-700">Cab / Auto: ${esc(d.v)}</div>` : ''}
                ${d.g ? `<a href="https://maps.google.com/?q=${esc(d.g)}" target="_blank" rel="noopener" class="inline-block text-[11px] font-extrabold text-blue-600 underline">GPS: ${esc(d.g)} (Map ↗)</a>` : ''}
              </div>
            ` : ''}
            ${hasMed ? `
              <div class="p-3 rounded-2xl bg-rose-50 border border-rose-300 space-y-1">
                ${d.b ? `<div class="text-xs font-black text-rose-700">Blood Group: ${esc(d.b)}</div>` : ''}
                ${d.m ? `<div class="text-xs font-bold"><b>Medical Note:</b> ${esc(d.m)}</div>` : ''}
              </div>
            ` : ''}
            <div class="space-y-2">
              <div class="text-[10px] font-black uppercase tracking-wider text-slate-700">Emergency Contacts (1-Tap Call)</div>
              ${contacts.map(([name, phone]) => {
                const tel = String(phone || '').replace(/[^\d+]/g, '');
                return `
                  <div class="p-2.5 rounded-2xl bg-slate-50 border border-slate-300 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-black text-slate-900 truncate">${esc(name)}</div>
                      <div class="text-sm font-black text-red-700">${esc(phone)}</div>
                    </div>
                    <a href="tel:${esc(tel)}" class="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center gap-1.5 flex-shrink-0 shadow">
                      <i class="fa-solid fa-phone text-[10px]"></i> Call
                    </a>
                  </div>
                `;
              }).join('') || `<div class="text-slate-500 font-bold">No contacts included.</div>`}
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <a href="tel:112" class="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black text-center shadow">Call 112 (Emergency)</a>
              <a href="tel:181" class="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black text-center shadow">Call 181 (Women)</a>
            </div>
          </div>
        </div>
      </div>
    `);
  }

  /* ---------- IndexedDB & Zero-Fail Storage Helpers ---------- */
  function openWpDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
      const req = indexedDB.open(WP_DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(WP_STORE_NAME)) req.result.createObjectStore(WP_STORE_NAME); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGetKey(storeKey) {
    try {
      const db = await openWpDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(WP_STORE_NAME, 'readonly'), req = tx.objectStore(WP_STORE_NAME).get(storeKey);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch { return null; }
  }
  async function idbSetKey(storeKey, dataVal) {
    try {
      const db = await openWpDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(WP_STORE_NAME, 'readwrite');
        tx.objectStore(WP_STORE_NAME).put(dataVal, storeKey);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch { return false; }
  }
  async function idbDeleteKey(storeKey) {
    try {
      const db = await openWpDb();
      await new Promise((resolve) => {
        const tx = db.transaction(WP_STORE_NAME, 'readwrite');
        tx.objectStore(WP_STORE_NAME).delete(storeKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {}
  }

  async function idbGetCustomBg() {
    if (cachedCustomBg) return cachedCustomBg;
    cachedCustomBg = await idbGetKey(CUSTOM_WP_BG_KEY);
    return cachedCustomBg;
  }
  async function idbSetCustomBg(dataUrl) {
    cachedCustomBg = dataUrl;
    return idbSetKey(CUSTOM_WP_BG_KEY, dataUrl);
  }
  async function idbGetDefaultBg() {
    if (cachedDefaultBg) return cachedDefaultBg;
    cachedDefaultBg = await idbGetKey(DEFAULT_WP_CACHE_KEY);
    return cachedDefaultBg;
  }
  async function idbClearCustomBg() {
    cachedCustomBg = null;
    try { localStorage.removeItem(CUSTOM_WP_BG_KEY); } catch {}
    await idbDeleteKey(CUSTOM_WP_BG_KEY);
  }

  async function cacheDefaultWallpaperToIdb() {
    try {
      const existing = await idbGetDefaultBg();
      if (existing) return existing;
      if (!navigator.onLine) return null;
      const img = await loadImageSafe(DEFAULT_WALLPAPER_URL, 3500);
      if (!img) return null;
      const off = document.createElement('canvas');
      off.width = 1080; off.height = 2400;
      drawImageCover(off.getContext('2d'), img, 0, 0, 1080, 2400);
      const dataUrl = off.toDataURL('image/jpeg', 0.84);
      cachedDefaultBg = dataUrl;
      await idbSetKey(DEFAULT_WP_CACHE_KEY, dataUrl);
      return dataUrl;
    } catch { return null; }
  }

  function isProtectedStorageKey(k) {
    if (!k) return true;
    if (PROTECTED_EXACT.has(k)) return true;
    if (PROTECTED_PREFIXES.some((p) => k.startsWith(p))) return true;
    if (/^(theme|lang|dark|auth|token|user|uid|consent)/i.test(k)) return true;
    return false;
  }

  function tryEvictExpendableCacheForKey(targetKey, targetVal) {
    try {
      const legacyBg = localStorage.getItem(CUSTOM_WP_BG_KEY);
      if (legacyBg) {
        idbSetCustomBg(legacyBg).catch(() => {});
        localStorage.removeItem(CUSTOM_WP_BG_KEY);
        localStorage.setItem(targetKey, targetVal);
        return true;
      }
    } catch {}

    try {
      const candidates = Object.keys(localStorage)
        .filter((k) => k !== targetKey && !isProtectedStorageKey(k))
        .map((k) => {
          const len = (localStorage.getItem(k) || '').length;
          const looksCache = /cache|feed|rss|news|epaper|article|video|weather|json|html/i.test(k);
          return { k, len, looksCache };
        })
        .filter((x) => x.len > 2048 || x.looksCache)
        .sort((a, b) => (b.looksCache - a.looksCache) || (b.len - a.len));

      for (const item of candidates) {
        localStorage.removeItem(item.k);
        try {
          localStorage.setItem(targetKey, targetVal);
          return true;
        } catch {}
      }
    } catch {}
    return false;
  }

  function safeStorageGet(key) {
    if (Object.prototype.hasOwnProperty.call(sosMemoryStore, key)) {
      return sosMemoryStore[key];
    }
    try {
      const v = localStorage.getItem(key);
      if (v !== null) sosMemoryStore[key] = v;
      return v;
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    const strVal = String(value);
    sosMemoryStore[key] = strVal;
    idbSetKey(STATE_PREFIX + key, strVal).catch(() => {});

    try {
      localStorage.setItem(key, strVal);
      return true;
    } catch {
      if (tryEvictExpendableCacheForKey(key, strVal)) return true;
      try { localStorage.removeItem(key); } catch {}
      return true;
    }
  }

  function safeStorageRemove(key) {
    delete sosMemoryStore[key];
    idbDeleteKey(STATE_PREFIX + key).catch(() => {});
    try { localStorage.removeItem(key); } catch {}
  }

  async function hydrateSosStateFromIdb() {
    let updated = false;
    for (const key of SOS_STATE_KEYS) {
      let lsVal = null;
      try { lsVal = localStorage.getItem(key); } catch {}
      const idbVal = await idbGetKey(STATE_PREFIX + key);

      if (idbVal !== null && idbVal !== undefined) {
        const strIdb = String(idbVal);
        if (lsVal === null || lsVal !== strIdb) {
          sosMemoryStore[key] = strIdb;
          try { localStorage.setItem(key, strIdb); } catch {}
          updated = true;
        }
      } else if (lsVal !== null) {
        sosMemoryStore[key] = lsVal;
        idbSetKey(STATE_PREFIX + key, lsVal).catch(() => {});
      }
    }
    if (updated) {
      restoreLastLocationIfEmpty();
      renderActiveRideBar();
      const modal = document.getElementById('tc-sos-modal');
      if (modal && !modal.classList.contains('hidden')) {
        renderLocationBox();
        renderIceSection();
        renderSosRideSection();
        renderOfflineTravelBox();
      }
    }
  }

  async function migrateLegacyCustomBg() {
    try {
      const legacy = localStorage.getItem(CUSTOM_WP_BG_KEY);
      if (legacy) { await idbSetCustomBg(legacy); localStorage.removeItem(CUSTOM_WP_BG_KEY); }
      else await idbGetCustomBg();
    } catch { try { localStorage.removeItem(CUSTOM_WP_BG_KEY); } catch {} }
    await cacheDefaultWallpaperToIdb();
  }

  async function resolveWallpaperImageAndUrl() {
    let customSrc = await idbGetCustomBg();
    if (!customSrc) {
      try { customSrc = localStorage.getItem(CUSTOM_WP_BG_KEY); } catch {}
    }
    if (customSrc) {
      const img = await loadImageSafe(customSrc, 4500);
      if (img) return { url: customSrc, img, isCustom: true };
    }

    const defaultCached = await idbGetDefaultBg();
    if (defaultCached) {
      const img = await loadImageSafe(defaultCached, 4500);
      if (img) return { url: defaultCached, img, isCustom: Boolean(customSrc) };
    }

    const netTimeout = navigator.onLine ? 2500 : 600;
    const netDefaultImg = await loadImageSafe(DEFAULT_WALLPAPER_URL, netTimeout);
    if (netDefaultImg) {
      cacheDefaultWallpaperToIdb();
      return { url: DEFAULT_WALLPAPER_URL, img: netDefaultImg, isCustom: false };
    }

    return { url: '', img: null, isCustom: Boolean(customSrc) };
  }

  function esc(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatTripTimestamp(ms) {
    const d = new Date(ms || Date.now()), months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let hrs = d.getHours(); const ampm = hrs >= 12 ? 'PM' : 'AM'; hrs = hrs % 12 || 12;
    return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()} | ${String(hrs).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} ${ampm}`;
  }
  function formatTimeAgo(ms) {
    if (!ms) return '';
    const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const hrs = Math.floor(diffMin / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  /* ---------- Persistent Offline-Safe GPS Helpers ---------- */
  function saveLastLocation(coords, areaName) {
    if (!coords) return;
    cachedLocSavedAt = Date.now();
    cachedLocIsStale = false;
    safeStorageSet(LAST_LOC_STORAGE_KEY, JSON.stringify({
      latitude: Number(coords.latitude),
      longitude: Number(coords.longitude),
      accuracy: coords.accuracy ? Math.round(coords.accuracy) : null,
      areaName: areaName || cachedAreaName || '',
      savedAt: cachedLocSavedAt
    }));
  }

  function restoreLastLocationIfEmpty() {
    if (cachedCoords) return;
    try {
      const raw = JSON.parse(safeStorageGet(LAST_LOC_STORAGE_KEY) || 'null');
      if (raw && typeof raw.latitude === 'number' && typeof raw.longitude === 'number') {
        cachedCoords = { latitude: raw.latitude, longitude: raw.longitude, accuracy: raw.accuracy || null };
        cachedAreaName = raw.areaName || '';
        cachedLocSavedAt = raw.savedAt || 0;
        cachedLocIsStale = true;
      }
    } catch {}
  }

  function requestBestGpsPosition({ highTimeout = 12000, lowTimeout = 6000 } = {}) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject({ code: 2, message: 'GPS not supported on this browser.' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(pos.coords),
        (err) => {
          if (err && err.code === 1) {
            reject(err);
            return;
          }
          navigator.geolocation.getCurrentPosition(
            (pos2) => resolve(pos2.coords),
            (err2) => reject(err2 || err),
            { enableHighAccuracy: false, timeout: lowTimeout, maximumAge: 300000 }
          );
        },
        { enableHighAccuracy: true, timeout: highTimeout, maximumAge: 60000 }
      );
    });
  }

  function injectSosStyles() {
    if (document.getElementById('tc-sos-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-sos-styles';
    style.textContent = `
      .tc-sos-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 9999px; background: transparent; border: none; color: #ef4444; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.35px; line-height: 1.2; cursor: pointer; transition: transform 0.18s ease, background 0.18s ease; flex-shrink: 0; }
      .tc-sos-pill:hover { background: rgba(255, 59, 48, 0.12); }
      .tc-sos-pill:active { transform: scale(0.94); }
      .tc-sos-pill--standalone { padding: 5px 12px; background: rgba(255, 59, 48, 0.14); border: 1px solid rgba(255, 59, 48, 0.42); }
      .tc-sos-dot { width: 7px; height: 7px; border-radius: 9999px; background: #ef4444; box-shadow: 0 0 6px rgba(239, 68, 68, 0.8); animation: tcSosPulse 1.6s infinite ease-in-out; flex-shrink: 0; }
      .tc-sos-divider { width: 1px; height: 14px; background: var(--border-color, rgba(148, 163, 184, 0.35)); margin: 0 4px; flex-shrink: 0; }

      /* Clean 3-Tab Segmented Pager */
      .tc-sos-seg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 14px; background: var(--bg-sub, #f1f5f9); border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25)); margin-bottom: 10px; }
      .tc-sos-seg-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 7.5px 6px; border-radius: 10px; font-size: 11.5px; font-weight: 800; color: var(--text-sub); background: transparent; border: none; cursor: pointer; white-space: nowrap; transition: background-color 0.18s ease, color 0.18s ease, transform 0.12s ease; }
      .tc-sos-seg-btn:active { transform: scale(0.97); }
      .tc-sos-seg-btn.active { background: #dc2626; color: #ffffff; box-shadow: 0 2px 8px rgba(220, 38, 38, 0.3); }
      .tc-sos-tab-dot { width: 6px; height: 6px; border-radius: 9999px; background: #ef4444; box-shadow: 0 0 6px rgba(239, 68, 68, 0.85); animation: tcSosPulse 1.4s infinite ease-in-out; flex-shrink: 0; }
      .tc-sos-seg-btn.active .tc-sos-tab-dot { background: #fde047; }

      #tc-sos-viewport { width: 100%; overflow: hidden; touch-action: pan-y; transition: height 0.2s cubic-bezier(0.22, 1, 0.36, 1); }
      #tc-sos-track { display: flex; align-items: flex-start; width: 300%; transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
      .tc-sos-slide { width: 33.333333%; flex: 0 0 33.333333%; box-sizing: border-box; max-height: 62vh; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; scrollbar-width: thin; padding: 1px 2px 4px; }
      .tc-sos-slide::-webkit-scrollbar { width: 4px; }
      .tc-sos-slide::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.45); border-radius: 999px; }

      /* Quick Emergency Dial Grid */
      .tc-sos-quick-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-bottom: 10px; }
      .tc-sos-quick-call { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 8px 4px; border-radius: 14px; border: 1px solid rgba(239, 68, 68, 0.28); background: rgba(239, 68, 68, 0.08); text-decoration: none; transition: transform 0.12s ease, background-color 0.15s ease; }
      .tc-sos-quick-call:hover { background: rgba(239, 68, 68, 0.15); }
      .tc-sos-quick-call:active { transform: scale(0.95); }
      .tc-sos-quick-num { font-size: 14px; font-weight: 900; color: #ef4444; line-height: 1.1; }
      .tc-sos-quick-lbl { font-size: 9.5px; font-weight: 700; color: var(--text-sub); line-height: 1.15; }

      /* Tools Accordion Cards */
      .tc-tool-card { border-radius: 16px; border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25)); background-color: var(--bg-sub, #f1f5f9); overflow: hidden; transition: border-color 0.16s ease; }
      .tc-tool-card.open { border-color: rgba(239, 68, 68, 0.45); }
      .tc-tool-head { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 12px; background: transparent; border: none; cursor: pointer; text-align: left; }
      .tc-tool-body { padding: 0 12px 12px; border-top: 1px solid var(--border-color, rgba(148, 163, 184, 0.2)); padding-top: 10px; }

      .tc-ride-bar { position: fixed; bottom: 12px; left: 50%; transform: translateX(-50%); z-index: 132; width: min(95vw, 600px); display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 12px; border-radius: 16px; background: rgba(185, 28, 28, 0.96); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.25); box-shadow: 0 12px 30px rgba(185, 28, 28, 0.4); }
      .tc-wp-opt-pill { flex: 1 1 0%; text-align: center; padding: 5px 6px; border-radius: 9999px; font-size: 10.5px; font-weight: 800; border: 1px solid rgba(255, 255, 255, 0.22); background: rgba(255, 255, 255, 0.10); color: #e2e8f0; cursor: pointer; transition: all 0.15s ease; white-space: nowrap; }
      .tc-wp-opt-pill:hover { background: rgba(255, 255, 255, 0.22); }
      .tc-wp-opt-pill.active { background: #2563eb; border-color: #60a5fa; color: #ffffff; }
      @keyframes tcSosPulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.65; } }
    `;
    document.head.appendChild(style);
  }

  function injectSosButtonAndModal() {
    if (!document.getElementById('tc-sos-pill')) {
      const speedLabel = document.getElementById('net-speed-label');
      const speedBtn = speedLabel ? (speedLabel.closest('button, [onclick]') || speedLabel.parentElement) : null;
      if (speedBtn) {
        speedBtn.insertAdjacentHTML('beforebegin', `<button type="button" id="tc-sos-pill" onclick="openSosModal()" class="tc-sos-pill" title="Emergency &amp; Helplines (Works Offline)"><span class="tc-sos-dot"></span><span>SOS</span></button><span class="tc-sos-divider" aria-hidden="true"></span>`);
      } else {
        const solarPill = document.getElementById('apple-solar-pill');
        if (solarPill) solarPill.insertAdjacentHTML('beforebegin', `<button type="button" id="tc-sos-pill" onclick="openSosModal()" class="tc-sos-pill tc-sos-pill--standalone" title="Emergency &amp; Helplines (Works Offline)"><span class="tc-sos-dot"></span><span>SOS</span></button>`);
      }
    }

    if (!document.getElementById('tc-sos-modal')) {
      const langOptions = Object.keys(ICE_LOCAL_LANGS).map(k => `<option value="${k}">${esc(ICE_LOCAL_LANGS[k].label)}</option>`).join('');
      document.body.insertAdjacentHTML('beforeend', `
        <div id="tc-sos-modal" class="hidden fixed inset-0 z-[134] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md overflow-y-auto" onclick="if(event.target===this) closeSosModal()">
          <div class="apple-card max-w-lg w-full p-4 sm:p-5 shadow-2xl border border-red-500/30 my-auto overflow-hidden">
            <div class="flex items-center justify-between pb-3 border-b mb-3" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center text-sm font-bold border border-red-500/25"><i class="fa-solid fa-phone-volume"></i></div>
                <div>
                  <h3 class="text-sm font-extrabold text-red-500">Emergency &amp; Safety Hub</h3>
                  <p class="text-[10.5px]" style="color: var(--text-sub);">• Stay Safe</p>
                </div>
              </div>
              <button type="button" onclick="closeSosModal()" aria-label="Close SOS" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div id="tc-sos-tabs" class="tc-sos-seg" role="tablist">
              <button type="button" data-sostab="call" onclick="tcSwitchSosTab('call')" class="tc-sos-seg-btn active"><i class="fa-solid fa-phone"></i><span>SOS Call</span></button>
              <button type="button" data-sostab="ice" onclick="tcSwitchSosTab('ice')" class="tc-sos-seg-btn"><i class="fa-solid fa-id-card"></i><span>ICE &amp; Ride</span><span id="tc-sos-ride-dot" class="tc-sos-tab-dot hidden"></span></button>
              <button type="button" data-sostab="tools" onclick="tcSwitchSosTab('tools')" class="tc-sos-seg-btn"><i class="fa-solid fa-kit-medical"></i><span>Tools</span></button>
            </div>

            <div id="tc-sos-viewport">
              <div id="tc-sos-track">
                <!-- TAB 1: SOS CALL & GPS -->
                <div id="tc-sos-panel-call" class="tc-sos-slide">
                  <div class="p-3 rounded-2xl border mb-2.5" style="background-color: var(--bg-sub); border-color: var(--border-color);">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <span class="text-[11px] font-extrabold text-blue-500 flex items-center gap-1.5"><i class="fa-solid fa-location-crosshairs"></i> My Current Location (Inform to 112 / 108)</span>
                      <button type="button" onclick="refreshSosLocation(this)" id="tc-sos-loc-btn" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold flex items-center gap-1"><i class="fa-solid fa-crosshairs text-[9px]"></i> Get GPS</button>
                    </div>
                    <div id="tc-sos-loc-box" class="mt-1.5 text-[11px]" style="color: var(--text-sub);">Tap "Get GPS" to read your exact coordinates &amp; nearby landmark.</div>
                  </div>

                  <div class="tc-sos-quick-grid">
                    <a href="tel:112" class="tc-sos-quick-call"><span class="tc-sos-quick-num">112</span><span class="tc-sos-quick-lbl">All SOS</span></a>
                    <a href="tel:108" class="tc-sos-quick-call"><span class="tc-sos-quick-num">108</span><span class="tc-sos-quick-lbl">Ambulance</span></a>
                    <a href="tel:181" class="tc-sos-quick-call"><span class="tc-sos-quick-num">181</span><span class="tc-sos-quick-lbl">Women</span></a>
                    <a href="tel:100" class="tc-sos-quick-call"><span class="tc-sos-quick-num">100</span><span class="tc-sos-quick-lbl">Police</span></a>
                  </div>

                  <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl mb-2.5" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
                    <i class="fa-solid fa-magnifying-glass text-xs" style="color: var(--text-sub);"></i>
                    <input type="text" id="tc-sos-search" oninput="renderSosList()" placeholder="Search police, cyber, 1930, water, gas, power..." class="bg-transparent text-xs focus:outline-none w-full py-1" style="color: var(--text-main);">
                  </div>

                  <div id="tc-sos-pills" class="flex items-center gap-1.5 overflow-x-auto desktop-scrollbar pb-2 mb-2.5" style="-webkit-overflow-scrolling: touch;">
                    <button type="button" onclick="setSosCategory('all', this)" class="choice-pill selected-red">All</button>
                    <button type="button" onclick="setSosCategory('sos', this)" class="choice-pill">Immediate SOS</button>
                    <button type="button" onclick="setSosCategory('safety', this)" class="choice-pill">Cyber &amp; Care</button>
                    <button type="button" onclick="setSosCategory('civic', this)" class="choice-pill">Telangana / Hyd</button>
                    <button type="button" onclick="setSosCategory('utility', this)" class="choice-pill">Gas, Rail &amp; Consumer</button>
                  </div>

                  <div id="tc-sos-list" class="space-y-2"></div>
                </div>

                <!-- TAB 2: ICE CARD & SHARE RIDE -->
                <div id="tc-sos-panel-ice" class="tc-sos-slide space-y-3">
                  <div class="p-3 rounded-2xl border border-red-500/25 bg-red-500/5">
                    <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <span class="text-[11px] font-extrabold text-red-500 flex items-center gap-1.5"><i class="fa-solid fa-heart-pulse"></i> Traveller &amp; Contacts (<span id="tc-ice-count">0</span>/3)</span>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <button type="button" onclick="toggleMedicalForm()" id="tc-ice-med-btn" class="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/35 text-[10.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition-transform">+ Traveller / Blood</button>
                        <button type="button" onclick="toggleIceForm()" id="tc-ice-add-btn" class="px-2.5 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 text-blue-600 dark:text-blue-400 border border-blue-500/35 text-[10.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition-transform">+ Add Contact</button>
                      </div>
                    </div>

                    <div id="tc-ice-medical-display" class="mb-2"></div>
                    <form id="tc-ice-medical-form" onsubmit="saveMedicalInfo(event)" class="hidden mb-2.5 p-2.5 rounded-xl border space-y-2 text-xs" style="background-color: var(--bg-card); border-color: var(--border-color);">
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input type="text" id="tc-ice-traveller-name" required maxlength="50" oninput="document.getElementById('tc-ice-med-err')?.classList.add('hidden')" placeholder="Traveller Name * (Mandatory)" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                        <input type="number" id="tc-ice-traveller-age" min="1" max="120" placeholder="Age (Optional)" class="px-2.5 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select id="tc-ice-blood" class="px-2 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                          <option value="">Blood Group (Opt)</option>
                          <option value="A+">A+</option><option value="A-">A-</option><option value="B+">B+</option><option value="B-">B-</option>
                          <option value="O+">O+</option><option value="O-">O-</option><option value="AB+">AB+</option><option value="AB-">AB-</option>
                        </select>
                        <input type="text" id="tc-ice-note" maxlength="90" placeholder="Medical note Blind/Deaf/Heart (Opt)" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <select id="tc-ice-local-lang" class="sm:col-span-2 px-2 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                          <option value="">Bilingual ICE Line (Optional)</option>
                          ${langOptions}
                        </select>
                        <input type="text" id="tc-ice-local-note" maxlength="60" placeholder="Local note (తెలుగు/हिन्दी Opt)" class="px-2.5 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                        <button type="submit" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">Save Info</button>
                      </div>
                      <div id="tc-ice-med-err" class="hidden text-[11px] font-bold text-red-500"></div>
                    </form>

                    <div id="tc-ice-display" class="space-y-2 mb-2.5"></div>
                    <form id="tc-ice-form" onsubmit="saveIceContact(event)" class="hidden mb-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <input type="text" id="tc-ice-name" required placeholder="Name (e.g. Mom)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                      <input type="tel" id="tc-ice-phone" required placeholder="+91 98XXXXXXXX" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                      <button type="submit" class="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold">Save ICE</button>
                    </form>

                    <div class="space-y-2">
                      <button type="button" onclick="openFullScreenIceCard()" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform">
                        <i class="fa-solid fa-id-card"></i> View &amp; Download ICE Lock-Screen Card
                      </button>
                      <button type="button" id="tc-offline-prep-btn" onclick="prepareOfflineTravel(this)" class="w-full py-2 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 text-blue-600 dark:text-blue-400 border border-blue-500/35 text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform">
                        <i class="fa-solid fa-shield-halved"></i> Prepare for Offline Travel &amp; Auto-Save ICE
                      </button>
                      <div id="tc-offline-travel-box" class="hidden p-2.5 rounded-xl border text-[11px] space-y-1.5" style="background-color: var(--bg-card); border-color: var(--border-color);"></div>
                    </div>
                  </div>

                  <div id="tc-sos-ride-card" class="p-3 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);"></div>
                </div>

                <!-- TAB 3: TOOLS (FIRST AID, NEARBY GPS, LOST / UPI) -->
                <div id="tc-sos-panel-tools" class="tc-sos-slide space-y-2.5"></div>
              </div>
            </div>
          </div>
        </div>
      `);
    }

    if (!document.getElementById('tc-ice-fullscreen-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="tc-ice-fullscreen-modal" class="hidden fixed inset-0 z-[142] flex items-center justify-center p-0 sm:p-3 bg-slate-950/95 backdrop-blur-md overflow-hidden" onclick="if(event.target===this) closeFullScreenIceCard()">
          <div id="tc-ice-fullscreen-body" class="w-full h-[100dvh] sm:max-w-[420px] sm:h-[94dvh] sm:rounded-3xl sm:border sm:border-white/25 shadow-2xl overflow-hidden relative flex flex-col"></div>
        </div>
      `);
    }

    setupSosSwipePager();
  }

  /* ---------- 1-Tap Prepare for Offline Travel & Auto-Save ICE ---------- */
  function renderOfflineTravelBox() {
    const box = document.getElementById('tc-offline-travel-box');
    const btn = document.getElementById('tc-offline-prep-btn');
    if (!box) return;

    const savedPrep = (() => {
      try { return JSON.parse(safeStorageGet(OFFLINE_PREP_KEY) || 'null'); } catch { return null; }
    })();

    if (!lastPrepReport) {
      if (savedPrep && savedPrep.ready && btn) {
        btn.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-500"></i> Offline Travel (${esc(formatTimeAgo(savedPrep.ts))}) &bull; Re-Check`;
      }
      box.classList.add('hidden');
      if (activeSosTab === 'ice') requestAnimationFrame(() => syncSosViewportHeight(true));
      return;
    }

    box.classList.remove('hidden');
    const r = lastPrepReport;
    const row = (ok, label, fixBtnHtml = '') => `
      <div class="flex items-center justify-between gap-2">
        <span class="${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'} font-bold flex items-center gap-1.5">
          <i class="fa-solid ${ok ? 'fa-circle-check' : 'fa-triangle-exclamation'}"></i>
          <span>${label}</span>
        </span>
        ${!ok && fixBtnHtml ? fixBtnHtml : ''}
      </div>
    `;

    box.innerHTML = `
      <div class="flex items-center justify-between pb-1 border-b" style="border-color: var(--border-color);">
        <span class="font-extrabold ${r.cardSaved ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}">
          ${r.cardSaved ? 'Offline Travel — ICE Card Saved' : 'Almost Ready — Complete Highlighted Item'}
        </span>
        <span class="text-[10px]" style="color: var(--text-sub);">${esc(formatTimeAgo(r.ts))}</span>
      </div>
      ${row(r.wpOk, r.wpOk ? 'Wallpaper saved' : 'Offline wallpaper using fallback gradient')}
      ${row(r.hasName, r.hasName ? 'Traveller name saved on card' : 'Traveller Name missing', `<button type="button" onclick="ensureMandatoryTravellerNameFromBtn()" class="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold">Set Name</button>`)}
      ${row(r.hasContacts, r.hasContacts ? `${r.contactCount} ICE Contact(s) saved on card` : 'No ICE Contact added', `<button type="button" onclick="document.getElementById('tc-ice-form')?.classList.remove('hidden'); document.getElementById('tc-ice-name')?.focus();" class="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">Add</button>`)}
      ${row(r.hasGps, r.hasGps ? 'Last GPS saved on card' : 'GPS not locked yet (retry near sky)', `<button type="button" onclick="tcSwitchSosTab('call'); refreshSosLocation(document.getElementById('tc-sos-loc-btn'));" class="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">Get GPS</button>`)}
      ${row(r.cardSaved, r.cardSaved ? 'Download ICE Card (tc-ice-lockscreen.png) &amp; set it as Lock-screen wallpaper' : 'Set Traveller Name to auto-save ICE Card PNG')}
    `;
    if (btn && r.cardSaved) {
      btn.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-500"></i> Offline Travel &bull; Re-Check &amp; Save`;
    }
    if (activeSosTab === 'ice') requestAnimationFrame(() => syncSosViewportHeight(true));
  }

  window.ensureMandatoryTravellerNameFromBtn = function () {
    ensureMandatoryTravellerName(loadIceData());
  };

  window.prepareOfflineTravel = async function (btnEl) {
    const oldHtml = btnEl ? btnEl.innerHTML : '';
    clearTimeout(offlineBoxHideTimer);
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking &amp; Saving ICE Card...';
    }

    try {
      /* 1. Cache default/custom wallpaper & check Service Worker */
      if (navigator.onLine) await cacheDefaultWallpaperToIdb();
      const wp = await resolveWallpaperImageAndUrl();
      let swOk = true;
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          swOk = Boolean(reg && (reg.active || reg.waiting || reg.installing));
        }
      } catch {}

      /* 2. Check Traveller & ICE Contacts */
      const ice = loadIceData();
      const hasName = Boolean(ice.travellerName && ice.travellerName.trim());
      const hasContacts = ice.contacts.length > 0;

      /* 3. Grab fresh GPS snapshot if needed */
      if (!cachedCoords || cachedLocIsStale) {
        try {
          const coords = await requestBestGpsPosition({ highTimeout: 4500, lowTimeout: 2500 });
          cachedCoords = coords;
          cachedLocIsStale = false;
          saveLastLocation(coords, cachedAreaName);
          resolveAreaName(coords.latitude, coords.longitude);
        } catch {}
      }
      const hasGps = Boolean(cachedCoords);

      /* 4. Auto-generate & save ICE Card PNG (if Traveller Name is set) */
      let cardSaved = false;
      if (hasName) {
        const result = await renderAndExportIceCard({ autoDownload: true, allowShareSheet: false });
        cardSaved = Boolean(result && result.ok);
      }

      const allReady = Boolean(wp.img && hasName && hasContacts && hasGps && cardSaved && swOk);
      lastPrepReport = {
        ts: Date.now(),
        wpOk: Boolean(wp.img),
        swOk,
        hasName,
        hasContacts,
        contactCount: ice.contacts.length,
        hasGps,
        cardSaved,
        allReady
      };

      safeStorageSet(OFFLINE_PREP_KEY, JSON.stringify({ ready: hasName && cardSaved, ts: lastPrepReport.ts }));
      renderOfflineTravelBox();

      if (cardSaved) {
        showSosToast('Offline Travel! ICE Card saved (tc-ice-lockscreen.png).');
        /* Auto-hide the checklist box after 6.5 seconds once card is saved */
        offlineBoxHideTimer = setTimeout(() => {
          lastPrepReport = null;
          renderOfflineTravelBox();
        }, 6500);
      } else {
        showSosToast('Check complete — please enter Traveller Name to auto-save ICE Card.');
      }
    } catch {
      showSosToast('Could not complete offline travel check.');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        if (!lastPrepReport?.cardSaved) btnEl.innerHTML = oldHtml;
      }
    }
  };
  
  /* ---------- 3-Tab Pager & Swipe ---------- */
  function syncSosViewportHeight(instant = false) {
    const modal = document.getElementById('tc-sos-modal');
    if (modal && modal.classList.contains('hidden')) return;
    const vp = document.getElementById('tc-sos-viewport');
    const slide = document.getElementById(`tc-sos-panel-${activeSosTab}`);
    if (!vp || !slide) return;
    const h = slide.offsetHeight;
    if (!h) return;
    if (instant) {
      const old = vp.style.transition;
      vp.style.transition = 'none';
      vp.style.height = `${h}px`;
      void vp.offsetHeight;
      vp.style.transition = old;
    } else {
      vp.style.height = `${h}px`;
    }
  }

  window.tcSwitchSosTab = function (tab, instant = false) {
    if (!SOS_TABS.includes(tab)) tab = 'call';
    activeSosTab = tab;
    const idx = SOS_TABS.indexOf(tab);
    document.querySelectorAll('#tc-sos-tabs .tc-sos-seg-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.sostab === activeSosTab));
    const track = document.getElementById('tc-sos-track');
    if (track) {
      track.style.transition = instant ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      track.style.transform = `translate3d(-${(idx * 100) / SOS_TABS.length}%, 0, 0)`;
      if (instant) { void track.offsetWidth; track.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)'; }
    }
    if (activeSosTab === 'ice') { renderIceSection(); renderSosRideSection(); renderOfflineTravelBox(); }
    if (activeSosTab === 'tools') renderSosToolsTab();
    requestAnimationFrame(() => syncSosViewportHeight(instant));
  };

  function setupSosSwipePager() {
    const vp = document.getElementById('tc-sos-viewport'), track = document.getElementById('tc-sos-track');
    if (!vp || !track || vp.dataset.tcSwipeReady === '1') return;
    vp.dataset.tcSwipeReady = '1';
    let dragging = false, lockedAxis = '', startX = 0, startY = 0, startTime = 0, lastDx = 0, vpW = 1, startIdx = 0;
    vp.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || e.target.closest('#tc-sos-pills, input, select, textarea')) { dragging = false; return; }
      dragging = true; lockedAxis = ''; startX = e.touches[0].clientX; startY = e.touches[0].clientY;
      startTime = Date.now(); lastDx = 0; vpW = Math.max(1, vp.clientWidth); startIdx = Math.max(0, SOS_TABS.indexOf(activeSosTab));
    }, { passive: true });
    vp.addEventListener('touchmove', (e) => {
      if (!dragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY;
      if (!lockedAxis) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y'; }
      if (lockedAxis === 'y') { dragging = false; return; }
      e.preventDefault(); lastDx = dx;
      let effectiveDx = dx;
      if ((startIdx === 0 && dx > 0) || (startIdx === SOS_TABS.length - 1 && dx < 0)) effectiveDx = dx * 0.25;
      track.style.transition = 'none';
      track.style.transform = `translate3d(${-startIdx * vpW + effectiveDx}px, 0, 0)`;
    }, { passive: false });
    const finishSwipe = () => {
      if (!dragging) return; dragging = false; if (lockedAxis !== 'x') return;
      const velocity = Math.abs(lastDx) / Math.max(1, Date.now() - startTime);
      let targetIdx = startIdx;
      if (Math.abs(lastDx) > 42 || (Math.abs(lastDx) > 18 && velocity > 0.35)) {
        if (lastDx < 0 && startIdx < SOS_TABS.length - 1) targetIdx = startIdx + 1;
        else if (lastDx > 0 && startIdx > 0) targetIdx = startIdx - 1;
      }
      window.tcSwitchSosTab(SOS_TABS[targetIdx], false);
    };
    vp.addEventListener('touchend', finishSwipe, { passive: true });
    vp.addEventListener('touchcancel', finishSwipe, { passive: true });
  }

  /* ---------- Tab 2: Ride Check-In Card ---------- */
  function renderSosRideSection() {
    const card = document.getElementById('tc-sos-ride-card');
    if (!card) return;
    const savedRide = loadActiveRide();
    const iceCount = loadIceData().contacts.length;
    const defaultFrom = savedRide?.from || cachedAreaName || '';
    card.innerHTML = `
      <div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b" style="border-color: var(--border-color);">
        <span class="text-xs font-extrabold flex items-center gap-1.5" style="color: var(--text-main);">
          <i class="fa-solid fa-car-side text-purple-500"></i> Share Ride Check-In
        </span>
        ${savedRide ? `<span class="px-2 py-0.5 rounded-full bg-red-500/15 text-red-500 text-[9.5px] font-black">Trip Active</span>` : `<span class="text-[10px] font-semibold" style="color: var(--text-sub);">Travel Safety</span>`}
      </div>
      <div class="space-y-2 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" id="tc-ride-from" oninput="onRideInputChange()" required value="${esc(defaultFrom)}" placeholder="From * (e.g. Panjagutta)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
          <input type="text" id="tc-ride-dest" oninput="onRideInputChange()" required value="${esc(savedRide?.dest || '')}" placeholder="To * (e.g. LB Nagar)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
          <input type="text" id="tc-ride-vehicle" oninput="onRideInputChange()" required value="${esc(savedRide?.vehicle || '')}" placeholder="Cab / Auto No. *" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
        </div>
        <div id="tc-ride-err" class="hidden text-[11px] font-bold text-red-500"></div>
        <div id="tc-ride-save-hint" class="${savedRide ? 'hidden' : ''} text-[10.5px] font-semibold text-blue-500">Save / Update Trip to unlock WhatsApp, SMS &amp; Trip ICE Card</div>
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[10.5px]" style="color: var(--text-sub);">${iceCount > 0 ? 'All 3 fields required • ICE ready.' : 'All 3 fields required.'}</span>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" id="tc-ride-save-btn" onclick="saveRideOnly(this)" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center gap-1"><i class="fa-solid fa-bookmark"></i> ${savedRide ? 'Update Trip' : 'Save Trip'}</button>
            <span id="tc-ride-share-btns" class="${savedRide ? 'inline-flex' : 'hidden'} items-center gap-1.5">
              <button type="button" onclick="sendRideCheckIn('whatsapp', this)" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button>
              <button type="button" onclick="sendRideCheckIn('sms', this)" class="px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold flex items-center gap-1"><i class="fa-solid fa-comment-sms"></i> SMS</button>
            </span>
          </div>
        </div>
        <div id="tc-ride-wp-prompt" class="${savedRide ? '' : 'hidden'} p-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-2 flex-wrap">
          <div class="text-[10.5px]" style="color: var(--text-main);"><b>Trip saved on ICE Card</b> • Time, Route &amp; Cab included.</div>
          <button type="button" onclick="endActiveRide()" class="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold">Reached ✓</button>
        </div>
        <div class="pt-2 border-t flex items-center gap-1.5 flex-wrap text-[10.5px]" style="border-color: var(--border-color);">
          <a href="tel:181" class="px-2 py-1 rounded-lg bg-red-600 text-white font-bold">Women 181</a>
          <a href="https://wa.me/919441669988" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-emerald-600/15 text-emerald-600 font-bold">TS SHE Teams WA ↗</a>
          <a href="tel:9490616555" class="px-2 py-1 rounded-lg border font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Hyd SHE: 9490616555</a>
          <a href="tel:9490617444" class="px-2 py-1 rounded-lg border font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Cyberabad SHE: 9490617444</a>
        </div>
      </div>
    `;
    requestAnimationFrame(() => syncSosViewportHeight(true));
  }

  /* ---------- Tab 3: Clean Tools Accordion ---------- */
  window.toggleSosQuickTool = function (toolKey) {
    if (toolKey === 'ride') {
      window.tcSwitchSosTab('ice', false);
      return;
    }
    window.tcSwitchSosTab('tools', false);
    activeToolCard = (activeToolCard === toolKey) ? '' : toolKey;
    renderSosToolsTab();
  };

  window.toggleToolAccordion = function (toolKey) {
    activeToolCard = (activeToolCard === toolKey) ? '' : toolKey;
    renderSosToolsTab();
    requestAnimationFrame(() => syncSosViewportHeight(true));
  };

  function renderSosToolsTab() {
    const panel = document.getElementById('tc-sos-panel-tools');
    if (!panel) return;

    const g = FIRST_AID_GUIDES[activeFirstAidTab] || FIRST_AID_GUIDES.cpr;
    const places = [
      { q: 'hospital', label: 'Hospitals', icon: 'fa-hospital text-rose-500' },
      { q: '24 hour pharmacy', label: '24×7 Pharmacy', icon: 'fa-prescription-bottle-medical text-emerald-500' },
      { q: 'blood bank', label: 'Blood Banks', icon: 'fa-droplet text-red-500' },
      { q: 'police station', label: 'Police Station', icon: 'fa-shield-halved text-blue-500' },
      { q: 'fire station', label: 'Fire Station', icon: 'fa-fire-extinguisher text-orange-500' },
      { q: 'Jan Aushadhi Kendra', label: 'Jan Aushadhi', icon: 'fa-pills text-teal-500' }
    ];
    const banks = [
      { name: 'SBI Fraud', num: '1800111109', label: '1800-11-1109' },
      { name: 'HDFC Block', num: '18002586161', label: '1800-258-6161' },
      { name: 'ICICI Block', num: '18002662', label: '1800-2662' },
      { name: 'Axis Care', num: '18004195577', label: '1800-419-5577' },
      { name: 'Kotak Fraud', num: '18002090000', label: '1800-209-0000' }
    ];

    panel.innerHTML = `
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="tc-whistle-btn" onclick="toggleSosWhistle()" class="px-3 py-2.5 rounded-2xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 ${isWhistleOn ? 'bg-red-600 text-white shadow' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35'}"><i class="fa-solid fa-volume-high"></i> ${isWhistleOn ? 'Stop SOS Whistle' : 'SOS Audio Whistle'}</button>
        <button type="button" onclick="startSosStrobe()" class="px-3 py-2.5 rounded-2xl bg-red-500/15 text-red-500 border border-red-500/35 text-[11px] font-extrabold flex items-center justify-center gap-1.5"><i class="fa-solid fa-lightbulb"></i> Screen Strobe Signal</button>
      </div>

      <!-- 1. First Aid Guide -->
      <div class="tc-tool-card ${activeToolCard === 'firstaid' ? 'open' : ''}">
        <button type="button" onclick="toggleToolAccordion('firstaid')" class="tc-tool-head">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-xs flex-shrink-0"><i class="fa-solid fa-kit-medical"></i></div>
            <div class="min-w-0">
              <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">First-Aid Guide</div>
              <div class="text-[10.5px] truncate" style="color: var(--text-sub);">CPR, Snakebite, Bleeding &amp; Burns</div>
            </div>
          </div>
          <i class="fa-solid fa-chevron-${activeToolCard === 'firstaid' ? 'up' : 'down'} text-[11px] flex-shrink-0" style="color: var(--text-sub);"></i>
        </button>
        ${activeToolCard === 'firstaid' ? `
          <div class="tc-tool-body">
            <div class="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
              <button type="button" onclick="setFirstAidTab('cpr')" class="choice-pill ${activeFirstAidTab === 'cpr' ? 'selected-red' : ''}">CPR</button>
              <button type="button" onclick="setFirstAidTab('snake')" class="choice-pill ${activeFirstAidTab === 'snake' ? 'selected-red' : ''}">Snakebite</button>
              <button type="button" onclick="setFirstAidTab('bleed')" class="choice-pill ${activeFirstAidTab === 'bleed' ? 'selected-red' : ''}">Bleeding / Choke</button>
              <button type="button" onclick="setFirstAidTab('burns')" class="choice-pill ${activeFirstAidTab === 'burns' ? 'selected-red' : ''}">Burns / Shock</button>
            </div>
            <div class="p-2.5 rounded-xl border text-[11px] space-y-2" style="background-color: var(--bg-card); border-color: var(--border-color);">
              <div class="font-extrabold" style="color: var(--text-main);">${esc(g.title)}</div>
              <div class="space-y-1 text-emerald-600 dark:text-emerald-400">${g.dos.map(d => `<div><b>✓ DO:</b> <span style="color: var(--text-main);">${esc(d)}</span></div>`).join('')}</div>
              <div class="space-y-1 text-red-500">${g.donts.map(d => `<div><b>✕ DON'T:</b> <span style="color: var(--text-sub);">${esc(d)}</span></div>`).join('')}</div>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- 2. Nearby Emergency GPS -->
      <div class="tc-tool-card ${activeToolCard === 'nearby' ? 'open' : ''}">
        <button type="button" onclick="toggleToolAccordion('nearby')" class="tc-tool-head">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center text-xs flex-shrink-0"><i class="fa-solid fa-hospital"></i></div>
            <div class="min-w-0">
              <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">GPS-Nearby Hospitals &amp; Police</div>
              <div class="text-[10.5px] truncate" style="color: var(--text-sub);">Hospitals, Pharmacy, Blood Banks &amp; Police</div>
            </div>
          </div>
          <i class="fa-solid fa-chevron-${activeToolCard === 'nearby' ? 'up' : 'down'} text-[11px] flex-shrink-0" style="color: var(--text-sub);"></i>
        </button>
        ${activeToolCard === 'nearby' ? `
          <div class="tc-tool-body">
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-2.5">
              ${places.map(p => `<button type="button" onclick="openNearbyMaps('${esc(p.q)}', this)" class="p-2 rounded-xl border text-left text-[11px] font-bold flex items-center gap-2 hover:border-blue-500/40" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);"><i class="fa-solid ${p.icon}"></i><span>${p.label}</span></button>`).join('')}
            </div>
            <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t text-[10.5px]" style="border-color: var(--border-color); color: var(--text-sub);">
              <span>Live blood stock (Govt of India):</span>
              <a href="https://eraktkosh.mohfw.gov.in/" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold">e-RaktKosh Portal ↗</a>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- 3. Lost Phone, SIM & UPI Freeze -->
      <div class="tc-tool-card ${activeToolCard === 'lost' ? 'open' : ''}">
        <button type="button" onclick="toggleToolAccordion('lost')" class="tc-tool-head">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-xs flex-shrink-0"><i class="fa-solid fa-mobile-screen-button"></i></div>
            <div class="min-w-0">
              <div class="text-xs font-extrabold truncate" style="color: var(--text-main);">Freeze-Lost Phone, SIM &amp; UPI</div>
              <div class="text-[10.5px] truncate" style="color: var(--text-sub);">IMEI Block (CEIR), 1930 Cyber &amp; Bank Fraud</div>
            </div>
          </div>
          <i class="fa-solid fa-chevron-${activeToolCard === 'lost' ? 'up' : 'down'} text-[11px] flex-shrink-0" style="color: var(--text-sub);"></i>
        </button>
        ${activeToolCard === 'lost' ? `
          <div class="tc-tool-body space-y-2 text-[11px]">
            <div class="p-2 rounded-xl border flex items-center justify-between gap-2 flex-wrap" style="background-color: var(--bg-card); border-color: var(--border-color);">
              <span class="font-bold" style="color: var(--text-main);">1. Lock / Erase Device</span>
              <div class="flex items-center gap-1.5">
                <a href="https://www.google.com/android/find/" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-blue-600/15 text-blue-500 font-bold">Android Find ↗</a>
                <a href="https://www.icloud.com/find/" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-slate-500/15 font-bold" style="color: var(--text-main);">iPhone iCloud ↗</a>
              </div>
            </div>
            <div class="p-2 rounded-xl border flex items-center justify-between gap-2 flex-wrap" style="background-color: var(--bg-card); border-color: var(--border-color);">
              <span class="font-bold" style="color: var(--text-main);">2. Block IMEI &amp; Check SIMs</span>
              <div class="flex items-center gap-1.5 flex-wrap">
                <a href="https://www.ceir.gov.in/" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-red-600 text-white font-bold">CEIR Block ↗</a>
                <a href="https://tafcop.sancharsaathi.gov.in/" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-blue-600/15 text-blue-500 font-bold">TAFCOP SIMs ↗</a>
                <a href="https://sancharsaathi.gov.in/" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-600 font-bold">Chakshu Fraud ↗</a>
              </div>
            </div>
            <div class="p-2 rounded-xl border space-y-1.5" style="background-color: var(--bg-card); border-color: var(--border-color);">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="font-bold" style="color: var(--text-main);">3. Freeze UPI / Report Fraud</span>
                <div class="flex items-center gap-1.5">
                  <a href="tel:1930" class="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold"><i class="fa-solid fa-phone text-[9px] mr-1"></i>Call 1930</a>
                  <a href="https://cybercrime.gov.in/" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-blue-600/15 text-blue-500 font-bold">CyberCrime ↗</a>
                </div>
              </div>
              <div class="flex items-center gap-1.5 flex-wrap pt-1">${banks.map(b => `<a href="tel:${b.num}" class="px-2 py-1 rounded-lg border text-[10px] font-bold" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">${esc(b.name)}: ${esc(b.label)}</a>`).join('')}</div>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function applyLivePreviewLayout(wpPos, cardAlpha) {
    const posWrap = document.getElementById('tc-ice-pos-wrap');
    const cardEl = document.getElementById('tc-ice-glass-card');
    if (posWrap) {
      const justifyCls = wpPos === 'high' ? 'justify-start pt-1 pb-4' : (wpPos === 'mid' ? 'justify-center py-2' : 'justify-end pt-4 pb-1');
      posWrap.className = `flex-1 min-h-0 overflow-y-auto flex flex-col ${justifyCls}`;
    }
    const alphaNum = Math.min(0.96, Math.max(0.20, parseFloat(cardAlpha) || 0.74));
    const innerAlpha = Math.min(0.94, Math.max(0.78, alphaNum + 0.14));
    if (cardEl) {
      cardEl.style.background = `rgba(255, 255, 255, ${alphaNum})`;
      cardEl.querySelectorAll('[data-ice-inner]').forEach((el) => {
        const tone = el.getAttribute('data-ice-inner');
        el.style.background = tone === 'trip'
          ? `rgba(254, 242, 242, ${innerAlpha})`
          : (tone === 'med'
            ? `rgba(255, 241, 242, ${innerAlpha})`
            : (tone === 'bilingual'
              ? `rgba(254, 249, 195, ${innerAlpha})`
              : (tone === 'traveller' ? `rgba(241, 245, 249, ${innerAlpha})` : `rgba(248, 250, 252, ${innerAlpha})`)));
      });
    }
    document.querySelectorAll('[data-wp-pos]').forEach((btn) => btn.classList.toggle('active', btn.getAttribute('data-wp-pos') === wpPos));
    document.querySelectorAll('[data-wp-alpha]').forEach((btn) => btn.classList.toggle('active', Number(btn.getAttribute('data-wp-alpha')) === alphaNum));
  }

  window.setLiveWpPosition = function (val) {
    const clean = (val === 'high' || val === 'mid' || val === 'low') ? val : 'low';
    safeStorageSet(WP_POS_KEY, clean);
    applyLivePreviewLayout(clean, safeStorageGet(WP_ALPHA_KEY) || '0.74');
  };
  window.setLiveWpAlpha = function (val) {
    const str = Math.min(0.96, Math.max(0.20, parseFloat(val) || 0.74)).toFixed(2);
    safeStorageSet(WP_ALPHA_KEY, str);
    applyLivePreviewLayout(safeStorageGet(WP_POS_KEY) || 'low', str);
  };

  window.openNearbyMaps = async function (query, btnEl) {
    if (cachedCoords && !cachedLocIsStale) {
      window.open(`https://www.google.com/maps/search/${encodeURIComponent(query)}/@${cachedCoords.latitude.toFixed(6)},${cachedCoords.longitude.toFixed(6)},15z`, '_blank', 'noopener');
      return;
    }
    if (!navigator.geolocation) {
      window.open(`https://www.google.com/maps/search/${encodeURIComponent(query + ' near me')}`, '_blank', 'noopener');
      return;
    }
    const old = btnEl ? btnEl.innerHTML : '';
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-blue-500"></i><span>GPS...</span>'; }
    try {
      const coords = await requestBestGpsPosition({ highTimeout: 3500, lowTimeout: 2500 });
      cachedCoords = coords;
      saveLastLocation(coords, cachedAreaName);
      renderLocationBox();
      const url = `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)},15z`;
      const win = window.open(url, '_blank', 'noopener'); if (!win) window.location.href = url;
    } catch {
      const fallbackUrl = cachedCoords
        ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${cachedCoords.latitude.toFixed(6)},${cachedCoords.longitude.toFixed(6)},15z`
        : `https://www.google.com/maps/search/${encodeURIComponent(query + ' near me')}`;
      const win = window.open(fallbackUrl, '_blank', 'noopener'); if (!win) window.location.href = fallbackUrl;
    } finally {
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = old; }
    }
  };
  window.setFirstAidTab = function (tab) {
    activeFirstAidTab = tab;
    renderSosToolsTab();
    requestAnimationFrame(() => syncSosViewportHeight(true));
  };

  function stopSosWhistle() {
    isWhistleOn = false;
    if (whistleTimer) { clearTimeout(whistleTimer); whistleTimer = null; }
    if (whistleCtx) { try { whistleCtx.close(); } catch {} whistleCtx = null; }
    const btn = document.getElementById('tc-whistle-btn');
    if (btn) { btn.className = 'px-3 py-2.5 rounded-2xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/35'; btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> SOS Audio Whistle'; }
  }
  function playMorseCycle() {
    if (!isWhistleOn || !whistleCtx) return;
    const pattern = [140, 100, 140, 100, 140, 220, 380, 120, 380, 120, 380, 220, 140, 100, 140, 100, 140, 650];
    let t = whistleCtx.currentTime + 0.02, totalMs = 20;
    for (let i = 0; i < pattern.length; i++) {
      const durSec = pattern[i] / 1000;
      if (i % 2 === 0) {
        const osc = whistleCtx.createOscillator(), gain = whistleCtx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(2400, t);
        gain.gain.setValueAtTime(0.001, t); gain.gain.exponentialRampToValueAtTime(0.75, t + 0.015); gain.gain.exponentialRampToValueAtTime(0.001, t + durSec);
        osc.connect(gain); gain.connect(whistleCtx.destination); osc.start(t); osc.stop(t + durSec);
      }
      t += durSec; totalMs += pattern[i];
    }
    whistleTimer = setTimeout(playMorseCycle, totalMs);
  }
  window.toggleSosWhistle = function () {
    if (isWhistleOn) { stopSosWhistle(); return; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext; if (!AudioCtx) return;
    whistleCtx = new AudioCtx(); isWhistleOn = true;
    const btn = document.getElementById('tc-whistle-btn');
    if (btn) { btn.className = 'px-3 py-2.5 rounded-2xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 bg-red-600 text-white shadow'; btn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> Stop SOS Whistle'; }
    playMorseCycle();
  };
  window.stopSosStrobe = function () {
    isStrobeOn = false; if (strobeTimer) { clearInterval(strobeTimer); strobeTimer = null; }
    document.getElementById('tc-sos-strobe-overlay')?.remove();
  };
  window.startSosStrobe = function () {
    window.stopSosStrobe(); isStrobeOn = true;
    const el = document.createElement('div'); el.id = 'tc-sos-strobe-overlay';
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;cursor:pointer;background:#ffffff;';
    el.innerHTML = '<div style="padding:14px 22px;border-radius:9999px;background:rgba(0,0,0,0.82);color:#fff;font-weight:900;font-size:13px;letter-spacing:0.5px;">SOS STROBE ACTIVE — TAP ANYWHERE TO STOP</div>';
    el.onclick = window.stopSosStrobe; document.body.appendChild(el);
    let flash = false;
    strobeTimer = setInterval(() => { if (!isStrobeOn) return; flash = !flash; el.style.background = flash ? '#ef4444' : '#ffffff'; }, 180);
  };

  /* ---------- Active Ride Bar + Share Ride ---------- */
  function loadActiveRide() {
    try { const raw = JSON.parse(safeStorageGet(RIDE_STORAGE_KEY) || 'null'); return raw && raw.startedAt ? raw : null; }
    catch { return null; }
  }
  function showSosToast(msg) {
    document.getElementById('tc-sos-toast')?.remove();
    const toast = document.createElement('div'); toast.id = 'tc-sos-toast';
    toast.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:150;max-width:92vw;padding:10px 16px;border-radius:14px;background:rgba(15,23,42,0.95);color:#fff;font-size:12px;font-weight:700;border:1px solid rgba(255,255,255,0.2);box-shadow:0 10px 25px rgba(0,0,0,0.35);text-align:center;';
    toast.textContent = msg; document.body.appendChild(toast); setTimeout(() => toast.remove(), 4200);
  }
  function renderActiveRideBar() {
    const existing = document.getElementById('tc-ride-active-bar'), ride = loadActiveRide();
    const tabDot = document.getElementById('tc-sos-ride-dot');
    if (tabDot) tabDot.classList.toggle('hidden', !ride);
    if (!ride) { if (existing) existing.remove(); return; }
    const label = `${ride.vehicle} • ${ride.from ? `${ride.from} → ${ride.dest}` : ride.dest}`;
    if (existing) { const txt = existing.querySelector('[data-ride-label]'); if (txt) txt.textContent = label; return; }
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-ride-active-bar" class="tc-ride-bar">
        <div class="flex items-center gap-2 min-w-0"><span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse flex-shrink-0"></span><span data-ride-label class="text-xs font-extrabold truncate">${esc(label)}</span></div>
        <div class="flex items-center gap-1 flex-shrink-0">
          <button type="button" onclick="openSosRideTool()" class="px-2 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[10.5px] font-bold">Share</button>
          <button type="button" onclick="openFullScreenIceCard()" class="px-2 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[10.5px] font-bold">ICE Card</button>
          <button type="button" onclick="openSosModal()" class="px-2 py-1 rounded-lg bg-white text-red-700 text-[10.5px] font-black">SOS</button>
          <button type="button" onclick="endActiveRide()" class="px-2 py-1 rounded-lg bg-black/35 hover:bg-black/50 text-white text-[10.5px] font-bold">Reached ✓</button>
        </div>
      </div>
    `);
  }
  window.openSosRideTool = function () {
    window.openSosModal('ice');
    setTimeout(() => {
      document.getElementById('tc-sos-ride-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
  };
  window.onRideInputChange = function () {
    document.getElementById('tc-ride-err')?.classList.add('hidden');
    const saved = loadActiveRide();
    const f = (document.getElementById('tc-ride-from')?.value || '').trim();
    const d = (document.getElementById('tc-ride-dest')?.value || '').trim();
    const v = (document.getElementById('tc-ride-vehicle')?.value || '').trim();
    const dirty = !saved || saved.from !== f || saved.dest !== d || saved.vehicle !== v;
    document.getElementById('tc-ride-save-hint')?.classList.toggle('hidden', !dirty);
    const shareBtns = document.getElementById('tc-ride-share-btns');
    if (shareBtns) { shareBtns.classList.toggle('hidden', dirty); shareBtns.classList.toggle('inline-flex', !dirty); }
    document.getElementById('tc-ride-wp-prompt')?.classList.toggle('hidden', dirty);
  };
  window.endActiveRide = function () {
    safeStorageRemove(RIDE_STORAGE_KEY);
    renderActiveRideBar();
    renderSosRideSection();
    window.closeFullScreenIceCard();
    if (safeStorageGet(TRIP_WP_FLAG_KEY) === '1') {
      safeStorageRemove(TRIP_WP_FLAG_KEY);
      showSosToast('Reached Safely! Remember to switch your Lock Screen back to your normal wallpaper.');
    } else showSosToast('Ride marked completed — stay safe!');
  };
  async function validateAndSaveRide(btnEl, callback) {
    const fEl = document.getElementById('tc-ride-from'), dEl = document.getElementById('tc-ride-dest'), vEl = document.getElementById('tc-ride-vehicle'), errEl = document.getElementById('tc-ride-err');
    const fromLoc = (fEl?.value || '').trim(), dest = (dEl?.value || '').trim(), vehicle = (vEl?.value || '').trim();
    if (!fromLoc || !dest || !vehicle) {
      if (errEl) { errEl.textContent = 'From, To, and Cab/Auto Number are all mandatory.'; errEl.classList.remove('hidden'); }
      (!fromLoc ? fEl : (!dest ? dEl : vEl))?.focus(); return false;
    }
    if (errEl) errEl.classList.add('hidden');
    const existing = loadActiveRide(), isSameRide = existing && existing.from === fromLoc && existing.dest === dest && existing.vehicle === vehicle;
    const startedAt = isSameRide ? existing.startedAt : Date.now();
    const commit = (coords) => {
      const rideObj = { from: fromLoc, dest, vehicle, startedAt, lat: coords ? Number(coords.latitude.toFixed(6)) : (isSameRide ? existing.lat : null), lng: coords ? Number(coords.longitude.toFixed(6)) : (isSameRide ? existing.lng : null) };
      safeStorageSet(RIDE_STORAGE_KEY, JSON.stringify(rideObj));
      renderActiveRideBar();
      renderSosRideSection();
      if (typeof callback === 'function') callback(rideObj);
    };
    if ((cachedCoords && !cachedLocIsStale) || !navigator.geolocation || (isSameRide && existing.lat)) { commit(cachedCoords); return true; }
    const old = btnEl ? btnEl.innerHTML : '';
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> GPS...'; }
    try {
      const coords = await requestBestGpsPosition({ highTimeout: 3500, lowTimeout: 2500 });
      cachedCoords = coords;
      saveLastLocation(coords, cachedAreaName);
      renderLocationBox();
      commit(coords);
    } catch {
      commit(cachedCoords);
    } finally {
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = old; }
    }
    return true;
  }
  window.saveRideOnly = function (btnEl) { validateAndSaveRide(btnEl, () => showSosToast('Trip saved! Share via WhatsApp/SMS or view ICE Card.')); };
  window.sendRideCheckIn = function (mode, btnEl) {
    validateAndSaveRide(btnEl, (rideObj) => {
      const ice = loadIceData();
      const firstIce = ice.contacts[0], targetPhone = firstIce?.phone ? String(firstIce.phone).replace(/[^\d+]/g, '') : '';
      let msg = `Ride Safety Check-in (T&C News Hub):`;
      if (ice.travellerName) msg += `\nTraveller: ${ice.travellerName}${ice.travellerAge ? ` (Age: ${ice.travellerAge})` : ''}`;
      msg += `\nTrip Started: ${formatTripTimestamp(rideObj.startedAt)}\nFrom: ${rideObj.from}\nTo: ${rideObj.dest}\nCab/Auto: ${rideObj.vehicle}`;
      if (rideObj.lat && rideObj.lng) msg += `\nLive location: https://maps.google.com/?q=${rideObj.lat},${rideObj.lng}`;
      const encoded = encodeURIComponent(msg);
      if (mode === 'whatsapp') {
        let digits = targetPhone.replace(/\D/g, ''); if (digits.length === 10) digits = '91' + digits;
        const waUrl = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
        const win = window.open(waUrl, '_blank', 'noopener'); if (!win) window.location.href = waUrl; return;
      }
      window.location.href = `sms:${targetPhone}${/iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?'}body=${encoded}`;
    });
  };

  /* ---------- Full-Screen ICE Card Preview & PNG Wallpaper ---------- */
  function ensureMandatoryTravellerName(ice) {
    if (ice && ice.travellerName && ice.travellerName.trim()) return true;
    window.tcSwitchSosTab('ice', true);
    const form = document.getElementById('tc-ice-medical-form');
    const nameInput = document.getElementById('tc-ice-traveller-name');
    const errEl = document.getElementById('tc-ice-med-err');
    if (form) {
      form.classList.remove('hidden');
      document.getElementById('tc-ice-traveller-name').value = ice?.travellerName || '';
      document.getElementById('tc-ice-traveller-age').value = ice?.travellerAge || '';
      document.getElementById('tc-ice-blood').value = ice?.bloodGroup || '';
      document.getElementById('tc-ice-note').value = ice?.medicalNote || '';
      document.getElementById('tc-ice-local-lang').value = ice?.localLang || '';
      document.getElementById('tc-ice-local-note').value = ice?.localNote || '';
    }
    if (errEl) {
      errEl.textContent = 'Traveller Name is mandatory before saving or opening your ICE Card.';
      errEl.classList.remove('hidden');
    }
    requestAnimationFrame(() => syncSosViewportHeight(true));
    if (nameInput) {
      nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => nameInput.focus(), 140);
    } else {
      showSosToast('Please enter Traveller Name first (mandatory for ICE Card).');
    }
    return false;
  }

  window.toggleIceHideNumbers = function () {
    safeStorageSet(HIDE_NUMS_KEY, isHideNumbersEnabled() ? 'false' : 'true');
    window.openFullScreenIceCard();
  };
  window.toggleIceCleanPreview = function () {
    isCleanPreviewMode = !isCleanPreviewMode;
    const dock = document.getElementById('tc-ice-bottom-dock'), eyeIcon = document.getElementById('tc-ice-eye-icon'), eyeLabel = document.getElementById('tc-ice-eye-label'), topPills = document.getElementById('tc-ice-top-tools');
    if (dock) dock.classList.toggle('hidden', isCleanPreviewMode);
    if (topPills) topPills.classList.toggle('hidden', isCleanPreviewMode);
    if (eyeIcon) eyeIcon.className = isCleanPreviewMode ? 'fa-solid fa-eye-slash text-[10px]' : 'fa-solid fa-eye text-[10px]';
    if (eyeLabel) eyeLabel.textContent = isCleanPreviewMode ? 'Show' : 'Hide';
  };
  window.openZoomedIceQr = function () {
    const payload = buildIceQrPayload(loadIceData(), loadActiveRide());
    document.getElementById('tc-ice-qr-zoom')?.remove();
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-ice-qr-zoom" class="fixed inset-0 z-[148] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md" onclick="this.remove()">
        <div class="bg-white rounded-3xl p-4 flex flex-col items-center gap-2 shadow-2xl" onclick="event.stopPropagation()">
          <canvas id="tc-ice-qr-zoom-canvas" class="w-[240px] h-[240px]"></canvas>
          <p class="text-[11px] font-extrabold text-slate-800 text-center">Scan with Google Lens / Camera</p>
          <button type="button" onclick="document.getElementById('tc-ice-qr-zoom').remove()" class="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold">Close</button>
        </div>
      </div>
    `);
    drawQrOnCanvas(document.getElementById('tc-ice-qr-zoom-canvas'), payload);
  };

  window.openFullScreenIceCard = async function () {
    const ice = loadIceData();
    if (!ensureMandatoryTravellerName(ice)) return;

    const body = document.getElementById('tc-ice-fullscreen-body'), modal = document.getElementById('tc-ice-fullscreen-modal');
    if (!body || !modal) return;
    const ride = loadActiveRide(), startedStr = ride?.startedAt ? formatTripTimestamp(ride.startedAt) : '';
    const bilingualText = buildBilingualIceLine(ice);
    const hideNums = isHideNumbersEnabled(), hasQrData = Boolean(ice.travellerName || ice.contacts.length || ice.bloodGroup || ice.medicalNote || bilingualText || ride);
    const wpPos = safeStorageGet(WP_POS_KEY) || 'low';
    const cardAlpha = Math.min(0.96, Math.max(0.20, parseFloat(safeStorageGet(WP_ALPHA_KEY)) || 0.74));
    const innerAlpha = Math.min(0.94, Math.max(0.78, cardAlpha + 0.14));

    const wp = await resolveWallpaperImageAndUrl();
    const activeBgUrl = wp.url || '';

    body.style.background = activeBgUrl
      ? `linear-gradient(180deg, rgba(2,6,23,0.45) 0%, rgba(2,6,23,0.08) 45%, rgba(2,6,23,0.34) 100%), url("${activeBgUrl.replace(/"/g, '\\"')}") center / cover no-repeat`
      : 'linear-gradient(180deg, #0f172a 0%, #1e293b 35%, #cbd5e1 100%)';

    body.innerHTML = `
      <div class="p-3 sm:p-3.5 flex flex-col h-full min-h-0" style="padding-top: max(10px, env(safe-area-inset-top)); padding-bottom: max(10px, env(safe-area-inset-bottom));">
        <div class="flex items-center justify-between gap-2 mb-2 flex-shrink-0">
          <div class="flex items-center gap-1.5">
            <span class="px-2.5 py-1 rounded-full bg-red-600/95 text-white text-[9.5px] font-black tracking-wide shadow">ICE</span>
            <button type="button" onclick="toggleIceCleanPreview()" class="px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/85 text-white text-[10px] font-bold flex items-center gap-1 backdrop-blur-md border border-white/25" title="Hide / Show editor controls">
              <i id="tc-ice-eye-icon" class="fa-solid ${isCleanPreviewMode ? 'fa-eye-slash' : 'fa-eye'} text-[10px]"></i>
              <span id="tc-ice-eye-label">${isCleanPreviewMode ? 'Show' : 'Hide'}</span>
            </button>
          </div>
          <div class="flex items-center gap-1.5">
            <div id="tc-ice-top-tools" class="${isCleanPreviewMode ? 'hidden' : ''} flex items-center gap-1.5">
              <button type="button" onclick="toggleIceHideNumbers()" class="px-2.5 py-1 rounded-full ${hideNums ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-black/65 text-white border-white/25'} text-[10px] font-extrabold backdrop-blur-md border inline-flex items-center gap-1">
                <i class="fa-solid ${hideNums ? 'fa-qrcode' : 'fa-hashtag'} text-[9px]"></i> ${hideNums ? 'QR' : 'Digits'}
              </button>
              <label class="px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/85 text-white text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 backdrop-blur-md border border-white/25">
                <i class="fa-solid fa-camera text-[9px]"></i> Photo<input type="file" accept="image/*" class="hidden" onchange="handleIceBgUpload(this)">
              </label>
              ${wp.isCustom ? `<button type="button" onclick="clearCustomIceBg()" class="px-2 py-1 rounded-full bg-black/65 hover:bg-black/85 text-amber-300 text-[10px] font-bold backdrop-blur-md border border-white/25">Def</button>` : ''}
            </div>
            <button type="button" onclick="closeFullScreenIceCard()" class="w-8 h-8 rounded-full bg-red-600/85 hover:bg-red-600 text-white flex items-center justify-center text-xs backdrop-blur-md border border-white/30 shadow ml-1" title="Close"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>

        <div id="tc-ice-lock-clock" class="text-center select-none pointer-events-none my-1 flex-shrink-0" style="text-shadow: 0 2px 12px rgba(0,0,0,0.45);">
          <div id="tc-ice-clock-date" class="text-[11px] font-semibold text-white/85 tracking-wide"></div>
          <div id="tc-ice-clock-time" class="text-[44px] sm:text-[48px] font-light text-white/95 leading-none tracking-tight mt-0.5"></div>
        </div>

        <div id="tc-ice-pos-wrap" class="flex-1 min-h-0 overflow-y-auto flex flex-col">
          <div id="tc-ice-glass-card" class="rounded-3xl p-3 sm:p-3.5 text-slate-900 shadow-2xl transition-all duration-200" style="background: rgba(255, 255, 255, ${cardAlpha}); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1.5px solid rgba(255, 255, 255, 0.78);">
            <div class="rounded-2xl bg-red-600/95 text-white px-3 py-1.5 mb-2">
              <div class="text-[11.5px] font-black tracking-wide">IN CASE OF EMERGENCY (ICE)</div>
              <div class="text-[8.5px] text-red-100 font-extrabold">T&amp;C NEWS HUB • TRAVEL &amp; MEDICAL SAFETY</div>
            </div>
            <div data-ice-inner="traveller" class="px-2.5 py-1.5 rounded-2xl border border-slate-300/85 mb-2 flex items-center justify-between gap-2 flex-wrap" style="background: rgba(241, 245, 249, ${innerAlpha});">
              <div class="min-w-0">
                <div class="text-[8.5px] font-black uppercase tracking-wider text-slate-500">Traveller / Cardholder</div>
                <div class="text-[12.5px] font-black text-slate-900 truncate">${esc(ice.travellerName)}</div>
              </div>
              ${ice.travellerAge ? `<span class="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-[10.5px] font-black flex-shrink-0">Age: ${esc(ice.travellerAge)}</span>` : ''}
            </div>
            ${bilingualText ? `
              <div data-ice-inner="bilingual" class="px-2.5 py-1.5 rounded-2xl border border-amber-400/80 mb-2 text-[10.5px] font-extrabold text-amber-950 leading-snug" style="background: rgba(254, 249, 195, ${innerAlpha});">${esc(bilingualText)}</div>
            ` : ''}
            ${ride ? `
              <div data-ice-inner="trip" class="p-2 rounded-2xl border-2 border-red-400/75 mb-2 space-y-0.5 text-slate-900" style="background: rgba(254, 242, 242, ${innerAlpha});">
                <div class="text-[9.5px] font-black uppercase tracking-wider text-red-700">Trip Started: ${esc(startedStr)}</div>
                <div class="text-[11px] font-black leading-tight">From: <span>${esc(ride.from || 'N/A')}</span></div>
                <div class="text-[11px] font-black leading-tight">To: <span>${esc(ride.dest || 'N/A')}</span></div>
                <div class="text-[11.5px] font-black text-red-700">Cab / Auto: ${esc(ride.vehicle)}</div>
                ${(ride.lat && ride.lng) ? `<div class="text-[10px] font-extrabold text-slate-700">GPS: ${esc(ride.lat)}, ${esc(ride.lng)}</div>` : ''}
              </div>
            ` : ''}
            ${(ice.bloodGroup || ice.medicalNote) ? `
              <div data-ice-inner="med" class="p-2 rounded-2xl border border-rose-300/80 mb-2 flex items-center justify-between gap-2 flex-wrap" style="background: rgba(255, 241, 242, ${innerAlpha});">
                ${ice.bloodGroup ? `<div class="text-[11px] font-black text-rose-700">Blood: ${esc(ice.bloodGroup)}</div>` : ''}
                ${ice.medicalNote ? `<div class="text-[10.5px] font-bold text-slate-900"><b>Note:</b> ${esc(ice.medicalNote)}</div>` : ''}
              </div>
            ` : ''}
            <div class="mb-2">
              <div class="flex items-center justify-between mb-1">
                <span class="text-[9px] font-black uppercase tracking-wider text-slate-700">Emergency Contacts • 1-Tap Call</span>
                ${hideNums ? `<span class="text-[9px] font-extrabold text-emerald-700">Numbers Hidden</span>` : ''}
              </div>
              <div class="flex items-stretch gap-2">
                <div class="flex-1 min-w-0 space-y-1">
                  ${ice.contacts.length > 0 ? ice.contacts.map(c => {
                    const tel = String(c.phone).replace(/[^\d+]/g, '');
                    return `
                      <a data-ice-inner="contact" href="tel:${esc(tel)}" class="w-full p-2 rounded-xl border border-slate-300/85 flex items-center justify-between gap-2 text-slate-900 hover:brightness-95" style="background: rgba(248, 250, 252, ${innerAlpha});">
                        <div class="min-w-0">
                          <div class="text-[11.5px] font-black truncate">${esc(c.name)}</div>
                          ${hideNums ? '' : `<div class="text-[10.5px] font-black text-red-700">${esc(c.phone)}</div>`}
                        </div>
                        <span class="px-2.5 py-0.5 rounded-lg bg-red-600 text-white text-[10px] font-black flex-shrink-0"><i class="fa-solid fa-phone mr-0.5 text-[8.5px]"></i>Call</span>
                      </a>
                    `;
                  }).join('') : `<div data-ice-inner="contact" class="text-[10.5px] font-bold text-slate-700 p-2 rounded-xl" style="background: rgba(248, 250, 252, ${innerAlpha});">Add contacts in ICE &amp; Ride tab.</div>`}
                </div>
                ${hasQrData ? `
                  <button type="button" onclick="openZoomedIceQr()" class="flex-shrink-0 flex flex-col items-center justify-center p-1.5 rounded-2xl bg-white border border-slate-300/90 shadow-sm cursor-pointer hover:brightness-95" style="width: 118px;" title="Tap to enlarge QR">
                    <canvas id="tc-ice-qr-canvas" class="w-[106px] h-[106px] rounded-md"></canvas>
                    <span class="text-[8px] font-black text-slate-800 uppercase tracking-tight mt-1 text-center leading-tight">Scan w/ Google Lens<br><span class="text-red-700">ON Internet</span></span>
                  </button>
                ` : ''}
              </div>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <a href="tel:112" class="py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-black text-center">Call 112 (Emergency)</a>
              <a href="tel:181" class="py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black text-center">Call 181 (Women)</a>
            </div>
          </div>
        </div>

        <div id="tc-ice-bottom-dock" class="${isCleanPreviewMode ? 'hidden' : ''} mt-2 p-2.5 rounded-2xl bg-slate-950/80 backdrop-blur-md border border-white/20 space-y-2 flex-shrink-0">
          <div class="flex items-center gap-1.5">
            <span class="w-10 text-[10px] font-extrabold text-slate-300 flex-shrink-0">Pos:</span>
            <div class="flex-1 flex items-center gap-1.5">
              <button type="button" data-wp-pos="high" onclick="setLiveWpPosition('high')" class="tc-wp-opt-pill">Top</button>
              <button type="button" data-wp-pos="mid" onclick="setLiveWpPosition('mid')" class="tc-wp-opt-pill">Mid</button>
              <button type="button" data-wp-pos="low" onclick="setLiveWpPosition('low')" class="tc-wp-opt-pill">Bottom</button>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="w-10 text-[10px] font-extrabold text-slate-300 flex-shrink-0">Glass:</span>
            <div class="flex-1 flex items-center gap-1.5">
              <button type="button" data-wp-alpha="0.20" onclick="setLiveWpAlpha('0.20')" class="tc-wp-opt-pill">20%</button>
              <button type="button" data-wp-alpha="0.50" onclick="setLiveWpAlpha('0.50')" class="tc-wp-opt-pill">50%</button>
              <button type="button" data-wp-alpha="0.74" onclick="setLiveWpAlpha('0.74')" class="tc-wp-opt-pill">74%</button>
              <button type="button" data-wp-alpha="0.92" onclick="setLiveWpAlpha('0.92')" class="tc-wp-opt-pill">92%</button>
            </div>
          </div>
          <button type="button" onclick="downloadTripWallpaper(this)" class="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow"><i class="fa-solid fa-image"></i> Save to Lock-Screen</button>
        </div>
      </div>
    `;
    const qrCanvas = document.getElementById('tc-ice-qr-canvas');
    if (qrCanvas && hasQrData) drawQrOnCanvas(qrCanvas, buildIceQrPayload(ice, ride));
    applyLivePreviewLayout(wpPos, cardAlpha);
    updateIceLockClock();
    clearInterval(iceClockTimer);
    iceClockTimer = setInterval(updateIceLockClock, 10000);
    modal.classList.remove('hidden');
  };

  window.closeFullScreenIceCard = function () {
    isCleanPreviewMode = false;
    clearInterval(iceClockTimer);
    iceClockTimer = null;
    document.getElementById('tc-ice-fullscreen-modal')?.classList.add('hidden');
  };

  function drawRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h); ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad); ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y); ctx.closePath();
  }
  function drawWrappedLines(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text || '').split(/\s+/); let line = '', linesDrawn = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y + linesDrawn * lineH); linesDrawn++; if (linesDrawn >= maxLines) return linesDrawn; line = words[i]; }
      else line = test;
    }
    if (line && linesDrawn < maxLines) { ctx.fillText(line, x, y + linesDrawn * lineH); linesDrawn++; }
    return linesDrawn;
  }
  function loadImageSafe(src, timeoutMs = 2500) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image(); let done = false;
      const finish = (val) => { if (!done) { done = true; resolve(val); } };
      const timer = setTimeout(() => finish(null), timeoutMs);
      img.onload = () => { clearTimeout(timer); finish(img); };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = src;
    });
  }
  function drawImageCover(ctx, img, x, y, w, h) {
    const imgRatio = img.naturalWidth / img.naturalHeight, targetRatio = w / h;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (imgRatio > targetRatio) { sw = img.naturalHeight * targetRatio; sx = (img.naturalWidth - sw) / 2; }
    else { sh = img.naturalWidth / targetRatio; sy = (img.naturalHeight - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  window.handleIceBgUpload = function (inputEl) {
    const file = inputEl?.files?.[0]; if (!file) return;
    const objUrl = URL.createObjectURL(file), img = new Image();
    img.onload = async () => {
      try {
        const off = document.createElement('canvas'); off.width = 1080; off.height = 2400;
        drawImageCover(off.getContext('2d'), img, 0, 0, 1080, 2400);
        await idbSetCustomBg(off.toDataURL('image/jpeg', 0.84));
        try { localStorage.removeItem(CUSTOM_WP_BG_KEY); } catch {}
        if (!document.getElementById('tc-ice-fullscreen-modal')?.classList.contains('hidden')) await window.openFullScreenIceCard();
        showSosToast('Custom wallpaper photo saved! Tap Save to Lock-Screen to download.');
      } catch { showSosToast('Could not save photo (try a smaller image).'); }
      finally { URL.revokeObjectURL(objUrl); inputEl.value = ''; }
    };
    img.onerror = () => URL.revokeObjectURL(objUrl);
    img.src = objUrl;
  };
  window.clearCustomIceBg = async function () {
    await idbClearCustomBg();
    if (!document.getElementById('tc-ice-fullscreen-modal')?.classList.contains('hidden')) await window.openFullScreenIceCard();
    showSosToast('Wallpaper background reset to default.');
  };

  async function renderIceCardCanvas(ice) {
    const ride = loadActiveRide();
    const fromLoc = ride?.from || (document.getElementById('tc-ride-from')?.value || '').trim();
    const dest = ride?.dest || (document.getElementById('tc-ride-dest')?.value || '').trim();
    const vehicle = ride?.vehicle || (document.getElementById('tc-ride-vehicle')?.value || '').trim();
    const startedStr = formatTripTimestamp(ride?.startedAt || Date.now());
    const gpsLat = ride?.lat || (cachedCoords ? Number(cachedCoords.latitude.toFixed(6)) : null);
    const gpsLng = ride?.lng || (cachedCoords ? Number(cachedCoords.longitude.toFixed(6)) : null);
    const hideNums = isHideNumbersEnabled();
    const exportRide = (ride || fromLoc || dest || vehicle) ? { from: fromLoc, dest, vehicle, startedAt: ride?.startedAt || Date.now(), lat: gpsLat, lng: gpsLng } : null;
    const wpPos = safeStorageGet(WP_POS_KEY) || 'low';
    const cardAlpha = Math.min(0.96, Math.max(0.20, parseFloat(safeStorageGet(WP_ALPHA_KEY)) || 0.74));
    const innerAlpha = Math.min(0.94, Math.max(0.78, cardAlpha + 0.14));
    const bilingualText = buildBilingualIceLine(ice);

    const wp = await resolveWallpaperImageAndUrl();
    const bgImg = wp.img;

    const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 2400;
    const ctx = canvas.getContext('2d');
    if (bgImg) {
      drawImageCover(ctx, bgImg, 0, 0, 1080, 2400);
      const topScrim = ctx.createLinearGradient(0, 0, 0, 560); topScrim.addColorStop(0, 'rgba(2, 6, 23, 0.48)'); topScrim.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = topScrim; ctx.fillRect(0, 0, 1080, 560);
    } else {
      const topGrad = ctx.createLinearGradient(0, 0, 0, 740); topGrad.addColorStop(0, '#0f172a'); topGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = topGrad; ctx.fillRect(0, 0, 1080, 740);
      const dayGrad = ctx.createLinearGradient(0, 740, 0, 2400); dayGrad.addColorStop(0, '#e2e8f0'); dayGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = dayGrad; ctx.fillRect(0, 740, 1080, 1660);
    }

    const hasTraveller = Boolean(ice.travellerName);
    const hasBilingual = Boolean(bilingualText);
    const hasTrip = Boolean(vehicle || fromLoc || dest), tripBoxH = hasTrip ? ((gpsLat && gpsLng) ? 316 : 272) : 0;
    const hasMed = Boolean(ice.bloodGroup || ice.medicalNote), hasQr = Boolean(ice.travellerName || ice.contacts.length || hasMed || hasBilingual || exportRide);
    const contactsBlockH = Math.max(hasQr ? 344 : 0, Math.max(1, Math.min(3, ice.contacts.length)) * 102);
    const calcH = 148 + (hasTraveller ? 98 : 0) + (hasBilingual ? 102 : 0) + (hasTrip ? tripBoxH + 22 : 0) + (hasMed ? (76 + (ice.medicalNote ? 82 : 0)) : 0) + 44 + contactsBlockH + 114;
    const cardX = 52, cardW = 976, cardH = Math.min(1820, calcH);
    let cardY = wpPos === 'high' ? 560 : (wpPos === 'mid' ? Math.round((2240 - cardH) / 2) : 2230 - cardH);
    cardY = Math.max(380, Math.min(2240 - cardH, cardY));

    if (bgImg) {
      ctx.save(); drawRoundRect(ctx, cardX, cardY, cardW, cardH, 40); ctx.clip();
      if ('filter' in ctx) ctx.filter = 'blur(14px)';
      drawImageCover(ctx, bgImg, 0, 0, 1080, 2400);
      ctx.restore();
    }
    ctx.save(); ctx.shadowColor = 'rgba(0, 0, 0, 0.28)'; ctx.shadowBlur = 32; ctx.shadowOffsetY = 10; ctx.fillStyle = `rgba(255, 255, 255, ${cardAlpha})`; drawRoundRect(ctx, cardX, cardY, cardW, cardH, 40); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)'; ctx.lineWidth = 3; drawRoundRect(ctx, cardX, cardY, cardW, cardH, 40); ctx.stroke();

    ctx.fillStyle = 'rgba(220, 38, 38, 0.90)'; drawRoundRect(ctx, cardX, cardY, cardW, 122, 40); ctx.fill(); ctx.fillRect(cardX, cardY + 72, cardW, 50);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 36px system-ui, -apple-system, "Nirmala UI", sans-serif'; ctx.fillText('IN CASE OF EMERGENCY (ICE)', cardX + 42, cardY + 56);
    ctx.fillStyle = '#fee2e2'; ctx.font = '800 23px system-ui, -apple-system, "Nirmala UI", sans-serif'; ctx.fillText('T&C NEWS HUB  •  TRAVEL & MEDICAL SAFETY CARD', cardX + 42, cardY + 95);

    let y = cardY + 148;
    if (hasTraveller) {
      ctx.fillStyle = `rgba(241, 245, 249, ${innerAlpha})`; ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)'; ctx.lineWidth = 2;
      drawRoundRect(ctx, cardX + 38, y, cardW - 76, 78, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#475569'; ctx.font = '900 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('TRAVELLER / CARDHOLDER', cardX + 60, y + 29);
      ctx.fillStyle = '#0f172a'; ctx.font = '900 31px system-ui, -apple-system, "Nirmala UI", sans-serif';
      const maxNameW = ice.travellerAge ? (cardW - 300) : (cardW - 120);
      drawWrappedLines(ctx, ice.travellerName, cardX + 60, y + 63, maxNameW, 34, 1);
      if (ice.travellerAge) {
        ctx.fillStyle = '#0f172a'; drawRoundRect(ctx, cardX + cardW - 210, y + 16, 148, 46, 12); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, -apple-system, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`AGE: ${ice.travellerAge}`, cardX + cardW - 136, y + 48); ctx.textAlign = 'left';
      }
      y += 98;
    }

    if (hasBilingual) {
      ctx.fillStyle = `rgba(254, 249, 195, ${innerAlpha})`; ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)'; ctx.lineWidth = 2;
      drawRoundRect(ctx, cardX + 38, y, cardW - 76, 84, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#78350f'; ctx.font = '800 24px system-ui, -apple-system, "Nirmala UI", "Noto Sans", sans-serif';
      drawWrappedLines(ctx, bilingualText, cardX + 58, y + 36, cardW - 116, 32, 2);
      y += 102;
    }

    if (hasTrip) {
      ctx.fillStyle = `rgba(254, 242, 242, ${innerAlpha})`; ctx.strokeStyle = 'rgba(220, 38, 38, 0.75)'; ctx.lineWidth = 2.5;
      drawRoundRect(ctx, cardX + 38, y, cardW - 76, tripBoxH, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dc2626'; drawRoundRect(ctx, cardX + 38, y, 14, tripBoxH, 7); ctx.fill();
      let ty = y + 44;
      ctx.fillStyle = '#b91c1c'; ctx.font = '900 24px system-ui, -apple-system, sans-serif'; ctx.fillText(`TRIP STARTED: ${startedStr}`, cardX + 72, ty); ty += 50;
      ctx.fillStyle = '#0f172a'; ctx.font = '900 30px system-ui, -apple-system, "Nirmala UI", sans-serif';
      drawWrappedLines(ctx, `FROM: ${fromLoc || 'N/A'}`, cardX + 72, ty, cardW - 134, 36, 1); ty += 46;
      drawWrappedLines(ctx, `TO: ${dest || 'N/A'}`, cardX + 72, ty, cardW - 134, 36, 1); ty += 52;
      ctx.fillStyle = '#991b1b'; ctx.font = '900 34px system-ui, -apple-system, sans-serif'; ctx.fillText(`CAB / AUTO: ${vehicle || 'N/A'}`, cardX + 72, ty); ty += 42;
      if (gpsLat && gpsLng) { ctx.fillStyle = '#1e293b'; ctx.font = '800 24px system-ui, -apple-system, sans-serif'; ctx.fillText(`START GPS: ${gpsLat}, ${gpsLng}`, cardX + 72, ty); }
      y += tripBoxH + 22;
    }
    if (hasMed) {
      ctx.fillStyle = 'rgba(190, 18, 60, 0.92)'; drawRoundRect(ctx, cardX + 38, y, 300, 56, 14); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 28px system-ui, -apple-system, sans-serif'; ctx.fillText(`BLOOD: ${ice.bloodGroup || 'N/A'}`, cardX + 60, y + 38); y += 78;
      if (ice.medicalNote) { ctx.fillStyle = '#0f172a'; ctx.font = '800 27px system-ui, -apple-system, "Nirmala UI", sans-serif'; y += drawWrappedLines(ctx, `Note: ${ice.medicalNote}`, cardX + 42, y + 4, cardW - 84, 34, 2) * 34 + 18; }
    }

    ctx.fillStyle = '#1e293b'; ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(hideNums ? 'FAMILY CONTACTS (SCAN QR FOR ICE CARD)' : 'FAMILY EMERGENCY CONTACTS (CALL IMMEDIATELY)', cardX + 42, y + 10); y += 34;

    const qrBoxSize = 276, contactBoxW = hasQr ? (cardW - 76 - qrBoxSize - 26) : (cardW - 76), contactStartY = y;
    if (ice.contacts.length > 0) {
      ice.contacts.slice(0, 3).forEach(c => {
        ctx.fillStyle = `rgba(248, 250, 252, ${innerAlpha})`; ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)'; ctx.lineWidth = 2;
        drawRoundRect(ctx, cardX + 38, y, contactBoxW, 88, 18); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.font = '900 30px system-ui, -apple-system, "Nirmala UI", sans-serif';
        if (hideNums) drawWrappedLines(ctx, `${c.name}`, cardX + 62, y + 54, contactBoxW - 44, 34, 1);
        else {
          ctx.fillText(`${c.name}:`, cardX + 62, y + 54);
          const nameW = ctx.measureText(`${c.name}: `).width;
          ctx.fillStyle = '#b91c1c'; ctx.fillText(`${c.phone}`, cardX + 62 + Math.min(nameW, 240), y + 55);
        }
        y += 100;
      });
    } else {
      ctx.fillStyle = '#0f172a'; ctx.font = '800 25px system-ui, -apple-system, sans-serif';
      drawWrappedLines(ctx, 'Add Family ICE contacts inside T&C News Hub → SOS', cardX + 42, y + 40, contactBoxW, 32, 2);
    }

    if (hasQr) {
  const qrX = cardX + cardW - 38 - qrBoxSize, qrY = contactStartY;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)'; ctx.lineWidth = 2;
  drawRoundRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize + 58, 20); ctx.fill(); ctx.stroke();
  drawQrToCtx(ctx, buildIceQrPayload(ice, exportRide), qrX + 14, qrY + 12, qrBoxSize - 28);
  ctx.fillStyle = '#0f172a'; ctx.font = '900 17px system-ui, -apple-system, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SCAN WITH GOOGLE LENS', qrX + qrBoxSize / 2, qrY + qrBoxSize + 18);
  ctx.fillStyle = '#b91c1c'; ctx.font = '900 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('ON Internet', qrX + qrBoxSize / 2, qrY + qrBoxSize + 42);
  ctx.textAlign = 'left';
}
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)'; drawRoundRect(ctx, cardX + 38, cardY + cardH - 86, cardW - 76, 60, 16); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, -apple-system, sans-serif'; ctx.fillText('EMERGENCY: 112   •   AMBULANCE: 108   •   WOMEN: 181', cardX + 114, cardY + cardH - 48);
    if (hasTrip) safeStorageSet(TRIP_WP_FLAG_KEY, '1');

    return canvas;
  }

  function renderAndExportIceCard({ autoDownload = true, allowShareSheet = true, btnEl = null, oldBtnHtml = '' } = {}) {
    return new Promise(async (resolve) => {
      try {
        const ice = loadIceData();
        const canvas = await renderIceCardCanvas(ice);

        try {
          const cachedPngUrl = canvas.toDataURL('image/png');
          await idbSetKey(SAVED_CARD_CACHE_KEY, cachedPngUrl);
        } catch {}

        const finishExport = (blob) => {
          const setBtn = (ok) => {
            if (!btnEl) return;
            btnEl.disabled = false;
            btnEl.innerHTML = ok ? 'Downloaded ✓' : oldBtnHtml;
            if (ok) setTimeout(() => { btnEl.innerHTML = oldBtnHtml; }, 1800);
          };

          if (!autoDownload) {
            setBtn(true);
            resolve({ ok: true });
            return;
          }

          if (blob) {
            const url = URL.createObjectURL(blob), a = document.createElement('a');
            a.href = url; a.download = 'tc-ice-lockscreen.png'; document.body.appendChild(a); a.click(); a.remove();
            setBtn(true);
            if (allowShareSheet) {
              try {
                const file = new File([blob], 'tc-ice-lockscreen.png', { type: 'image/png' });
                if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
                  navigator.share({ files: [file], title: 'Emergency ICE Lock-Screen' }).catch(() => {});
                } else {
                  showSosToast('Saved tc-ice-lockscreen.png — open it in Gallery/Photos to set as Lock Screen.');
                }
              } catch {
                showSosToast('Saved tc-ice-lockscreen.png — open it in Gallery/Photos to set as Lock Screen.');
              }
            }
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            resolve({ ok: true });
            return;
          }

          try {
            const dataUrl = canvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = dataUrl; a.download = 'tc-ice-lockscreen.png'; document.body.appendChild(a); a.click(); a.remove();
            setBtn(true);
            if (allowShareSheet) showSosToast('Saved tc-ice-lockscreen.png — open it in Gallery/Photos to set as Lock Screen.');
            resolve({ ok: true });
          } catch {
            setBtn(false);
            resolve({ ok: false });
          }
        };

        if (typeof canvas.toBlob === 'function') {
          canvas.toBlob((blob) => finishExport(blob), 'image/png');
        } else {
          finishExport(null);
        }
      } catch {
        if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = oldBtnHtml; }
        resolve({ ok: false });
      }
    });
  }

  window.downloadTripWallpaper = async function (btnEl) {
    const ice = loadIceData();
    if (!ensureMandatoryTravellerName(ice)) return;
    const oldBtnHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = 'Generating...'; }
    const res = await renderAndExportIceCard({ autoDownload: true, allowShareSheet: true, btnEl, oldBtnHtml });
    if (!res.ok) showSosToast('Could not generate ICE wallpaper.');
  };

  /* ---------- Location, ICE Contacts & Helplines ---------- */
  function renderLocationBox(errorMsg) {
    const box = document.getElementById('tc-sos-loc-box'), btn = document.getElementById('tc-sos-loc-btn');
    if (!box) return;
    restoreLastLocationIfEmpty();

    const warnBanner = errorMsg ? `<div class="text-amber-500 font-semibold mb-1">${esc(errorMsg)}</div>` : '';
    if (!cachedCoords) {
      box.innerHTML = warnBanner || `Tap "Get GPS" to read your exact coordinates &amp; nearby landmark.`;
      return;
    }
    if (btn) btn.innerHTML = `<i class="fa-solid fa-rotate text-[9px]"></i> Refresh`;
    const lat = cachedCoords.latitude.toFixed(6), lng = cachedCoords.longitude.toFixed(6), acc = cachedCoords.accuracy ? `±${Math.round(cachedCoords.accuracy)}m` : '';
    const staleTag = cachedLocIsStale && cachedLocSavedAt ? `<span class="text-[9.5px] font-bold text-amber-500 ml-1">(Last saved ${esc(formatTimeAgo(cachedLocSavedAt))})</span>` : '';
    const mapUrl = `https://maps.google.com/?q=${lat},${lng}`, copyPayload = `${lat}, ${lng}${cachedAreaName ? ' (' + cachedAreaName + ')' : ''} - ${mapUrl}`;
    box.innerHTML = `
      ${warnBanner}
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="min-w-0">
          <div class="font-extrabold text-xs" style="color: var(--text-main);">${esc(lat)}, ${esc(lng)} ${acc ? `<span class="text-[10px] font-semibold" style="color: var(--text-sub);">(${esc(acc)})</span>` : ''}${staleTag}</div>
          ${cachedAreaName ? `<div class="text-[10.5px] mt-0.5 leading-snug" style="color: var(--text-sub);"><i class="fa-solid fa-map-pin text-red-500 mr-1"></i>${esc(cachedAreaName)}</div>` : (!navigator.onLine ? `<div class="text-[10px] mt-0.5" style="color: var(--text-sub);">Offline — raw GPS coordinates ready to read/share.</div>` : '')}
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" onclick="copySosLocation('${esc(copyPayload)}', this)" class="px-2 py-1 rounded-lg border text-[10.5px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Copy</button>
          <a href="${esc(mapUrl)}" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-blue-600/15 text-blue-500 border border-blue-500/25 text-[10.5px] font-bold">Map ↗</a>
        </div>
      </div>
    `;
    if (activeSosTab === 'call') requestAnimationFrame(() => syncSosViewportHeight(true));
  }
  async function resolveAreaName(lat, lng) {
    if (!navigator.onLine) return;
    try {
      const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`, { signal: ctrl.signal, headers: { 'Accept': 'application/json' } });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json(), a = data.address || {};
        cachedAreaName = [a.suburb || a.neighbourhood || a.road, a.city || a.town || a.village || a.state_district, a.state].filter(Boolean).join(', ') || (data.display_name ? data.display_name.split(',').slice(0, 3).join(',') : '');
        saveLastLocation(cachedCoords, cachedAreaName);
        renderLocationBox();
        const fEl = document.getElementById('tc-ride-from'); if (fEl && !fEl.value.trim() && cachedAreaName) fEl.value = cachedAreaName;
      }
    } catch {}
  }
  window.refreshSosLocation = async function (btnEl) {
    if (!navigator.geolocation) { renderLocationBox('GPS is not supported on this browser.'); return; }
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[9px]"></i> Locating...'; }
    try {
      const coords = await requestBestGpsPosition({ highTimeout: 12000, lowTimeout: 6000 });
      cachedCoords = coords;
      cachedLocIsStale = false;
      saveLastLocation(coords, cachedAreaName);
      if (btnEl) btnEl.disabled = false;
      renderLocationBox();
      resolveAreaName(coords.latitude, coords.longitude);
    } catch (err) {
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '<i class="fa-solid fa-crosshairs text-[9px]"></i> Retry GPS'; }
      if (err && err.code === 1) {
        renderLocationBox('Location permission denied. Allow Location in browser settings.');
      } else if (!navigator.onLine) {
        renderLocationBox('Live GPS lock unavailable offline (laptop/indoors).');
      } else {
        renderLocationBox('GPS timed out or unavailable. Move near a window/open sky and retry.');
      }
    }
  };
  window.copySosLocation = async function (text, btnEl) {
    try { await navigator.clipboard.writeText(text); const old = btnEl.textContent; btnEl.textContent = 'Copied ✓'; setTimeout(() => { btnEl.textContent = old; }, 1400); } catch {}
  };

  function loadIceData() {
    try {
      const raw = JSON.parse(safeStorageGet(ICE_STORAGE_KEY) || 'null');
      if (!raw) return { travellerName: '', travellerAge: '', bloodGroup: '', medicalNote: '', localLang: '', localNote: '', contacts: [] };
      if (raw.phone && !Array.isArray(raw.contacts)) {
        return { travellerName: '', travellerAge: '', bloodGroup: '', medicalNote: '', localLang: '', localNote: '', contacts: [{ name: raw.name || 'Family', phone: raw.phone }] };
      }
      return {
        travellerName: String(raw.travellerName || ''),
        travellerAge: String(raw.travellerAge || ''),
        bloodGroup: String(raw.bloodGroup || ''),
        medicalNote: String(raw.medicalNote || ''),
        localLang: String(raw.localLang || ''),
        localNote: String(raw.localNote || ''),
        contacts: Array.isArray(raw.contacts) ? raw.contacts.slice(0, MAX_ICE_CONTACTS) : []
      };
    } catch { return { travellerName: '', travellerAge: '', bloodGroup: '', medicalNote: '', localLang: '', localNote: '', contacts: [] }; }
  }
  function saveIceData(data) {
    safeStorageSet(ICE_STORAGE_KEY, JSON.stringify({
      travellerName: data.travellerName || '',
      travellerAge: data.travellerAge || '',
      bloodGroup: data.bloodGroup || '',
      medicalNote: data.medicalNote || '',
      localLang: data.localLang || '',
      localNote: data.localNote || '',
      contacts: (data.contacts || []).slice(0, MAX_ICE_CONTACTS)
    }));
  }
  function renderIceSection() {
    const data = loadIceData(), box = document.getElementById('tc-ice-display'), medBox = document.getElementById('tc-ice-medical-display'), countEl = document.getElementById('tc-ice-count'), addBtn = document.getElementById('tc-ice-add-btn'), medBtn = document.getElementById('tc-ice-med-btn');
    if (!box) return;
    if (countEl) countEl.textContent = String(data.contacts.length);
    if (addBtn) addBtn.classList.toggle('hidden', data.contacts.length >= MAX_ICE_CONTACTS);
    if (medBtn) medBtn.textContent = data.travellerName ? '✎ Edit Traveller / Blood' : '+ Traveller / Blood';
    const langMeta = ICE_LOCAL_LANGS[data.localLang];
    if (medBox) {
      if (data.travellerName || data.travellerAge || data.bloodGroup || data.medicalNote || langMeta || data.localNote) {
        medBox.innerHTML = `
          <div class="flex items-center gap-1.5 flex-wrap text-[11px] p-2 rounded-xl border" style="background-color: var(--bg-card); border-color: var(--border-color);">
            ${data.travellerName ? `<span class="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 font-black">Traveller: ${esc(data.travellerName)}</span>` : `<span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 border border-amber-500/30 font-bold">Traveller Name required</span>`}
            ${data.travellerAge ? `<span class="px-2 py-0.5 rounded-md bg-slate-500/15 border font-bold" style="color: var(--text-main); border-color: var(--border-color);">Age: ${esc(data.travellerAge)}</span>` : ''}
            ${data.bloodGroup ? `<span class="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 border border-rose-500/30 font-black">Blood: ${esc(data.bloodGroup)}</span>` : ''}
            ${langMeta ? `<span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">${esc(langMeta.label)}</span>` : ''}
            ${data.medicalNote ? `<span style="color: var(--text-main);"><b>Note:</b> ${esc(data.medicalNote)}</span>` : ''}
            ${data.localNote ? `<span style="color: var(--text-sub);">${esc(data.localNote)}</span>` : ''}
          </div>`;
      } else {
        medBox.innerHTML = `<div class="text-[10.5px] font-bold text-amber-600 dark:text-amber-400">Set <b>Traveller Name</b> (mandatory) before opening ICE Card.</div>`;
      }
    }
    if (data.contacts.length === 0) {
      box.innerHTML = `<p class="text-[11px]" style="color: var(--text-sub);">Save up to 3 personal emergency contacts locally on this device for 1-tap calling &amp; SOS messaging.</p>`;
    } else {
      box.innerHTML = data.contacts.map((c, idx) => {
        const tel = String(c.phone).replace(/[^\d+]/g, '');
        return `
          <div class="flex items-center justify-between gap-2 flex-wrap p-2 rounded-xl border" style="background-color: var(--bg-card); border-color: var(--border-color);">
            <div class="text-xs font-bold min-w-0" style="color: var(--text-main);">${esc(c.name)} • <span class="text-red-500">${esc(c.phone)}</span></div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <a href="tel:${esc(tel)}" class="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold flex items-center gap-1"><i class="fa-solid fa-phone text-[9px]"></i> Call</a>
              <button type="button" onclick="sendIceSos(${idx}, 'sms', this)" class="px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[10.5px] font-bold flex items-center gap-1"><i class="fa-solid fa-comment-sms text-[9px]"></i> SMS</button>
              <button type="button" onclick="sendIceSos(${idx}, 'whatsapp', this)" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center gap-1"><i class="fa-brands fa-whatsapp text-[10px]"></i> WA</button>
              <button type="button" onclick="deleteIceContact(${idx})" class="w-6 h-6 rounded-lg border text-red-500 hover:bg-red-500/10 flex items-center justify-center text-[10px]" style="border-color: var(--border-color);"><i class="fa-solid fa-trash-can"></i></button>
            </div>
          </div>
        `;
      }).join('');
    }
    if (activeSosTab === 'ice') requestAnimationFrame(() => syncSosViewportHeight(true));
  }
  function openSosLink(mode, rawPhone, coords, ice) {
    const tel = String(rawPhone).replace(/[^\d+]/g, '');
    let msg = 'SOS! Emergency — I need urgent help. Please contact me immediately.';
    if (ice?.travellerName) msg += `\nTraveller: ${ice.travellerName}${ice.travellerAge ? ` (Age: ${ice.travellerAge})` : ''}`;
    if (ice?.bloodGroup) msg += `\nBlood Group: ${ice.bloodGroup}`;
    if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') msg += `\nMy location: https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`;
    const encoded = encodeURIComponent(msg);
    if (mode === 'whatsapp') {
      let digits = tel.replace(/\D/g, ''); if (digits.length === 10) digits = '91' + digits;
      const waUrl = `https://wa.me/${digits}?text=${encoded}`, win = window.open(waUrl, '_blank', 'noopener'); if (!win) window.location.href = waUrl; return;
    }
    window.location.href = `sms:${tel}${/iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?'}body=${encoded}`;
  }
  window.sendIceSos = async function (idx, mode, btnEl) {
    const data = loadIceData(), contact = data.contacts[idx]; if (!contact || !contact.phone) return;
    if ((cachedCoords && !cachedLocIsStale) || !navigator.geolocation) { openSosLink(mode, contact.phone, cachedCoords, data); return; }
    const oldHtml = btnEl ? btnEl.innerHTML : ''; if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[9px]"></i>'; }
    try {
      const coords = await requestBestGpsPosition({ highTimeout: 3500, lowTimeout: 2500 });
      cachedCoords = coords;
      saveLastLocation(coords, cachedAreaName);
      renderLocationBox();
      openSosLink(mode, contact.phone, coords, data);
    } catch {
      openSosLink(mode, contact.phone, cachedCoords, data);
    } finally {
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }
    }
  };
  window.toggleIceForm = function () {
    document.getElementById('tc-ice-form')?.classList.toggle('hidden');
    requestAnimationFrame(() => syncSosViewportHeight(true));
  };
  window.toggleMedicalForm = function () {
    const form = document.getElementById('tc-ice-medical-form'); if (!form) return;
    form.classList.toggle('hidden');
    document.getElementById('tc-ice-med-err')?.classList.add('hidden');
    if (!form.classList.contains('hidden')) {
      const data = loadIceData();
      document.getElementById('tc-ice-traveller-name').value = data.travellerName || '';
      document.getElementById('tc-ice-traveller-age').value = data.travellerAge || '';
      document.getElementById('tc-ice-blood').value = data.bloodGroup || '';
      document.getElementById('tc-ice-note').value = data.medicalNote || '';
      document.getElementById('tc-ice-local-lang').value = data.localLang || '';
      document.getElementById('tc-ice-local-note').value = data.localNote || '';
    }
    requestAnimationFrame(() => syncSosViewportHeight(true));
  };
  window.saveMedicalInfo = function (e) {
    e.preventDefault();
    const nameEl = document.getElementById('tc-ice-traveller-name');
    const ageEl = document.getElementById('tc-ice-traveller-age');
    const errEl = document.getElementById('tc-ice-med-err');
    const tName = (nameEl?.value || '').trim();
    if (!tName) {
      if (errEl) { errEl.textContent = 'Traveller Name is mandatory.'; errEl.classList.remove('hidden'); }
      nameEl?.focus();
      return;
    }
    const rawAge = (ageEl?.value || '').trim();
    const tAge = rawAge ? String(Math.max(1, Math.min(120, parseInt(rawAge, 10) || 0)) || '') : '';
    const data = loadIceData();
    data.travellerName = tName;
    data.travellerAge = tAge;
    data.bloodGroup = document.getElementById('tc-ice-blood').value;
    data.medicalNote = document.getElementById('tc-ice-note').value.trim();
    data.localLang = document.getElementById('tc-ice-local-lang').value;
    data.localNote = document.getElementById('tc-ice-local-note').value.trim();
    saveIceData(data);
    errEl?.classList.add('hidden');
    document.getElementById('tc-ice-medical-form').classList.add('hidden');
    renderIceSection();
    renderAndExportIceCard({ autoDownload: false });
  };
  window.saveIceContact = function (e) {
    e.preventDefault(); const name = document.getElementById('tc-ice-name').value.trim(), phone = document.getElementById('tc-ice-phone').value.trim();
    if (!name || !phone) return; const data = loadIceData(); if (data.contacts.length >= MAX_ICE_CONTACTS) return;
    data.contacts.push({ name, phone }); saveIceData(data);
    document.getElementById('tc-ice-name').value = ''; document.getElementById('tc-ice-phone').value = ''; document.getElementById('tc-ice-form').classList.add('hidden');
    renderIceSection();
    if (data.travellerName) renderAndExportIceCard({ autoDownload: false });
  };
  window.deleteIceContact = function (idx) {
    const data = loadIceData(); data.contacts.splice(idx, 1); saveIceData(data); renderIceSection();
    if (data.travellerName) renderAndExportIceCard({ autoDownload: false });
  };

  window.setSosCategory = function (cat, btnEl) {
    activeCat = cat; document.querySelectorAll('#tc-sos-pills .choice-pill').forEach(b => b.classList.remove('selected-red', 'selected'));
    if (btnEl) btnEl.classList.add('selected-red'); window.renderSosList();
  };
  window.copySosNumber = async function (num, btnEl) {
    try { await navigator.clipboard.writeText(num); const old = btnEl.innerHTML; btnEl.innerHTML = '<i class="fa-solid fa-check text-green-500 text-[10px]"></i>'; setTimeout(() => { btnEl.innerHTML = old; }, 1400); } catch {}
  };
  window.renderSosList = function () {
    const box = document.getElementById('tc-sos-list'); if (!box) return;
    const q = (document.getElementById('tc-sos-search')?.value || '').trim().toLowerCase();
    const filtered = HELPLINES.filter(h => (activeCat === 'all' || h.cat === activeCat) && (!q || `${h.num} ${h.name} ${h.desc}`.toLowerCase().includes(q)));
    if (filtered.length === 0) {
      box.innerHTML = `<div class="p-4 text-center text-xs" style="color: var(--text-sub);">No matching helpline found.</div>`;
    } else {
      box.innerHTML = filtered.map(h => {
        const tel = h.num.replace(/[^\d+]/g, '');
        return `
          <div class="p-2.5 rounded-2xl border flex items-center justify-between gap-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
            <div class="min-w-0 flex-grow">
              <div class="flex items-center gap-2 flex-wrap"><span class="px-2 py-0.5 rounded-md bg-red-500/15 text-red-500 border border-red-500/30 text-xs font-black">${esc(h.num)}</span><h4 class="text-xs font-extrabold" style="color: var(--text-main);">${esc(h.name)}</h4></div>
              <p class="text-[11px] mt-1 leading-snug" style="color: var(--text-sub);">${esc(h.desc)}</p>
              ${h.url ? `<a href="${esc(h.url)}" target="_blank" rel="noopener" class="inline-block mt-1 text-[10.5px] font-bold text-blue-500 hover:underline">Official Portal ↗</a>` : ''}
            </div>
            <div class="flex items-center gap-1.5 flex-shrink-0">
              <button type="button" onclick="copySosNumber('${esc(h.num)}', this)" class="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);"><i class="fa-regular fa-copy text-[10px]"></i></button>
              <a href="tel:${esc(tel)}" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold shadow-sm flex items-center gap-1"><i class="fa-solid fa-phone text-[9px]"></i> Call</a>
            </div>
          </div>
        `;
      }).join('');
    }
    if (activeSosTab === 'call') requestAnimationFrame(() => syncSosViewportHeight(true));
  };
  window.openSosModal = function (tabOverride) {
    restoreLastLocationIfEmpty();
    renderLocationBox();
    renderIceSection();
    renderSosRideSection();
    renderSosToolsTab();
    renderOfflineTravelBox();
    window.renderSosList();
    document.getElementById('tc-sos-modal')?.classList.remove('hidden');
    window.tcSwitchSosTab(SOS_TABS.includes(tabOverride) ? tabOverride : 'call', true);
    if (navigator.permissions && navigator.geolocation) {
      navigator.permissions.query({ name: 'geolocation' }).then((res) => {
        if (res.state === 'granted') {
          requestBestGpsPosition({ highTimeout: 6000, lowTimeout: 3500 }).then((coords) => {
            cachedCoords = coords;
            cachedLocIsStale = false;
            saveLastLocation(coords, cachedAreaName);
            renderLocationBox();
            resolveAreaName(coords.latitude, coords.longitude);
          }).catch(() => {});
        }
      }).catch(() => {});
    }
  };
  window.closeSosModal = function () {
    const fEl = document.getElementById('tc-ride-from'), dEl = document.getElementById('tc-ride-dest'), vEl = document.getElementById('tc-ride-vehicle');
    if (activeSosTab === 'ice' && (fEl || dEl || vEl)) {
      const f = (fEl?.value || '').trim(), d = (dEl?.value || '').trim(), v = (vEl?.value || '').trim(), saved = loadActiveRide();
      const isUnsaved = Boolean(d || v || (f && f !== cachedAreaName)) && (!saved || saved.from !== f || saved.dest !== d || saved.vehicle !== v);
      if (isUnsaved && window.confirm('You entered trip details. Save this trip before closing?')) {
        if (!f || !d || !v) { validateAndSaveRide(null); return; }
        validateAndSaveRide(null, () => showSosToast('Trip saved!'));
      }
    }
    stopSosWhistle(); window.stopSosStrobe(); document.getElementById('tc-sos-modal')?.classList.add('hidden');
  };

  function init() {
    injectSosStyles();
    injectSosButtonAndModal();
    restoreLastLocationIfEmpty();
    hydrateSosStateFromIdb();
    migrateLegacyCustomBg();
    renderActiveRideBar();
    openScannedIceCardFromHash();
    window.addEventListener('online', cacheDefaultWallpaperToIdb);
    window.addEventListener('hashchange', openScannedIceCardFromHash);
    window.addEventListener('resize', () => {
      const modal = document.getElementById('tc-sos-modal');
      if (modal && !modal.classList.contains('hidden')) syncSosViewportHeight(true);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (isStrobeOn) { window.stopSosStrobe(); return; }
        if (document.getElementById('tc-scanned-ice-modal')) { document.getElementById('tc-scanned-ice-modal').remove(); history.replaceState(null, '', location.pathname + location.search); return; }
        if (!document.getElementById('tc-ice-fullscreen-modal')?.classList.contains('hidden')) { window.closeFullScreenIceCard(); return; }
        window.closeSosModal();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
