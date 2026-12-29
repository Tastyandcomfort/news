/* browser-ai.js — Dual-Mount BrowserAI (Header Button + FAB) for T&C News Hub
 * Attaches reliably without any manual HTML edits inside <header>.
 * Usage: include <script src="./browser-ai.js" defer></script> once before </body>.
 */
(function () {
  if (window.__TC_BAI_INSTALLED__) return;
  window.__TC_BAI_INSTALLED__ = true;

  function ensureStyles() {
    if (document.getElementById('tc-browser-ai-style')) return;
    const style = document.createElement('style');
    style.id = 'tc-browser-ai-style';
    style.textContent = `
      .tc-bai-trigger {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        border: none; cursor: pointer; font-family: Inter, system-ui, sans-serif; font-weight: 700; color: #fff;
        background: linear-gradient(135deg, #0071e3, #4f46e5);
        box-shadow: 0 2px 10px rgba(0, 113, 227, 0.35);
        transition: transform .15s ease, opacity .15s ease;
        white-space: nowrap; flex-shrink: 0;
      }
      .tc-bai-trigger:hover {
        opacity: .92; transform: translateY(-1px);
      }
      .tc-bai-trigger:active {
        transform: scale(.97);
      }
      #tc-bai-head-btn {
        padding: 5px 11px; border-radius: 9999px; font-size: 11px; margin-left: 6px;
      }
      #tc-bai-fab {
        position: fixed; right: 16px; bottom: calc(78px + env(safe-area-inset-bottom, 0px)); z-index: 9998; padding: 11px 15px;
        border-radius: 9999px; font-size: 12px; box-shadow: 0 6px 20px rgba(0, 113, 227, 0.45);
      }
      #tc-bai-overlay {
        position: fixed; inset: 0; z-index: 10000;
        background: rgba(10, 12, 18, 0.55);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        display: none; align-items: flex-end; justify-content: center;
      }
      #tc-bai-overlay.open {
        display: flex;
      }
      @media (min-width: 640px) {
        #tc-bai-overlay {
          align-items: center; padding: 16px;
        }
      }
      #tc-bai-panel {
        width: 100%; max-width: 480px; height: 82vh; max-height: 680px;
        background: #ffffff; color: #111827;
        border-radius: 18px 18px 0 0; display: flex; flex-direction: column; overflow: hidden;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35); font-family: Inter, system-ui, sans-serif;
      }
      @media (min-width: 640px) {
        #tc-bai-panel {
          border-radius: 18px;
        }
      }
      html.dark #tc-bai-panel {
        background: #18181b; color: #f4f4f5;
      }
      #tc-bai-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 16px; border-bottom: 1px solid rgba(128,128,128, .2);
        background: linear-gradient(135deg, #0071e3, #4f46e5);
        color: #fff;
      }
      #tc-bai-msgs {
        flex: 1; overflow-y: auto; padding: 14px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .tc-bai-msg {
        max-width: 88%; padding: 9px 12px; border-radius: 14px; font-size: 13px; line-height: 1.45; white-space: pre-wrap;
      }
      .tc-bai-bot {
        align-self: flex-start; background: #f3f4f6; color: #111827;
      }
      html.dark .tc-bai-bot {
        align-self: flex-start; background: #27272a; color: #f4f4f5;
      }
      .tc-bai-usr {
        align-self: flex-end; background: #0071e3; color: #fff;
      }
      #tc-bai-chips {
        display: flex; gap: 6px; padding: 8px 12px; overflow-x: auto; border-top: 1px solid rgba(128,128,128, .15);
      }
      .tc-bai-chip {
        white-space: nowrap; font-size: 11px; font-weight: 600; padding: 5px 10px; border-radius: 9999px;
        border: 1px solid rgba(0,113,227,.35); background: rgba(0,113,227,.08); color: #0071e3; cursor: pointer;
      }
      #tc-bai-form {
        display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid rgba(128,128,128, .2);
      }
      #tc-bai-input {
        flex: 1; padding: 9px 12px; border-radius: 12px; border: 1px solid rgba(128,128,128, .3);
        font-size: 13px; background: transparent; color: inherit; outline: none;
      }
      #tc-bai-send {
        padding: 0 14px; border-radius: 12px; border: none; background: #0071e3; color: #fff; font-weight: 700;
        font-size: 13px; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function collectHeadlines(limit) {
    const nodes = document.querySelectorAll('h1, h2, h3, h4, .headline, [class*="title"]');
    const seen = new Set();
    const list = [];
    nodes.forEach((el) => {
      if (el.closest('#tc-bai-overlay')) return;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 18 || t.length > 180) return;
      const k = t.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      list.push(t);
    });
    return list.slice(0, limit || 12);
  }

  function answerQuery(q) {
    const query = (q || '').trim().toLowerCase();
    const headlines = collectHeadlines(20);
    if (!headlines.length) return 'ప్రస్తుతం పేజీలో వార్తల శీర్షికలు కనిపించలేదు. పేజీ లోడ్ అయ్యాక మళ్ళీ ప్రయత్నించండి.';
    if (/summary|brief|top|today|సారాంశం|ముఖ్యాంశాలు/.test(query)) {
      return 'ఇవాల్టి ముఖ్య వార్తలు (ఈ పేజీ నుండి):\n' + headlines.slice(0, 5).map((h, i) => (i + 1) + '. ' + h).join('\n');
    }
    const words = query.split(/\s+/).filter((w) => w.length > 2);
    const hits = headlines.filter((h) => words.some((w) => h.toLowerCase().includes(w)));
    if (hits.length) {
      return 'మీ ప్రశ్నకు సరిపోయే వార్తలు (' + hits.length + '):\n' + hits.slice(0, 5).map((h, i) => (i + 1) + '. ' + h).join('\n');
    }
    return 'ప్రస్తుత పేజీలో "' + q + '" కి సంబంధించి ప్రత్యేక శీర్షిక దొరకలేదు. అయితే టాప్ 3 వార్తలు ఇవి:\n' + headlines.slice(0, 3).map((h, i) => (i + 1) + '. ' + h).join('\n');
  }

  function init() {
    ensureStyles();

    function createTrigger(id, text, isFab) {
      const btn = document.createElement('button');
      btn.id = id;
      btn.type = 'button';
      btn.className = 'tc-bai-trigger' + (isFab ? ' tc-bai-fab' : '');
      btn.innerHTML = text;
      btn.setAttribute('aria-label', 'Open BrowserAI Assistant');
      return btn;
    }

    const header = document.querySelector('header');
    if (header) {
      const slot = header.querySelector('.flex.items-center:last-child') || header;
      slot.appendChild(createTrigger('tc-bai-head-btn', '✦ AI', false));
    }
    document.body.appendChild(createTrigger('tc-bai-fab', '✦ AI', true));

    const overlay = document.createElement('div');
    overlay.id = 'tc-bai-overlay';
    overlay.innerHTML = `
      <div id="tc-bai-panel" role="dialog" aria-modal="true" aria-label="BrowserAI">
        <div id="tc-bai-head">
          <div style="font-weight:800;font-size:14px;">✦ BrowserAI • T&C News</div>
          <button id="tc-bai-close" type="button" style="background:none;border:none;color:#fff;font-size:20px;cursor:pointer;">&times;</button>
        </div>
        <div id="tc-bai-msgs"></div>
        <div id="tc-bai-chips">
          <button type="button" class="tc-bai-chip" data-q="Top headlines summary">ముఖ్యాంశాలు</button>
          <button type="button" class="tc-bai-chip" data-q="Telangana">Telangana</button>
          <button type="button" class="tc-bai-chip" data-q="India">India</button>
          <button type="button" class="tc-bai-chip" data-q="World">World</button>
        </div>
        <form id="tc-bai-form">
          <input id="tc-bai-input" type="text" placeholder="వార్తల గురించి అడగండి..." autocomplete="off" />
          <button id="tc-bai-send" type="submit">పంపండి</button>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);

    const msgs = overlay.querySelector('#tc-bai-msgs');
    const input = overlay.querySelector('#tc-bai-input');

    const addMsg = (text, who) => {
      const d = document.createElement('div');
      d.className = 'tc-bai-msg ' + (who === 'usr' ? 'tc-bai-usr' : 'tc-bai-bot');
      d.textContent = text;
      msgs.appendChild(d);
      msgs.scrollTop = msgs.scrollHeight;
    };

    addMsg('నమస్కారం! నేను BrowserAI. API కీ లేకుండానే ఈ పేజీలోని వార్తలను సారాంశం చేసి, వెతికి చూపిస్తాను.', 'bot');

    const open = () => {
      overlay.classList.add('open');
      setTimeout(() => input.focus(), 80);
    };
    const close = () => overlay.classList.remove('open');

    document.getElementById('tc-bai-head-btn')?.addEventListener('click', open);
    document.getElementById('tc-bai-fab')?.addEventListener('click', open);
    overlay.querySelector('#tc-bai-close').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

    const submit = (val) => {
      const text = (val || '').trim();
      if (!text) return;
      addMsg(text, 'usr');
      addMsg(answerQuery(text), 'bot');
    };

    overlay.querySelectorAll('.tc-bai-chip').forEach((c) => {
      c.addEventListener('click', () => submit(c.getAttribute('data-q')));
    });

    overlay.querySelector('#tc-bai-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      submit(v);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

