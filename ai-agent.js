
​// ai-agent.js — Updated for T&C News Hub
// Built & Developed by Murali
// Note: AI can make mistakes. Verify important information.
​(function () {
const STATE = {
listening: false,
darkMode: document.body.classList.contains('dark-mode') ||
document.documentElement.getAttribute('data-theme') === 'dark',
recognition: null,
};
​function toggleDarkMode(forceState) {
const next = typeof forceState === 'boolean' ? forceState : !STATE.darkMode;
STATE.darkMode = next;
document.body.classList.toggle('dark-mode', next);
document.body.classList.toggle('dark', next);
document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch (_) {}
speak(next ? 'Dark mode enabled.' : 'Light mode enabled.');
setStatus(next ? 'Dark mode ON' : 'Light mode ON');
}
​function clickOrDispatch(selectors, tabName, fallbackHash) {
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
​function openWeatherRadar() {
clickOrDispatch(
['[data-tab="weather"]', '[data-section="weather"]', '#weather-radar-btn', 'a[href*="weather"]'],
'weather-radar',
'#weather-radar'
);
speak('Opening weather radar.');
setStatus('Opened Weather Radar');
}
​function openHeadlines() {
clickOrDispatch(
['[data-tab="headlines"]', '[data-section="headlines"]', '#headlines-btn', 'a[href*="headlines"]'],
'headlines',
'#headlines'
);
speak('Opening headlines.');
setStatus('Opened Headlines');
}
​function scrollPage(direction) {
if (direction === 'top') {
window.scrollTo({ top: 0, behavior: 'smooth' });
speak('Scrolling to the top.');
setStatus('Scrolled to top');
} else if (direction === 'bottom') {
window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
speak('Scrolling to the bottom.');
setStatus('Scrolled to bottom');
} else if (direction === 'up') {
window.scrollBy({ top: -Math.round(window.innerHeight * 0.75), behavior: 'smooth' });
speak('Scrolling up.');
setStatus('Scrolled up');
} else {
window.scrollBy({ top: Math.round(window.innerHeight * 0.75), behavior: 'smooth' });
speak('Scrolling down.');
setStatus('Scrolled down');
}
}
​function handleVoiceCommand(rawText) {
const cmd = (rawText || '').toLowerCase().trim();
if (!cmd) return;
​}
​function speak(text) {
if ('speechSynthesis' in window) {
window.speechSynthesis.cancel();
window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}
}
​function setStatus(msg) {
const el = document.getElementById('murali-ai-status');
if (el) el.textContent = msg;
}
​function initSpeech() {
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR) {
setStatus('Voice recognition not supported in this browser.');
return null;
}
const recognition = new SR();
recognition.lang = 'en-IN';
recognition.interimResults = false;
recognition.maxAlternatives = 1;
recognition.onresult = (e) => {
const transcript = e.results[0][0].transcript;
setStatus('Heard: "' + transcript + '"');
handleVoiceCommand(transcript);
};
recognition.onerror = (e) => setStatus('Voice error: ' + e.error);
recognition.onend = () => {
STATE.listening = false;
const btn = document.getElementById('murali-ai-mic');
if (btn) btn.textContent = 'Start Voice';
};
return recognition;
}
​function mountWidget() {
if (document.getElementById('murali-ai-widget')) return;
const style = document.createElement('style');
style.textContent = #murali-ai-widget { position: fixed; right: 16px; bottom: 16px; z-index: 9999; width: min(300px, calc(100vw - 32px)); padding: 12px; border-radius: 14px; background: #ffffff; color: #111827; box-shadow: 0 10px 28px rgba(0,0,0,.18); font-family: system-ui, sans-serif; } body.dark-mode #murali-ai-widget, [data-theme="dark"] #murali-ai-widget { background: #111827; color: #f9fafb; border: 1px solid #374151; } #murali-ai-mic { width: 100%; padding: 9px 12px; border: 0; border-radius: 10px; background: #2563eb; color: #fff; font-weight: 600; cursor: pointer; } #murali-ai-status { margin-top: 8px; font-size: 12px; opacity: .85; } #murali-ai-meta { margin-top: 6px; font-size: 11px; opacity: .7; line-height: 1.3; };
document.head.appendChild(style);
​}
​window.MuraliAIAgent = {
handleVoiceCommand,
toggleDarkMode,
openWeatherRadar,
openHeadlines,
scrollPage,
};
​if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', mountWidget);
} else {
mountWidget();
}
})();
