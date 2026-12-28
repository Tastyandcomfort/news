(function() {
  const STORAGE_KEY = 'ai_agent_pos';
  const HEADER_SELECTOR = 'header';
  const TIMEOUT_MS = 60000;

  // 1. Create and inject clean styles (zero blur, solid theme)
  const style = document.createElement('style');
  style.textContent = `
    #ai-agent-btn {
      position: fixed;
      z-index: 999999;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background-color: #1a73e8;
      color: #fff;
      border: 2px solid #fff;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
      cursor: grab;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      touch-action: none;
      font-size: 24px;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    #ai-agent-btn:hover {
      box-shadow: 0 6px 14px rgba(0, 0, 0, 0.3);
      transform: scale(1.03);
    }
    #ai-agent-btn:active {
      cursor: grabbing;
    }
    .ai-agent-drawer {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    }
  `;
  document.head.appendChild(style);

  // 2. Create button
  const btn = document.createElement('div');
  btn.id = 'ai-agent-btn';
  btn.innerHTML = '⚡'; // Clean icon
  document.body.appendChild(btn);

  function getHeaderHeight() {
    const header = document.querySelector(HEADER_SELECTOR);
    return header ? header.offsetHeight : 60;
  }

  // 3. Position and Magnetic Snap Logic
  function applyPosition(x, y) {
    const headerBottom = getHeaderHeight();
    const minY = headerBottom + 12;
    const maxY = window.innerHeight - btn.offsetHeight - 12;

    const clampedY = Math.max(minY, Math.min(y, maxY));
    
    // Strictly snap to left or right side only
    const midX = window.innerWidth / 2;
    const snapX = (x + btn.offsetWidth / 2) < midX ? 12 : window.innerWidth - btn.offsetWidth - 12;

    btn.style.left = snapX + 'px';
    btn.style.top = clampedY + 'px';

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: snapX, y: clampedY }));
  }

  // Restore saved position or default to right side below header
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const pos = JSON.parse(saved);
      applyPosition(pos.x, pos.y);
    } catch (e) {
      applyHeaderDefault();
    }
  } else {
    applyHeaderDefault();
  }

  function applyHeaderDefault() {
    applyPosition(window.innerWidth - btn.offsetWidth - 12, getHeaderHeight() + 12);
  }

  // 4. Drag and Drop Handling (tap vs drag)
  let isDragging = false;
  let startX, startY;
  let initialMouseX, initialMouseY;
  const clickThreshold = 6;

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

    if (clientX === undefined || clientY === undefined) return;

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

  window.toggleChatDrawer = function() {
    console.log("Toggling AI Agent Chat Drawer");
    // Add custom drawer open/close logic here
  };

  // 5. LLM Request Timeout (60 seconds)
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
