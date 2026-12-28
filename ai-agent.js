
// ai-agent.js with magnetic snap and 60s timeout
(function() {
  const STORAGE_KEY = 'ai_agent_pos';
  const HEADER_SELECTOR = 'header';
  const TIMEOUT_MS = 60000;

  const style = document.createElement('style');
  style.textContent = `
    #ai-agent-btn {
      position: fixed;
      z-index: 999999;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background-color: #1a73e8;
      color: #fff;
      border: 2px solid #fff;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
      cursor: grab;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      touch-action: none;
      transition: box-shadow 0.2s ease, transform 0.2s ease;
    }
    #ai-agent-btn:hover {
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
      transform: scale(1.05);
    }
    #ai-agent-btn:active {
      cursor: grabbing;
    }
    .ai-agent-drawer {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
  `;
  document.head.appendChild(style);

  const btn = document.createElement('div');
  btn.id = 'ai-agent-btn';
  btn.innerHTML = '🤖';
  document.body.appendChild(btn);

  function getHeaderHeight() {
    const header = document.querySelector(HEADER_SELECTOR);
    return header ? header.offsetHeight : 60;
  }

  function applyPosition(x, y) {
    const headerBottom = getHeaderHeight();
    const minY = headerBottom + 12;
    const maxY = window.innerHeight - btn.offsetHeight - 12;

    const clampedY = Math.max(minY, Math.min(y, maxY));
    
    const midX = window.innerWidth / 2;
    const snapX = (x + btn.offsetWidth / 2) < midX ? 12 : window.innerWidth - btn.offsetWidth - 12;

    btn.style.left = snapX + 'px';
    btn.style.top = clampedY + 'px';

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: snapX, y: clampedY }));
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const pos = JSON.parse(saved);
    applyPosition(pos.x, pos.y);
  } else {
    applyPosition(window.innerWidth - btn.offsetWidth - 12, window.innerHeight - btn.offsetHeight - 12);
  }

  let isDragging = false;
  let startX, startY;
  let initialMouseX, initialMouseY;
  const clickThreshold = 5;

  function onPointerDown(e) {
    isDragging = false;
    startX = btn.offsetLeft;
    startY = btn.offsetTop;
    initialMouseX = e.clientX || (e.touches && e.touches[0].clientX);
    initialMouseY = e.clientY || (e.touches && e.touches[0].clientY);

    document.addEventListener('mousemove', onPointerMove);
    document.addEventListener('mouseup', onPointerUp);
    document.addEventListener('touchmove', onPointerMove, { passive: false });
    document.addEventListener('touchend', onPointerUp);
  }

  function onPointerMove(e) {
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);

    const deltaX = Math.abs(clientX - initialMouseX);
    const deltaY = Math.abs(clientY - initialMouseY);

    if (deltaX > clickThreshold || deltaY > clickThreshold) {
      isDragging = true;
    }

    if (isDragging) {
      const newX = startX + (clientX - initialMouseX);
      const newY = startY + (clientY - initialMouseY);
      applyPosition(newX, newY);
    }
  }

  function onPointerUp(e) {
    document.removeEventListener('mousemove', onPointerMove);
    document.removeEventListener('mouseup', onPointerUp);
    document.removeEventListener('touchmove', onPointerMove);
    document.removeEventListener('touchend', onPointerUp);

    if (!isDragging) {
      toggleChatDrawer();
    } else {
      const currentX = btn.offsetLeft;
      const currentY = btn.offsetTop;
      applyPosition(currentX, currentY);
    }
  }

  btn.addEventListener('mousedown', onPointerDown);
  btn.addEventListener('touchstart', onPointerDown, { passive: true });

  function toggleChatDrawer() {
    console.log("Toggling AI Agent Chat Drawer");
  }

  window.aiAgentRequest = async function(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      return response;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        console.error('AI Agent request timed out after 60s');
        throw new Error('Request timed out');
      }
      throw err;
    }
  };
})();

