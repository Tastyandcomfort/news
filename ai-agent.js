
// Complete AI Agent for T&C News Hub
(function () {
  const STATE = {
    listening: false,
    ttsEnabled: false,
    darkMode: false,
    recognition: null,
  };

  function mountUI() {
    if (document.getElementById('murali-ai-container')) return;

    const style = document.createElement('style');
    style.id = 'murali-ai-style';
    style.textContent = `
      #murali-ai-container {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 99999;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #murali-ai-toggle {
        width: 54px;
        height: 54px;
        border-radius: 50%;
        background: linear-gradient(135deg, #2563eb, #1e40af);
        color: #fff;
        border: 2px solid rgba(255, 255, 255, 0.2);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 15px rgba(37, 99, 235, 0.35);
        transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease;
      }
      #murali-ai-toggle:hover {
        transform: scale(1.08);
      }
      #murali-ai-toggle.listening {
        background: linear-gradient(135deg, #ef4444, #b91c1c);
        box-shadow: 0 0 20px rgba(239, 68, 68, 0.6);
        animation: pulse 1.5s infinite;
      }
      @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.08); }
        100% { transform: scale(1); }
      }
      #murali-ai-drawer {
        position: fixed;
        right: 20px;
        bottom: 85px;
        width: min(340px, calc(100vw - 40px));
        background: rgba(255, 255, 255, 0.88);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(0, 0, 0, 0.1);
        border-radius: 20px;
        padding: 16px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
        display: none;
        flex-direction: column;
        gap: 12px;
        animation: fadeIn 0.25s ease;
      }
      #murali-ai-drawer.open {
        display: flex;
      }
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .murali-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid rgba(0, 0, 0, 0.08);
        padding-bottom: 8px;
      }
      .murali-title {
        font-weight: 700;
        font-size: 14px;
        color: #111827;
      }
      .murali-controls {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .murali-btn {
        padding: 5px 10px;
        border-radius: 999px;
        border: 1px solid #e5e7eb;
        background: #f9fafb;
        font-size: 11px;
        cursor: pointer;
        color: #374151;
      }
      .murali-btn.active {
        background: #dbeafe;
        color: #1e40af;
        border-color: #bfdbfe;
      }
      #murali-output {
        max-height: 180px;
        overflow-y: auto;
        font-size: 13px;
        line-height: 1.5;
        color: #1f2937;
        padding: 4px;
      }
      .murali-input-wrap {
        display: flex;
        gap: 6px;
      }
      #murali-input {
        flex: 1;
        padding: 8px 12px;
        border-radius: 12px;
        border: 1px solid #d1d5db;
        outline: none;
        font-size: 13px;
      }
      #murali-send {
        padding: 8px 12px;
        border-radius: 12px;
        border: none;
        background: #2563eb;
        color: #white;
        font-weight: 600;
        cursor: pointer;
      }
      .murali-foggy-overlay {
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at center, rgba(37,99,235,0.08) 0%, transparent 70%);
        pointer-events: none;
        border-radius: inherit;
      }
    `;
    document.head.appendChild(style);

    const container = document.createElement('div');
    container.id = 'murali-ai-container';
    container.innerHTML = `
      <div id="murali-ai-drawer" class="murali-foggy-overlay">
        <div class="murali-header">
          <span class="murali-title">T&C AI Assistant</span>
          <div class="murali-controls">
            <button id="murali-tts-toggle" class="murali-btn">TTS: OFF</button>
          </div>
        </div>
        <div id="murali-output">Ask me anything or use voice commands...</div>
        <div class="murali-input-wrap">
          <input type="text" id="murali-input" placeholder="Type a message...">
          <button id="murali-send">Send</button>
        </div>
      </div>
      <button id="murali-ai-toggle" class="murali-foggy-overlay" title="Toggle AI Agent">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
          <line x1="12" y1="19" x2="12" y2="22"/>
        </svg>
      </button>
    `;
    document.body.appendChild(container);

    setupListeners();
  }

  function setupListeners() {
    const toggle = document.getElementById('murali-ai-toggle');
    const drawer = document.getElementById('murali-ai-drawer');
    const input = document.getElementById('murali-input');
    const send = document.getElementById('murali-send');
    const ttsBtn = document.getElementById('murali-tts-toggle');

    toggle.addEventListener('click', () => {
      const isOpen = drawer.classList.toggle('open');
      if (isOpen && !STATE.recognition) initSpeech();
    });

    ttsBtn.addEventListener('click', () => {
      STATE.ttsEnabled = !STATE.ttsEnabled;
      ttsBtn.textContent = STATE.ttsEnabled ? 'TTS: ON' : 'TTS: OFF';
      ttsBtn.classList.toggle('active', STATE.ttsEnabled);
      if (!STATE.ttsEnabled) window.speechSynthesis.cancel();
    });

    send.addEventListener('click', () => {
      const text = input.value.trim();
      if (text) processInput(text);
      input.value = '';
    });

    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') send.click();
    });
  }

  function speak(text) {
    if (!STATE.ttsEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  }

  function logOutput(msg) {
    const out = document.getElementById('murali-output');
    if (out) out.textContent = msg;
    speak(msg);
  }

  function parseDOMForContext() {
    const pageContent = document.body.innerText.substring(0, 3000);
    return pageContent;
  }

  function initSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const recognition = new SR();
    recognition.lang = 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript;
      logOutput('You: ' + text);
      processInput(text);
    };

    recognition.onend = () => {
      STATE.listening = false;
      document.getElementById('murali-ai-toggle').classList.remove('listening');
    };

    STATE.recognition = recognition;
  }

  async function processInput(userText) {
    const context = parseDOMForContext();
    logOutput('Thinking...');

    try {
      const response = await fetch('http://localhost:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'qwen2.5:3b',
          prompt: `Context: ${context}\n\nUser Instruction: ${userText}\n\nAct as the T&C News Hub AI Agent. Provide a direct, action-oriented response JSON or text. If asked to navigate or change themes, include action instructions.`,
          stream: false
        })
      });

      if (!response.ok) throw new Error('Ollama not responding');
      const data = await response.json();
      const reply = data.response || "I couldn't process that.";
      logOutput(reply);
      handleUICommands(reply);
    } catch (err) {
      logOutput('Agent ready. Ensure Ollama is running.');
    }
  }

  function handleUICommands(text) {
    const lower = text.toLowerCase();
    if (lower.includes('dark')) {
      document.body.classList.add('dark-mode');
    } else if (lower.includes('light')) {
      document.body.classList.remove('dark-mode');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI);
  } else {
    mountUI();
  }
})();
