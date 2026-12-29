/* browser-ai.js — Gemini-Style Draggable & Resizable Voice/Text AI Overlay for T&C News Hub */
(function () {
  if (window.__TC_BAI_GEMINI_V3__) return;
  window.__TC_BAI_GEMINI_V3__ = true;

  const LANG_SPEECH_MAP = {
    en: 'en-IN',
    te: 'te-IN',
    hi: 'hi-IN',
    kn: 'kn-IN',
    ta: 'ta-IN',
    ml: 'ml-IN'
  };

  /* Crisp Monochrome Gemini-Style SVG Icons (Zero Emojis) */
  const SVG = {
    sparkle: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2C12.3 6.8 17.2 11.7 22 12c-4.8.3-9.7 5.2-10 10-.3-4.8-5.2-9.7-10-10 4.8-.3 9.7-5.2 10-10Z"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    send: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
    volOn: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    volOff: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
    expand: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    chev: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`,
    grip: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line x1="14" y1="6" x2="6" y2="14"/><line x1="14" y1="10" x2="10" y2="14"/></svg>`,
    cpu: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`
  };

  const STATE = {
    open: false,
    expanded: false,
    listening: false,
    speakReplies: false,
    speaking: false,
    busy: false,
    localLlmReady: false,
    localGenerator: null,
    lastItems: [],
    hasCustomPos: false,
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
        position: fixed; right: 16px; bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        pointer-events: auto;
        display: inline-flex; align-items: center; gap: 7px;
        padding: 10px 15px; border-radius: 9999px;
        border: 1px solid rgba(255,255,255,0.25);
        background: linear-gradient(135deg, #2563eb, #7c3aed);
        color: #fff; font-size: 12.5px; font-weight: 700; cursor: pointer;
        box-shadow: 0 8px 24px rgba(37, 99, 235, 0.38);
        transition: bottom 0.2s ease, transform 0.15s ease;
      }
      #tc-bai-fab:active { transform: scale(0.95); }
      #tc-bai-fab.tc-bai-lifted { bottom: calc(78px + env(safe-area-inset-bottom, 0px)); }
      #tc-bai-fab.listening { animation: tcBaiPulse 1.1s infinite; }

      @keyframes tcBaiPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
        50% { box-shadow: 0 0 0 12px rgba(239, 68, 68, 0); }
      }
      @keyframes tcBaiShimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }

      #tc-bai-panel {
        position: fixed;
        right: 14px;
        bottom: calc(74px + env(safe-area-inset-bottom, 0px));
        width: min(400px, calc(100vw - 24px));
        height: min(560px, 68vh);
        min-width: 280px; min-height: 320px;
        max-width: calc(100vw - 16px); max-height: calc(100vh - 24px);
        pointer-events: auto;
        display: none; flex-direction: column; overflow: hidden;
        background: rgba(255, 255, 255, 0.96); color: #1f2937;
        border: 1px solid rgba(148, 163, 184, 0.35);
        border-radius: 24px;
        box-shadow: 0 20px 55px rgba(15, 23, 42, 0.24);
        backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
        touch-action: none;
      }
      #tc-bai-panel.tc-bai-lifted:not(.tc-bai-custom-pos) {
        bottom: calc(132px + env(safe-area-inset-bottom, 0px));
      }
      #tc-bai-panel.tc-bai-expanded {
        width: min(640px, calc(100vw - 24px));
        height: min(740px, calc(100vh - 96px));
      }
      html.dark #tc-bai-panel {
        background: rgba(24, 24, 27, 0.94); color: #f4f4f5;
        border-color: rgba(255, 255, 255, 0.14);
      }
      #tc-bai-panel.open { display: flex; }

      #tc-bai-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 14px;
        border-bottom: 1px solid rgba(128,128,128,.12);
        cursor: grab;
        touch-action: none;
      }
      #tc-bai-head:active { cursor: grabbing; }
      .tc-bai-brand {
        display: inline-flex; align-items: center; gap: 7px;
        font-size: 13.5px; font-weight: 700; letter-spacing: -0.2px;
      }
      .tc-bai-spark-grad {
        display: inline-flex; align-items: center; justify-content: center;
        color: #2563eb;
      }
      .tc-bai-head-actions { display: inline-flex; align-items: center; gap: 2px; }
      .tc-bai-icon-btn {
        background: transparent; border: none; color: inherit; opacity: 0.72;
        cursor: pointer; width: 30px; height: 30px; border-radius: 9999px;
        display: inline-flex; align-items: center; justify-content: center;
        transition: background 0.15s ease, opacity 0.15s ease;
      }
      .tc-bai-icon-btn:hover { background: rgba(128,128,128,.14); opacity: 1; }
      .tc-bai-icon-btn.active { background: rgba(37,99,235,.15); color: #2563eb; opacity: 1; }

      #tc-bai-msgs {
        flex: 1; overflow-y: auto; padding: 14px 14px 10px 14px;
        display: flex; flex-direction: column; gap: 14px;
        touch-action: pan-y;
      }
      .tc-bai-row { display: flex; flex-direction: column; gap: 6px; }
      .tc-bai-row.user { align-items: flex-end; }
      .tc-bai-row.agent { align-items: flex-start; }

      .tc-bai-user-pill {
        max-width: 86%; padding: 9px 14px; border-radius: 18px 18px 4px 18px;
        background: #eef2ff; color: #1e293b; font-size: 13px; line-height: 1.45;
        font-weight: 500;
      }
      html.dark .tc-bai-user-pill {
        background: #2e3340; color: #f8fafc;
      }

      .tc-bai-agent-wrap {
        width: 100%; display: flex; flex-direction: column; gap: 6px;
      }
      .tc-bai-thought {
        width: 100%;
        border-radius: 12px;
        background: rgba(128,128,128,.07);
        font-size: 12px;
      }
      .tc-bai-thought summary {
        list-style: none; cursor: pointer; padding: 6px 10px;
        display: inline-flex; align-items: center; gap: 6px;
        font-weight: 600; font-size: 11.5px; color: #64748b; user-select: none;
      }
      .tc-bai-thought summary::-webkit-details-marker { display: none; }
      .tc-bai-thought[open] summary svg.tc-chev { transform: rotate(180deg); }
      .tc-bai-thought summary svg.tc-chev { transition: transform 0.18s ease; }
      html.dark .tc-bai-thought summary { color: #a1a1aa; }
      .tc-bai-thought-body {
        padding: 2px 12px 9px 12px; font-size: 11.5px; line-height: 1.5;
        color: #64748b; white-space: pre-wrap;
      }
      html.dark .tc-bai-thought-body { color: #a1a1aa; }

      .tc-bai-thinking-shimmer {
        display: inline-flex; align-items: center; gap: 6px;
        font-size: 12px; font-weight: 600; padding: 4px 2px;
        background: linear-gradient(90deg, #64748b 0%, #2563eb 50%, #64748b 100%);
        background-size: 200% 100%;
        -webkit-background-clip: text; background-clip: text; color: transparent;
        animation: tcBaiShimmer 1.5s linear infinite;
      }

      .tc-bai-answer {
        font-size: 13px; line-height: 1.55; color: inherit;
        white-space: pre-wrap; padding: 0 2px;
      }

      .tc-bai-cards {
        display: flex; flex-direction: column; gap: 5px; margin-top: 2px;
      }
      .tc-bai-card-link {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        width: 100%; text-align: left; padding: 7px 10px; border-radius: 12px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: rgba(148, 163, 184, 0.08);
        color: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .tc-bai-card-link:hover {
        border-color: rgba(37, 99, 235, 0.55);
        background: rgba(37, 99, 235, 0.08);
      }
      .tc-bai-card-kind {
        font-size: 9.5px; font-weight: 800; text-transform: uppercase;
        color: #2563eb; flex-shrink: 0;
      }

      #tc-bai-chips {
        display: flex; gap: 6px; padding: 6px 12px; overflow-x: auto;
        scrollbar-width: none; touch-action: pan-x;
      }
      #tc-bai-chips::-webkit-scrollbar { display: none; }
      .tc-bai-chip {
        white-space: nowrap; font-size: 11px; font-weight: 600;
        padding: 5px 11px; border-radius: 9999px;
        border: 1px solid rgba(148, 163, 184, 0.3);
        background: rgba(148, 163, 184, 0.07);
        color: inherit; cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .tc-bai-chip:hover { border-color: #2563eb; background: rgba(37, 99, 235, 0.08); }

      #tc-bai-footer {
        padding: 8px 12px 11px 12px;
      }
      #tc-bai-form {
        display: flex; align-items: center; gap: 4px;
        padding: 4px 6px 4px 14px; border-radius: 9999px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(148, 163, 184, 0.08);
      }
      #tc-bai-form:focus-within { border-color: #2563eb; }
      #tc-bai-input {
        flex: 1; border: none; background: transparent; color: inherit;
        font-size: 13px; outline: none; min-width: 0;
      }
      #tc-bai-mic, #tc-bai-send {
        width: 32px; height: 32px; border-radius: 9999px; border: none;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; flex-shrink: 0; transition: background 0.15s ease, color 0.15s ease;
      }
      #tc-bai-mic { background: transparent; color: inherit; opacity: 0.72; }
      #tc-bai-mic:hover { background: rgba(128,128,128,.14); opacity: 1; }
      #tc-bai-mic.listening { background: #ef4444; color: #fff; opacity: 1; }
      #tc-bai-send { background: #2563eb; color: #fff; }
      #tc-bai-send:hover { background: #1d4ed8; }

      #tc-bai-resize-handle {
        position: absolute; right: 4px; bottom: 4px;
        width: 18px; height: 18px;
        display: flex; align-items: flex-end; justify-content: flex-end;
        cursor: nwse-resize; opacity: 0.45; touch-action: none; z-index: 10;
      }
      #tc-bai-resize-handle:hover { opacity: 0.9; }
    `;
    document.head.appendChild(style);
  }

  /* =========================================================================
     AUTO-CLOSE OPEN MODALS BEFORE NAVIGATING
     ========================================================================= */
  function closeAllSiteModals() {
    try { if (typeof window.closeTickerModal === 'function') window.closeTickerModal(); } catch {}
    try { if (typeof window.closeSosModal === 'function') window.closeSosModal(); } catch {}
    try { if (typeof window.closeFullScreenIceCard === 'function') window.closeFullScreenIceCard(); } catch {}
    try { if (typeof window.closeEpaperReader === 'function') window.closeEpaperReader(); } catch {}
    try { if (typeof window.closeAdvertiseModal === 'function') window.closeAdvertiseModal(); } catch {}
    try { if (typeof window.closeMoreNavMenu === 'function') window.closeMoreNavMenu(); } catch {}

    [
      'tc-ticker-modal', 'tc-sos-modal', 'tc-solar-modal', 'tc-epaper-reader-modal',
      'wanted-dossier-modal', 'cricket-modal', 'notification-prefs-modal',
      'news-reader-modal', 'bulletin-modal', 'tc-advertise-modal', 'tc-ice-fullscreen-modal'
    ].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
  }

  function switchTabSafe(tabKey) {
    closeAllSiteModals();
    if (typeof window.switchMainTab === 'function') {
      window.switchMainTab(tabKey);
      return true;
    }
    const btn = document.getElementById(`tab-btn-${tabKey}`);
    if (btn) { btn.click(); return true; }
    return false;
  }

  /* =========================================================================
     CLEAN DOM EXTRACTOR (SKIPS ADS & JOB WARNING DISCLAIMERS)
     ========================================================================= */
  function extractTcItems(sectionFilter = 'all') {
    const sources = [
      { kind: 'Headline', boxId: 'news-feed-container', sel: 'h4', tab: 'news' },
      { kind: 'World', boxId: 'pinned-world-news', sel: 'span.line-clamp-2', tab: 'news' },
      { kind: 'Bulletin', boxId: 'bulletin-home-card', sel: 'h4', tab: 'news' },
      { kind: 'Press', boxId: 'press-feed-container', sel: 'h4', tab: 'press' },
      { kind: 'Wanted', boxId: 'wanted-directory-container', sel: 'h4', tab: 'wanted' },
      { kind: 'Job', boxId: 'job-listings-container', sel: 'h4', tab: 'jobs' }
    ];

    const seen = new Set();
    const collected = [];

    sources.forEach((src) => {
      if (sectionFilter !== 'all' && src.kind.toLowerCase() !== sectionFilter.toLowerCase()) return;
      const box = document.getElementById(src.boxId);
      if (!box) return;

      box.querySelectorAll(src.sel).forEach((el) => {
        if (el.closest('[id^="tc-ad-slot-"], #tc-bai-root')) return;
        const clone = el.cloneNode(true);
        clone.querySelectorAll('.tc-new-badge').forEach((b) => b.remove());
        const title = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        if (title.length < 8 || /loading|syncing|fetching|highlights loading/i.test(title)) return;

        const key = `${src.kind}:${title.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);

        const card = el.closest('[onclick], .cursor-pointer, article, .apple-card, [data-job-id]') || el.parentElement;

        // Pick a real content paragraph/metadata line (skip job "Do-Not-Pay" warning disclaimers!)
        let summary = '';
        if (card) {
          const candidates = Array.from(card.querySelectorAll('p, div, span'))
            .map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim())
            .filter((t) => {
              if (!t || t === title || t.length < 10 || t.length > 260) return false;
              if (/do.?not.?pay|verify.*before applying|read more|t&c apply/i.test(t)) return false;
              return true;
            });
          if (src.kind === 'Job') {
            const metaLine = candidates.find((t) => !t.includes(title) && (t.includes('•') || t.includes('|') || /hyderabad|telangana|lpa|₹|experience|10\+2|degree/i.test(t)));
            summary = metaLine || '';
          } else {
            const pTag = Array.from(card.querySelectorAll('p')).find((p) => !/do.?not.?pay|verify.*before/i.test(p.textContent || ''));
            summary = pTag ? (pTag.textContent || '').replace(/\s+/g, ' ').trim() : '';
          }
        }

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
    return { usd, eur, solar, spot };
  }

  function openItemAtIndex(idx1Based) {
    const idx = Number(idx1Based || 1) - 1;
    const item = STATE.lastItems[idx];
    if (!item) return null;
    closeAllSiteModals();
    if (item.tab) switchTabSafe(item.tab);
    setTimeout(() => {
      try {
        item.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        item.el.style.outline = '2px solid #2563eb';
        setTimeout(() => { item.el.style.outline = ''; }, 2400);
        const clickEl = item.el.closest('[onclick]') || item.el;
        if (clickEl && typeof clickEl.click === 'function' && !clickEl.closest('a')) {
          clickEl.click();
        } else if (item.url) {
          window.open(item.url, '_blank', 'noopener');
        }
      } catch {}
    }, 140);
    return item;
  }

  async function tryEnableLocalLlm(statusBadgeEl, btnEl) {
    if (STATE.localLlmReady) return;
    if (!navigator.gpu) {
      btnEl.title = 'WebGPU is not supported on this device';
      btnEl.style.opacity = '0.4';
      return;
    }
    btnEl.classList.add('active');
    statusBadgeEl.textContent = 'Loading WebGPU...';
    statusBadgeEl.classList.remove('hidden');
    try {
      const mod = await import('https://esm.sh/@huggingface/transformers@3');
      STATE.localGenerator = await mod.pipeline('text-generation', 'HuggingFaceTB/SmolLM2-360M-Instruct', {
        device: 'webgpu',
        dtype: 'q4'
      });
      STATE.localLlmReady = true;
      statusBadgeEl.textContent = 'WebGPU AI';
    } catch {
      btnEl.classList.remove('active');
      statusBadgeEl.classList.add('hidden');
    }
  }

  /* =========================================================================
     CONVERSATIONAL AI ROUTER (NATURAL REASONING + SITE CONTROL)
     ========================================================================= */
  async function runTcAgent(userText) {
    const q = userText.trim();
    const ql = q.toLowerCase();

    // 1. Stop voice
    if (/^(stop|quiet|mute|silence|stop speaking)$/i.test(ql) || /stop (reading|speaking|talking|audio)/i.test(ql)) {
      stopSpeaking();
      return {
        thinking: 'Stopping active text-to-speech audio playback.',
        reply: "I've stopped reading aloud."
      };
    }

    // 2. Follow-up number ("1", "open 2", "read 3")
    const numMatch = ql.match(/^(?:open|show|read|select|#)?\s*(\d{1,2})$/);
    if (numMatch) {
      const idx = parseInt(numMatch[1], 10);
      const item = STATE.lastItems[idx - 1];
      if (!item) {
        return {
          thinking: `Looking for item #${idx} in recent results, but only ${STATE.lastItems.length} item(s) are loaded.`,
          reply: `I don't see item #${idx} in the current list. Try asking me for today's headlines or active jobs first.`
        };
      }
      if (/^read\b/.test(ql)) {
        const fullRead = item.summary ? `${item.title}. ${item.summary}` : item.title;
        speakNow(fullRead);
        return {
          thinking: `Found story #${idx} ("${item.title.slice(0, 45)}...") and starting voice playback.`,
          reply: `Reading "${item.title}":\n\n${item.summary || 'No extra summary text available on this card.'}`
        };
      }
      openItemAtIndex(idx);
      return {
        thinking: `Navigating to the ${item.kind} section and opening "${item.title.slice(0, 45)}...".`,
        reply: `Opening "${item.title}" for you now.`
      };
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
          let extra = '';
          if (/telangana|local/i.test(ql) && typeof window.setNewsScope === 'function') {
            switchTabSafe('news');
            window.setNewsScope('local');
            extra = ' and opened Telangana news';
          }
          return {
            thinking: `Detected request to display content in ${lm.name}. Switching site translation and voice locale to ${lm.name}.`,
            reply: `Done—switched the language to ${lm.name}${extra}.`
          };
        }
      }
    }

    // 4. SOS, ICE Card, Ride Check-In
    if (/\bice card\b|emergency card|lock.?screen card/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openFullScreenIceCard === 'function') {
        window.openFullScreenIceCard();
        return {
          thinking: 'Detected request for your Emergency ICE Card. Closing other overlays and displaying your full-screen ICE card.',
          reply: 'Here is your Emergency ICE Card.'
        };
      }
    }
    if (/share ride|ride check|cab safety|auto safety/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openSosRideTool === 'function') {
        window.openSosRideTool();
        return {
          thinking: 'Opening the Travel & Women Safety Ride Check-In tool inside SOS.',
          reply: "I've opened the Ride Safety Check-In tool for you."
        };
      }
    }
    if (/\b(sos|emergency|helpline|police|ambulance|112|1930|181)\b/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openSosModal === 'function') {
        window.openSosModal();
        return {
          thinking: 'Detected an emergency/helpline request. Opening the offline-ready SOS & Helplines hub.',
          reply: 'Opened Emergency & Helplines—112, 108, 181, 1930, GPS coordinates, and your ICE contacts are ready.'
        };
      }
    }

    // 5. E-Paper & PDF Download
    if (/e-?paper|newspaper|broadsheet|download pdf|\bpdf\b/i.test(ql)) {
      switchTabSafe('epaper');
      if (/download|pdf/i.test(ql)) {
        setTimeout(() => {
          if (typeof window.downloadEpaperPdf === 'function') window.downloadEpaperPdf();
        }, 700);
        return {
          thinking: "Navigating to the E-Paper section and triggering today's multi-page broadsheet PDF generator.",
          reply: "I've switched to E-Paper and started building your downloadable PDF broadsheet. It will download automatically in a moment."
        };
      }
      return {
        thinking: 'Closing any active popups and switching to the T&C News E-Paper broadsheet.',
        reply: "Here is today's T&C News E-Paper."
      };
    }

    // 6. Direct Navigation to Headlines / Home / News Scopes / Other Tabs
    if (/\b(headlines|home|main page|front page|back to news)\b/i.test(ql) && /(take|go|open|show|switch|back|navigate|view)/i.test(ql)) {
      switchTabSafe('news');
      const items = extractTcItems('Headline').slice(0, 4);
      return {
        thinking: 'Closing any active dialogs and navigating back to the main Headlines feed.',
        reply: items.length
          ? `Switched back to Headlines. Top stories right now include "${items[0].title}"${items[1] ? ` and "${items[1].title}"` : ''}.`
          : 'Switched back to Headlines.',
        items
      };
    }

    if (/telangana news|local news|hyderabad news/i.test(ql) && typeof window.setNewsScope === 'function') {
      switchTabSafe('news');
      window.setNewsScope('local');
      return {
        thinking: 'Switching to Headlines and filtering the feed to Telangana & Hyderabad regional stories.',
        reply: "Showing Telangana & Hyderabad regional headlines now."
      };
    }
    if (/india news|national news/i.test(ql) && typeof window.setNewsScope === 'function') {
      switchTabSafe('news');
      window.setNewsScope('national');
      return {
        thinking: 'Switching to Headlines and filtering the feed to India national stories.',
        reply: "Showing India national headlines now."
      };
    }
    if (/world news|international news/i.test(ql) && typeof window.setNewsScope === 'function') {
      switchTabSafe('news');
      window.setNewsScope('world');
      return {
        thinking: 'Switching to Headlines and filtering the feed to World stories.',
        reply: "Showing World headlines now."
      };
    }

    if (/most wanted|wanted|criminal|dossier/i.test(ql)) {
      switchTabSafe('wanted');
      const items = extractTcItems('Wanted').slice(0, 4);
      return {
        thinking: 'Closing popups and opening the Most Wanted Alerts directory.',
        reply: items.length ? `Opened Most Wanted. Currently showing ${items.length} featured alerts below:` : 'Opened Most Wanted.',
        items
      };
    }
    if (/press release|pib|cbi|official release/i.test(ql)) {
      switchTabSafe('press');
      return { thinking: 'Navigating to Official Government Press Releases.', reply: 'Opened Official Press Releases.' };
    }
    if (/radar|flight map/i.test(ql)) {
      switchTabSafe('osint');
      return { thinking: 'Navigating to the Live Radar & Airspace view.', reply: 'Opened Live Radar.' };
    }
    if (/live tv|tv & media|watch tv|channels/i.test(ql)) {
      switchTabSafe('video');
      return { thinking: 'Navigating to Live TV & Media channels.', reply: 'Opened TV & Media.' };
    }
    if (/quick news|shorts/i.test(ql)) {
      switchTabSafe('shorts');
      return { thinking: 'Navigating to 60-word Quick News.', reply: 'Opened Quick News.' };
    }
    if (/\bresearch\b/i.test(ql) && /(open|go|show|take|switch)/i.test(ql)) {
      switchTabSafe('research');
      return { thinking: 'Navigating to the Research Hub.', reply: 'Opened Research.' };
    }
    if (/\bcorporate\b/i.test(ql) && /(open|go|show|take|switch)/i.test(ql)) {
      switchTabSafe('corporate');
      return { thinking: 'Navigating to the Corporate section.', reply: 'Opened Corporate.' };
    }

    // 7. Jobs
    if (/\b(job|jobs|vacancy|vacancies|hiring|career|salary|bpo|pharmacist|opening)\b/i.test(ql)) {
      switchTabSafe('jobs');
      const jobs = extractTcItems('Job');
      const qWords = ql.split(/\s+/).filter((w) => w.length > 2 && !/^(any|show|find|open|take|me|to|jobs|job|vacancies|opening|in|for|the|are|there)$/.test(w));
      const matched = qWords.length ? jobs.filter((j) => qWords.some((w) => `${j.title} ${j.summary}`.toLowerCase().includes(w))) : jobs;
      const list = (matched.length ? matched : jobs).slice(0, 5);
      if (list.length) STATE.lastItems = list;

      const summarySentences = list.slice(0, 3).map((j) => `${j.title}${j.summary ? ` (${j.summary})` : ''}`).join('; ');
      return {
        thinking: `Switched to Find Jobs and scanned ${jobs.length} active listing(s) while filtering out disclaimer text.`,
        reply: list.length
          ? `Here are ${list.length} active job openings right now: ${summarySentences}. Tap any listing below to jump straight to it:`
          : 'Switched to Find Jobs—check the listings on screen.',
        items: list
      };
    }

    // 8. Live Telemetry: Quakes, Forex, Weather/Sky, Cricket
    const tel = readLiveTelemetrySnapshot();
    if (/quake|earthquake|tremor/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openTickerModal === 'function') window.openTickerModal('quakes');
      return {
        thinking: 'Opening the live India & Global Earthquake telemetry popup.',
        reply: "I've opened the live Earthquake monitor (India all magnitudes & Global M4.5+)."
      };
    }
    if (/usd|inr|eur|dollar|forex|exchange rate|currency/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openTickerModal === 'function') window.openTickerModal('fx');
      const rateSentence = tel.usd
        ? `Right now, USD to INR is ${tel.usd}${tel.eur ? ` and EUR to INR is ${tel.eur}` : ''}. I've also opened the live currency converter for you.`
        : "I've opened the live currency converter for you.";
      return {
        thinking: 'Checking live sidebar exchange rates and opening the Currency Converter.',
        reply: rateSentence
      };
    }
    if (/weather|temperature|rain|sunrise|sunset|moon|aqi|iss|flight|sky/i.test(ql)) {
      closeAllSiteModals();
      if (/iss|flight/i.test(ql) && typeof window.openTickerModal === 'function') {
        window.openTickerModal('sky');
      } else {
        document.getElementById('apple-solar-pill')?.click();
      }
      return {
        thinking: 'Reading live Solar/Weather telemetry from the header and opening the Sky Hub.',
        reply: tel.solar
          ? `Live Weather & Sky status: ${tel.solar}. I've opened the full forecast and air-quality details.`
          : "I've opened the live Weather & Sky Hub."
      };
    }
    if (/cricket|score|match/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openTickerModal === 'function') window.openTickerModal('cricket');
      return { thinking: 'Opening the Live Cricket Match Center.', reply: 'Opened Live Cricket Match Center.' };
    }

    // 9. Theme, Refresh, Settings, Scroll
    if (/dark mode|light mode|theme|night mode/i.test(ql)) {
      if (typeof window.toggleAppleTheme === 'function') window.toggleAppleTheme();
      else document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      return {
        thinking: 'Toggling site appearance theme.',
        reply: `Switched to ${isDark ? 'Dark' : 'Light'} mode.`
      };
    }
    if (/refresh|reload|sync/i.test(ql)) {
      if (typeof window.manualHubRefresh === 'function') window.manualHubRefresh();
      return { thinking: 'Triggering a live feed refresh across active news desks.', reply: 'Refreshing live feeds now.' };
    }
    if (/settings|preferences|chime|notification/i.test(ql)) {
      closeAllSiteModals();
      if (typeof window.openNotificationPreferences === 'function') window.openNotificationPreferences();
      return { thinking: 'Opening Settings & Notification Preferences.', reply: 'Opened Settings.' };
    }
    if (/scroll down|page down/i.test(ql)) {
      window.scrollBy({ top: window.innerHeight * 0.75, behavior: 'smooth' });
      return { thinking: 'Scrolling down the current page.', reply: 'Scrolled down.' };
    }
    if (/scroll up|page up/i.test(ql)) {
      window.scrollBy({ top: -window.innerHeight * 0.75, behavior: 'smooth' });
      return { thinking: 'Scrolling up the current page.', reply: 'Scrolled up.' };
    }
    if (/^(top|go to top|scroll to top)$/i.test(ql)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return { thinking: 'Scrolling to the top of the page.', reply: 'Back at the top.' };
    }

    // 10. Conversational Grounded Summarizer / Topic Q&A
    const allItems = extractTcItems('all');

    if (STATE.localLlmReady && STATE.localGenerator && allItems.length) {
      try {
        const ctxText = allItems.slice(0, 6).map((a, i) => `${i + 1}. ${a.title}${a.summary ? ': ' + a.summary.slice(0, 90) : ''}`).join('\n');
        const out = await STATE.localGenerator(
          `Answer naturally and concisely using these live news items for: "${q}"\n${ctxText}\nAnswer:`,
          { max_new_tokens: 140, do_sample: false }
        );
        const ans = (out?.[0]?.generated_text || '').split('Answer:').pop().trim();
        if (ans) {
          return {
            thinking: `Synthesizing an answer from ${Math.min(allItems.length, 6)} live stories using the on-device WebGPU model.`,
            reply: ans,
            items: allItems.slice(0, 4)
          };
        }
      } catch {}
    }

    const stopWords = new Set([
      'take', 'me', 'to', 'go', 'open', 'show', 'switch', 'back', 'navigate', 'view',
      'top', 'news', 'headlines', 'summary', 'summarize', 'brief', 'today', 'todays',
      'read', 'aloud', 'tell', 'what', 'whats', 'is', 'are', 'about', 'latest', 'breaking',
      'please', 'find', 'search', 'the', 'and', 'for', 'with', 'from', 'any', 'in', 'on'
    ]);
    const keywords = ql.split(/\s+/).filter((w) => w.length > 2 && !stopWords.has(w));
    const hits = keywords.length
      ? allItems.filter((a) => keywords.some((w) => `${a.title} ${a.summary} ${a.kind}`.toLowerCase().includes(w)))
      : [];

    const list = (hits.length ? hits : allItems).slice(0, 4);
    STATE.lastItems = list;
    const wantsReadAloud = /\bread\b|\blisten\b|speak|aloud/i.test(ql);

    if (list.length === 0) {
      return {
        thinking: 'Checked visible stories on the page, but feeds appear empty or still syncing.',
        reply: "I couldn't find stories matching that on the current screen yet. Try switching to Headlines or tapping Refresh."
      };
    }

    const leadLine = hits.length
      ? `Here's what I found in today's coverage${keywords.length ? ` on "${keywords.join(' ')}"` : ''}:`
      : `Here's a quick briefing of the top stories right now:`;

    const prose = list.map((a) => {
      const snippet = a.summary ? ` — ${a.summary.slice(0, 115)}${a.summary.length > 115 ? '...' : ''}` : '';
      return `• ${a.title}${snippet}`;
    }).join('\n');

    if (wantsReadAloud) {
      speakNow(list.map((a, i) => `Story ${i + 1}: ${a.title}. ${a.summary || ''}`).join('. '));
    }

    return {
      thinking: hits.length
        ? `Searched ${allItems.length} live stories & bulletins and found ${hits.length} match(es) related to "${keywords.join(' ')}". Summarizing top results.`
        : `Reviewed ${allItems.length} live items across Headlines, World Highlights, Bulletins & Jobs to prepare a concise briefing.`,
      reply: `${leadLine}\n\n${prose}`,
      items: list,
      spokeAlready: wantsReadAloud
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

  function setupDragAndResize(panel, head, resizeHandle) {
    let mode = null; // 'move' | 'resize'
    let sx = 0, sy = 0, origLeft = 0, origTop = 0, origW = 0, origH = 0;

    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const rect = panel.getBoundingClientRect();
      mode = 'move';
      sx = e.clientX;
      sy = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      panel.classList.add('tc-bai-custom-pos');
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.left = `${origLeft}px`;
      panel.style.top = `${origTop}px`;
      head.setPointerCapture(e.pointerId);
    });

    resizeHandle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const rect = panel.getBoundingClientRect();
      mode = 'resize';
      sx = e.clientX;
      sy = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      origW = rect.width;
      origH = rect.height;
      panel.classList.add('tc-bai-custom-pos');
      panel.classList.remove('tc-bai-expanded');
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.left = `${origLeft}px`;
      panel.style.top = `${origTop}px`;
      resizeHandle.setPointerCapture(e.pointerId);
    });

    const onMove = (e) => {
      if (!mode) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (mode === 'move') {
        const rect = panel.getBoundingClientRect();
        const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
        const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
        panel.style.left = `${Math.max(8, Math.min(maxLeft, origLeft + dx))}px`;
        panel.style.top = `${Math.max(8, Math.min(maxTop, origTop + dy))}px`;
      } else if (mode === 'resize') {
        const newW = Math.max(280, Math.min(window.innerWidth - origLeft - 8, origW + dx));
        const newH = Math.max(320, Math.min(window.innerHeight - origTop - 8, origH + dy));
        panel.style.width = `${newW}px`;
        panel.style.height = `${newH}px`;
      }
    };

    const onUp = () => { mode = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function init() {
    injectStyles();
    const root = document.createElement('div');
    root.id = 'tc-bai-root';
    root.innerHTML = `
      <button id="tc-bai-fab" type="button" title="Ask T&C AI">
        ${SVG.sparkle}
        <span>Ask AI</span>
      </button>
      <div id="tc-bai-panel" role="dialog" aria-label="T&C AI">
        <div id="tc-bai-head" title="Drag to move">
          <div class="tc-bai-brand">
            <span class="tc-bai-spark-grad">${SVG.sparkle}</span>
            <span>T&amp;C AI</span>
            <span id="tc-bai-mode-pill" class="hidden" style="font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:9999px;background:rgba(37,99,235,0.14);color:#2563eb;"></span>
          </div>
          <div class="tc-bai-head-actions">
            <button id="tc-bai-llm" class="tc-bai-icon-btn" type="button" title="Optional: Enable On-Device WebGPU AI">${SVG.cpu}</button>
            <button id="tc-bai-tts" class="tc-bai-icon-btn" type="button" title="Toggle voice replies">${SVG.volOff}</button>
            <button id="tc-bai-expand" class="tc-bai-icon-btn" type="button" title="Expand / Compact">${SVG.expand}</button>
            <button id="tc-bai-close" class="tc-bai-icon-btn" type="button" title="Close">${SVG.close}</button>
          </div>
        </div>
        <div id="tc-bai-msgs"></div>
        <div id="tc-bai-chips">
          <button type="button" class="tc-bai-chip" data-q="Summarize today's headlines">Summarize news</button>
          <button type="button" class="tc-bai-chip" data-q="Take me to headlines">Headlines</button>
          <button type="button" class="tc-bai-chip" data-q="Download E-Paper PDF">E-Paper PDF</button>
          <button type="button" class="tc-bai-chip" data-q="Find jobs">Jobs</button>
          <button type="button" class="tc-bai-chip" data-q="Open SOS">SOS</button>
          <button type="button" class="tc-bai-chip" data-q="USD rate">USD Rate</button>
        </div>
        <div id="tc-bai-footer">
          <form id="tc-bai-form">
            <input id="tc-bai-input" type="text" placeholder="Ask T&C AI..." autocomplete="off" />
            <button id="tc-bai-mic" type="button" title="Voice input">${SVG.mic}</button>
            <button id="tc-bai-send" type="submit" title="Send">${SVG.send}</button>
          </form>
        </div>
        <div id="tc-bai-resize-handle" title="Drag to resize">${SVG.grip}</div>
      </div>
    `;
    document.body.appendChild(root);

    const fab = root.querySelector('#tc-bai-fab');
    const panel = root.querySelector('#tc-bai-panel');
    const head = root.querySelector('#tc-bai-head');
    const resizeHandle = root.querySelector('#tc-bai-resize-handle');
    const msgs = root.querySelector('#tc-bai-msgs');
    const input = root.querySelector('#tc-bai-input');
    const micBtn = root.querySelector('#tc-bai-mic');
    const ttsBtn = root.querySelector('#tc-bai-tts');
    const llmBtn = root.querySelector('#tc-bai-llm');
    const expandBtn = root.querySelector('#tc-bai-expand');
    const modePill = root.querySelector('#tc-bai-mode-pill');

    setupDragAndResize(panel, head, resizeHandle);

    function addUserMsg(text) {
      const row = document.createElement('div');
      row.className = 'tc-bai-row user';
      const pill = document.createElement('div');
      pill.className = 'tc-bai-user-pill';
      pill.textContent = text;
      row.appendChild(pill);
      msgs.appendChild(row);
      msgs.scrollTop = msgs.scrollHeight;
    }

    function addThinkingPlaceholder() {
      const row = document.createElement('div');
      row.className = 'tc-bai-row agent';
      row.innerHTML = `<div class="tc-bai-thinking-shimmer">${SVG.sparkle}<span>Thinking...</span></div>`;
      msgs.appendChild(row);
      msgs.scrollTop = msgs.scrollHeight;
      return row;
    }

    function renderAgentMsgInto(row, { thinking, reply, items, spokeAlready }) {
      row.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.className = 'tc-bai-agent-wrap';

      if (thinking) {
        const d = document.createElement('details');
        d.className = 'tc-bai-thought';
        d.innerHTML = `<summary><span style="display:inline-flex;align-items:center;gap:5px;color:#2563eb;">${SVG.sparkle}</span><span>Show thinking</span><span class="tc-chev" style="display:inline-flex;">${SVG.chev.replace('<svg', '<svg class="tc-chev"')}</span></summary><div class="tc-bai-thought-body"></div>`;
        d.querySelector('.tc-bai-thought-body').textContent = thinking;
        wrap.appendChild(d);
      }

      const ans = document.createElement('div');
      ans.className = 'tc-bai-answer';
      ans.textContent = reply;
      wrap.appendChild(ans);

      if (Array.isArray(items) && items.length) {
        const cards = document.createElement('div');
        cards.className = 'tc-bai-cards';
        items.forEach((it, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tc-bai-card-link';
          const lbl = document.createElement('span');
          lbl.textContent = it.title.length > 74 ? it.title.slice(0, 74) + '...' : it.title;
          const tag = document.createElement('span');
          tag.className = 'tc-bai-card-kind';
          tag.textContent = it.kind;
          btn.appendChild(lbl);
          btn.appendChild(tag);
          btn.addEventListener('click', () => openItemAtIndex(idx + 1));
          cards.appendChild(btn);
        });
        wrap.appendChild(cards);
      }

      row.appendChild(wrap);
      msgs.scrollTop = msgs.scrollHeight;

      if (STATE.speakReplies && !spokeAlready) {
        speakNow(reply);
      }
    }

    // Initial welcome bubble
    const welcomeRow = document.createElement('div');
    welcomeRow.className = 'tc-bai-row agent';
    msgs.appendChild(welcomeRow);
    renderAgentMsgInto(welcomeRow, {
      thinking: '',
      reply: "Hi! Ask me to summarize today's news, switch sections (like Headlines, E-Paper, Jobs, or Most Wanted), check weather or USD rates, or open SOS.",
      spokeAlready: true
    });

    function togglePanel(force) {
      STATE.open = typeof force === 'boolean' ? force : !STATE.open;
      panel.classList.toggle('open', STATE.open);
      syncFabAvoidance();
      if (STATE.open) setTimeout(() => input.focus(), 60);
    }

    fab.addEventListener('click', () => togglePanel());
    root.querySelector('#tc-bai-close').addEventListener('click', () => togglePanel(false));
    llmBtn.addEventListener('click', () => tryEnableLocalLlm(modePill, llmBtn));

    expandBtn.addEventListener('click', () => {
      STATE.expanded = !STATE.expanded;
      panel.classList.remove('tc-bai-custom-pos');
      panel.style.left = '';
      panel.style.top = '';
      panel.style.right = '';
      panel.style.bottom = '';
      panel.style.width = '';
      panel.style.height = '';
      panel.classList.toggle('tc-bai-expanded', STATE.expanded);
      expandBtn.classList.toggle('active', STATE.expanded);
    });

    ttsBtn.addEventListener('click', () => {
      STATE.speakReplies = !STATE.speakReplies;
      ttsBtn.classList.toggle('active', STATE.speakReplies);
      ttsBtn.innerHTML = STATE.speakReplies ? SVG.volOn : SVG.volOff;
      if (!STATE.speakReplies) stopSpeaking();
    });

    async function handlePrompt(text) {
      const clean = (text || '').trim();
      if (!clean || STATE.busy) return;
      STATE.busy = true;
      addUserMsg(clean);
      const thinkingRow = addThinkingPlaceholder();

      const [res] = await Promise.all([
        runTcAgent(clean),
        new Promise((r) => setTimeout(r, 260))
      ]);
      renderAgentMsgInto(thinkingRow, res);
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
