
/* sos.js — Offline-Ready India & Telangana Emergency Hub + GPS + 3 ICE + Offline QR + Pocket Mode + Full-Screen ICE Wallpaper */
(function () {
  const ICE_STORAGE_KEY = 'tc_ice_contacts_v1';
  const RIDE_STORAGE_KEY = 'tc_active_ride_v1';
  const TRIP_WP_FLAG_KEY = 'tc_trip_wp_used_v1';
  const DEFAULT_WALLPAPER_URL = './ice-bg.jpg';
  const CUSTOM_WP_BG_KEY = 'tc_ice_custom_bg_v1';
  const HIDE_NUMS_KEY = 'tc_ice_hide_nums_v1';
  const POCKET_MODE_KEY = 'tc_ice_pocket_mode_v1';
  const WP_DB_NAME = 'tc_sos_media_db';
  const WP_STORE_NAME = 'wallpapers';
  const MAX_ICE_CONTACTS = 3;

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
      dos: [
        'Call 108 / 112 immediately and put phone on speaker.',
        'Place person flat on back on a firm surface.',
        'Push hard & fast in center of chest: 100–120 pushes/min (depth ~2 inches).'
      ],
      donts: [
        'Do NOT stop chest compressions until ambulance arrives or person breathes.',
        'Do NOT give water or food to an unconscious person.'
      ]
    },
    snake: {
      title: 'Snakebite Emergency',
      dos: [
        'Keep the person calm and completely still; immobilize the bitten limb below heart level.',
        'Remove rings, bangles, watches, or tight shoes near the bite immediately.',
        'Rush to the nearest Govt/District Hospital with Anti-Snake Venom (call 108).'
      ],
      donts: [
        'Do NOT cut the wound, suck out venom, or apply ice/herbs.',
        'Do NOT tie a tight tourniquet (can cause limb loss).'
      ]
    },
    bleed: {
      title: 'Severe Bleeding & Choking',
      dos: [
        'Bleeding: Press firmly on wound with clean cloth/gauze for at least 10 minutes.',
        'Choking (conscious adult): Give 5 firm back blows between shoulder blades, then 5 abdominal thrusts above navel.'
      ],
      donts: [
        'Do NOT pull out any deeply stuck glass/metal object—pad around it.',
        'Do NOT give water if someone is choking.'
      ]
    },
    burns: {
      title: 'Burns & Electric Shock',
      dos: [
        'Electric shock: Switch OFF main power or push wire away using dry wood/plastic BEFORE touching victim.',
        'Burns: Cool under running room-temperature water for 15–20 minutes and cover loosely with clean cloth.'
      ],
      donts: [
        'Do NOT apply toothpaste, butter, oil, ink, or ice on burns.',
        'Do NOT burst burn blisters.'
      ]
    }
  };

  let activeCat = 'all';
  let activeQuickTool = '';
  let activeFirstAidTab = 'cpr';
  let cachedCoords = null;
  let cachedAreaName = '';
  let cachedCustomBg = null;
  let isCleanPreviewMode = false;

  let iceClockTimer = null;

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

  let whistleCtx = null;
  let whistleTimer = null;
  let isWhistleOn = false;
  let strobeTimer = null;
  let isStrobeOn = false;

  function isHideNumbersEnabled() {
    return localStorage.getItem(HIDE_NUMS_KEY) !== 'false';
  }
  function isPocketModeEnabled() {
    return localStorage.getItem(POCKET_MODE_KEY) === 'true';
  }

  /* =========================================================================
     100% OFFLINE ISO-18004 QR CODE ENCODER (EC LEVEL L, VERSIONS 1–16)
     ========================================================================= */
  const QR_RS_L = [
    null,
    [7, 1, 19, 0, 0], [10, 1, 34, 0, 0], [15, 1, 55, 0, 0], [20, 1, 80, 0, 0],
    [26, 1, 108, 0, 0], [18, 2, 68, 0, 0], [20, 2, 78, 0, 0], [24, 2, 97, 0, 0],
    [30, 2, 116, 0, 0], [18, 2, 68, 2, 69], [20, 4, 81, 0, 0], [24, 2, 92, 2, 93],
    [26, 4, 107, 0, 0], [30, 3, 115, 1, 116], [22, 5, 87, 1, 88], [24, 5, 98, 1, 99]
  ];

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEc(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function getAlignmentCoords(ver) {
    if (ver <= 1) return [];
    const intervals = Math.floor(ver / 7) + 1;
    const distance = 4 * ver + 4;
    let step = Math.round(distance / intervals);
    step += (step & 1);
    const coords = [6];
    for (let i = 1; i <= intervals; i++) {
      coords.push(6 + distance - step * (intervals - i));
    }
    return coords;
  }

  function createQrMatrix(text) {
    const bytes = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(text)
      : Uint8Array.from(unescape(encodeURIComponent(text)).split('').map(c => c.charCodeAt(0)));

    let ver = 1;
    for (; ver <= 16; ver++) {
      const row = QR_RS_L[ver];
      const totalData = row[1] * row[2] + row[3] * row[4];
      const headerBits = 4 + (ver <= 9 ? 8 : 16);
      if (headerBits + bytes.length * 8 <= totalData * 8) break;
    }
    if (ver > 16) ver = 16;

    const [ecPerBlock, g1Count, g1Data, g2Count, g2Data] = QR_RS_L[ver];
    const totalData = g1Count * g1Data + g2Count * g2Data;
    const maxBytes = totalData - (ver <= 9 ? 2 : 3);
    const payload = bytes.slice(0, maxBytes);

    // Bit stream assembly
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(4, 4); // Byte mode
    pushBits(payload.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);
    const term = Math.min(4, totalData * 8 - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataBytes.push(b);
    }
    for (let padIdx = 0; dataBytes.length < totalData; padIdx++) {
      dataBytes.push(padIdx % 2 === 0 ? 0xec : 0x11);
    }

    // Split into RS blocks and interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) {
      const blk = dataBytes.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEc(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = dataBytes.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEc(blk, ecPerBlock));
    }

    const codewords = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) codewords.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) codewords.push(ecBlocks[b][i]);
    }

    const size = ver * 4 + 17;
    const baseMat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      baseMat[r][c] = val ? 1 : 0;
      reserved[r][c] = 1;
    }

    function placeFinder(r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, on);
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    const align = getAlignmentCoords(ver);
    for (const rCenter of align) {
      for (const cCenter of align) {
        if (reserved[rCenter][cCenter]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setFunc(rCenter + dr, cCenter + dc, on);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!reserved[6][i]) setFunc(6, i, i % 2 === 0);
      if (!reserved[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module + reserve format info
    setFunc(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) reserved[8][i] = 1;
      if (!reserved[i][8]) reserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = 1;
      if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = 1;
    }

    // Version info (v >= 7)
    if (ver >= 7) {
      let vd = ver << 12;
      for (let i = 5; i >= 0; i--) {
        if ((vd >> (i + 12)) & 1) vd ^= (0x1f25 << i);
      }
      const vBits = (ver << 12) | vd;
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place interleaved data bits
    let cwIdx = 0, bitIdx = 7;
    let up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? (size - 1 - step) : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!reserved[r][c]) {
            let bit = 0;
            if (cwIdx < codewords.length) {
              bit = (codewords[cwIdx] >> bitIdx) & 1;
              bitIdx--;
              if (bitIdx < 0) { bitIdx = 7; cwIdx++; }
            }
            baseMat[r][c] = bit;
          }
        }
      }
      up = !up;
    }

    // Try all 8 masks and pick lowest penalty
    function applyMaskAndFormat(maskId) {
      const m = baseMat.map(row => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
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
      }

      const fData = (1 << 3) | maskId; // EC Level L = 01
      let fd = fData << 10;
      for (let i = 4; i >= 0; i--) {
        if ((fd >> (i + 10)) & 1) fd ^= (0x537 << i);
      }
      const fmt = ((fData << 10) | fd) ^ 0x5412;

      for (let i = 0; i < 15; i++) {
        const bit = (fmt >> i) & 1;
        if (i < 6) m[i][8] = bit;
        else if (i < 8) m[i + 1][8] = bit;
        else m[size - 15 + i][8] = bit;

        if (i < 8) m[8][size - 1 - i] = bit;
        else if (i < 9) m[8][15 - i] = bit;
        else m[8][14 - i] = bit;
      }
      return m;
    }

    function scoreMatrix(m) {
      let pen = 0, dark = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 0; c < size; c++) {
          if (m[r][c]) dark++;
          if (c > 0) {
            if (m[r][c] === m[r][c - 1]) run++;
            else { if (run >= 5) pen += 3 + (run - 5); run = 1; }
          }
          if (r > 0 && c > 0 && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) {
            pen += 3;
          }
        }
        if (run >= 5) pen += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (m[r][c] === m[r - 1][c]) run++;
          else { if (run >= 5) pen += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) pen += 3 + (run - 5);
      }
      const pct = Math.abs((dark * 100) / (size * size) - 50);
      pen += Math.floor(pct / 5) * 10;
      return pen;
    }

    let bestMat = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = applyMaskAndFormat(mask);
      const s = scoreMatrix(candidate);
      if (s < bestScore) { bestScore = s; bestMat = candidate; }
    }
    return bestMat;
  }

  function drawQrOnCanvas(canvas, text, bg = '#ffffff', fg = '#0f172a') {
    if (!canvas || !text) return;
    const mat = createQrMatrix(text);
    const n = mat.length;
    const quiet = 4;
    const total = n + quiet * 2;
    const scale = Math.max(4, Math.floor(340 / total));
    const pxSize = total * scale;

    canvas.width = pxSize;
    canvas.height = pxSize;
    canvas.style.imageRendering = 'pixelated';

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, pxSize, pxSize);
    ctx.fillStyle = fg;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
  }

  function drawQrToCtx(ctx, text, x, y, sizePx) {
    const mat = createQrMatrix(text);
    const n = mat.length;
    const quiet = 4;
    const total = n + quiet * 2;
    const scale = Math.max(2, Math.floor(sizePx / total));
    const drawSize = total * scale;
    const padX = Math.floor(x + (sizePx - drawSize) / 2);
    const padY = Math.floor(y + (sizePx - drawSize) / 2);

    ctx.fillStyle = '#ffffff';
    drawRoundRect(ctx, x, y, sizePx, sizePx, 16);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect(padX + (c + quiet) * scale, padY + (r + quiet) * scale, scale, scale);
        }
      }
    }
  }

  function buildIceQrPayload(ice, ride) {
    const lines = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:ICE Emergency'];
    (ice.contacts || []).slice(0, 3).forEach((c) => {
      const tel = String(c.phone || '').replace(/[^\d+]/g, '');
      if (tel) lines.push(`TEL:${tel}`);
    });

    const notes = [];
    const names = (ice.contacts || []).slice(0, 3).map(c => c.name).filter(Boolean);
    if (names.length) notes.push(names.join(','));
    if (ice.bloodGroup) notes.push(`Blood:${ice.bloodGroup}`);
    if (ice.medicalNote) notes.push(ice.medicalNote);
    if (ride && (ride.vehicle || ride.from || ride.dest)) {
      if (ride.vehicle) notes.push(`Cab:${ride.vehicle}`);
      if (ride.from || ride.dest) notes.push(`${(ride.from || '').split(',')[0]}->${(ride.dest || '').split(',')[0]}`);
      if (ride.lat && ride.lng) notes.push(`${ride.lat},${ride.lng}`);
    }
    if (notes.length) {
      lines.push(`NOTE:${notes.join(' | ').replace(/\r?\n/g, ' ').slice(0, 160)}`);
    }
    lines.push('END:VCARD');
    return lines.join('\n');
  }
  
  /* ---------- IndexedDB & Safe Storage Helpers ---------- */
  function openWpDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
      const req = indexedDB.open(WP_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(WP_STORE_NAME)) {
          req.result.createObjectStore(WP_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGetCustomBg() {
    if (cachedCustomBg) return cachedCustomBg;
    try {
      const db = await openWpDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(WP_STORE_NAME, 'readonly');
        const req = tx.objectStore(WP_STORE_NAME).get(CUSTOM_WP_BG_KEY);
        req.onsuccess = () => {
          cachedCustomBg = req.result || null;
          resolve(cachedCustomBg);
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function idbSetCustomBg(dataUrl) {
    cachedCustomBg = dataUrl;
    const db = await openWpDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(WP_STORE_NAME, 'readwrite');
      tx.objectStore(WP_STORE_NAME).put(dataUrl, CUSTOM_WP_BG_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbClearCustomBg() {
    cachedCustomBg = null;
    try { localStorage.removeItem(CUSTOM_WP_BG_KEY); } catch {}
    try {
      const db = await openWpDb();
      await new Promise((resolve) => {
        const tx = db.transaction(WP_STORE_NAME, 'readwrite');
        tx.objectStore(WP_STORE_NAME).delete(CUSTOM_WP_BG_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {}
  }

  async function migrateLegacyCustomBg() {
    try {
      const legacy = localStorage.getItem(CUSTOM_WP_BG_KEY);
      if (legacy) {
        await idbSetCustomBg(legacy);
        localStorage.removeItem(CUSTOM_WP_BG_KEY);
      } else {
        await idbGetCustomBg();
      }
    } catch {
      try { localStorage.removeItem(CUSTOM_WP_BG_KEY); } catch {}
    }
    document.getElementById('tc-ice-bg-clear')?.classList.toggle('hidden', !cachedCustomBg);
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      try {
        const legacyBg = localStorage.getItem(CUSTOM_WP_BG_KEY);
        if (legacyBg) {
          idbSetCustomBg(legacyBg).catch(() => {});
          localStorage.removeItem(CUSTOM_WP_BG_KEY);
          localStorage.setItem(key, value);
          return true;
        }
      } catch {}

      try {
        const protectedKeys = new Set([ICE_STORAGE_KEY, RIDE_STORAGE_KEY, TRIP_WP_FLAG_KEY, HIDE_NUMS_KEY, POCKET_MODE_KEY, key]);
        const bulky = Object.keys(localStorage)
          .filter((k) => !protectedKeys.has(k))
          .map((k) => ({ k, len: (localStorage.getItem(k) || '').length }))
          .filter((x) => x.len > 40000)
          .sort((a, b) => b.len - a.len);

        for (const item of bulky) {
          localStorage.removeItem(item.k);
          try {
            localStorage.setItem(key, value);
            return true;
          } catch {}
        }
      } catch {}
      return false;
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTripTimestamp(ms) {
    const d = new Date(ms || Date.now());
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = String(d.getDate()).padStart(2, '0');
    const mon = months[d.getMonth()];
    const yr = d.getFullYear();
    let hrs = d.getHours();
    const ampm = hrs >= 12 ? 'PM' : 'AM';
    hrs = hrs % 12 || 12;
    const hh = String(hrs).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${day} ${mon} ${yr} | ${hh}:${mm}:${ss} ${ampm}`;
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
      .tc-quick-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 7px 10px;
        border-radius: 12px;
        font-size: 11px;
        font-weight: 800;
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
        background-color: var(--bg-sub, #f1f5f9);
        color: var(--text-main, #0f172a);
        cursor: pointer;
        transition: all 0.16s ease;
      }
      .tc-quick-pill:hover { border-color: rgba(239, 68, 68, 0.45); }
      .tc-quick-pill.active {
        background: rgba(239, 68, 68, 0.14);
        border-color: rgba(239, 68, 68, 0.55);
        color: #ef4444;
      }
      .tc-ride-bar {
        position: fixed;
        bottom: 12px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 132;
        width: min(95vw, 600px);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 9px 12px;
        border-radius: 16px;
        background: rgba(185, 28, 28, 0.96);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.25);
        box-shadow: 0 12px 30px rgba(185, 28, 28, 0.4);
      }
      .tc-wp-opt-pill {
        flex: 1 1 0%;
        text-align: center;
        padding: 5px 6px;
        border-radius: 9999px;
        font-size: 10.5px;
        font-weight: 800;
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: rgba(255, 255, 255, 0.10);
        color: #e2e8f0;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      }
      .tc-wp-opt-pill:hover { background: rgba(255, 255, 255, 0.22); }
      .tc-wp-opt-pill.active {
        background: #2563eb;
        border-color: #60a5fa;
        color: #ffffff;
      }
      .tc-ice-call-btn {
        position: relative;
        overflow: hidden;
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
      }
      .tc-ice-hold-fill {
        position: absolute;
        inset: 0;
        width: 0%;
        background: rgba(255, 255, 255, 0.35);
        pointer-events: none;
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
          <button type="button" id="tc-sos-pill" onclick="openSosModal()" class="tc-sos-pill" title="Emergency &amp; Helplines (Works Offline)">
            <span class="tc-sos-dot"></span>
            <span>SOS</span>
          </button>
          <span class="tc-sos-divider" aria-hidden="true"></span>
        `);
      } else {
        const solarPill = document.getElementById('apple-solar-pill');
        if (solarPill) {
          solarPill.insertAdjacentHTML('beforebegin', `
            <button type="button" id="tc-sos-pill" onclick="openSosModal()" class="tc-sos-pill tc-sos-pill--standalone" title="Emergency &amp; Helplines (Works Offline)">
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
          <div class="apple-card max-w-xl w-full p-4 sm:p-6 shadow-2xl border border-red-500/30 my-auto max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between pb-3 border-b mb-3" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center text-sm font-bold border border-red-500/25">
                  <i class="fa-solid fa-phone-volume"></i>
                </div>
                <div>
                  <h3 class="text-sm font-extrabold text-red-500">Emergency &amp; Helplines</h3>
                  <p class="text-[10.5px]" style="color: var(--text-sub);">• Contacts Available Offline</p>
                </div>
              </div>
              <button type="button" onclick="closeSosModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <!-- My Current Location Readout -->
            <div class="p-3 rounded-2xl border mb-3" style="background-color: var(--bg-sub); border-color: var(--border-color);">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[11px] font-extrabold text-blue-500 flex items-center gap-1.5"><i class="fa-solid fa-location-crosshairs"></i> My Current Location (Inform to 112 / 108)</span>
                <button type="button" onclick="refreshSosLocation(this)" id="tc-sos-loc-btn" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold flex items-center gap-1">
                  <i class="fa-solid fa-crosshairs text-[9px]"></i> Get GPS
                </button>
              </div>
              <div id="tc-sos-loc-box" class="mt-1.5 text-[11px]" style="color: var(--text-sub);">
                Tap "Get GPS" to read your exact coordinates &amp; nearby landmark.
              </div>
            </div>

            <!-- Private Family ICE Section -->
            <div class="p-3 rounded-2xl border border-red-500/25 bg-red-500/5 mb-3">
              <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <span class="text-[11px] font-extrabold text-red-500 flex items-center gap-1.5">
                  <i class="fa-solid fa-heart-pulse"></i> Saved Contacts (<span id="tc-ice-count">0</span>/3) &amp; Medical Note
                </span>
                <div class="flex items-center gap-2.5 flex-wrap">
                  <button type="button" onclick="openFullScreenIceCard()" class="text-[10.5px] font-bold text-emerald-600 hover:underline">View ICE Card</button>
                  <button type="button" onclick="toggleMedicalForm()" class="text-[10.5px] font-bold text-rose-500 hover:underline">+ Add Blood / Note</button>
                  <button type="button" onclick="toggleIceForm()" id="tc-ice-add-btn" class="text-[10.5px] font-bold text-blue-500 hover:underline">+ Add Contact</button>
                </div>
              </div>

              <div id="tc-ice-medical-display" class="mb-2"></div>
              <form id="tc-ice-medical-form" onsubmit="saveMedicalInfo(event)" class="hidden mb-2.5 p-2 rounded-xl border grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs" style="background-color: var(--bg-card); border-color: var(--border-color);">
                <select id="tc-ice-blood" class="px-2 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                  <option value="">Blood Group</option>
                  <option value="A+">A+</option><option value="A-">A-</option>
                  <option value="B+">B+</option><option value="B-">B-</option>
                  <option value="O+">O+</option><option value="O-">O-</option>
                  <option value="AB+">AB+</option><option value="AB-">AB-</option>
                </select>
                <input type="text" id="tc-ice-note" maxlength="90" placeholder="Medical note Blind/Dumb/Deaf/Heart (optional)" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg border focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
                <button type="submit" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">Save Info</button>
              </form>

              <div id="tc-ice-display" class="space-y-2"></div>
              <form id="tc-ice-form" onsubmit="saveIceContact(event)" class="hidden mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input type="text" id="tc-ice-name" required placeholder="Name (e.g. Mom)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                <input type="tel" id="tc-ice-phone" required placeholder="+91 98XXXXXXXX" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                <button type="submit" class="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold">Save ICE</button>
              </form>
            </div>

            <!-- Spot B: Quick Emergency Tools Strip -->
            <div class="mb-3">
              <div class="text-[10px] font-extrabold uppercase tracking-wider mb-1.5 flex items-center gap-1.5" style="color: var(--text-sub);">
                <i class="fa-solid fa-bolt text-amber-500"></i> Emergency Tools
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5" id="tc-sos-quick-strip">
                <button type="button" data-tool="ride" onclick="toggleSosQuickTool('ride')" class="tc-quick-pill"><i class="fa-solid fa-car-side text-purple-500"></i><span>Share Ride</span></button>
                <button type="button" data-tool="firstaid" onclick="toggleSosQuickTool('firstaid')" class="tc-quick-pill"><i class="fa-solid fa-kit-medical text-emerald-500"></i><span>First Aid / SOS</span></button>
                <button type="button" data-tool="nearby" onclick="toggleSosQuickTool('nearby')" class="tc-quick-pill"><i class="fa-solid fa-hospital text-rose-500"></i><span>Nearby GPS</span></button>
                <button type="button" data-tool="lost" onclick="toggleSosQuickTool('lost')" class="tc-quick-pill"><i class="fa-solid fa-mobile-screen-button text-blue-500"></i><span>Lost / UPI</span></button>
              </div>
              <div id="tc-sos-tool-panel" class="hidden mt-2 p-3 rounded-2xl border" style="background-color: var(--bg-sub); border-color: var(--border-color);"></div>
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

            <div id="tc-sos-list" class="space-y-2.5 max-h-[34vh] overflow-y-auto pr-1"></div>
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
  }

  /* ---------- Quick Emergency Tools Panel ---------- */
  window.toggleSosQuickTool = function (toolKey) {
    activeQuickTool = (activeQuickTool === toolKey) ? '' : toolKey;
    document.querySelectorAll('#tc-sos-quick-strip .tc-quick-pill').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tool') === activeQuickTool);
    });
    renderSosQuickToolPanel();
  };

  function renderSosQuickToolPanel() {
    const panel = document.getElementById('tc-sos-tool-panel');
    if (!panel) return;
    if (!activeQuickTool) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }
    panel.classList.remove('hidden');

    const closeHeader = (title, iconClass) => `
      <div class="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b" style="border-color: var(--border-color);">
        <span class="text-xs font-extrabold flex items-center gap-1.5" style="color: var(--text-main);"><i class="${iconClass}"></i> ${title}</span>
        <button type="button" onclick="toggleSosQuickTool('${activeQuickTool}')" class="text-[10.5px] font-bold hover:underline" style="color: var(--text-sub);">Close ✕</button>
      </div>
    `;

    if (activeQuickTool === 'nearby') {
      const places = [
        { q: 'hospital', label: 'Hospitals', icon: 'fa-hospital text-rose-500' },
        { q: '24 hour pharmacy', label: '24×7 Pharmacy', icon: 'fa-prescription-bottle-medical text-emerald-500' },
        { q: 'blood bank', label: 'Blood Banks', icon: 'fa-droplet text-red-500' },
        { q: 'police station', label: 'Police Station', icon: 'fa-shield-halved text-blue-500' },
        { q: 'fire station', label: 'Fire Station', icon: 'fa-fire-extinguisher text-orange-500' },
        { q: 'Jan Aushadhi Kendra', label: 'Jan Aushadhi', icon: 'fa-pills text-teal-500' }
      ];
      panel.innerHTML = `
        ${closeHeader('Nearby Emergency Finder (Google Maps GPS)', 'fa-solid fa-hospital text-rose-500')}
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-2.5">
          ${places.map(p => `
            <button type="button" onclick="openNearbyMaps('${esc(p.q)}', this)" class="p-2 rounded-xl border text-left text-[11px] font-bold flex items-center gap-2 hover:border-blue-500/40" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
              <i class="fa-solid ${p.icon}"></i>
              <span>${p.label}</span>
            </button>
          `).join('')}
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t text-[10.5px]" style="border-color: var(--border-color); color: var(--text-sub);">
          <span>Check live blood availability (Govt of India):</span>
          <a href="https://eraktkosh.mohfw.gov.in/" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold">e-RaktKosh Portal ↗</a>
        </div>
      `;
      return;
    }

    if (activeQuickTool === 'firstaid') {
      const g = FIRST_AID_GUIDES[activeFirstAidTab] || FIRST_AID_GUIDES.cpr;
      panel.innerHTML = `
        ${closeHeader('Offline First-Aid, Whistle & Screen Strobe', 'fa-solid fa-kit-medical text-emerald-500')}
        <div class="grid grid-cols-2 gap-2 mb-2.5">
          <button type="button" id="tc-whistle-btn" onclick="toggleSosWhistle()" class="px-3 py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 ${isWhistleOn ? 'bg-red-600 text-white' : 'bg-amber-500/15 text-amber-600 border border-amber-500/35'}">
            <i class="fa-solid fa-volume-high"></i> ${isWhistleOn ? 'Stop SOS Whistle' : 'SOS Audio Whistle'}
          </button>
          <button type="button" onclick="startSosStrobe()" class="px-3 py-2 rounded-xl bg-red-500/15 text-red-500 border border-red-500/35 text-[11px] font-extrabold flex items-center justify-center gap-1.5">
            <i class="fa-solid fa-lightbulb"></i> Screen Strobe Signal
          </button>
        </div>
        <div class="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
          <button type="button" onclick="setFirstAidTab('cpr')" class="choice-pill ${activeFirstAidTab === 'cpr' ? 'selected-red' : ''}">CPR</button>
          <button type="button" onclick="setFirstAidTab('snake')" class="choice-pill ${activeFirstAidTab === 'snake' ? 'selected-red' : ''}">Snakebite</button>
          <button type="button" onclick="setFirstAidTab('bleed')" class="choice-pill ${activeFirstAidTab === 'bleed' ? 'selected-red' : ''}">Bleeding / Choke</button>
          <button type="button" onclick="setFirstAidTab('burns')" class="choice-pill ${activeFirstAidTab === 'burns' ? 'selected-red' : ''}">Burns / Shock</button>
        </div>
        <div class="p-2.5 rounded-xl border text-[11px] space-y-2" style="background-color: var(--bg-card); border-color: var(--border-color);">
          <div class="font-extrabold" style="color: var(--text-main);">${esc(g.title)}</div>
          <div class="space-y-1 text-emerald-600 dark:text-emerald-400">
            ${g.dos.map(d => `<div><b>✓ DO:</b> <span style="color: var(--text-main);">${esc(d)}</span></div>`).join('')}
          </div>
          <div class="space-y-1 text-red-500">
            ${g.donts.map(d => `<div><b>✕ DON'T:</b> <span style="color: var(--text-sub);">${esc(d)}</span></div>`).join('')}
          </div>
        </div>
      `;
      return;
    }

    if (activeQuickTool === 'lost') {
      const banks = [
        { name: 'SBI Fraud', num: '1800111109', label: '1800-11-1109' },
        { name: 'HDFC Block', num: '18002586161', label: '1800-258-6161' },
        { name: 'ICICI Block', num: '18002662', label: '1800-2662' },
        { name: 'Axis Care', num: '18004195577', label: '1800-419-5577' },
        { name: 'Kotak Fraud', num: '18002090000', label: '1800-209-0000' }
      ];
      panel.innerHTML = `
        ${closeHeader('Lost Phone, SIM & UPI Freeze Kit', 'fa-solid fa-mobile-screen-button text-blue-500')}
        <div class="space-y-2 text-[11px]">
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
            <div class="flex items-center gap-1.5 flex-wrap pt-1">
              ${banks.map(b => `<a href="tel:${b.num}" class="px-2 py-1 rounded-lg border text-[10px] font-bold" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">${esc(b.name)}: ${esc(b.label)}</a>`).join('')}
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (activeQuickTool === 'ride') {
      const savedRide = loadActiveRide();
      const iceCount = loadIceData().contacts.length;
      const defaultFrom = savedRide?.from || cachedAreaName || '';
      const hasCustomBg = Boolean(cachedCustomBg);
      panel.innerHTML = `
        ${closeHeader('Travel & Women Safety Ride Check-In', 'fa-solid fa-car-side text-purple-500')}
        <div class="space-y-2 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="text" id="tc-ride-from" oninput="onRideInputChange()" required value="${esc(defaultFrom)}" placeholder="From * (e.g. Panjagutta)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
            <input type="text" id="tc-ride-dest" oninput="onRideInputChange()" required value="${esc(savedRide?.dest || '')}" placeholder="To * (e.g. LB Nagar)" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
            <input type="text" id="tc-ride-vehicle" oninput="onRideInputChange()" required value="${esc(savedRide?.vehicle || '')}" placeholder="Cab / Auto No. *" class="px-2.5 py-1.5 rounded-xl border focus:outline-none" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
          </div>
          <div id="tc-ride-err" class="hidden text-[11px] font-bold text-red-500"></div>
          <div id="tc-ride-save-hint" class="${savedRide ? 'hidden' : ''} text-[10.5px] font-semibold text-blue-500">
            Click on save trip &amp; share via WhatsApp/SMS later anytime
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-[10.5px]" style="color: var(--text-sub);">${iceCount > 0 ? 'All 3 fields required • ICE ready.' : 'All 3 fields required.'}</span>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" id="tc-ride-save-btn" onclick="saveRideOnly(this)" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center gap-1"><i class="fa-solid fa-bookmark"></i> ${savedRide ? 'Update Trip' : 'Save Trip'}</button>
              <button type="button" onclick="sendRideCheckIn('whatsapp', this)" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button>
              <button type="button" onclick="sendRideCheckIn('sms', this)" class="px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold flex items-center gap-1"><i class="fa-solid fa-comment-sms"></i> SMS</button>
            </div>
          </div>

          <div id="tc-ride-wp-prompt" class="${savedRide ? '' : 'hidden'} p-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="text-[11px]" style="color: var(--text-main);">
                <b>Trip ICE Card:</b> Includes Time, From, To, Cab &amp; ICE QR.
              </div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <label class="px-2.5 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer inline-flex items-center gap-1" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);" title="Pick your own background photo">
                  <i class="fa-solid fa-camera text-[10px]"></i> Pick a Photo<input type="file" accept="image/*" class="hidden" onchange="handleIceBgUpload(this)">
                </label>
                <button type="button" onclick="clearCustomIceBg()" id="tc-ice-bg-clear" class="${hasCustomBg ? '' : 'hidden'} px-2 py-1 rounded-lg bg-red-500/15 text-red-500 text-[10.5px] font-bold" title="Reset to default background">✕</button>
                <button type="button" onclick="downloadTripWallpaper(this)" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10.5px] font-bold">Download</button>
                <button type="button" onclick="openFullScreenIceCard()" class="px-2.5 py-1 rounded-lg border text-[10.5px] font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">View Card</button>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-wrap text-[10.5px]">
              <label class="flex items-center gap-1 font-bold" style="color: var(--text-sub);">
                Position:
                <select id="tc-wp-pos-select" onchange="setLiveWpPosition(this.value)" class="px-2 py-0.5 rounded-lg border font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                  <option value="low" ${(localStorage.getItem('tc_wp_pos_v1') || 'low') === 'low' ? 'selected' : ''}>Bottom (Show Photo)</option>
                  <option value="mid" ${localStorage.getItem('tc_wp_pos_v1') === 'mid' ? 'selected' : ''}>Middle</option>
                  <option value="high" ${localStorage.getItem('tc_wp_pos_v1') === 'high' ? 'selected' : ''}>Top (Below Clock)</option>
                </select>
              </label>
              <label class="flex items-center gap-1 font-bold" style="color: var(--text-sub);">
                Card Glass:
                <select id="tc-wp-alpha-select" onchange="setLiveWpAlpha(this.value)" class="px-2 py-0.5 rounded-lg border font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">
                  <option value="0.20" ${localStorage.getItem('tc_wp_alpha_v1') === '0.20' ? 'selected' : ''}>20% (More Photo)</option>
                  <option value="0.50" ${localStorage.getItem('tc_wp_alpha_v1') === '0.50' ? 'selected' : ''}>50% (More Photo)</option>
                  <option value="0.74" ${(localStorage.getItem('tc_wp_alpha_v1') || '0.74') === '0.74' ? 'selected' : ''}>74% (Balanced)</option>
                  <option value="0.92" ${localStorage.getItem('tc_wp_alpha_v1') === '0.92' ? 'selected' : ''}>92% (Max Sunlight)</option>
                </select>
              </label>
            </div>
          </div>

          <div class="pt-2 border-t flex items-center gap-1.5 flex-wrap text-[10.5px]" style="border-color: var(--border-color);">
            <a href="tel:181" class="px-2 py-1 rounded-lg bg-red-600 text-white font-bold">Women 181</a>
            <a href="tel:112" class="px-2 py-1 rounded-lg bg-red-600 text-white font-bold">Police 112</a>
            <a href="https://wa.me/919441669988" target="_blank" rel="noopener" class="px-2 py-1 rounded-lg bg-emerald-600/15 text-emerald-600 font-bold">TS SHE Teams WA ↗</a>
            <a href="tel:9490616555" class="px-2 py-1 rounded-lg border font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Hyd SHE: 9490616555</a>
            <a href="tel:9490617444" class="px-2 py-1 rounded-lg border font-bold" style="background-color: var(--bg-card); color: var(--text-main); border-color: var(--border-color);">Cyberabad SHE: 9490617444</a>
          </div>
        </div>
      `;

      idbGetCustomBg().then((bg) => {
        document.getElementById('tc-ice-bg-clear')?.classList.toggle('hidden', !bg);
      });
    }
  }

  function applyLivePreviewLayout(wpPos, cardAlpha) {
    const posWrap = document.getElementById('tc-ice-pos-wrap');
    const cardEl = document.getElementById('tc-ice-glass-card');
    if (posWrap) {
      const justifyCls = wpPos === 'high'
        ? 'justify-start pt-1 pb-4'
        : (wpPos === 'mid' ? 'justify-center py-2' : 'justify-end pt-4 pb-1');
      posWrap.className = `flex-1 min-h-0 overflow-y-auto flex flex-col ${justifyCls}`;
    }

    const alphaNum = Math.min(0.96, Math.max(0.20, parseFloat(cardAlpha) || 0.74));
    const innerAlpha = Math.min(0.94, Math.max(0.78, alphaNum + 0.14));
    if (cardEl) {
      cardEl.style.background = `rgba(255, 255, 255, ${alphaNum})`;
      cardEl.querySelectorAll('[data-ice-inner]').forEach((el) => {
        const tone = el.getAttribute('data-ice-inner');
        if (tone === 'trip') el.style.background = `rgba(254, 242, 242, ${innerAlpha})`;
        else if (tone === 'med') el.style.background = `rgba(255, 241, 242, ${innerAlpha})`;
        else el.style.background = `rgba(248, 250, 252, ${innerAlpha})`;
      });
    }

    document.querySelectorAll('[data-wp-pos]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-wp-pos') === wpPos);
    });
    document.querySelectorAll('[data-wp-alpha]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-wp-alpha')) === alphaNum);
    });
  }

  window.setLiveWpPosition = function (val) {
    const clean = (val === 'high' || val === 'mid' || val === 'low') ? val : 'low';
    safeStorageSet('tc_wp_pos_v1', clean);
    const sel = document.getElementById('tc-wp-pos-select');
    if (sel) sel.value = clean;
    const alpha = localStorage.getItem('tc_wp_alpha_v1') || '0.74';
    applyLivePreviewLayout(clean, alpha);
  };

  window.setLiveWpAlpha = function (val) {
    const num = Math.min(0.96, Math.max(0.20, parseFloat(val) || 0.74));
    const str = num.toFixed(2);
    safeStorageSet('tc_wp_alpha_v1', str);
    const sel = document.getElementById('tc-wp-alpha-select');
    if (sel) sel.value = str;
    const pos = localStorage.getItem('tc_wp_pos_v1') || 'low';
    applyLivePreviewLayout(pos, str);
  };

  window.openNearbyMaps = function (query, btnEl) {
    if (cachedCoords) {
      const url = `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${cachedCoords.latitude.toFixed(6)},${cachedCoords.longitude.toFixed(6)},15z`;
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (!navigator.geolocation) {
      window.open(`https://www.google.com/maps/search/${encodeURIComponent(query + ' near me')}`, '_blank', 'noopener');
      return;
    }
    const old = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-blue-500"></i><span>GPS...</span>';
    }
    let done = false;
    const go = (coords) => {
      if (done) return;
      done = true;
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = old; }
      const url = coords
        ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)},15z`
        : `https://www.google.com/maps/search/${encodeURIComponent(query + ' near me')}`;
      const win = window.open(url, '_blank', 'noopener');
      if (!win) window.location.href = url;
    };
    const timer = setTimeout(() => go(null), 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => { clearTimeout(timer); cachedCoords = pos.coords; renderLocationBox(); go(pos.coords); },
      () => { clearTimeout(timer); go(null); },
      { enableHighAccuracy: true, timeout: 1900, maximumAge: 60000 }
    );
  };

  window.setFirstAidTab = function (tab) {
    activeFirstAidTab = tab;
    renderSosQuickToolPanel();
  };

  /* ---------- Offline SOS Audio Whistle & Screen Strobe ---------- */
  function stopSosWhistle() {
    isWhistleOn = false;
    if (whistleTimer) { clearTimeout(whistleTimer); whistleTimer = null; }
    if (whistleCtx) { try { whistleCtx.close(); } catch {} whistleCtx = null; }
    const btn = document.getElementById('tc-whistle-btn');
    if (btn) {
      btn.className = 'px-3 py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 bg-amber-500/15 text-amber-600 border border-amber-500/35';
      btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> SOS Audio Whistle';
    }
  }

  function playMorseCycle() {
    if (!isWhistleOn || !whistleCtx) return;
    const pattern = [140, 100, 140, 100, 140, 220, 380, 120, 380, 120, 380, 220, 140, 100, 140, 100, 140, 650];
    let t = whistleCtx.currentTime + 0.02;
    let totalMs = 20;
    for (let i = 0; i < pattern.length; i++) {
      const durSec = pattern[i] / 1000;
      if (i % 2 === 0) {
        const osc = whistleCtx.createOscillator();
        const gain = whistleCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(2400, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.75, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + durSec);
        osc.connect(gain);
        gain.connect(whistleCtx.destination);
        osc.start(t);
        osc.stop(t + durSec);
      }
      t += durSec;
      totalMs += pattern[i];
    }
    whistleTimer = setTimeout(playMorseCycle, totalMs);
  }

  window.toggleSosWhistle = function () {
    if (isWhistleOn) { stopSosWhistle(); return; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    whistleCtx = new AudioCtx();
    isWhistleOn = true;
    const btn = document.getElementById('tc-whistle-btn');
    if (btn) {
      btn.className = 'px-3 py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 bg-red-600 text-white';
      btn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> Stop SOS Whistle';
    }
    playMorseCycle();
  };

  window.stopSosStrobe = function () {
    isStrobeOn = false;
    if (strobeTimer) { clearInterval(strobeTimer); strobeTimer = null; }
    document.getElementById('tc-sos-strobe-overlay')?.remove();
  };

  window.startSosStrobe = function () {
    window.stopSosStrobe();
    isStrobeOn = true;
    const el = document.createElement('div');
    el.id = 'tc-sos-strobe-overlay';
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;cursor:pointer;background:#ffffff;';
    el.innerHTML = '<div style="padding:14px 22px;border-radius:9999px;background:rgba(0,0,0,0.82);color:#fff;font-weight:900;font-size:13px;letter-spacing:0.5px;">SOS STROBE ACTIVE — TAP ANYWHERE TO STOP</div>';
    el.onclick = window.stopSosStrobe;
    document.body.appendChild(el);
    let flash = false;
    strobeTimer = setInterval(() => {
      if (!isStrobeOn) return;
      flash = !flash;
      el.style.background = flash ? '#ef4444' : '#ffffff';
    }, 180);
  };

  /* ---------- Sticky "Ride Active" Bar + Mandatory Share Ride + Interactive Full-Screen ICE Card & Wallpaper ---------- */
  function loadActiveRide() {
    try {
      const raw = JSON.parse(localStorage.getItem(RIDE_STORAGE_KEY) || 'null');
      return raw && raw.startedAt ? raw : null;
    } catch { return null; }
  }

  function showSosToast(msg) {
    document.getElementById('tc-sos-toast')?.remove();
    const toast = document.createElement('div');
    toast.id = 'tc-sos-toast';
    toast.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:150;max-width:92vw;padding:10px 16px;border-radius:14px;background:rgba(15,23,42,0.95);color:#fff;font-size:12px;font-weight:700;border:1px solid rgba(255,255,255,0.2);box-shadow:0 10px 25px rgba(0,0,0,0.35);text-align:center;';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 4200);
  }

  function renderActiveRideBar() {
    const existing = document.getElementById('tc-ride-active-bar');
    const ride = loadActiveRide();
    if (!ride) {
      if (existing) existing.remove();
      return;
    }
    const route = ride.from ? `${ride.from} → ${ride.dest}` : ride.dest;
    const label = `${ride.vehicle} • ${route}`;

    if (existing) {
      const txt = existing.querySelector('[data-ride-label]');
      if (txt) txt.textContent = label;
      return;
    }

    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-ride-active-bar" class="tc-ride-bar">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse flex-shrink-0"></span>
          <span data-ride-label class="text-xs font-extrabold truncate">${esc(label)}</span>
        </div>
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
    activeQuickTool = 'ride';
    window.openSosModal();
    document.querySelectorAll('#tc-sos-quick-strip .tc-quick-pill').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tool') === 'ride');
    });
  };

  window.onRideInputChange = function () {
    document.getElementById('tc-ride-err')?.classList.add('hidden');
    const saved = loadActiveRide();
    const f = (document.getElementById('tc-ride-from')?.value || '').trim();
    const d = (document.getElementById('tc-ride-dest')?.value || '').trim();
    const v = (document.getElementById('tc-ride-vehicle')?.value || '').trim();
    const dirty = !saved || saved.from !== f || saved.dest !== d || saved.vehicle !== v;
    document.getElementById('tc-ride-save-hint')?.classList.toggle('hidden', !dirty);
  };

  window.endActiveRide = function () {
    localStorage.removeItem(RIDE_STORAGE_KEY);
    renderActiveRideBar();
    window.closeFullScreenIceCard();
    ['tc-ride-vehicle', 'tc-ride-from', 'tc-ride-dest'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    document.getElementById('tc-ride-wp-prompt')?.classList.add('hidden');
    const saveBtn = document.getElementById('tc-ride-save-btn');
    if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-bookmark"></i> Save Trip';

    if (localStorage.getItem(TRIP_WP_FLAG_KEY) === '1') {
      localStorage.removeItem(TRIP_WP_FLAG_KEY);
      showSosToast('Reached Safely! Remember to switch your Lock Screen back to your normal wallpaper.');
    } else {
      showSosToast('Ride marked completed — stay safe!');
    }
  };

  function validateAndSaveRide(btnEl, callback) {
    const fEl = document.getElementById('tc-ride-from');
    const dEl = document.getElementById('tc-ride-dest');
    const vEl = document.getElementById('tc-ride-vehicle');
    const errEl = document.getElementById('tc-ride-err');
    const fromLoc = (fEl?.value || '').trim();
    const dest = (dEl?.value || '').trim();
    const vehicle = (vEl?.value || '').trim();

    if (!fromLoc || !dest || !vehicle) {
      if (errEl) {
        errEl.textContent = 'From, To, and Cab/Auto Number are all mandatory.';
        errEl.classList.remove('hidden');
      }
      (!fromLoc ? fEl : (!dest ? dEl : vEl))?.focus();
      return false;
    }
    if (errEl) errEl.classList.add('hidden');

    const existing = loadActiveRide();
    const isSameRide = existing && existing.from === fromLoc && existing.dest === dest && existing.vehicle === vehicle;
    const startedAt = isSameRide ? existing.startedAt : Date.now();

    const commit = (coords) => {
      const rideObj = {
        from: fromLoc,
        dest,
        vehicle,
        startedAt,
        lat: coords ? Number(coords.latitude.toFixed(6)) : (isSameRide ? existing.lat : null),
        lng: coords ? Number(coords.longitude.toFixed(6)) : (isSameRide ? existing.lng : null)
      };

      const savedOk = safeStorageSet(RIDE_STORAGE_KEY, JSON.stringify(rideObj));
      if (!savedOk) {
        if (errEl) {
          errEl.textContent = 'Browser storage is full — clear site data in Settings to save.';
          errEl.classList.remove('hidden');
        }
        return;
      }

      renderActiveRideBar();
      const wpPrompt = document.getElementById('tc-ride-wp-prompt');
      if (wpPrompt) {
        wpPrompt.classList.remove('hidden');
        wpPrompt.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      document.getElementById('tc-ride-save-hint')?.classList.add('hidden');
      const saveBtn = document.getElementById('tc-ride-save-btn');
      if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-bookmark"></i> Update Trip';
      if (typeof callback === 'function') callback(rideObj);
    };

    if (cachedCoords || !navigator.geolocation || (isSameRide && existing.lat)) {
      commit(cachedCoords);
      return true;
    }
    const old = btnEl ? btnEl.innerHTML : '';
    if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> GPS...'; }
    let done = false;
    const finish = (coords) => {
      if (done) return;
      done = true;
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = old; }
      commit(coords);
    };
    const timer = setTimeout(() => finish(null), 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => { clearTimeout(timer); cachedCoords = pos.coords; renderLocationBox(); finish(pos.coords); },
      () => { clearTimeout(timer); finish(null); },
      { enableHighAccuracy: true, timeout: 1900, maximumAge: 60000 }
    );
    return true;
  }

  window.saveRideOnly = function (btnEl) {
    validateAndSaveRide(btnEl, () => {
      showSosToast('Trip saved! Ride Bar & ICE Card active — share via WhatsApp/SMS anytime.');
    });
  };

  window.sendRideCheckIn = function (mode, btnEl) {
    validateAndSaveRide(btnEl, (rideObj) => {
      const firstIce = loadIceData().contacts[0];
      const targetPhone = firstIce?.phone ? String(firstIce.phone).replace(/[^\d+]/g, '') : '';
      const startedStr = formatTripTimestamp(rideObj.startedAt);
      let msg = `Ride Safety Check-in (T&C News Hub):\nTrip Started: ${startedStr}\nFrom: ${rideObj.from}\nTo: ${rideObj.dest}\nCab/Auto: ${rideObj.vehicle}`;
      if (rideObj.lat && rideObj.lng) {
        msg += `\nLive location: https://maps.google.com/?q=${rideObj.lat},${rideObj.lng}`;
      }
      const encoded = encodeURIComponent(msg);
      if (mode === 'whatsapp') {
        let digits = targetPhone.replace(/\D/g, '');
        if (digits.length === 10) digits = '91' + digits;
        const waUrl = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
        const win = window.open(waUrl, '_blank', 'noopener');
        if (!win) window.location.href = waUrl;
        return;
      }
      const sep = /iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?';
      window.location.href = `sms:${targetPhone}${sep}body=${encoded}`;
    });
  };

  function bindIcePocketCalls(root) {
    if (!root) return;
    root.querySelectorAll('[data-ice-tel]').forEach((el) => {
      const tel = el.getAttribute('data-ice-tel');
      const fill = el.querySelector('.tc-ice-hold-fill');
      let holdTimer = null;
      let triggered = false;

      const resetFill = () => {
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        if (fill) {
          fill.style.transition = 'none';
          fill.style.width = '0%';
        }
      };

      el.addEventListener('pointerdown', (e) => {
        if (!isPocketModeEnabled()) return;
        if (e.button && e.button !== 0) return;
        triggered = false;
        if (fill) {
          fill.style.transition = 'none';
          fill.style.width = '0%';
          void fill.offsetWidth;
          fill.style.transition = 'width 1.15s linear';
          fill.style.width = '100%';
        }
        holdTimer = setTimeout(() => {
          triggered = true;
          resetFill();
          window.location.href = `tel:${tel}`;
        }, 1150);
      });

      el.addEventListener('pointerup', resetFill);
      el.addEventListener('pointerleave', resetFill);
      el.addEventListener('pointercancel', resetFill);

      el.addEventListener('click', (e) => {
        if (!isPocketModeEnabled()) {
          window.location.href = `tel:${tel}`;
          return;
        }
        e.preventDefault();
        if (!triggered) {
          showSosToast('Pocket Mode ON: Press & Hold 1.2s to call.');
        }
        triggered = false;
      });
    });
  }

  window.toggleIceHideNumbers = function () {
    safeStorageSet(HIDE_NUMS_KEY, isHideNumbersEnabled() ? 'false' : 'true');
    window.openFullScreenIceCard();
  };

  window.toggleIcePocketMode = function () {
    const next = !isPocketModeEnabled();
    safeStorageSet(POCKET_MODE_KEY, next ? 'true' : 'false');
    showSosToast(next ? 'Pocket Mode ON: Hold 1.2s to dial.' : 'Pocket Mode OFF: 1-tap direct call enabled.');
    window.openFullScreenIceCard();
  };

  window.toggleIceCleanPreview = function () {
    isCleanPreviewMode = !isCleanPreviewMode;
    const dock = document.getElementById('tc-ice-bottom-dock');
    const eyeIcon = document.getElementById('tc-ice-eye-icon');
    const eyeLabel = document.getElementById('tc-ice-eye-label');
    const topPills = document.getElementById('tc-ice-top-tools');
    if (dock) dock.classList.toggle('hidden', isCleanPreviewMode);
    if (topPills) topPills.classList.toggle('hidden', isCleanPreviewMode);
    if (eyeIcon) eyeIcon.className = isCleanPreviewMode ? 'fa-solid fa-eye-slash text-[10px]' : 'fa-solid fa-eye text-[10px]';
    if (eyeLabel) eyeLabel.textContent = isCleanPreviewMode ? 'Show' : 'Hide';
  };
  

  window.openZoomedIceQr = function () {
    const ice = loadIceData();
    const ride = loadActiveRide();
    const payload = buildIceQrPayload(ice, ride);
    document.getElementById('tc-ice-qr-zoom')?.remove();
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-ice-qr-zoom" class="fixed inset-0 z-[148] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md" onclick="this.remove()">
        <div class="bg-white rounded-3xl p-4 flex flex-col items-center gap-2 shadow-2xl" onclick="event.stopPropagation()">
          <canvas id="tc-ice-qr-zoom-canvas" class="w-[240px] h-[240px]"></canvas>
          <p class="text-[11px] font-extrabold text-slate-800 text-center">Scan with any phone camera (Offline)</p>
          <button type="button" onclick="document.getElementById('tc-ice-qr-zoom').remove()" class="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold">Close</button>
        </div>
      </div>
    `);
    drawQrOnCanvas(document.getElementById('tc-ice-qr-zoom-canvas'), payload);
  };
  
  window.openFullScreenIceCard = async function () {
    const body = document.getElementById('tc-ice-fullscreen-body');
    const modal = document.getElementById('tc-ice-fullscreen-modal');
    if (!body || !modal) return;

    const ice = loadIceData();
    const ride = loadActiveRide();
    const startedStr = ride?.startedAt ? formatTripTimestamp(ride.startedAt) : '';
    const hideNums = isHideNumbersEnabled();
    const pocketOn = isPocketModeEnabled();
    const hasQrData = Boolean(ice.contacts.length || ice.bloodGroup || ice.medicalNote || ride);

    const wpPos = localStorage.getItem('tc_wp_pos_v1') || 'low';
    const cardAlpha = Math.min(0.96, Math.max(0.20, parseFloat(localStorage.getItem('tc_wp_alpha_v1')) || 0.74));
    const innerAlpha = Math.min(0.94, Math.max(0.78, cardAlpha + 0.14));

    const customSrc = (await idbGetCustomBg()) || localStorage.getItem(CUSTOM_WP_BG_KEY);
    let activeBgUrl = customSrc || '';
    if (!activeBgUrl) {
      const defImg = await loadImageSafe(DEFAULT_WALLPAPER_URL, 1500);
      if (defImg) activeBgUrl = DEFAULT_WALLPAPER_URL;
    }

    body.style.background = activeBgUrl
      ? `linear-gradient(180deg, rgba(2,6,23,0.45) 0%, rgba(2,6,23,0.08) 45%, rgba(2,6,23,0.34) 100%), url("${activeBgUrl.replace(/"/g, '\\"')}") center / cover no-repeat`
      : 'linear-gradient(180deg, #0f172a 0%, #1e293b 35%, #cbd5e1 100%)';

    body.innerHTML = `
      <div class="p-3 sm:p-3.5 flex flex-col h-full min-h-0" style="padding-top: max(10px, env(safe-area-inset-top)); padding-bottom: max(10px, env(safe-area-inset-bottom));">
        <!-- Pinned Top Toolbar -->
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
              <button type="button" onclick="toggleIcePocketMode()" class="px-2 py-1 rounded-full ${pocketOn ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-black/65 text-white border-white/25'} text-[10px] font-extrabold backdrop-blur-md border inline-flex items-center gap-1" title="Prevent accidental pocket dials">
                <i class="fa-solid ${pocketOn ? 'fa-lock' : 'fa-hand-pointer'} text-[9px]"></i> ${pocketOn ? 'Pocket' : '1-Tap'}
              </button>
              <button type="button" onclick="toggleIceHideNumbers()" class="px-2 py-1 rounded-full ${hideNums ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-black/65 text-white border-white/25'} text-[10px] font-extrabold backdrop-blur-md border inline-flex items-center gap-1" title="Hide or show phone digits">
                <i class="fa-solid ${hideNums ? 'fa-qrcode' : 'fa-hashtag'} text-[9px]"></i> ${hideNums ? 'QR' : 'Digits'}
              </button>
              <label class="px-2 py-1 rounded-full bg-black/65 hover:bg-black/85 text-white text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 backdrop-blur-md border border-white/25" title="Change background photo">
                <i class="fa-solid fa-camera text-[9px]"></i> Photo
                <input type="file" accept="image/*" class="hidden" onchange="handleIceBgUpload(this)">
              </label>
              ${customSrc ? `
                <button type="button" onclick="clearCustomIceBg()" class="px-2 py-1 rounded-full bg-black/65 hover:bg-black/85 text-amber-300 text-[10px] font-bold backdrop-blur-md border border-white/25" title="Reset background">Def</button>
              ` : ''}
            </div>
            <button type="button" onclick="closeFullScreenIceCard()" class="w-8 h-8 rounded-full bg-red-600/85 hover:bg-red-600 text-white flex items-center justify-center text-xs backdrop-blur-md border border-white/30 shadow ml-1" title="Close"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>
        
        <!-- Live Lock-Screen Clock Preview (Preview only — not saved onto PNG) -->
        <div id="tc-ice-lock-clock" class="text-center select-none pointer-events-none my-1 flex-shrink-0" style="text-shadow: 0 2px 12px rgba(0,0,0,0.45);">
          <div id="tc-ice-clock-date" class="text-[11px] font-semibold text-white/85 tracking-wide"></div>
          <div id="tc-ice-clock-time" class="text-[44px] sm:text-[48px] font-light text-white/95 leading-none tracking-tight mt-0.5"></div>
        </div>
        
        <!-- Scrollable Dynamic Position Preview Stage -->
        <div id="tc-ice-pos-wrap" class="flex-1 min-h-0 overflow-y-auto flex flex-col">
          <div id="tc-ice-glass-card" class="rounded-3xl p-3 sm:p-3.5 text-slate-900 shadow-2xl transition-all duration-200"
               style="background: rgba(255, 255, 255, ${cardAlpha}); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1.5px solid rgba(255, 255, 255, 0.78);">
            <div class="rounded-2xl bg-red-600/95 text-white px-3 py-1.5 mb-2">
              <div class="text-[11.5px] font-black tracking-wide">IN CASE OF EMERGENCY (ICE)</div>
              <div class="text-[8.5px] text-red-100 font-bold">T&amp;C NEWS HUB • TRAVEL &amp; MEDICAL SAFETY</div>
            </div>

            ${ride ? `
              <div data-ice-inner="trip" class="p-2 rounded-2xl border-2 border-red-400/75 mb-2 space-y-0.5 text-slate-900" style="background: rgba(254, 242, 242, ${innerAlpha});">
                <div class="text-[9.5px] font-black uppercase tracking-wider text-red-700">Trip Started: ${esc(startedStr)}</div>
                <div class="text-[11px] font-extrabold leading-tight">From: <span class="font-bold">${esc(ride.from || 'N/A')}</span></div>
                <div class="text-[11px] font-extrabold leading-tight">To: <span class="font-bold">${esc(ride.dest || 'N/A')}</span></div>
                <div class="text-[11.5px] font-black text-red-700">Cab / Auto: ${esc(ride.vehicle)}</div>
                ${(ride.lat && ride.lng) ? `<div class="text-[10px] font-bold text-slate-700">GPS: ${esc(ride.lat)}, ${esc(ride.lng)}</div>` : ''}
              </div>
            ` : ''}

            ${(ice.bloodGroup || ice.medicalNote) ? `
              <div data-ice-inner="med" class="p-2 rounded-2xl border border-rose-300/80 mb-2 flex items-center justify-between gap-2 flex-wrap" style="background: rgba(255, 241, 242, ${innerAlpha});">
                ${ice.bloodGroup ? `<div class="text-[11px] font-black text-rose-700">Blood: ${esc(ice.bloodGroup)}</div>` : ''}
                ${ice.medicalNote ? `<div class="text-[10.5px] text-slate-900"><b>Note:</b> ${esc(ice.medicalNote)}</div>` : ''}
              </div>
            ` : ''}

            <!-- Contacts + Offline QR Side-by-Side -->
            <div class="mb-2">
              <div class="flex items-center justify-between mb-1">
                <span class="text-[9px] font-extrabold uppercase tracking-wider text-slate-700">Emergency Contacts ${pocketOn ? '• Hold 1.2s' : '• 1-Tap Call'}</span>
                ${hideNums ? `<span class="text-[9px] font-extrabold text-emerald-700">Numbers Hidden</span>` : ''}
              </div>
              <div class="flex items-stretch gap-2">
                <div class="flex-1 min-w-0 space-y-1">
                  ${ice.contacts.length > 0 ? ice.contacts.map(c => {
                    const tel = String(c.phone).replace(/[^\d+]/g, '');
                    return `
                      <button type="button" data-ice-tel="${esc(tel)}" data-ice-inner="contact" class="tc-ice-call-btn w-full p-2 rounded-xl border border-slate-300/85 flex items-center justify-between gap-2 text-left text-slate-900 hover:brightness-95" style="background: rgba(248, 250, 252, ${innerAlpha});">
                        <span class="tc-ice-hold-fill"></span>
                        <div class="min-w-0 relative z-[1]">
                          <div class="text-[11px] font-black truncate">${esc(c.name)}</div>
                          ${hideNums ? '' : `<div class="text-[10.5px] font-bold text-slate-600">${esc(c.phone)}</div>`}
                        </div>
                        <span class="relative z-[1] px-2 py-0.5 rounded-lg bg-red-600 text-white text-[10px] font-black flex-shrink-0">
                          <i class="fa-solid fa-phone mr-0.5 text-[8.5px]"></i>${pocketOn ? 'Hold' : 'Call'}
                        </span>
                      </button>
                    `;
                  }).join('') : `<div data-ice-inner="contact" class="text-[10.5px] text-slate-700 p-2 rounded-xl" style="background: rgba(248, 250, 252, ${innerAlpha});">Add contacts in SOS → Saved Contacts.</div>`}
                </div>
                ${hasQrData ? `
                  <button type="button" onclick="openZoomedIceQr()" class="flex-shrink-0 flex flex-col items-center justify-center p-1.5 rounded-2xl bg-white border border-slate-300/90 shadow-sm cursor-pointer hover:brightness-95" style="width: 118px;" title="Tap to enlarge QR">
                    <canvas id="tc-ice-qr-canvas" class="w-[106px] h-[106px] rounded-md"></canvas>
                    <span class="text-[8px] font-black text-slate-800 uppercase tracking-tight mt-1 text-center leading-tight">Scan w/ Camera<br>Tap to Zoom</span>
                  </button>
                ` : ''}
              </div>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" data-ice-tel="112" class="tc-ice-call-btn py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-black text-center">
                <span class="tc-ice-hold-fill"></span>
                <span class="relative z-[1]">Call 112 (Emergency)</span>
              </button>
              <button type="button" data-ice-tel="181" class="tc-ice-call-btn py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black text-center">
                <span class="tc-ice-hold-fill"></span>
                <span class="relative z-[1]">Call 181 (Women)</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Pinned 2-Row Mobile-Friendly Bottom Controls Dock -->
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
          <button type="button" onclick="downloadTripWallpaper(this)" class="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow">
            <i class="fa-solid fa-image"></i> Save to Lock-Screen
          </button>
        </div>
      </div>
    `;

    const qrCanvas = document.getElementById('tc-ice-qr-canvas');
    if (qrCanvas && hasQrData) {
      drawQrOnCanvas(qrCanvas, buildIceQrPayload(ice, ride));
    }
    bindIcePocketCalls(body);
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
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawWrappedLines(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let linesDrawn = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y + linesDrawn * lineH);
        linesDrawn++;
        if (linesDrawn >= maxLines) return linesDrawn;
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line && linesDrawn < maxLines) {
      ctx.fillText(line, x, y + linesDrawn * lineH);
      linesDrawn++;
    }
    return linesDrawn;
  }

  function loadImageSafe(src, timeoutMs = 2500) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      let done = false;
      const finish = (val) => { if (!done) { done = true; resolve(val); } };
      const timer = setTimeout(() => finish(null), timeoutMs);
      img.onload = () => { clearTimeout(timer); finish(img); };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = src;
    });
  }

  function drawImageCover(ctx, img, x, y, w, h) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio = w / h;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (imgRatio > targetRatio) {
      sw = img.naturalHeight * targetRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / targetRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  window.handleIceBgUpload = function (inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        const off = document.createElement('canvas');
        off.width = 1080;
        off.height = 2400;
        const octx = off.getContext('2d');
        drawImageCover(octx, img, 0, 0, 1080, 2400);
        const compressed = off.toDataURL('image/jpeg', 0.84);
        await idbSetCustomBg(compressed);
        try { localStorage.removeItem(CUSTOM_WP_BG_KEY); } catch {}
        document.getElementById('tc-ice-bg-clear')?.classList.remove('hidden');

        const previewOpen = !document.getElementById('tc-ice-fullscreen-modal')?.classList.contains('hidden');
        if (previewOpen) await window.openFullScreenIceCard();

        showSosToast('Custom wallpaper photo saved! Tap Save to Lock-Screen to download.');
      } catch {
        showSosToast('Could not save photo (try a smaller image).');
      } finally {
        URL.revokeObjectURL(objUrl);
        inputEl.value = '';
      }
    };
    img.onerror = () => { URL.revokeObjectURL(objUrl); };
    img.src = objUrl;
  };

  window.clearCustomIceBg = async function () {
    await idbClearCustomBg();
    document.getElementById('tc-ice-bg-clear')?.classList.add('hidden');
    const previewOpen = !document.getElementById('tc-ice-fullscreen-modal')?.classList.contains('hidden');
    if (previewOpen) await window.openFullScreenIceCard();
    showSosToast('Wallpaper background reset to default.');
  };

  window.downloadTripWallpaper = async function (btnEl) {
    const oldBtnHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = 'Generating...';
    }

    const ice = loadIceData();
    const ride = loadActiveRide();
    const fInput = (document.getElementById('tc-ride-from')?.value || '').trim();
    const dInput = (document.getElementById('tc-ride-dest')?.value || '').trim();
    const vInput = (document.getElementById('tc-ride-vehicle')?.value || '').trim();

    const fromLoc = ride?.from || fInput;
    const dest = ride?.dest || dInput;
    const vehicle = ride?.vehicle || vInput;
    const startedStr = formatTripTimestamp(ride?.startedAt || Date.now());
    const gpsLat = ride?.lat || (cachedCoords ? Number(cachedCoords.latitude.toFixed(6)) : null);
    const gpsLng = ride?.lng || (cachedCoords ? Number(cachedCoords.longitude.toFixed(6)) : null);
    const hideNums = isHideNumbersEnabled();
    const exportRide = (ride || fromLoc || dest || vehicle)
      ? { from: fromLoc, dest, vehicle, startedAt: ride?.startedAt || Date.now(), lat: gpsLat, lng: gpsLng }
      : null;

    const wpPos = localStorage.getItem('tc_wp_pos_v1') || 'low';
    const cardAlpha = Math.min(0.96, Math.max(0.20, parseFloat(localStorage.getItem('tc_wp_alpha_v1')) || 0.74));
    const innerAlpha = Math.min(0.94, Math.max(0.78, cardAlpha + 0.14));

    const customSrc = (await idbGetCustomBg()) || localStorage.getItem(CUSTOM_WP_BG_KEY);
    const bgImg = (customSrc ? await loadImageSafe(customSrc, 1500) : null) || await loadImageSafe(DEFAULT_WALLPAPER_URL, 2500);

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 2400;
    const ctx = canvas.getContext('2d');

    if (bgImg) {
      drawImageCover(ctx, bgImg, 0, 0, 1080, 2400);
      const topScrim = ctx.createLinearGradient(0, 0, 0, 560);
      topScrim.addColorStop(0, 'rgba(2, 6, 23, 0.48)');
      topScrim.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, 1080, 560);
    } else {
      const topGrad = ctx.createLinearGradient(0, 0, 0, 740);
      topGrad.addColorStop(0, '#0f172a');
      topGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, 1080, 740);

      const dayGrad = ctx.createLinearGradient(0, 740, 0, 2400);
      dayGrad.addColorStop(0, '#e2e8f0');
      dayGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = dayGrad;
      ctx.fillRect(0, 740, 1080, 1660);
    }

    const hasTrip = Boolean(vehicle || fromLoc || dest);
    const tripBoxH = hasTrip ? ((gpsLat && gpsLng) ? 316 : 272) : 0;
    const hasMed = Boolean(ice.bloodGroup || ice.medicalNote);
    const hasQr = Boolean(ice.contacts.length || hasMed || exportRide);
    const contactCount = Math.max(1, Math.min(3, ice.contacts.length));
    const contactsBlockH = Math.max(hasQr ? 320 : 0, contactCount * 102);

    let calcH = 122 + 28;
    if (hasTrip) calcH += tripBoxH + 26;
    if (hasMed) {
      calcH += 76;
      if (ice.medicalNote) calcH += 82;
    }
    calcH += 44 + contactsBlockH + 114;

    const cardX = 52;
    const cardW = 976;
    const cardH = Math.min(1680, calcH);

    let cardY = 2230 - cardH;
    if (wpPos === 'high') cardY = 640;
    else if (wpPos === 'mid') cardY = Math.round((2240 - cardH) / 2);
    cardY = Math.max(520, Math.min(2240 - cardH, cardY));

    if (bgImg) {
      ctx.save();
      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 40);
      ctx.clip();
      if ('filter' in ctx) ctx.filter = 'blur(14px)';
      drawImageCover(ctx, bgImg, 0, 0, 1080, 2400);
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = `rgba(255, 255, 255, ${cardAlpha})`;
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 40);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 3;
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 40);
    ctx.stroke();

    ctx.fillStyle = 'rgba(220, 38, 38, 0.90)';
    drawRoundRect(ctx, cardX, cardY, cardW, 122, 40);
    ctx.fill();
    ctx.fillRect(cardX, cardY + 72, cardW, 50);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px system-ui, -apple-system, sans-serif';
    ctx.fillText('IN CASE OF EMERGENCY (ICE)', cardX + 42, cardY + 56);
    ctx.fillStyle = '#fee2e2';
    ctx.font = '700 23px system-ui, -apple-system, sans-serif';
    ctx.fillText('T&C NEWS HUB  •  TRAVEL & MEDICAL SAFETY CARD', cardX + 42, cardY + 95);

    let y = cardY + 152;

    if (hasTrip) {
      ctx.fillStyle = `rgba(254, 242, 242, ${innerAlpha})`;
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.75)';
      ctx.lineWidth = 2.5;
      drawRoundRect(ctx, cardX + 38, y, cardW - 76, tripBoxH, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#dc2626';
      drawRoundRect(ctx, cardX + 38, y, 14, tripBoxH, 7);
      ctx.fill();

      let ty = y + 44;
      ctx.fillStyle = '#b91c1c';
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(`TRIP STARTED: ${startedStr}`, cardX + 72, ty);
      ty += 50;

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 30px system-ui, -apple-system, sans-serif';
      drawWrappedLines(ctx, `FROM: ${fromLoc || 'N/A'}`, cardX + 72, ty, cardW - 134, 36, 1);
      ty += 46;

      drawWrappedLines(ctx, `TO: ${dest || 'N/A'}`, cardX + 72, ty, cardW - 134, 36, 1);
      ty += 52;

      ctx.fillStyle = '#991b1b';
      ctx.font = '900 34px system-ui, -apple-system, sans-serif';
      ctx.fillText(`CAB / AUTO: ${vehicle || 'N/A'}`, cardX + 72, ty);
      ty += 42;

      if (gpsLat && gpsLng) {
        ctx.fillStyle = '#1e293b';
        ctx.font = '700 24px system-ui, -apple-system, sans-serif';
        ctx.fillText(`START GPS: ${gpsLat}, ${gpsLng}`, cardX + 72, ty);
      }
      y += tripBoxH + 26;
    }

    if (hasMed) {
      ctx.fillStyle = 'rgba(190, 18, 60, 0.92)';
      drawRoundRect(ctx, cardX + 38, y, 300, 56, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(`BLOOD: ${ice.bloodGroup || 'N/A'}`, cardX + 60, y + 38);
      y += 78;

      if (ice.medicalNote) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 27px system-ui, -apple-system, sans-serif';
        const used = drawWrappedLines(ctx, `Note: ${ice.medicalNote}`, cardX + 42, y + 4, cardW - 84, 34, 2);
        y += used * 34 + 18;
      }
    }

    ctx.fillStyle = '#1e293b';
    ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      hideNums ? 'FAMILY CONTACTS (SCAN QR TO CALL OFFLINE)' : 'FAMILY EMERGENCY CONTACTS (CALL IMMEDIATELY)',
      cardX + 42,
      y + 10
    );
    y += 34;

    const qrBoxSize = 276;
    const contactBoxW = hasQr ? (cardW - 76 - qrBoxSize - 26) : (cardW - 76);
    const contactStartY = y;

    if (ice.contacts.length > 0) {
      ice.contacts.slice(0, 3).forEach(c => {
        ctx.fillStyle = `rgba(248, 250, 252, ${innerAlpha})`;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.lineWidth = 2;
        drawRoundRect(ctx, cardX + 38, y, contactBoxW, 88, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = '800 30px system-ui, -apple-system, sans-serif';
        if (hideNums) {
          drawWrappedLines(ctx, `${c.name}`, cardX + 62, y + 54, contactBoxW - 44, 34, 1);
        } else {
          ctx.fillText(`${c.name}:`, cardX + 62, y + 54);
          const nameW = ctx.measureText(`${c.name}: `).width;
          ctx.fillStyle = '#b91c1c';
          ctx.font = '900 30px system-ui, -apple-system, sans-serif';
          ctx.fillText(`${c.phone}`, cardX + 62 + Math.min(nameW, 240), y + 55);
        }
        y += 100;
      });
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 25px system-ui, -apple-system, sans-serif';
      drawWrappedLines(ctx, 'Add Family ICE contacts inside T&C News Hub → SOS', cardX + 42, y + 40, contactBoxW, 32, 2);
    }

    if (hasQr) {
      const qrX = cardX + cardW - 38 - qrBoxSize;
      const qrY = contactStartY;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 2;
      drawRoundRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize + 44, 20);
      ctx.fill();
      ctx.stroke();

      drawQrToCtx(ctx, buildIceQrPayload(ice, exportRide), qrX + 14, qrY + 12, qrBoxSize - 28);
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 18px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN WITH CAMERA (OFFLINE)', qrX + qrBoxSize / 2, qrY + qrBoxSize + 24);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    drawRoundRect(ctx, cardX + 38, cardY + cardH - 86, cardW - 76, 60, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('EMERGENCY: 112   •   AMBULANCE: 108   •   WOMEN: 181', cardX + 114, cardY + cardH - 48);

    if (hasTrip) safeStorageSet(TRIP_WP_FLAG_KEY, '1');

    canvas.toBlob(async (blob) => {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = blob ? 'Downloaded ✓' : oldBtnHtml;
        if (blob) setTimeout(() => { btnEl.innerHTML = oldBtnHtml; }, 1800);
      }
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tc-ice-lockscreen.png';
      document.body.appendChild(a);
      a.click();
      a.remove();

      const isTouchMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      try {
        const file = new File([blob], 'tc-ice-lockscreen.png', { type: 'image/png' });
        if (isTouchMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Emergency ICE Lock-Screen' });
        } else {
          showSosToast('Saved tc-ice-lockscreen.png — open it in Gallery/Photos to set as Lock Screen.');
        }
      } catch {}
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }, 'image/png');
  };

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
        const fEl = document.getElementById('tc-ride-from');
        if (fEl && !fEl.value.trim() && cachedAreaName) fEl.value = cachedAreaName;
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
    safeStorageSet(ICE_STORAGE_KEY, JSON.stringify({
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
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = oldHtml; }
      openSosLink(mode, contact.phone, coords, data.bloodGroup);
    };

    const timer = setTimeout(() => finish(null), 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => { clearTimeout(timer); cachedCoords = pos.coords; renderLocationBox(); finish(pos.coords); },
      () => { clearTimeout(timer); finish(null); },
      { enableHighAccuracy: true, timeout: 1900, maximumAge: 60000 }
    );
  };

  window.toggleIceForm = function () {
    document.getElementById('tc-ice-form')?.classList.toggle('hidden');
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
    renderSosQuickToolPanel();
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
    const fEl = document.getElementById('tc-ride-from');
    const dEl = document.getElementById('tc-ride-dest');
    const vEl = document.getElementById('tc-ride-vehicle');
    if (activeQuickTool === 'ride' && (fEl || dEl || vEl)) {
      const f = (fEl?.value || '').trim();
      const d = (dEl?.value || '').trim();
      const v = (vEl?.value || '').trim();
      const saved = loadActiveRide();
      const userTypedSomething = Boolean(d || v || (f && f !== cachedAreaName));
      const isUnsaved = userTypedSomething && (!saved || saved.from !== f || saved.dest !== d || saved.vehicle !== v);
      if (isUnsaved && window.confirm('You entered trip details. Save this trip before closing?')) {
        if (!f || !d || !v) {
          validateAndSaveRide(null);
          return;
        }
        validateAndSaveRide(null, () => showSosToast('Trip saved!'));
      }
    }
    stopSosWhistle();
    window.stopSosStrobe();
    document.getElementById('tc-sos-modal')?.classList.add('hidden');
  };

  function init() {
    injectSosStyles();
    injectSosButtonAndModal();
    migrateLegacyCustomBg();
    renderActiveRideBar();
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (isStrobeOn) { window.stopSosStrobe(); return; }
        if (!document.getElementById('tc-ice-fullscreen-modal')?.classList.contains('hidden')) {
          window.closeFullScreenIceCard();
          return;
        }
        window.closeSosModal();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
