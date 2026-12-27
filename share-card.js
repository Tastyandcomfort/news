/* share-card.js — Ultra-Light On-Demand 1080x1080 Branded WhatsApp News Card Generator (Zero Idle Lag) */
(function () {
  const FEED_SELECTOR = '#news-feed-container, #press-feed-container, #bulletin-home-section, #pinned-world-news';
  let activePngBlob = null;
  let activePngUrl = '';
  let activeShareMeta = { title: '', url: 'https://tastyandcomfort.github.io/news/' };

  function injectShareCardStyles() {
    if (document.getElementById('tc-share-card-css')) return;
    const style = document.createElement('style');
    style.id = 'tc-share-card-css';
    style.textContent = `
      .tc-sc-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 9999px;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1.2;
        color: #0071e3;
        background: rgba(0, 113, 227, 0.1);
        border: 1px solid rgba(0, 113, 227, 0.25);
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: transform 0.12s ease, background-color 0.15s ease;
      }
      .dark .tc-sc-btn {
        color: #60a5fa;
        background: rgba(96, 165, 250, 0.12);
        border-color: rgba(96, 165, 250, 0.28);
      }
      .tc-sc-btn:active {
        transform: scale(0.95);
      }
      .tc-sc-row {
        display: flex;
        justify-content: flex-end;
        margin-top: 8px;
      }
      #tc-sc-modal {
        position: fixed;
        inset: 0;
        z-index: 99998;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 14px;
        background: rgba(0, 0, 0, 0.72);
      }
      #tc-sc-modal.hidden {
        display: none !important;
      }
      .tc-sc-box {
        width: min(94vw, 390px);
        border-radius: 20px;
        padding: 14px;
        background: var(--bg-card, #ffffff);
        color: var(--text-main, #0f172a);
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.38);
      }
    `;
    document.head.appendChild(style);
  }

  function ensurePreviewModal() {
    if (document.getElementById('tc-sc-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-sc-modal" class="hidden" onclick="if(event.target===this) window.tcCloseShareCardModal()">
        <div class="tc-sc-box space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-lg bg-blue-600/15 text-blue-500 flex items-center justify-center text-xs">
                <i class="fa-solid fa-image"></i>
              </span>
              <div>
                <div class="text-xs font-extrabold">T&amp;C Shareable Card</div>
                <div class="text-[10px]" style="color: var(--text-sub);">Ready for WhatsApp Status &amp; Groups</div>
              </div>
            </div>
            <button type="button" onclick="tcCloseShareCardModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background: var(--bg-sub); color: var(--text-sub);">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <img id="tc-sc-preview-img" src="" alt="News Card Preview" class="w-full rounded-xl border object-contain" style="border-color: var(--border-color); aspect-ratio: 1 / 1;">

          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="tc-sc-native-share" class="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
              <i class="fa-brands fa-whatsapp text-sm"></i><span>Share Card</span>
            </button>
            <button type="button" id="tc-sc-download-btn" class="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
              <i class="fa-solid fa-download"></i><span>Save PNG</span>
            </button>
          </div>
          <p id="tc-sc-status" class="hidden text-[10.5px] text-center font-bold text-emerald-500"></p>
        </div>
      </div>
    `);

    document.getElementById('tc-sc-native-share')?.addEventListener('click', async () => {
      if (!activePngBlob) return;
      const file = new File([activePngBlob], 'tc-news-card.png', { type: 'image/png' });
      const shareText = `${activeShareMeta.title}\n\nRead live updates: ${activeShareMeta.url}`;

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: activeShareMeta.title,
            text: shareText
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      // Desktop fallback: download PNG + copy headline & link
      triggerDownloadAndCopy(shareText);
    });

    document.getElementById('tc-sc-download-btn')?.addEventListener('click', () => {
      const shareText = `${activeShareMeta.title}\n\nRead live updates: ${activeShareMeta.url}`;
      triggerDownloadAndCopy(shareText);
    });
  }

  function triggerDownloadAndCopy(shareText) {
    if (!activePngUrl) return;
    const a = document.createElement('a');
    a.href = activePngUrl;
    a.download = 'tc-news-card.png';
    a.click();

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    const st = document.getElementById('tc-sc-status');
    if (st) {
      st.textContent = 'PNG saved & headline copied! Ready to paste in WhatsApp.';
      st.classList.remove('hidden');
    }
  }

  window.tcCloseShareCardModal = function () {
    document.getElementById('tc-sc-modal')?.classList.add('hidden');
    if (activePngUrl) {
      URL.revokeObjectURL(activePngUrl);
      activePngUrl = '';
    }
    activePngBlob = null;
  };

  function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const test = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = words[i];
        if (lines.length === maxLines) {
          lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
          return lines;
        }
      } else {
        current = test;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines;
  }

  function renderNewsCardToBlob(data) {
    const S = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.classList.contains('dark');

    // Background (Auto Light Newsprint or Midnight Navy)
    const bgGrad = ctx.createLinearGradient(0, 0, S, S);
    if (isDark) {
      bgGrad.addColorStop(0, '#0b1220');
      bgGrad.addColorStop(1, '#111827');
    } else {
      bgGrad.addColorStop(0, '#fffefb');
      bgGrad.addColorStop(1, '#f3efe4');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, S, S);

    // Subtle Editorial Lines
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.04)';
    ctx.lineWidth = 1;
    for (let y = 170; y < S - 140; y += 36) {
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(S - 64, y);
      ctx.stroke();
    }

    // Top Blue Accent Bar
    const hdrGrad = ctx.createLinearGradient(0, 0, S, 130);
    hdrGrad.addColorStop(0, '#1d4ed8');
    hdrGrad.addColorStop(1, '#0071e3');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, S, 132);

    // Masthead Brand Pill
    ctx.fillStyle = '#ffffff';
    drawRoundRect(ctx, 64, 38, 256, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#005bb5';
    ctx.font = '900 24px Inter, Arial, sans-serif';
    ctx.fillText('T&C NEWS HUB', 92, 75);

    // Category Badge on Right
    const cat = String(data.category || 'NEWS UPDATE').toUpperCase().slice(0, 18);
    ctx.font = '800 20px Inter, Arial, sans-serif';
    const catW = Math.min(340, Math.max(150, ctx.measureText(cat).width + 48));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    drawRoundRect(ctx, S - 64 - catW, 42, catW, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(cat, S - 64 - catW / 2, 73);

    // Timestamp Line
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#60a5fa' : '#0071e3';
    ctx.font = '800 22px Inter, Arial, sans-serif';
    ctx.fillText(data.timeText || new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }) + ' IST', 64, 198);

    // Big Bold Headline
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '900 50px Inter, Arial, sans-serif';
    const headLines = wrapLines(ctx, data.title, S - 128, 5);
    let cursorY = 278;
    headLines.forEach((line) => {
      ctx.fillText(line, 64, cursorY);
      cursorY += 66;
    });

    // Summary Paragraph (if present)
    if (data.summary && data.summary !== data.title) {
      cursorY += 22;
      ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
      ctx.font = '500 30px Inter, Arial, sans-serif';
      const sumLines = wrapLines(ctx, data.summary, S - 128, 4);
      sumLines.forEach((line) => {
        if (cursorY < S - 210) {
          ctx.fillText(line, 64, cursorY);
          cursorY += 44;
        }
      });
    }

    // Bottom Brand Footer Strip
    ctx.fillStyle = isDark ? '#1e293b' : '#e8e4d8';
    ctx.fillRect(0, S - 134, S, 134);
    ctx.fillStyle = '#0071e3';
    ctx.fillRect(0, S - 134, S, 5);

    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.font = '600 22px Inter, Arial, sans-serif';
    ctx.fillText('Read full story & live updates:', 64, S - 78);

    ctx.fillStyle = isDark ? '#ffffff' : '#0f172a';
    ctx.font = '900 28px Inter, Arial, sans-serif';
    ctx.fillText('tastyandcomfort.github.io/news', 64, S - 38);

    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#60a5fa' : '#005bb5';
    ctx.font = '800 22px Inter, Arial, sans-serif';
    ctx.fillText('Verified News Hub', S - 64, S - 52);

    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
  }

  function extractCardData(card) {
    const titleEl = card.querySelector('h3, h4, h5, a[href*="http"], .font-extrabold, .font-bold');
    const summaryEl = card.querySelector('p');
    const linkEl = card.querySelector('a[href^="http"]');
    const badgeEl = Array.from(card.querySelectorAll('span')).find((s) => {
      const t = (s.textContent || '').trim();
      return t.length >= 2 && t.length <= 22 && !/card|share/i.test(t);
    });

    const title = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim() || 'T&C News Hub Update';
    const summary = (summaryEl?.textContent || '').replace(/\s+/g, ' ').trim();
    const category = (badgeEl?.textContent || 'NEWS').replace(/\s+/g, ' ').trim();
    const url = linkEl?.href || 'https://tastyandcomfort.github.io/news/';

    return { title, summary, category, url };
  }

  function isAdCard(card) {
    if (!card || card.nodeType !== 1) return true;
    if (card.querySelector('[data-ad-id]') || card.classList.contains('tc-ad-card')) return true;
    const headText = (card.firstElementChild?.textContent || '').slice(0, 80);
    return /\bsponsored\b/i.test(headText);
  }

  function attachButtonsToFeeds() {
    document.querySelectorAll(FEED_SELECTOR).forEach((feed) => {
      Array.from(feed.children).forEach((card) => {
        if (card.dataset.tcScDone === '1' || isAdCard(card)) return;
        const textLen = (card.textContent || '').trim().length;
        if (textLen < 25) return;

        card.dataset.tcScDone = '1';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tc-sc-btn';
        btn.title = 'Generate Shareable T&C News Card';
        btn.innerHTML = '<i class="fa-solid fa-camera"></i><span>Card</span>';

        const row = document.createElement('div');
        row.className = 'tc-sc-row';
        row.appendChild(btn);
        card.appendChild(row);
      });
    });
  }

  function init() {
    injectShareCardStyles();
    ensurePreviewModal();
    attachButtonsToFeeds();

    // Single delegated click listener for all cards
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.tc-sc-btn');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();

      const card = btn.closest(`${FEED_SELECTOR.split(',').map((s) => `${s.trim()} > *`).join(', ')}`);
      if (!card) return;

      const data = extractCardData(card);
      activeShareMeta = { title: data.title, url: data.url };

      if (activePngUrl) URL.revokeObjectURL(activePngUrl);
      activePngBlob = await renderNewsCardToBlob(data);
      if (!activePngBlob) return;

      activePngUrl = URL.createObjectURL(activePngBlob);
      const img = document.getElementById('tc-sc-preview-img');
      const st = document.getElementById('tc-sc-status');
      if (img) img.src = activePngUrl;
      if (st) st.classList.add('hidden');
      document.getElementById('tc-sc-modal')?.classList.remove('hidden');
    });

    // Lightweight targeted observer (never observes body or header)
    if (typeof MutationObserver !== 'undefined') {
      let rafPending = false;
      const scheduleAttach = () => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          attachButtonsToFeeds();
        });
      };

      const obs = new MutationObserver(scheduleAttach);
      document.querySelectorAll(FEED_SELECTOR).forEach((el) => {
        obs.observe(el, { childList: true });
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.tcCloseShareCardModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
