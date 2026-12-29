/* browser-ai.js — Zero-Key Gemini-Style Voice & Action Assistant for T&C News Hub
 * No API keys or backend required.
 * Deeply wired to T&C News Hub DOM (h4 feeds, World Highlights, Bulletins, Jobs, Wanted, Press, E-Paper, SOS, FX & Quakes).
 */
(function () {
  if (window.__TC_BAI_TC_V2__) return;
  window.__TC_BAI_TC_V2__ = true;

  const LANG_SPEECH_MAP = {
    en: 'en-IN',
    te: 'te-IN',
    hi: 'hi-IN',
    kn: 'kn-IN',
    ta: 'ta-IN',
    ml: 'ml-IN'
  };

  const STATE = {
    open: false,
    listening: false,
    speakReplies: false,
    speaking: false,
    busy: false,
    localLlmReady: false,
    localGenerator: null,
    lastItems: [],
    history: [],
    lang: (navigator.language || 'en-IN').toLowerCase().startsWith('te') ? 'te-IN' : 'en-IN'
  };

  function getCurrentSiteLangCode() {
    const code = (document.getElementById('current-lang-code')?.textContent || 'EN').trim().toLowerCase();
    return LANG_SPEECH_MAP[code] ? code : 'en';
  }

  function injectStyles() {
    if (document.getElementById('tc-bai-style')) return;
    const style = document.createElement('style');
    style.id = 'tc-bai-style';
    style.textContent = `
      #tc-bai-root {
        position: fixed; inset: 0; z-index: 9998;
        pointer-events: none;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      #tc-bai-fab {
        position: fixed; right: 14px; bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        pointer-events: auto;
        display: inline-flex; align-items: center; gap: 7px;
        padding: 10px 15px; border-radius: 9999px;
        border: 1px solid rgba(255,255,255,0.24);
        background: linear-gradient(135deg, #1a73e8, #7c3aed);
        color: #fff; font-size: 12.5px; font-weight: 800; cursor: pointer;
        box-shadow: 0 8px 24px rgba(26, 115, 232, 0.42);
        transition: bottom 0.2s ease, transform 0.15s ease;
      }
      #tc-bai-fab:active { transform: scale(0.95); }
      #tc-bai-fab.tc-bai-lifted {
        bottom: calc(78px + env(safe-area-inset-bottom, 0px));
      }
      #tc-bai-fab.listening { animation: tcBaiPulse 1.1s infinite; }
      @keyframes tcBaiPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
        50% { box-shadow: 0 0 0 12px rgba(239, 68, 68, 0); }
      }
      #tc-bai-panel {
        position: fixed; right: 12px; bottom: calc(74px + env(safe-area-inset-bottom, 0px));
        width: calc(100vw - 24px); max-width: 400px; height: 60vh; max-height: 560px;
        pointer-events: auto; display: none; flex-direction: column; overflow: hidden;
        background: rgba(255, 255, 255, 0.96); color: #0f172a;
        border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 22px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.25);
        backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      }
      #tc-bai-panel.tc-bai-lifted {
        bottom: calc(130px + env(safe-area-inset-bottom, 0px));
      }
      @media (min-width: 640px) {
        #tc-bai-panel { right: 20px; bottom: 80px; width: 395px; height: 560px; }
        #tc-bai-panel.tc-bai-lifted { bottom: 132px; }
      }
      html.dark #tc-bai-panel {
        background: rgba(24, 24, 27, 0.95); color: #f4f4f5;
        border-color: rgba(255, 255, 255, 0.14);
      }
      #tc-bai-panel.open { display: flex; }
      #tc-bai-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 11px 14px; border-bottom: 1px solid rgba(128,128,128,.16);
      }
      .tc-bai-title {
        font-size: 13.5px; font-weight: 800;
        background: linear-gradient(90deg, #1a73e8, #9333ea);
        -webkit-background-clip: text; background-clip: text; color: transparent;
      }
      .tc-bai-icon-btn {
        background: transparent; border: none; color: inherit; cursor: pointer;
        width: 30px; height: 30px; border-radius: 9999px; font-size: 13px;
      }
      .tc-bai-icon-btn:hover { background: rgba(128,128,128,.14); }
      .tc-bai-icon-btn.active { background: rgba(26,115,232,.16); color: #1a73e8; }
      #tc-bai-subbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 6px 12px; font-size: 10.5px; border-bottom: 1px solid rgba(128,128,128,.12);
        color: #64748b;
      }
      html.dark #tc-bai-subbar { color: #a1a1aa; }
      #tc-bai-local-llm-btn {
        border: 1px solid rgba(128,128,128,.3); background: transparent; color: inherit;
        border-radius: 9999px; padding: 3px 9px; font-size: 10.5px; font-weight: 700; cursor: pointer;
      }
      #tc-bai-msgs {
        flex: 1; overflow-y: auto; padding: 12px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .tc-bai-row { display: flex; flex-direction: column; gap: 4px; }
      .tc-bai-row.user { align-items: flex-end; }
      .tc-bai-row.agent { align-items: flex-start; }
      .tc-bai-thought {
        width: 100%; max-width: 96%;
        border: 1px solid rgba(128,128,128,.22); border-radius: 13px; overflow: hidden;
        background: rgba(128,128,128,.06); font-size: 11.5px;
      }
      .tc-bai-thought summary {
        list-style: none; cursor: pointer; padding: 6px 10px;
        display: flex; align-items: center; justify-content: space-between;
        font-weight: 700; color: #64748b; user-select: none;
      }
      html.dark .tc-bai-thought summary { color: #a1a1aa; }
      .tc-bai-thought-body {
        padding: 6px 10px 8px 10px; line-height: 1.45; color: #64748b;
        white-space: pre-wrap; border-top: 1px solid rgba(128,128,128,.12);
      }
      html.dark .tc-bai-thought-body { color: #a1a1aa; }
      .tc-bai-bubble {
        max-width: 94%; padding: 9px 12px; border-radius: 16px;
        font-size: 12.5px; line-height: 1.5; white-space: pre-wrap;
      }
      .tc-bai-row.user .tc-bai-bubble { background: #1a73e8; color: #fff; font-weight: 600; }
      .tc-bai-row.agent .tc-bai-bubble { background: #f1f5f9; color: #0f172a; }
      html.dark .tc-bai-row.agent .tc-bai-bubble { background: #27272a; color: #f4f4f5; }
      .tc-bai-badge {
        display: inline-block; margin-top: 3px; margin-right: 4px;
        padding: 2px 8px; border-radius: 9999px; font-size: 10.5px; font-weight: 700;
        background: rgba(26,115,232,.14); color: #1a73e8;
      }
      .tc-bai-item-btn {
        display: block; width: 100%; text-align: left;
        margin-top: 5px; padding: 6px 9px; border-radius: 10px;
        border: 1px solid rgba(128,128,128,.22); background: rgba(255,255,255,0.65);
        color: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer;
      }
      html.dark .tc-bai-item-btn { background: rgba(39,39,42,0.85); }
      .tc-bai-item-btn:hover { border-color: #1a73e8; }
      #tc-bai-chips {
        display: flex; gap: 6px; padding: 7px 10px; overflow-x: auto;
        border-top: 1px solid rgba(128,128,128,.12);
      }
      .tc-bai-chip {
        white-space: nowrap; font-size: 11px; font-weight: 700;
        padding: 5px 10px; border-radius: 9999px;
        border: 1px solid rgba(128,128,128,.28); background: transparent; color: inherit; cursor: pointer;
      }
      .tc-bai-chip:hover { border-color: #1a73e8; color: #1a73e8; }
      #tc-bai-form {
        display: flex; align-items: center; gap: 6px;
        padding: 8px 10px; border-top: 1px solid rgba(128,128,128,.16);
      }
      #tc-bai-input {
        flex: 1; padding: 8px 12px; border-radius: 9999px;
        border: 1px solid rgba(128,128,128,.28);
        font-size: 12.5px; background: transparent; color: inherit; outline: none;
      }
      #tc-bai-mic, #tc-bai-send {
        width: 34px; height: 34px; border-radius: 9999px; border: none;
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      }
      #tc-bai-mic { background: rgba(128,128,128,.16); color: inherit; }
      #tc-bai-mic.listening { background: #ef4444; color: #fff; }
      #tc-bai-send { background: #1a73e8; color: #fff; font-weight: 800; }
    `;
    document.head.appendChild(style);
  }

  /* =========================================================================
     REAL T&C NEWS HUB DOM EXTRACTOR
     ========================================================================= */
  function extractTcItems(sectionFilter = 'all') {
    const sources = [
      { kind: 'headline', boxId: 'news-feed-container', sel: 'h4', tab: 'news' },
      { kind: 'world', boxId: 'pinned-world-news', sel: 'span.line-clamp-2', tab: 'news' },
      { kind: 'bulletin', boxId: 'bulletin-home-card', sel: 'h4', tab: 'news' },
      { kind: 'press', boxId: 'press-feed-container', sel: 'h4', tab: 'press' },
      { kind: 'wanted', boxId: 'wanted-directory-container', sel: 'h4', tab: 'wanted' },
      { kind: 'job', boxId: 'job-listings-container', sel: 'h4', tab: 'jobs' }
    ];

    const seen = new Set();
    const collected = [];

    sources.forEach((src) => {
      if (sectionFilter !== 'all' && src.kind !== sectionFilter) return;
      const box = document.getElementById(src.boxId);
      if (!box) return;

      box.querySelectorAll(src.sel).forEach((el) => {
        if (el.closest('[id^="tc-ad-slot-"], #tc-bai-root')) return;
        const clone = el.cloneNode(true);
        clone.querySelectorAll('.tc-new-badge').forEach((b) => b.remove());
        const title = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        if (title.length < 10 || /loading|syncing|fetching|highlights loading/i.test(title)) return;

        const key = `${src.kind}:${title.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);

        const card = el.closest('[onclick], .cursor-pointer, article, .apple-card') || el.parentElement;
        const descEl = card?.querySelector('p');
        const summary = descEl ? (descEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const linkEl = el.closest('a') || card?.querySelector('a[href^="http"]');

        collected.push({
          kind: src.kind,
          tab: src.tab,
          title,
          summary,
          url: linkEl ? linkEl.href : null,
          el: card || el
        });
      });
    });

    if (collected.length) STATE.lastItems = collected;
    return collected;
  }

  function readLiveTelemetrySnapshot() {
    const usd = document.getElementById('side-usdinr')?.textContent?.trim() || '';
    const eur = document.getElementById('side-eurinr')?.textContent?.trim() || '';
    const solar = document.getElementById('apple-solar-pill')?.textContent?.replace(/\s+/g, ' ').trim() || '';
    const spot = document.getElementById('tc-spot-text')?.textContent?.replace(/\s+/g, ' ').trim() || '';
    const flash = Array.from(document.querySelectorAll('#live-flash-track button'))
      .slice(0, 3)
      .map((b) => b.textContent.replace(/\s+/g, ' ').trim())
      .filter((t) => t && !/syncing/i.test(t));
    return { usd, eur, solar, spot, flash };
  }

  /* =========================================================================
     REAL T&C ACTIONS EXECUTOR
     ========================================================================= */
  function openItemAtIndex(idx1Based) {
    const idx = Number(idx1Based || 1) - 1;
    const item = STATE.lastItems[idx];
    if (!item) return null;

    if (item.tab && typeof window.switchMainTab === 'function') {
      try { window.switchMainTab(item.tab); } catch {}
    }

    setTimeout(() => {
      try {
        item.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        item.el.style.outline = '2px solid #1a73e8';
        setTimeout(() => { item.el.style.outline = ''; }, 2400);
        const clickEl = item.el.closest('[onclick]') || item.el;
        if (clickEl && typeof clickEl.click === 'function' && !clickEl.closest('a')) {
          clickEl.click();
        } else if (item.url) {
          window.open(item.url, '_blank', 'noopener');
        }
      } catch {}
    }, 120);
    return item;
  }

  function switchTabSafe(tabKey) {
    if (typeof window.switchMainTab === 'function') {
      window.switchMainTab(tabKey);
      return true;
    }
    const btn = document.getElementById(`tab-btn-${tabKey}`);
    if (btn) { btn.click(); return true; }
    return false;
  }

  async function tryEnableLocalLlm(statusEl, btnEl) {
    if (STATE.localLlmReady) return;
    if (!navigator.gpu) {
      statusEl.textContent = 'Local Agent Active (WebGPU unavailable on this browser)';
      return;
    }
    btnEl.disabled = true;
    statusEl.textContent = 'Downloading WebGPU model (~300MB)...';
    try {
      const mod = await import('https://esm.sh/@huggingface/transformers@3');
      STATE.localGenerator = await mod.pipeline('text-generation', 'HuggingFaceTB/SmolLM2-360M-Instruct', {
        device: 'webgpu',
        dtype: 'q4'
      });
      STATE.localLlmReady = true;
      statusEl.textContent = 'Mode: On-device WebGPU LLM + T&C Actions';
      btnEl.textContent = 'WebGPU Ready';
    } catch {
      btnEl.disabled = false;
      statusEl.textContent = 'Local Agent Active (WebGPU unavailable; using fast mode)';
    }
  }

  /* =========================================================================
     INTENT ROUTER + THOUGHT PROCESS BUILDER
     ========================================================================= */
  async function runTcAgent(userText) {
    const q = userText.trim();
    const ql = q.toLowerCase();
    const thoughts = [];
    const actions = [];

    // 1. Stop voice / mute
    if (/^(stop|quiet|mute|silence|stop speaking|cancel voice)$/i.test(ql) || /stop (reading|speaking|talking|audio)/i.test(ql)) {
      stopSpeaking();
      thoughts.push('1. Detected voice playback stop command.\n2. Cancelled speechSynthesis queue.');
      return { thinking: thoughts.join('\n'), reply: 'Stopped voice playback.', actions: ['stop_speech'] };
    }

    // 2. Follow-up number ("1", "open 2", "read 3")
    const numMatch = ql.match(/^(?:open|show|read|select|#)?\s*(\d{1,2})$/);
    if (numMatch) {
      const idx = parseInt(numMatch[1], 10);
      const isRead = /^read\b/.test(ql);
      const item = STATE.lastItems[idx - 1];
      if (!item) {
        thoughts.push(`1. Parsed numeric reference #${idx}.\n2. Item not found in current list of ${STATE.lastItems.length}.`);
        return { thinking: thoughts.join('\n'), reply: `Item #${idx} isn't in the current list. Ask me to list headlines or jobs first.`, actions: [] };
      }
      if (isRead) {
        thoughts.push(`1. Resolved #${idx} ("${item.title.slice(0, 40)}...").\n2. Speaking title and summary aloud.`);
        const fullRead = item.summary ? `${item.title}. ${item.summary}` : item.title;
        speakNow(fullRead);
        return { thinking: thoughts.join('\n'), reply: `Reading #${idx}:\n${fullRead}`, actions: [`read_aloud(#${idx})`] };
      }
      openItemAtIndex(idx);
      thoughts.push(`1. Resolved #${idx} in ${item.kind} feed.\n2. Scrolled to card and opened in-app reader.`);
      return { thinking: thoughts.join('\n'), reply: `Opened #${idx}: ${item.title}`, actions: [`open_item(#${idx})`] };
    }

    // 3. Language switching
    const langMap = [
      { re: /\b(telugu|తెలుగు)\b/i, code: 'te', name: 'Telugu' },
      { re: /\b(hindi|हिन्दी)\b/i, code: 'hi', name: 'Hindi' },
      { re: /\b(kannada|ಕನ್ನಡ)\b/i, code: 'kn', name: 'Kannada' },
      { re: /\b(tamil|தமிழ்)\b/i, code: 'ta', name: 'Tamil' },
      { re: /\b(malayalam|മലയാളം)\b/i, code: 'ml', name: 'Malayalam' },
      { re: /\benglish\b/i, code: 'en', name: 'English' }
    ];
    for (const lm of langMap) {
      if (lm.re.test(ql) && /(switch|change|translate|language|in telugu|in hindi|in tamil|in kannada|in malayalam|in english|show.*in)/i.test(ql)) {
        if (typeof window.changeLanguage === 'function') {
          window.changeLanguage(lm.code);
          STATE.lang = LANG_SPEECH_MAP[lm.code] || 'en-IN';
          actions.push(`language(${lm.code.toUpperCase()})`);
          thoughts.push(`1. Detected language change request -> ${lm.name} (${lm.code}).\n2. Executed changeLanguage("${lm.code}").`);
          // Also check if user asked for a scope/tab at the same time (e.g. "Show Telangana news in Telugu")
          if (/telangana|local/i.test(ql) && typeof window.setNewsScope === 'function') {
            switchTabSafe('news');
            window.setNewsScope('local');
            actions.push('scope(telangana)');
          }
          return { thinking: thoughts.join('\n'), reply: `Switched language to ${lm.name}.`, actions };
        }
      }
    }

    // 4. SOS, ICE Card, Ride Check-In
    if (/\bice card\b|emergency card|lock.?screen card/i.test(ql)) {
      if (typeof window.openFullScreenIceCard === 'function') {
        window.openFullScreenIceCard();
        thoughts.push('1. Detected ICE Emergency Card request.\n2. Opened full-screen ICE card via openFullScreenIceCard().');
        return { thinking: thoughts.join('\n'), reply: 'Opened your Emergency ICE Card.', actions: ['open_ice_card'] };
      }
    }
    if (/share ride|ride check|cab safety|auto safety/i.test(ql)) {
      if (typeof window.openSosRideTool === 'function') {
        window.openSosRideTool();
        thoughts.push('1. Detected Ride Safety Check-In intent.\n2. Opened SOS Ride Check-In tool.');
        return { thinking: thoughts.join('\n'), reply: 'Opened Travel & Ride Safety Check-In.', actions: ['open_ride_safety'] };
      }
    }
    if (/\b(sos|emergency|helpline|police|ambulance|112|1930|181)\b/i.test(ql)) {
      if (typeof window.openSosModal === 'function') {
        window.openSosModal();
        thoughts.push('1. Detected emergency/SOS intent.\n2. Opened offline-ready Emergency & Helplines modal.');
        return { thinking: thoughts.join('\n'), reply: 'Opened Emergency & Helplines (112, 108, 181, 1930 & ICE contacts).', actions: ['open_sos'] };
      }
    }

    // 5. E-Paper & PDF Download
    if (/e-?paper|newspaper|broadsheet|download pdf|pdf/i.test(ql)) {
      switchTabSafe('epaper');
      actions.push('tab(epaper)');
      if (/download|pdf/i.test(ql)) {
        thoughts.push('1. Detected E-Paper PDF download command.\n2. Switched to E-Paper tab and triggered PDF builder.');
        setTimeout(() => {
          if (typeof window.downloadEpaperPdf === 'function') window.downloadEpaperPdf();
        }, 700);
        actions.push('download_epaper_pdf');
        return { thinking: thoughts.join('\n'), reply: 'Opening E-Paper and building your downloadable PDF broadsheet...', actions };
      }
      thoughts.push('1. Detected E-Paper navigation intent.\n2. Switched to E-Paper tab.');
      return { thinking: thoughts.join('\n'), reply: 'Switched to T&C News E-Paper.', actions };
    }

    // 6. Ticker Hubs: Quakes, Forex, Sky/ISS, Cricket, Today's Hub
    const tel = readLiveTelemetrySnapshot();
    if (/quake|earthquake|tremor/i.test(ql)) {
      if (typeof window.openTickerModal === 'function') window.openTickerModal('quakes');
      thoughts.push('1. Detected earthquake telemetry query.\n2. Opened India & Global Quakes live modal.');
      return { thinking: thoughts.join('\n'), reply: 'Opened live India & Global Earthquake monitor.', actions: ['open_quakes'] };
    }
    if (/usd|inr|eur|dollar|forex|exchange rate|currency/i.test(ql)) {
      if (typeof window.openTickerModal === 'function') window.openTickerModal('fx');
      const rateNote = tel.usd ? `Current USD/INR: ${tel.usd}${tel.eur ? ` • EUR/INR: ${tel.eur}` : ''}.` : 'Opened live currency converter.';
      thoughts.push('1. Read sidebar FX elements (#side-usdinr, #side-eurinr).\n2. Opened interactive Currency Converter modal.');
      return { thinking: thoughts.join('\n'), reply: rateNote, actions: ['open_fx'] };
    }
    if (/weather|rain|sunrise|sunset|moon|aqi|iss|flight|sky/i.test(ql)) {
      const pill = document.getElementById('apple-solar-pill');
      if (/iss|flight/i.test(ql) && typeof window.openTickerModal === 'function') {
        window.openTickerModal('sky');
        actions.push('open_sky_iss');
      } else if (pill) {
        pill.click();
        actions.push('open_solar_weather');
      }
      thoughts.push(`1. Detected weather/sky query.\n2. Read Solar pill (${tel.solar || 'live'}) and opened Sky/Weather hub.`);
      return { thinking: thoughts.join('\n'), reply: tel.solar ? `Live Sky & Weather: ${tel.solar}` : 'Opened Weather & Sky Hub.', actions };
    }
    if (/cricket|score|match/i.test(ql)) {
      if (typeof window.openTickerModal === 'function') window.openTickerModal('cricket');
      thoughts.push('1. Detected Cricket score query.\n2. Opened Live Cricket Match Center.');
      return { thinking: thoughts.join('\n'), reply: 'Opened Live Cricket Match Center.', actions: ['open_cricket'] };
    }

    // 7. Other Main Tabs & Scopes
    if (/most wanted|wanted|criminal|dossier/i.test(ql)) {
      switchTabSafe('wanted');
      const items = extractTcItems('wanted').slice(0, 5);
      thoughts.push(`1. Switched to Most Wanted tab.\n2. Indexed ${items.length} active alerts.`);
      return {
        thinking: thoughts.join('\n'),
        reply: items.length ? `Switched to Most Wanted:\n${items.map((a, i) => `${i + 1}. ${a.title}`).join('\n')}` : 'Switched to Most Wanted.',
        actions: ['tab(wanted)']
      };
    }
    if (/job|vacancy|hiring|career|salary|bpo|pharmacist/i.test(ql)) {
      switchTabSafe('jobs');
      const jobs = extractTcItems('job');
      const qWords = ql.split(/\s+/).filter((w) => w.length > 2 && !/^(any|show|find|open|jobs|job|vacancies|in|for|the)$/.test(w));
      const matched = qWords.length ? jobs.filter((j) => qWords.some((w) => `${j.title} ${j.summary}`.toLowerCase().includes(w))) : jobs;
      const list = (matched.length ? matched : jobs).slice(0, 5);
      if (list.length) STATE.lastItems = list;
      thoughts.push(`1. Switched to Find Jobs tab.\n2. Found ${jobs.length} job listing(s); matched ${matched.length}.`);
      return {
        thinking: thoughts.join('\n'),
        reply: list.length
          ? `Active Job Openings:\n${list.map((j, i) => `${i + 1}. ${j.title}${j.summary ? ' — ' + j.summary : ''}`).join('\n')}\n\nSay "1" or "open 1" to view.`
          : 'Switched to Find Jobs tab.',
        actions: ['tab(jobs)']
      };
    }
    if (/press release|pib|cbi|gov|official release/i.test(ql)) {
      switchTabSafe('press');
      thoughts.push('1. Detected Press Releases intent.\n2. Switched to Press Releases tab.');
      return { thinking: thoughts.join('\n'), reply: 'Switched to Official Press Releases.', actions: ['tab(press)'] };
    }
    if (/radar|map|flight radar/i.test(ql)) {
      switchTabSafe('osint');
      thoughts.push('1. Detected Radar/Map intent.\n2. Switched to Live Radar tab.');
      return { thinking: thoughts.join('\n'), reply: 'Switched to Live Radar.', actions: ['tab(radar)'] };
    }
    if (/live tv|video|channel|media|watch/i.test(ql)) {
      switchTabSafe('video');
      thoughts.push('1. Detected TV & Media intent.\n2. Switched to TV & Media tab.');
      return { thinking: thoughts.join('\n'), reply: 'Switched to TV & Media.', actions: ['tab(video)'] };
    }
    if (/quick news|shorts/i.test(ql)) {
      switchTabSafe('shorts');
      thoughts.push('1. Detected Quick News intent.\n2. Switched to Quick News tab.');
      return { thinking: thoughts.join('\n'), reply: 'Switched to Quick News.', actions: ['tab(shorts)'] };
    }

    // News Scopes
    if (/telangana news|local news|hyderabad news/i.test(ql) && typeof window.setNewsScope === 'function') {
      switchTabSafe('news');
      window.setNewsScope('local');
      actions.push('scope(telangana)');
    } else if (/india news|national news/i.test(ql) && typeof window.setNewsScope === 'function') {
      switchTabSafe('news');
      window.setNewsScope('national');
      actions.push('scope(india)');
    } else if (/world news|international news/i.test(ql) && typeof window.setNewsScope === 'function') {
      switchTabSafe('news');
      window.setNewsScope('world');
      actions.push('scope(world)');
    }

    // 8. Theme, Refresh, Settings, Scroll
    if (/dark mode|light mode|theme|night mode/i.test(ql)) {
      if (typeof window.toggleAppleTheme === 'function') window.toggleAppleTheme();
      else document.documentElement.classList.toggle('dark');
      thoughts.push('1. Detected theme toggle command.\n2. Executed toggleAppleTheme().');
      return { thinking: thoughts.join('\n'), reply: 'Switched Dark/Light theme.', actions: ['toggle_theme'] };
    }
    if (/refresh|reload|sync news/i.test(ql)) {
      if (typeof window.manualHubRefresh === 'function') window.manualHubRefresh();
      thoughts.push('1. Detected refresh command.\n2. Triggered manualHubRefresh().');
      return { thinking: thoughts.join('\n'), reply: 'Refreshing live feeds now...', actions: ['refresh_feeds'] };
    }
    if (/settings|preferences|chime|notification/i.test(ql)) {
      if (typeof window.openNotificationPreferences === 'function') window.openNotificationPreferences();
      thoughts.push('1. Detected Settings intent.\n2. Opened Preferences & Display Settings modal.');
      return { thinking: thoughts.join('\n'), reply: 'Opened Settings.', actions: ['open_settings'] };
    }
    if (/scroll down|page down/i.test(ql)) {
      window.scrollBy({ top: window.innerHeight * 0.75, behavior: 'smooth' });
      return { thinking: '1. Executed smooth scroll down.', reply: 'Scrolled down.', actions: ['scroll_down'] };
    }
    if (/scroll up|page up/i.test(ql)) {
      window.scrollBy({ top: -window.innerHeight * 0.75, behavior: 'smooth' });
      return { thinking: '1. Executed smooth scroll up.', reply: 'Scrolled up.', actions: ['scroll_up'] };
    }
    if (/^(top|go to top|scroll to top)$/i.test(ql)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return { thinking: '1. Executed scroll to top.', reply: 'Scrolled to top.', actions: ['scroll_top'] };
    }

    // 9. Content Summarization / Search across REAL T&C h4 DOM cards
    const allItems = extractTcItems('all');
    thoughts.push(`1. Scanned T&C News Hub DOM -> found ${allItems.length} real stories/bulletins/jobs.`);

    if (STATE.localLlmReady && STATE.localGenerator && allItems.length) {
      thoughts.push(`2. Running on-device WebGPU LLM over top ${Math.min(allItems.length, 6)} headlines.`);
      try {
        const ctxText = allItems.slice(0, 6).map((a, i) => `${i + 1}. ${a.title}`).join('\n');
        const out = await STATE.localGenerator(
          `Answer briefly using these T&C News Hub headlines for: "${q}"\n${ctxText}\nAnswer:`,
          { max_new_tokens: 130, do_sample: false }
        );
        const ans = (out?.[0]?.generated_text || '').split('Answer:').pop().trim();
        if (ans) return { thinking: thoughts.join('\n'), reply: ans, actions: ['webgpu_local_llm'] };
      } catch {
        thoughts.push('3. WebGPU inference skipped; falling back to structured briefing.');
      }
    }

    const stopWords = new Set(['top', 'news', 'headlines', 'summary', 'summarize', 'brief', 'today', 'todays', 'read', 'aloud', 'show', 'open', 'tell', 'what', 'about', 'latest', 'breaking', 'please', 'find', 'search', 'the', 'and', 'for']);
    const keywords = ql.split(/\s+/).filter((w) => w.length > 2 && !stopWords.has(w));
    const hits = keywords.length
      ? allItems.filter((a) => keywords.some((w) => `${a.title} ${a.summary} ${a.kind}`.toLowerCase().includes(w)))
      : [];

    const list = (hits.length ? hits : allItems).slice(0, 5);
    STATE.lastItems = list;

    const wantsReadAloud = /\bread\b|\blisten\b|speak|aloud/i.test(ql);
    thoughts.push(
      hits.length
        ? `2. Matched ${hits.length} item(s) for keywords [${keywords.join(', ')}].`
        : `2. Prepared top ${list.length} live headlines & bulletins briefing.`
    );
    if (wantsReadAloud) thoughts.push('3. Triggered speechSynthesis to read briefing aloud.');

    if (list.length === 0) {
      return {
        thinking: thoughts.join('\n'),
        reply: 'Headlines are still loading or none matched on screen. Try tapping Refresh or switching tabs.',
        actions
      };
    }

    const header = hits.length
      ? `Found ${hits.length} matching item(s):`
      : `Top ${list.length} updates right now:`;
    const bodyText = list.map((a, i) => `${i + 1}. [${a.kind.toUpperCase()}] ${a.title}`).join('\n');

    if (wantsReadAloud) {
      speakNow(list.map((a, i) => `Story ${i + 1}: ${a.title}`).join('. '));
      actions.push('read_aloud');
    }

    return {
      thinking: thoughts.join('\n'),
      reply: `${header}\n${bodyText}\n\nTap any result below (or say "1" / "read 1"):`,
      actions,
      items: list
    };
  }

  function speakNow(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const siteLang = getCurrentSiteLangCode();
      u.lang = LANG_SPEECH_MAP[siteLang] || STATE.lang || 'en-IN';
      STATE.speaking = true;
      u.onend = () => { STATE.speaking = false; };
      u.onerror = () => { STATE.speaking = false; };
      window.speechSynthesis.speak(u);
    } catch {}
  }

  function stopSpeaking() {
    STATE.speaking = false;
    try { window.speechSynthesis?.cancel(); } catch {}
  }

  function syncFabAvoidance() {
    const fab = document.getElementById('tc-bai-fab');
    const panel = document.getElementById('tc-bai-panel');
    if (!fab || !panel) return;
    const installVisible = Boolean(document.querySelector('#tc-install-banner:not(.hidden)'));
    const rideBarVisible = Boolean(document.getElementById('tc-ride-active-bar'));
    const lift = installVisible || rideBarVisible;
    fab.classList.toggle('tc-bai-lifted', lift);
    panel.classList.toggle('tc-bai-lifted', lift);
  }

  function init() {
    injectStyles();
    const root = document.createElement('div');
    root.id = 'tc-bai-root';
    root.innerHTML = `
      <button id="tc-bai-fab" type="button" title="T&C Voice & AI Assistant">✦ Ask AI</button>
      <div id="tc-bai-panel" role="dialog" aria-label="T&C News AI Assistant">
        <div id="tc-bai-head">
          <div class="tc-bai-title">✦ T&amp;C Assistant • Zero-Key</div>
          <div>
            <button id="tc-bai-tts" class="tc-bai-icon-btn" type="button" title="Auto-read replies aloud">🔊</button>
            <button id="tc-bai-stop-tts" class="tc-bai-icon-btn" type="button" title="Stop speaking">⏹</button>
            <button id="tc-bai-close" class="tc-bai-icon-btn" type="button" title="Minimize">✕</button>
          </div>
        </div>
        <div id="tc-bai-subbar">
          <span id="tc-bai-mode-status">Mode: T&amp;C Zero-Key Voice &amp; DOM Agent</span>
          <button id="tc-bai-local-llm-btn" type="button">Enable WebGPU</button>
        </div>
        <div id="tc-bai-msgs"></div>
        <div id="tc-bai-chips">
          <button type="button" class="tc-bai-chip" data-q="Summarize today's headlines">Summarize</button>
          <button type="button" class="tc-bai-chip" data-q="Read top news aloud">Read Aloud</button>
          <button type="button" class="tc-bai-chip" data-q="Download E-Paper PDF">E-Paper PDF</button>
          <button type="button" class="tc-bai-chip" data-q="Find jobs">Jobs</button>
          <button type="button" class="tc-bai-chip" data-q="Open SOS">SOS</button>
          <button type="button" class="tc-bai-chip" data-q="USD rate">USD Rate</button>
        </div>
        <form id="tc-bai-form">
          <input id="tc-bai-input" type="text" placeholder="Ask or tap mic (e.g. 'Download E-Paper PDF')..." autocomplete="off" />
          <button id="tc-bai-mic" type="button" title="Voice command">🎤</button>
          <button id="tc-bai-send" type="submit" title="Send">↑</button>
        </form>
      </div>
    `;
    document.body.appendChild(root);

    const fab = root.querySelector('#tc-bai-fab');
    const panel = root.querySelector('#tc-bai-panel');
    const msgs = root.querySelector('#tc-bai-msgs');
    const input = root.querySelector('#tc-bai-input');
    const micBtn = root.querySelector('#tc-bai-mic');
    const ttsBtn = root.querySelector('#tc-bai-tts');
    const stopTtsBtn = root.querySelector('#tc-bai-stop-tts');
    const statusEl = root.querySelector('#tc-bai-mode-status');
    const localBtn = root.querySelector('#tc-bai-local-llm-btn');

    function addUserMsg(text) {
      const row = document.createElement('div');
      row.className = 'tc-bai-row user';
      row.innerHTML = `<div class="tc-bai-bubble"></div>`;
      row.querySelector('.tc-bai-bubble').textContent = text;
      msgs.appendChild(row);
      msgs.scrollTop = msgs.scrollHeight;
    }

    function addAgentMsg({ thinking, reply, actions, items }) {
      const row = document.createElement('div');
      row.className = 'tc-bai-row agent';
      if (thinking) {
        const d = document.createElement('details');
        d.className = 'tc-bai-thought';
        d.innerHTML = `<summary><span>✦ Thought process</span><span>▾</span></summary><div class="tc-bai-thought-body"></div>`;
        d.querySelector('.tc-bai-thought-body').textContent = thinking;
        row.appendChild(d);
      }
      const b = document.createElement('div');
      b.className = 'tc-bai-bubble';
      b.textContent = reply;

      if (Array.isArray(items) && items.length) {
        items.forEach((it, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tc-bai-item-btn';
          btn.textContent = `Open #${idx + 1}: ${it.title.slice(0, 72)}${it.title.length > 72 ? '...' : ''}`;
          btn.addEventListener('click', () => openItemAtIndex(idx + 1));
          b.appendChild(btn);
        });
      }
      row.appendChild(b);

      if (actions && actions.length) {
        const wrap = document.createElement('div');
        actions.forEach((a) => {
          const tag = document.createElement('span');
          tag.className = 'tc-bai-badge';
          tag.textContent = `⚡ ${a}`;
          wrap.appendChild(tag);
        });
        row.appendChild(wrap);
      }
      msgs.appendChild(row);
      msgs.scrollTop = msgs.scrollHeight;

      if (STATE.speakReplies && !actions?.includes('read_aloud') && !actions?.includes('stop_speech')) {
        speakNow(reply);
      }
    }

    addAgentMsg({
      thinking: '1. Mounted non-blocking overlay.\n2. Connected to T&C News Hub feeds, tabs, SOS, E-Paper PDF & Voice.',
      reply: 'Ready! Try: "Summarize today\'s headlines", "Download E-Paper PDF", "Open SOS", "USD rate", or "Show Telangana news in Telugu".',
      actions: []
    });

    function togglePanel(force) {
      STATE.open = typeof force === 'boolean' ? force : !STATE.open;
      panel.classList.toggle('open', STATE.open);
      syncFabAvoidance();
      if (STATE.open) setTimeout(() => input.focus(), 60);
    }

    fab.addEventListener('click', () => togglePanel());
    root.querySelector('#tc-bai-close').addEventListener('click', () => togglePanel(false));
    localBtn.addEventListener('click', () => tryEnableLocalLlm(statusEl, localBtn));
    stopTtsBtn.addEventListener('click', () => stopSpeaking());
    ttsBtn.addEventListener('click', () => {
      STATE.speakReplies = !STATE.speakReplies;
      ttsBtn.classList.toggle('active', STATE.speakReplies);
      if (!STATE.speakReplies) stopSpeaking();
    });

    async function handlePrompt(text) {
      const clean = (text || '').trim();
      if (!clean || STATE.busy) return;
      STATE.busy = true;
      STATE.history.push({ role: 'user', content: clean });
      addUserMsg(clean);
      const res = await runTcAgent(clean);
      STATE.history.push({ role: 'assistant', content: res.reply });
      addAgentMsg(res);
      STATE.busy = false;
    }

    root.querySelector('#tc-bai-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      handlePrompt(v);
    });

    root.querySelectorAll('.tc-bai-chip').forEach((chip) => {
      chip.addEventListener('click', () => handlePrompt(chip.getAttribute('data-q')));
    });

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => { STATE.listening = true; micBtn.classList.add('listening'); fab.classList.add('listening'); };
      rec.onend = () => { STATE.listening = false; micBtn.classList.remove('listening'); fab.classList.remove('listening'); };
      rec.onresult = (e) => {
        const t = e.results[0][0].transcript;
        if (!STATE.open) togglePanel(true);
        handlePrompt(t);
      };
      micBtn.addEventListener('click', () => {
        if (STATE.listening) rec.stop();
        else {
          rec.lang = LANG_SPEECH_MAP[getCurrentSiteLangCode()] || STATE.lang;
          try { rec.start(); } catch {}
        }
      });
    } else {
      micBtn.style.display = 'none';
    }

    syncFabAvoidance();
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(syncFabAvoidance).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
