(function () {
  const STORAGE_KEY = 'ai_agent_pos';
  const HEADER_SELECTOR = 'header';
  const TIMEOUT_MS = 60000;
  const MARGIN = 12;
  const CLICK_THRESHOLD = 6;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  function init() {
    if (document.getElementById('ai-agent-btn')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'ai-agent-styles';
    style.textContent = `
      #ai-agent-btn {
        position: fixed;
        z-index: 999999;
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background-color: #1a73e8;
        color: #ffffff;
        border: 2px solid #ffffff;
        box-shadow: 0 4px 10px rgba(0, 0, 0, 0.22);
        cursor: grab;
        display: flex;
        align-items: center;
        justify-content: center;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
        font-size: 24px;
        line-height: 1;
        transition: left 0.2s ease, top 0.2s ease, transform 0.15s ease, box-shadow 0.15s ease;
      }
      #ai-agent-btn.is-dragging {
        cursor: grabbing;
        transition: none;
        transform: scale(1.05);
      }
      #ai-agent-btn:hover {
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.3);
      }
      .ai-agent-drawer,
      .ai-agent-drawer * {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
    `;
    document.head.appendChild(style);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'ai-agent-btn';
    btn.setAttribute('aria-label', 'AI Agent');
    btn.textContent = '⚡';
    document.body.appendChild(btn);

    function getHeaderHeight() {
      const header = document.querySelector(HEADER_SELECTOR);
      if (!header) return 60;
      const rect = header.getBoundingClientRect();
      return Math.max(0, Math.round(rect.height || header.offsetHeight || 60));
    }

    function clampY(y) {
      const size = btn.offsetHeight || 52;
      const minY = getHeaderHeight() + MARGIN;
      const maxY = Math.max(minY, window.innerHeight - size - MARGIN);
      return Math.max(minY, Math.min(y, maxY));
    }

    function snapXFor(x) {
      const size = btn.offsetWidth || 52;
      const midX = window.innerWidth / 2;
      return x + size / 2 < midX
        ? MARGIN
        : Math.max(MARGIN, window.innerWidth - size - MARGIN);
    }

    function setRawPosition(x, y) {
      const size = btn.offsetWidth || 52;
      const maxX = Math.max(MARGIN, window.innerWidth - size - MARGIN);
      const clampedX = Math.max(MARGIN, Math.min(x, maxX));
      const clampedY = clampY(y);
      btn.style.left = clampedX + 'px';
      btn.style.top = clampedY + 'px';
    }

    function snapAndSave(x, y) {
      const finalX = snapXFor(x);
      const finalY = clampY(y);
      btn.style.left = finalX + 'px';
      btn.style.top = finalY + 'px';
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: finalX, y: finalY }));
      } catch (_) {}
    }

    function restorePosition() {
      const defaultX = window.innerWidth - (btn.offsetWidth || 52) - MARGIN;
      const defaultY = getHeaderHeight() + MARGIN;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          snapAndSave(defaultX, defaultY);
          return;
        }
        const parsed = JSON.parse(raw);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          snapAndSave(parsed.x, parsed.y);
        } else {
          snapAndSave(defaultX, defaultY);
        }
      } catch (_) {
        snapAndSave(defaultX, defaultY);
      }
    }

    restorePosition();

    let activePointerId = null;
    let startClientX = 0;
    let startClientY = 0;
    let startBtnX = 0;
    let startBtnY = 0;
    let moved = false;

    function onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointerId = e.pointerId;
      startClientX = e.clientX;
      startClientY = e.clientY;
      const rect = btn.getBoundingClientRect();
      startBtnX = rect.left;
      startBtnY = rect.top;
      moved = false;
      btn.classList.add('is-dragging');
      try {
        btn.setPointerCapture(e.pointerId);
      } catch (_) {}
    }

    function onPointerMove(e) {
      if (activePointerId !== e.pointerId) return;
      const dx = e.clientX - startClientX;
      const dy = e.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) > CLICK_THRESHOLD) {
        moved = true;
      }
      if (moved) {
        e.preventDefault();
        setRawPosition(startBtnX + dx, startBtnY + dy);
      }
    }

    function finishPointer(e) {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      btn.classList.remove('is-dragging');
      try {
        btn.releasePointerCapture(e.pointerId);
      } catch (_) {}

      const rect = btn.getBoundingClientRect();
      if (moved) {
        snapAndSave(rect.left, rect.top);
      } else {
        toggleChatDrawer();
      }
    }

    btn.addEventListener('pointerdown', onPointerDown);
    btn.addEventListener('pointermove', onPointerMove);
    btn.addEventListener('pointerup', finishPointer);
    btn.addEventListener('pointercancel', finishPointer);

    window.addEventListener('resize', function () {
      const rect = btn.getBoundingClientRect();
      snapAndSave(rect.left, rect.top);
    });
  }

  function toggleChatDrawer() {
    const drawer = document.querySelector('.ai-agent-drawer');
    if (drawer) {
      drawer.classList.toggle('open');
      drawer.style.display =
        drawer.style.display === 'none' || !drawer.style.display ? 'block' : 'none';
    }
    window.dispatchEvent(new CustomEvent('ai-agent:toggle'));
  }

  window.toggleChatDrawer = toggleChatDrawer;

  window.aiAgentRequest = async function (url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return response;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err && err.name === 'AbortError') {
        throw new Error('Request timed out after 60s');
      }
      throw err;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
