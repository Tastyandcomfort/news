
// Circular Floating AI Button

(function () {
  const STATE = {
    listening: false,
    darkMode:
      document.body.classList.contains('dark-mode') ||
      document.body.classList.contains('dark') ||
      document.documentElement.getAttribute('data-theme') === 'dark',
    recognition: null,
  };

  function toggleDarkMode(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !STATE.darkMode;
    STATE.darkMode = next;
    document.body.classList.toggle('dark-mode', next);
    document.body.classList.toggle('dark', next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch (_) {}
    speak(next ? 'Dark mode enabled.' : 'Light mode enabled.');
  }

  function clickOrDispatch(selectors, tabName, fallbackHash) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        el.click();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
    }
    window.dispatchEvent(new CustomEvent('ai-agent:navigate', { detail: { tab: tabName } }));
    if (fallbackHash) window.location.hash = fallbackHash;
    return false;
  }

  function openWeatherRadar() {
    clickOrDispatch(
      ['[data-tab="weather"]', '[data-section="weather"]', '#weather-radar-btn', 'a[href*="weather"]'],
      'weather-radar',
      '#weather-radar'
    );
    speak('Opening weather radar.');
  }

  function openHeadlines() {
    clickOrDispatch(
      ['[data-tab="headlines"]', '[data-section="headlines"]', '#headlines-btn', 'a[href*="headlines"]'],
      'headlines',
      '#headlines'
    );
    speak('Opening headlines.');
  }

  function scrollPage(direction) {
    if (direction === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      speak('Scrolling to the top.');
    } else if (direction === 'bottom') {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      speak('Scrolling to the bottom.');
    } else if (direction === 'up') {
      window.scrollBy({ top: -Math.round(window.innerHeight * 0.75), behavior: 'smooth' });
      speak('Scrolling up.');
    } else {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.75), behavior: 'smooth' });
      speak('Scrolling down.');
    }
  }

  function handleVoiceCommand(rawText) {
    const cmd = (rawText || '').toLowerCase().trim();
    if (!cmd) return;
    if (cmd.includes('dark')) toggleDarkMode(true);
    else if (cmd.includes('light')) toggleDarkMode(false);
    else if (cmd.includes('weather')) openWeatherRadar();
    else if (cmd.includes('headline') || cmd.includes('news')) openHeadlines();
    else if (cmd.includes('top')) scrollPage('top');
    else if (cmd.includes('bottom')) scrollPage('bottom');
  }

  function speak(text) {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
  }

  function initSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      return null;
    }
    const recognition = new SR();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      handleVoiceCommand(transcript);
    };
    recognition.onend = () => {
      STATE.listening = false;
      const btn = document.getElementById('murali-ai-mic');
      if (btn) btn.style.boxShadow = '0 4px 12px rgba(37,99,235,0.3)';
    };
    return recognition;
  }

  function toggleVoice() {
    if (!STATE.recognition) STATE.recognition = initSpeech();
    if (!STATE.recognition) return;
    const btn = document.getElementById('murali-ai-mic');
    if (!STATE.listening) {
      STATE.listening = true;
      if (btn) btn.style.boxShadow = '0 0 0 4px rgba(239,68,68,0.4)';
      STATE.recognition.start();
    } else {
      STATE.listening = false;
      if (btn) btn.style.boxShadow = '0 4px 12px rgba(37,99,235,0.3)';
      STATE.recognition.stop();
    }
  }

  function mountWidget() {
    if (document.getElementById('murali-ai-widget')) return;

    if (!document.getElementById('murali-ai-style')) {
      const style = document.createElement('style');
      style.id = 'murali-ai-style';
      style.textContent = `
        #murali-ai-widget {
          position: fixed;
          left: 20px;
          bottom: 20px;
          z-index: 99998;
          width: 56px;
          height: 56px;
          border-radius: 50%;
          background: #2563eb;
          color: #ffffff;
          box-shadow: 0 4px 12px rgba(0,0,0,0.25);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border: 2px solid rgba(255,255,255,0.2);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        #murali-ai-widget:hover {
          transform: scale(1.08);
          box-shadow: 0 6px 16px rgba(0,0,0,0.35);
        }
        body.dark #murali-ai-widget, body.dark-mode #murali-ai-widget, [data-theme="dark"] #murali-ai-widget {
          background: #3b82f6;
        }
        #murali-ai-mic {
          background: none;
          border: none;
          color: inherit;
          font-weight: 600;
          font-size: 11px;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          text-align: center;
          line-height: 1.1;
          padding: 4px;
        }
      `;
      document.head.appendChild(style);
    }

    const box = document.createElement('div');
    box.id = 'murali-ai-widget';
    box.innerHTML = `
      <button id="murali-ai-mic" type="button" title="Start Voice Assistant">
        <span>AI</span>
      </button>
    `;
    document.body.appendChild(box);

    document.getElementById('murali-ai-mic').addEventListener('click', toggleVoice);
  }

  window.MuraliAIAgent = {
    handleVoiceCommand,
    toggleDarkMode,
    openWeatherRadar,
    openHeadlines,
    scrollPage,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget);
  } else {
    mountWidget();
  }
})();

