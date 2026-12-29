/* browser-ai.js — Zero-Key Non-Blocking Gemini-style Voice Agent for T&C News Hub
 * No accounts, no API keys, no /api/agent backend required.
 * Includes:
 *  - Non-blocking overlay (page stays scrollable/tappable)
 *  - Collapsible "Thought process" accordion
 *  - Voice input (Web Speech API) + optional voice output (TTS)
 *  - Guarded UI actions + numbered follow-ups ("1", "open 2")
 *  - Optional opt-in local WebGPU LLM toggle (off by default to protect mobile speed)
 */
(function () {
  if (window.__TC_BAI_NOKEY_V1__) return;
  window.__TC_BAI_NOKEY_V1__ = true;

  const STATE = {
    open: false,
    listening: false,
    speakReplies: false,
    busy: false,
    localLlmReady: false,
    localGenerator: null,
    lastItems: [],
    history: [],
    lang: (navigator.language || 'en-IN').toLowerCase().startsWith('te') ? 'te-IN' : 'en-IN'
  };

  function injectStyles() {
    if (document.getElementById('tc-bai-style')) return;
    const style = document.createElement('style');
    style.id = 'tc-bai-style';
    style.textContent = `
      #tc-bai-root {
        position: fixed; inset: 0; z-index: 9999;
        pointer-events: none;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      #tc-bai-fab {
        position: fixed; right: 16px; bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        pointer-events: auto;
        display: inline-flex; align-items: center; gap: 8px;
        padding: 11px 16px; border-radius: 9999px; border: 1px solid rgba(255,255,255,0.22);
        background: linear-gradient(135deg, #1a73e8, #7c3aed);
        color: #fff; font-size: 13px; font-weight: 700; cursor: pointer;
        box-shadow: 0 8px 24px rgba(26, 115, 232, 0.42);
      }
      #tc-bai-fab.listening { animation: tcBaiPulse 1.1s infinite; }
      @keyframes tcBaiPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
        50% { box-shadow: 0 0 0 12px rgba(239, 68, 68, 0); }
      }
      #tc-bai-panel {
        position: fixed; right: 12px; bottom: calc(74px + env(safe-area-inset-bottom, 0px));
        width: calc(100vw - 24px); max-width: 400px; height: 58vh; max-height: 550px;
        pointer-events: auto; display: none; flex-direction: column; overflow: hidden;
        background: rgba(255, 255, 255, 0.96); color: #1f1f1f;
        border: 1px solid rgba(0, 0, 0, 0.1); border-radius: 22px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.22);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      }
      @media (min-width: 640px) {
        #tc-bai-panel { right: 20px; bottom: 80px; width: 390px; height: 560px; }
      }
      html.dark #tc-bai-panel {
        background: rgba(24, 24, 27, 0.95); color: #f4f4f5;
        border-color: rgba(255, 255, 255, 0.12);
      }
      #tc-bai-panel.open { display: flex; }
      #tc-bai-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 14px; border-bottom: 1px solid rgba(128,128,128,.16);
      }
      .tc-bai-title {
        font-size: 14px; font-weight: 700;
        background: linear-gradient(90deg, #1a73e8, #9333ea);
        -webkit-background-clip: text; background-clip: text; color: transparent;
      }
      .tc-bai-icon-btn {
        background: transparent; border: none; color: inherit; cursor: pointer;
        width: 30px; height: 30px; border-radius: 9999px; font-size: 14px;
      }
      .tc-bai-icon-btn.active { background: rgba(26,115,232,.16); color: #1a73e8; }
      #tc-bai-subbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 6px 12px; font-size: 11px; border-bottom: 1px solid rgba(128,128,128,.12);
        color: #5f6368;
      }
      html.dark #tc-bai-subbar { color: #a1a1aa; }
      #tc-bai-local-llm-btn {
        border: 1px solid rgba(128,128,128,.3); background: transparent; color: inherit;
        border-radius: 9999px; padding: 3px 9px; font-size: 11px; font-weight: 600; cursor: pointer;
      }
      #tc-bai-msgs {
        flex: 1; overflow-y: auto; padding: 12px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .tc-bai-row { display: flex; flex-direction: column; gap: 4px; }
      .tc-bai-row.user { align-items: flex-end; }
      .tc-bai-row.agent { align-items: flex-start; }
      .tc-bai-thought {
        width: 100%; max-width: 94%;
        border: 1px solid rgba(128,128,128,.22); border-radius: 14px; overflow: hidden;
        background: rgba(128,128,128,.06); font-size: 12px;
      }
      .tc-bai-thought summary {
        list-style: none; cursor: pointer; padding: 7px 11px;
        display: flex; align-items: center; justify-content: space-between;
        font-weight: 600; color: #5f6368; user-select: none;
      }
      html.dark .tc-bai-thought summary { color: #a1a1aa; }
      .tc-bai-thought-body {
        padding: 0 11px 9px 11px; line-height: 1.45; color: #5f6368;
        white-space: pre-wrap; border-top: 1px solid rgba(128,128,128,.12);
      }
      html.dark .tc-bai-thought-body { color: #a1a1aa; }
      .tc-bai-bubble {
        max-width: 92%; padding: 9px 12px; border-radius: 16px;
        font-size: 13px; line-height: 1.48; white-space: pre-wrap;
      }
      .tc-bai-row.user .tc-bai-bubble { background: #1a73e8; color: #fff; }
      .tc-bai-row.agent .tc-bai-bubble { background: #f1f3f4; color: #1f1f1f; }
      html.dark .tc-bai-row.agent .tc-bai-bubble { background: #27272a; color: #f4f4f5; }
      .tc-bai-badge {
        display: inline-block; margin-top: 4px; margin-right: 4px;
        padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 600;
        background: rgba(26,115,232,.12); color: #1a73e8;
      }
      #tc-bai-chips {
        display: flex; gap: 6px; padding: 6px 12px; overflow-x: auto;
        border-top: 1px solid rgba(128,128,128,.12);
      }
      .tc-bai-chip {
        white-space: nowrap; font-size: 11px; font-weight: 600;
        padding: 5px 10px; border-radius: 9999px;
        border: 1px solid rgba(128,128,128,.25); background: transparent; color: inherit; cursor: pointer;
      }
      #tc-bai-form {
        display: flex; align-items: center; gap: 6px;
        padding: 9px 10px; border-top: 1px solid rgba(128,128,128,.16);
      }
      #tc-bai-input {
        flex: 1; padding: 9px 12px; border-radius: 9999px;
        border: 1px solid rgba(128,128,128,.28);
        font-size: 13px; background: transparent; color: inherit; outline: none;
      }
      #tc-bai-mic, #tc-bai-send {
        width: 34px; height: 34px; border-radius: 9999px; border: none;
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      }
      #tc-bai-mic { background: rgba(128,128,128,.14); color: inherit; }
      #tc-bai-mic.listening { background: #ef4444; color: #fff; }
      #tc-bai-send { background: #1a73e8; color: #fff; font-weight: 700; }
    `;
    document.head.appendChild(style);
  }

  function extractArticles(limit) {
    const selectors = 'article a, main article h2, main article h3, [data-article] h2, [data-article] h3, main h2, main h3';
    const nodes = document.querySelectorAll(selectors);
    const ignoreWords = /^(settings|select all|menu|home|login|sign in|close|cancel|lite on|lite off|dark mode|search)$/i;
    const seen = new Set();
    const items = [];

    nodes.forEach((el) => {
      if (el.closest('#tc-bai-root, header, nav, footer, aside, [role="dialog"]')) return;
      const title = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (title.length < 18 || title.length > 200 || ignoreWords.test(title)) return;
      const key = title.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const link = el.closest('a') || el.querySelector('a');
      items.push({ title, url: link ? link.href : null, el });
    });

    const sliced = items.slice(0, limit || 15);
    if (sliced.length) STATE.lastItems = sliced;
    return sliced;
  }

  function executeActions(actions) {
    const executed = [];
    for (const act of (Array.isArray(actions) ? actions : [])) {
      if (!act || typeof act.type !== 'string') continue;
      if (act.type === 'scroll_down') {
        window.scrollBy({ top: window.innerHeight * 0.75, behavior: 'smooth' });
        executed.push('scroll_down');
      } else if (act.type === 'scroll_up') {
        window.scrollBy({ top: -window.innerHeight * 0.75, behavior: 'smooth' });
        executed.push('scroll_up');
      } else if (act.type === 'scroll_top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        executed.push('scroll_top');
      } else if (act.type === 'scroll_bottom') {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        executed.push('scroll_bottom');
      } else if (act.type === 'toggle_dark_mode') {
        document.documentElement.classList.toggle('dark');
        executed.push('toggle_dark_mode');
      } else if (act.type === 'open_article') {
        const idx = Number(act.index || 1) - 1;
        const item = STATE.lastItems[idx];
        if (item) {
          item.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          item.el.style.outline = '2px solid #1a73e8';
          setTimeout(() => { item.el.style.outline = ''; }, 2200);
          if (item.url) window.open(item.url, '_blank', 'noopener');
          executed.push(`open_article(#${idx + 1})`);
        }
      }
    }
    return executed;
  }

  async function tryEnableLocalLlm(statusEl, btnEl) {
    if (STATE.localLlmReady) return;
    if (!navigator.gpu) {
      statusEl.textContent = 'Mode: Local Agent (WebGPU not supported on this device)';
      return;
    }
    btnEl.disabled = true;
    statusEl.textContent = 'Loading local WebGPU model...';
    try {
      const mod = await import('https://esm.sh/@huggingface/transformers@3');
      const pipeline = mod.pipeline;
      STATE.localGenerator = await pipeline('text-generation', 'HuggingFaceTB/SmolLM2-360M-Instruct', {
        device: 'webgpu',
        dtype: 'q4'
      });
      STATE.localLlmReady = true;
      statusEl.textContent = 'Mode: On-device WebGPU LLM (no API key)';
      btnEl.textContent = 'Local LLM Ready';
    } catch (_) {
      btnEl.disabled = false;
      statusEl.textContent = 'Mode: Local Agent (WebGPU load failed; using fast fallback)';
    }
  }

  async function runNoKeyAgent(userText) {
    const q = userText.trim();
    const ql = q.toLowerCase();
    const thoughts = [`1. Zero-key mode: parsed "${q}".`];
    const articles = extractArticles(15);

    // 1. Follow-up selection ("1", "open 2", "show 3")
    const numMatch = ql.match(/^(?:open|show|read|#)?\s*(\d{1,2})$/);
    if (numMatch) {
      const idx = parseInt(numMatch[1], 10);
      const actions = executeActions([{ type: 'open_article', index: idx }]);
      thoughts.push(`2. Resolved follow-up reference to item #${idx}.`);
      return {
        thinking: thoughts.join('\n'),
        reply: actions.length ? `Opened/highlighted article #${idx}.` : `Article #${idx} is not in the current list.`,
        actions
      };
    }

    // 2. Direct site/PWA voice & UI commands
    if (/dark mode|light mode|theme/i.test(ql)) {
      const actions = executeActions([{ type: 'toggle_dark_mode' }]);
      thoughts.push('2. Executed toggle_dark_mode().');
      return { thinking: thoughts.join('\n'), reply: 'Toggled dark/light theme.', actions };
    }
    if (/scroll down/i.test(ql)) {
      const actions = executeActions([{ type: 'scroll_down' }]);
      thoughts.push('2. Executed scroll_down().');
      return { thinking: thoughts.join('\n'), reply: 'Scrolled down.', actions };
    }
    if (/scroll up/i.test(ql)) {
      const actions = executeActions([{ type: 'scroll_up' }]);
      thoughts.push('2. Executed scroll_up().');
      return { thinking: thoughts.join('\n'), reply: 'Scrolled up.', actions };
    }
    if (/go to top|top/i.test(ql) && ql.length < 18) {
      const actions = executeActions([{ type: 'scroll_top' }]);
      thoughts.push('2. Executed scroll_top().');
      return { thinking: thoughts.join('\n'), reply: 'Scrolled to top.', actions };
    }

    // 3. Optional opt-in local WebGPU LLM synthesis
    if (STATE.localLlmReady && STATE.localGenerator && articles.length) {
      thoughts.push(`2. Grounding ${Math.min(articles.length, 6)} articles in local WebGPU model.`);
      try {
        const contextText = articles.slice(0, 6).map((a, i) => `${i + 1}. ${a.title}`).join('\n');
        const out = await STATE.localGenerator(
          `Summarize relevant news for: "${q}"\nHeadlines:\n${contextText}\nAnswer:`,
          { max_new_tokens: 120, do_sample: false }
        );
        const generated = out?.[0]?.generated_text || '';
        const answer = generated.split('Answer:').pop().trim() || 'Done.';
        return { thinking: thoughts.join('\n'), reply: answer, actions: ['webgpu_local_llm'] };
      } catch (_) {
        thoughts.push('3. Local LLM failed; falling back to DOM extraction.');
      }
    }

    // 4. Deterministic grounded DOM search/summary
    thoughts.push(`2. Extracted ${articles.length} clean articles (excluding nav/settings chrome).`);
    const words = ql.split(/\s+/).filter((w) => w.length > 2 && !/^(top|news|headlines|summary|summarize|show|open)$/.test(w));
    const hits = words.length
      ? articles.filter((a) => words.some((w) => a.title.toLowerCase().includes(w)))
      : [];
    const list = (hits.length ? hits : articles).slice(0, 5);
    STATE.lastItems = list;

    thoughts.push(hits.length ? `3. Matched ${hits.length} headline(s) for [${words.join(', ')}].` : '3. Returned top grounded headlines.');
    const reply = list.length
      ? (hits.length ? `Matching headlines (${hits.length}):\n` : 'Top headlines on this page:\n') +
        list.map((a, i) => `${i + 1}. ${a.title}`).join('\n') +
        '\n\nSay or type "1" or "open 1" to jump to it.'
      : 'No clean articles found on this page yet.';

    return { thinking: thoughts.join('\n'), reply, actions: [hits.length ? 'search_dom' : 'summary_dom'] };
  }

  function speak(text) {
    if (!STATE.speakReplies || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = STATE.lang;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function init() {
    injectStyles();
    const root = document.createElement('div');
    root.id = 'tc-bai-root';
    root.innerHTML = `
      <button id="tc-bai-fab" type="button">✦ Ask AI</button>
      <div id="tc-bai-panel" role="dialog" aria-label="T&C News AI Agent">
        <div id="tc-bai-head">
          <div class="tc-bai-title">✦ Gemini-style Agent • Zero-Key</div>
          <div>
            <button id="tc-bai-tts" class="tc-bai-icon-btn" type="button" title="Voice replies">🔊</button>
            <button id="tc-bai-close" class="tc-bai-icon-btn" type="button" title="Minimize">✕</button>
          </div>
        </div>
        <div id="tc-bai-subbar">
          <span id="tc-bai-mode-status">Mode: Local Agent (no key)</span>
          <button id="tc-bai-local-llm-btn" type="button">Enable Local LLM</button>
        </div>
        <div id="tc-bai-msgs"></div>
        <div id="tc-bai-chips">
          <button type="button" class="tc-bai-chip" data-q="Summarize top headlines">Summarize</button>
          <button type="button" class="tc-bai-chip" data-q="Open 1">Open #1</button>
          <button type="button" class="tc-bai-chip" data-q="Scroll down">Scroll Down</button>
          <button type="button" class="tc-bai-chip" data-q="Toggle dark mode">Dark Mode</button>
        </div>
        <form id="tc-bai-form">
          <input id="tc-bai-input" type="text" placeholder="Ask or use voice..." autocomplete="off" />
          <button id="tc-bai-mic" type="button" title="Voice">🎤</button>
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

    function addAgentMsg({ thinking, reply, actions }) {
      const row = document.createElement('div');
      row.className = 'tc-bai-row agent';
      if (thinking) {
        const d = document.createElement('details');
        d.className = 'tc-bai-thought';
        d.open = true;
        d.innerHTML = `<summary><span>✦ Thought process</span><span>▾</span></summary><div class="tc-bai-thought-body"></div>`;
        d.querySelector('.tc-bai-thought-body').textContent = thinking;
        row.appendChild(d);
      }
      const b = document.createElement('div');
      b.className = 'tc-bai-bubble';
      b.textContent = reply;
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
      speak(reply);
    }

    addAgentMsg({
      thinking: '1. Mounted non-blocking overlay with no API keys.\n2. Registered voice + DOM actions.',
      reply: 'Ready with zero API keys. Ask for headlines, say "open 1", or tap "Enable Local LLM" on WebGPU devices.',
      actions: []
    });

    function togglePanel(force) {
      STATE.open = typeof force === 'boolean' ? force : !STATE.open;
      panel.classList.toggle('open', STATE.open);
      if (STATE.open) setTimeout(() => input.focus(), 60);
    }

    fab.addEventListener('click', () => togglePanel());
    root.querySelector('#tc-bai-close').addEventListener('click', () => togglePanel(false));
    localBtn.addEventListener('click', () => tryEnableLocalLlm(statusEl, localBtn));
    ttsBtn.addEventListener('click', () => {
      STATE.speakReplies = !STATE.speakReplies;
      ttsBtn.classList.toggle('active', STATE.speakReplies);
    });

    async function handlePrompt(text) {
      const clean = (text || '').trim();
      if (!clean || STATE.busy) return;
      STATE.busy = true;
      STATE.history.push({ role: 'user', content: clean });
      addUserMsg(clean);
      const res = await runNoKeyAgent(clean);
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
      rec.lang = STATE.lang;
      rec.onstart = () => { STATE.listening = true; micBtn.classList.add('listening'); fab.classList.add('listening'); };
      rec.onend = () => { STATE.listening = false; micBtn.classList.remove('listening'); fab.classList.remove('listening'); };
      rec.onresult = (e) => {
        const t = e.results[0][0].transcript;
        if (!STATE.open) togglePanel(true);
        handlePrompt(t);
      };
      micBtn.addEventListener('click', () => {
        if (STATE.listening) rec.stop();
        else try { rec.start(); } catch (_) {}
      });
    } else {
      micBtn.style.display = 'none';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
