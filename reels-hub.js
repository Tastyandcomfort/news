/* reels-hub.js — 100% Native MP4 Reels (Zero YouTube UI, 60fps GPU Swipe, Smart Next-Reel Preload) */
(function () {
  const REELS_API = 'https://news-lemon-two.vercel.app/api/reels';
  const BASE_URL = 'https://tastyandcomfort.github.io/news/';

  const REEL_CATEGORIES = [
    { id: 'all', label: 'All' },
    { id: 'trending', label: 'Trending' },
    { id: 'nature', label: 'Nature' },
    { id: 'tech', label: 'Tech' },
    { id: 'sports', label: 'Sports' },
    { id: 'travel', label: 'Travel' },
    { id: 'food', label: 'Food' },
    { id: 'city', label: 'City' },
    { id: 'space', label: 'Space' },
    { id: 'manual', label: 'T&C Clips' }
  ];

  let reelsOpen = false;
  let currentCat = 'all';
  let reelsDeck = [];
  let activeIdx = 0;
  let isMuted = true;
  let loadSeq = 0;
  let mountTimer = null;
  let isAnimatingSwipe = false;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    const s = String(raw || '').trim();
    if (s === '#advertise') return '#advertise';
    return /^(https?:\/\/|mailto:|tel:)/i.test(s) ? s : '#';
  }

  function safeMediaPath(raw, defaultFolder = 'reels-media') {
    const s = String(raw || '').trim();
    if (!s || /^(javascript|data|vbscript):/i.test(s)) return '';
    if (/^\.?\/?ads-media\//i.test(s)) return `./ads/${s.replace(/^\.?\/?/, '')}`;
    if (/^(https?:\/\/|\.\/|\/)/i.test(s)) return s;
    if (/^[a-z0-9_.\-\/]+\.(mp4|webm|mov|m4v|jpg|jpeg|png|webp)$/i.test(s)) {
      return `./${defaultFolder}/${s}`;
    }
    return '';
  }

  function injectReelsStyles() {
    if (document.getElementById('tc-reels-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-reels-styles';
    style.textContent = `
      body.tc-reels-open { overflow: hidden !important; overscroll-behavior: none !important; }
      body.tc-reels-open #installBtn { display: none !important; }

      #tc-reels-stage {
        position: fixed;
        inset: 0;
        z-index: 96;
        width: 100vw;
        height: 100dvh;
        background: #07090e;
        display: none;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
      }
      #tc-reels-stage.reels-active { display: flex; }

      #tc-reels-ambient {
        position: absolute;
        inset: -32px;
        background-size: cover;
        background-position: center;
        filter: blur(44px) brightness(0.32) saturate(1.25);
        transform: scale(1.1);
        pointer-events: none;
      }

      .tc-reels-shell {
        position: relative;
        z-index: 2;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
        touch-action: none;
      }

      @media (min-width: 768px) {
        .tc-reels-shell {
          width: min(430px, calc(100vw - 140px));
          height: min(86dvh, 790px);
          border-radius: 26px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 32px 90px rgba(0, 0, 0, 0.78);
        }
      }

      #tc-reels-viewport {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
      }

      .tc-reel-slot {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
        will-change: transform;
      }

      .tc-reel-media-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: #05070c;
      }

      .tc-reel-touch-shield {
        position: absolute;
        inset: 0;
        z-index: 12;
        background: transparent;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .tc-reel-play-pulse {
        width: 56px;
        height: 56px;
        border-radius: 9999px;
        background: rgba(0, 0, 0, 0.65);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        opacity: 0;
        transform: scale(0.8);
        transition: opacity 0.18s ease, transform 0.18s ease;
        pointer-events: none;
      }
      .tc-reel-play-pulse.show { opacity: 1; transform: scale(1); }

      .tc-reel-top-hud {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        z-index: 25;
        padding: calc(10px + env(safe-area-inset-top)) 12px 14px;
        background: linear-gradient(to bottom, rgba(0,0,0,0.84) 0%, rgba(0,0,0,0.38) 65%, transparent 100%);
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;
      }
      .tc-reel-top-hud > * { pointer-events: auto; }

      .tc-reel-cats {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        touch-action: pan-x;
        scrollbar-width: none;
      }
      .tc-reel-cats::-webkit-scrollbar { display: none; }

      .tc-reel-cat-pill {
        padding: 5px 11px;
        border-radius: 9999px;
        font-size: 11px;
        font-weight: 700;
        white-space: nowrap;
        flex-shrink: 0;
        background: rgba(255, 255, 255, 0.14);
        color: rgba(255, 255, 255, 0.92);
        border: 1px solid rgba(255, 255, 255, 0.18);
        cursor: pointer;
      }
      .tc-reel-cat-pill.active {
        background: #0071e3;
        border-color: #0071e3;
        color: #ffffff;
      }

      .tc-reel-right-rail {
        position: absolute;
        right: 12px;
        bottom: calc(22px + env(safe-area-inset-bottom));
        z-index: 22;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }

      .tc-reel-rail-btn {
        width: 40px;
        height: 40px;
        border-radius: 9999px;
        background: rgba(18, 18, 22, 0.72);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.24);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        cursor: pointer;
      }

      .tc-reel-bottom-meta {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 16;
        padding: 40px 64px calc(18px + env(safe-area-inset-bottom)) 14px;
        background: linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.5) 60%, transparent 100%);
        pointer-events: none;
      }
      .tc-reel-bottom-meta a,
      .tc-reel-bottom-meta button { pointer-events: auto; }

      .tc-reel-progress-bar {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 3px;
        background: rgba(255, 255, 255, 0.2);
        z-index: 30;
      }
      .tc-reel-progress-fill {
        height: 100%;
        width: 0%;
        background: #0071e3;
        transition: width 0.15s linear;
      }

      .tc-reels-desktop-arrows { display: none; }
      @media (min-width: 768px) {
        .tc-reels-desktop-arrows {
          position: relative;
          z-index: 3;
          display: flex;
          flex-direction: column;
          gap: 14px;
          margin-left: 18px;
        }
        .tc-reel-desktop-arrow {
          width: 46px;
          height: 46px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.14);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.24);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .tc-reel-desktop-arrow:hover { background: #0071e3; border-color: #0071e3; transform: scale(1.06); }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureStageDom() {
    if (document.getElementById('tc-reels-stage')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-reels-stage">
        <div id="tc-reels-ambient"></div>
        <div class="tc-reels-shell">
          <div class="tc-reel-top-hud">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <button type="button" id="tc-reels-exit" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9999px;background:rgba(18,18,22,0.78);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.22);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">
                <i class="fa-solid fa-arrow-left"></i> <span>Back</span>
              </button>
              <span style="font-size:12px;font-weight:900;letter-spacing:0.5px;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,0.6);">T&amp;C REELS</span>
              <button type="button" id="tc-reels-refresh" style="width:32px;height:32px;border-radius:9999px;background:rgba(18,18,22,0.78);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.22);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;cursor:pointer;" title="Refresh Reels">
                <i id="tc-reels-refresh-icon" class="fa-solid fa-arrows-rotate"></i>
              </button>
            </div>
            <div class="tc-reel-cats" id="tc-reels-cats">
              ${REEL_CATEGORIES.map((c) => `
                <button type="button" class="tc-reel-cat-pill ${c.id === 'all' ? 'active' : ''}" data-rcat="${c.id}">${esc(c.label)}</button>
              `).join('')}
            </div>
          </div>
          <div id="tc-reels-viewport"></div>
          <div id="tc-reels-preload" style="display:none;" aria-hidden="true"></div>
        </div>
        <div class="tc-reels-desktop-arrows">
          <button type="button" id="tc-reels-prev" class="tc-reel-desktop-arrow" title="Previous Reel"><i class="fa-solid fa-chevron-up"></i></button>
          <button type="button" id="tc-reels-next" class="tc-reel-desktop-arrow" title="Next Reel"><i class="fa-solid fa-chevron-down"></i></button>
        </div>
      </div>
    `);

    document.getElementById('tc-reels-exit').addEventListener('click', exitReels);
    document.getElementById('tc-reels-refresh').addEventListener('click', () => loadAndRenderReels(true));
    document.getElementById('tc-reels-prev').addEventListener('click', () => stepReel(-1));
    document.getElementById('tc-reels-next').addEventListener('click', () => stepReel(1));

    document.getElementById('tc-reels-cats').addEventListener('click', (e) => {
      const btn = e.target.closest('.tc-reel-cat-pill');
      if (!btn) return;
      currentCat = btn.dataset.rcat || 'all';
      document.querySelectorAll('#tc-reels-cats .tc-reel-cat-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.rcat === currentCat);
      });
      loadAndRenderReels(true);
    });

    bindGpuSwipeHandlers();

    document.addEventListener('keydown', (e) => {
      if (!reelsOpen) return;
      if (e.key === 'Escape') exitReels();
      else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); stepReel(1); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); stepReel(-1); }
    });

    window.addEventListener('popstate', () => {
      if (reelsOpen) exitReels();
    });
  }

  /* =========================================================================
     DATA SOURCES: MANUAL reels.json + NATIVE MP4 API + ADS
     ========================================================================= */
  async function loadManualReels() {
    try {
      const res = await fetch(`./reels.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return [];
      const raw = await res.json();
      const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : []);
      return arr
        .filter((r) => r && r.active !== false && (r.media || r.video))
        .map((r, i) => {
          const mp4 = safeMediaPath(r.media || r.video || '', 'reels-media');
          if (!mp4 || !/\.(mp4|webm|mov|m4v)(\?|$)/i.test(mp4)) return null;
          return {
            id: String(r.id || `manual-${i}`),
            type: 'mp4',
            mp4Url: mp4,
            poster: safeMediaPath(r.poster || r.thumb || '', 'reels-media'),
            title: r.title || 'T&C Reel',
            channel: r.channel || r.source || 'T&C Originals',
            category: String(r.category || 'manual').toLowerCase(),
            link: safeUrl(r.url || BASE_URL),
            isManual: true
          };
        })
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  async function loadApiMp4Reels(category) {
    if (category === 'manual') return { items: [], hasApiKey: true };
    try {
      const res = await fetch(`${REELS_API}?category=${encodeURIComponent(category)}&_ts=${Date.now()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        const items = (Array.isArray(data?.items) ? data.items : [])
          .filter((it) => it?.mp4Url)
          .map((it) => ({
            id: String(it.id),
            type: 'mp4',
            mp4Url: it.mp4Url,
            poster: it.poster || '',
            title: it.title || 'Short Reel',
            channel: it.channel || 'T&C Reels',
            category: it.category || category,
            link: safeUrl(it.link || BASE_URL)
          }));
        return { items, hasApiKey: data?.hasApiKey !== false };
      }
    } catch {}
    return { items: [], hasApiKey: false };
  }

  async function loadReelsAds() {
    if (typeof window.tcGetAdsForSlot === 'function') {
      return window.tcGetAdsForSlot('reels')
        .filter((ad) => ad.resolvedMediaType === 'video' || ad.resolvedMediaType === 'image')
        .map((ad, i) => ({
          id: String(ad.id || `reel-ad-${i}`),
          isAd: true,
          type: ad.resolvedMediaType === 'video' ? 'mp4' : 'image',
          mp4Url: ad.resolvedMediaType === 'video' ? ad.resolvedMediaUrl : '',
          poster: ad.resolvedPosterUrl || '',
          title: ad.title,
          summary: ad.text || '',
          channel: ad.badge || 'Sponsored',
          cta: ad.cta || 'Know More',
          link: ad.resolvedUrl || '#'
        }));
    }
    return [];
  }

  function trackReelAdClick(adId) {
    if (typeof window.tcTrackAdClick === 'function') window.tcTrackAdClick(adId);
  }

  /* =========================================================================
     60FPS GPU 3-SLIDE TRANSLATE3D ENGINE
     ========================================================================= */
  function buildSlideInnerHtml(item, idx) {
    const thumbHtml = item.poster
      ? `<img src="${esc(item.poster)}" alt="" loading="eager" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;">`
      : `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#0f172a,#1e3a8a);display:flex;align-items:center;justify-content:center;"><i class="fa-solid fa-film text-white/30 text-4xl"></i></div>`;

    const badge = item.isAd
      ? `<span style="display:inline-block;padding:3px 9px;border-radius:9999px;background:#f59e0b;color:#111827;font-size:9.5px;font-weight:900;text-transform:uppercase;margin-bottom:6px;">${esc(item.channel)}</span>`
      : `<span style="display:inline-block;font-size:11px;font-weight:700;color:rgba(255,255,255,0.82);margin-bottom:4px;">${esc(item.channel)}</span>`;

    const isAdvertise = item.link === '#advertise';
    const ctaHtml = item.isAd && item.link !== '#'
      ? `<a href="${esc(item.link)}" ${isAdvertise ? '' : 'target="_blank" rel="noopener sponsored"'} onclick="${isAdvertise ? `event.preventDefault(); window._tcReelAdClick('${esc(item.id)}'); window.openAdvertiseModal && openAdvertiseModal();` : `window._tcReelAdClick('${esc(item.id)}')`}" style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:8px 14px;border-radius:10px;background:#0071e3;color:#fff;font-size:12px;font-weight:800;text-decoration:none;">${esc(item.cta)} <i class="fa-solid ${isAdvertise ? 'fa-bullhorn' : 'fa-arrow-up-right-from-square'} text-[10px]"></i></a>`
      : '';

    return `
      <div class="tc-reel-media-layer">${thumbHtml}</div>
      <div class="tc-reel-touch-shield" data-idx="${idx}">
        <div class="tc-reel-play-pulse"><i class="fa-solid fa-play"></i></div>
      </div>
      <div class="tc-reel-right-rail">
        <button type="button" class="tc-reel-rail-btn tc-reel-mute-btn" onclick="event.stopPropagation(); window._tcToggleReelMute()" title="Mute / Unmute">
          <i class="fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'}"></i>
        </button>
        <button type="button" class="tc-reel-rail-btn" onclick="event.stopPropagation(); window._tcShareReel(${idx}, this)" title="Share">
          <i class="fa-solid fa-share-nodes"></i>
        </button>
      </div>
      <div class="tc-reel-bottom-meta">
        ${badge}
        <h3 style="color:#fff;font-size:14.5px;line-height:1.35;font-weight:700;margin:0;text-shadow:0 2px 10px rgba(0,0,0,0.85);">${esc(item.title)}</h3>
        ${item.summary ? `<p style="color:rgba(255,255,255,0.85);font-size:12px;line-height:1.4;margin:4px 0 0;text-shadow:0 1px 6px rgba(0,0,0,0.85);">${esc(item.summary)}</p>` : ''}
        ${ctaHtml}
      </div>
      <div class="tc-reel-progress-bar"><div class="tc-reel-progress-fill"></div></div>
    `;
  }

  function preloadNextReelAfterPlaying() {
    const bin = document.getElementById('tc-reels-preload');
    if (!bin) return;
    bin.innerHTML = '';
    const next = reelsDeck[activeIdx + 1];
    if (!next) return;
    if (next.poster) {
      const im = new Image();
      im.src = next.poster;
    }
    if (next.type === 'mp4' && next.mp4Url) {
      const pv = document.createElement('video');
      pv.preload = 'auto';
      pv.muted = true;
      pv.src = next.mp4Url;
      bin.appendChild(pv);
    }
  }

  function mountActivePlayer() {
    if (!reelsOpen || !reelsDeck.length) return;
    const curSlot = document.getElementById('tc-slot-cur');
    const item = reelsDeck[activeIdx];
    if (!curSlot || !item) return;

    const mediaLayer = curSlot.querySelector('.tc-reel-media-layer');
    if (!mediaLayer || mediaLayer.dataset.mounted === '1') return;
    mediaLayer.dataset.mounted = '1';
    curSlot.dataset.paused = '0';

    if (item.isAd && typeof window.tcTrackAdImpression === 'function') {
      window.tcTrackAdImpression(item.id);
    }

    if (item.type === 'mp4' && item.mp4Url) {
      mediaLayer.innerHTML = `
        <video class="tc-reel-mp4 w-full h-full object-cover" ${isMuted ? 'muted' : ''} loop playsinline disablepictureinpicture preload="auto" ${item.poster ? `poster="${esc(item.poster)}"` : ''} src="${esc(item.mp4Url)}"></video>
        ${item.poster ? `<img src="${esc(item.poster)}" alt="" class="tc-reel-vid-poster" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:2;transition:opacity 0.25s ease;pointer-events:none;">` : ''}
        <span class="tc-reel-loader" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:3;width:44px;height:44px;border-radius:9999px;background:rgba(0,0,0,0.55);color:#fff;display:flex;align-items:center;justify-content:center;pointer-events:none;">
          <i class="fa-solid fa-spinner fa-spin text-base"></i>
        </span>
      `;
      const vid = mediaLayer.querySelector('video');
      const poster = mediaLayer.querySelector('.tc-reel-vid-poster');
      const loader = mediaLayer.querySelector('.tc-reel-loader');
      const prog = curSlot.querySelector('.tc-reel-progress-fill');

      if (vid) {
        vid.muted = isMuted;
        let started = false;
        const hideOverlay = () => {
          if (poster) poster.style.opacity = '0';
          if (loader) loader.style.display = 'none';
        };
        const tryPlay = () => {
          if (curSlot.dataset.paused === '1' || !reelsOpen) return;
          vid.play().then(() => {
            if (!started) {
              started = true;
              preloadNextReelAfterPlaying();
            }
            hideOverlay();
          }).catch(() => {});
        };

        vid.addEventListener('timeupdate', () => {
          if (prog && vid.duration) {
            prog.style.width = `${Math.min(100, (vid.currentTime / vid.duration) * 100)}%`;
          }
        });
        vid.addEventListener('canplaythrough', tryPlay, { once: true });
        vid.addEventListener('playing', () => {
          if (!started) {
            started = true;
            preloadNextReelAfterPlaying();
          }
          hideOverlay();
        });
        vid.addEventListener('waiting', () => { if (loader) loader.style.display = 'flex'; });
        vid.addEventListener('error', () => { if (loader) loader.style.display = 'none'; });
        setTimeout(() => { if (!started && vid.readyState >= 2) tryPlay(); }, 1800);
        tryPlay();
      }
      return;
    }

    if (item.poster) {
      mediaLayer.innerHTML = `<img src="${esc(item.poster)}" alt="" class="w-full h-full object-cover">`;
      preloadNextReelAfterPlaying();
    }
  }

  function renderThreeSlotStage(needsKeyNotice = false) {
    const vp = document.getElementById('tc-reels-viewport');
    if (!vp) return;
    if (mountTimer) clearTimeout(mountTimer);
    const bin = document.getElementById('tc-reels-preload');
    if (bin) bin.innerHTML = '';

    if (!reelsDeck.length) {
      const hint = needsKeyNotice
        ? 'Add your free <code>PEXELS_API_KEY</code> in Vercel Environment Variables to unlock all categories, or add MP4s in <code>reels.json</code>.'
        : 'Tap Refresh or try another category.';
      vp.innerHTML = `
        <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;padding:24px;text-align:center;gap:10px;">
          <i class="fa-solid fa-film text-3xl text-amber-500"></i>
          <div style="font-size:14px;font-weight:800;">No MP4 Reels in This Category</div>
          <p style="font-size:12px;opacity:0.8;max-width:300px;line-height:1.5;">${hint}</p>
        </div>
      `;
      return;
    }

    const prevItem = activeIdx > 0 ? reelsDeck[activeIdx - 1] : null;
    const curItem = reelsDeck[activeIdx];
    const nextItem = activeIdx < reelsDeck.length - 1 ? reelsDeck[activeIdx + 1] : null;

    vp.innerHTML = `
      ${prevItem ? `<div id="tc-slot-prev" class="tc-reel-slot" style="transform:translate3d(0,-100%,0);">${buildSlideInnerHtml(prevItem, activeIdx - 1)}</div>` : ''}
      <div id="tc-slot-cur" class="tc-reel-slot" style="transform:translate3d(0,0,0);">${buildSlideInnerHtml(curItem, activeIdx)}</div>
      ${nextItem ? `<div id="tc-slot-next" class="tc-reel-slot" style="transform:translate3d(0,100%,0);">${buildSlideInnerHtml(nextItem, activeIdx + 1)}</div>` : ''}
    `;

    const amb = document.getElementById('tc-reels-ambient');
    if (amb && curItem?.poster) {
      amb.style.backgroundImage = `url("${curItem.poster.replace(/"/g, '%22')}")`;
    }

    if (nextItem?.poster) { const im = new Image(); im.src = nextItem.poster; }

    mountTimer = setTimeout(mountActivePlayer, 90);
  }

  function stepReel(dir) {
    if (isAnimatingSwipe || !reelsDeck.length) return;
    const targetIdx = activeIdx + dir;
    if (targetIdx < 0 || targetIdx >= reelsDeck.length) return;
    animateToOffset(dir);
  }

  function animateToOffset(dir) {
    const vp = document.getElementById('tc-reels-viewport');
    const curSlot = document.getElementById('tc-slot-cur');
    const targetSlot = document.getElementById(dir > 0 ? 'tc-slot-next' : 'tc-slot-prev');
    if (!vp || !curSlot) return;

    isAnimatingSwipe = true;
    const h = vp.clientHeight || window.innerHeight;
    const ease = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
    curSlot.style.transition = ease;

    if (dir === 0 || !targetSlot) {
      curSlot.style.transform = 'translate3d(0,0,0)';
      const pSlot = document.getElementById('tc-slot-prev');
      const nSlot = document.getElementById('tc-slot-next');
      if (pSlot) { pSlot.style.transition = ease; pSlot.style.transform = 'translate3d(0,-100%,0)'; }
      if (nSlot) { nSlot.style.transition = ease; nSlot.style.transform = 'translate3d(0,100%,0)'; }
      setTimeout(() => { isAnimatingSwipe = false; }, 210);
      return;
    }

    curSlot.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
    targetSlot.style.transition = ease;
    curSlot.style.transform = `translate3d(0, ${dir > 0 ? -h : h}px, 0)`;
    targetSlot.style.transform = 'translate3d(0, 0, 0)';

    setTimeout(() => {
      activeIdx += dir;
      isAnimatingSwipe = false;
      renderThreeSlotStage(false);
    }, 210);
  }

  function bindGpuSwipeHandlers() {
    const vp = document.getElementById('tc-reels-viewport');
    if (!vp) return;

    let dragging = false;
    let startX = 0, startY = 0, startTime = 0;
    let wheelLock = false;
    let lastTouchTime = 0;

    const isBtn = (el) => Boolean(el && el.closest('button, a, .tc-reel-top-hud, .tc-reel-right-rail'));

    const onStart = (x, y, target) => {
      if (isAnimatingSwipe || !reelsDeck.length || isBtn(target)) return;
      dragging = true;
      startX = x;
      startY = y;
      startTime = performance.now();
      ['tc-slot-prev', 'tc-slot-cur', 'tc-slot-next'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.transition = 'none';
      });
    };

    const onMove = (x, y) => {
      if (!dragging || isAnimatingSwipe) return;
      let dy = y - startY;
      if (dy > 0 && activeIdx === 0) dy *= 0.25;
      if (dy < 0 && activeIdx >= reelsDeck.length - 1) dy *= 0.25;

      const h = vp.clientHeight || window.innerHeight;
      const curSlot = document.getElementById('tc-slot-cur');
      const prevSlot = document.getElementById('tc-slot-prev');
      const nextSlot = document.getElementById('tc-slot-next');
      if (curSlot) curSlot.style.transform = `translate3d(0, ${dy}px, 0)`;
      if (prevSlot) prevSlot.style.transform = `translate3d(0, ${-h + dy}px, 0)`;
      if (nextSlot) nextSlot.style.transform = `translate3d(0, ${h + dy}px, 0)`;
    };

    const onEnd = (x, y, target) => {
      if (!dragging) return;
      dragging = false;
      const dy = y - startY;
      const dx = x - startX;
      const elapsed = performance.now() - startTime;
      const h = vp.clientHeight || window.innerHeight;

      if (Math.abs(dy) < 10 && Math.abs(dx) < 10 && elapsed < 350) {
        animateToOffset(0);
        const shield = target?.closest?.('.tc-reel-touch-shield');
        if (shield) window._tcToggleReelPlay(activeIdx, shield);
        return;
      }

      const velocity = Math.abs(dy) / Math.max(1, elapsed);
      const shouldStep = Math.abs(dy) > h * 0.16 || (velocity > 0.35 && Math.abs(dy) > 24);
      if (shouldStep && dy < 0 && activeIdx < reelsDeck.length - 1) {
        animateToOffset(1);
      } else if (shouldStep && dy > 0 && activeIdx > 0) {
        animateToOffset(-1);
      } else {
        animateToOffset(0);
      }
    };

    vp.addEventListener('touchstart', (e) => {
      lastTouchTime = Date.now();
      if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
    }, { passive: true });
    vp.addEventListener('touchmove', (e) => {
      lastTouchTime = Date.now();
      if (dragging && e.touches.length === 1) {
        e.preventDefault();
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });
    vp.addEventListener('touchend', (e) => {
      lastTouchTime = Date.now();
      const t = e.changedTouches[0];
      if (t) onEnd(t.clientX, t.clientY, e.target);
    }, { passive: true });
    vp.addEventListener('touchcancel', () => {
      if (dragging) { dragging = false; animateToOffset(0); }
    });

    vp.addEventListener('mousedown', (e) => {
      if (Date.now() - lastTouchTime < 700 || e.button !== 0) return;
      onStart(e.clientX, e.clientY, e.target);
    });
    window.addEventListener('mousemove', (e) => {
      if (Date.now() - lastTouchTime < 700) return;
      if (dragging && reelsOpen) onMove(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', (e) => {
      if (Date.now() - lastTouchTime < 700) return;
      if (dragging && reelsOpen) onEnd(e.clientX, e.clientY, e.target);
    });

    vp.addEventListener('wheel', (e) => {
      if (!reelsOpen || Math.abs(e.deltaY) < 12) return;
      e.preventDefault();
      if (wheelLock || isAnimatingSwipe) return;
      wheelLock = true;
      stepReel(e.deltaY > 0 ? 1 : -1);
      setTimeout(() => { wheelLock = false; }, 300);
    }, { passive: false });
  }

  async function loadAndRenderReels(forceReload = false) {
    const seq = ++loadSeq;
    const vp = document.getElementById('tc-reels-viewport');
    const icon = document.getElementById('tc-reels-refresh-icon');
    if (!vp) return;

    if (mountTimer) clearTimeout(mountTimer);
    if (icon) icon.classList.add('fa-spin');
    if (forceReload || reelsDeck.length === 0) {
      reelsDeck = [];
      activeIdx = 0;
      vp.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;gap:10px;"><i class="fa-solid fa-spinner fa-spin text-2xl text-blue-500"></i><span style="font-size:12px;opacity:0.8;">Loading Reels...</span></div>`;
    }

    const [manual, apiRes, reelAds] = await Promise.all([
      loadManualReels(),
      loadApiMp4Reels(currentCat),
      loadReelsAds()
    ]);

    if (seq !== loadSeq) return;

    const manualFiltered = currentCat === 'all' || currentCat === 'manual'
      ? manual
      : manual.filter((m) => m.category === currentCat);

    const combined = [...manualFiltered, ...(apiRes.items || [])];
    const finalDeck = [];
    let adIdx = 0;
    combined.forEach((item, i) => {
      finalDeck.push(item);
      if (reelAds.length > 0 && (i + 1) % 5 === 0) {
        finalDeck.push(reelAds[adIdx % reelAds.length]);
        adIdx++;
      }
    });

    reelsDeck = finalDeck;
    activeIdx = 0;
    if (icon) icon.classList.remove('fa-spin');
    renderThreeSlotStage(!apiRes.hasApiKey && currentCat !== 'manual');
  }

  /* =========================================================================
     GLOBAL CONTROLS & NAVIGATION
     ========================================================================= */
  window._tcReelAdClick = trackReelAdClick;

  window._tcToggleReelPlay = function (idx, shieldEl) {
    const slot = document.getElementById('tc-slot-cur');
    if (!slot) return;
    const pulse = shieldEl?.querySelector('.tc-reel-play-pulse');
    const isPaused = slot.dataset.paused === '1';
    const nextPaused = !isPaused;
    slot.dataset.paused = nextPaused ? '1' : '0';

    const vid = slot.querySelector('video');
    if (vid) {
      if (nextPaused) vid.pause();
      else vid.play().catch(() => {});
    }

    if (pulse) {
      pulse.innerHTML = `<i class="fa-solid ${nextPaused ? 'fa-pause' : 'fa-play'}"></i>`;
      pulse.classList.add('show');
      setTimeout(() => pulse.classList.remove('show'), 420);
    }
  };

  window._tcToggleReelMute = function () {
    isMuted = !isMuted;
    document.querySelectorAll('.tc-reel-mute-btn').forEach((btn) => {
      btn.innerHTML = `<i class="fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'}"></i>`;
    });

    const slot = document.getElementById('tc-slot-cur');
    const vid = slot?.querySelector('video');
    if (vid) vid.muted = isMuted;
  };

  window._tcShareReel = async function (idx, btnEl) {
    const item = reelsDeck[idx];
    if (!item) return;
    const url = item.isAd && item.link !== '#advertise'
      ? item.link
      : `${BASE_URL}?reel=${encodeURIComponent(item.id)}`;
    if (navigator.share) {
      try { await navigator.share({ title: item.title, text: item.title, url }); return; } catch {}
    }
    try {
      await navigator.clipboard.writeText(`${item.title}\n${url}`);
      if (btnEl) {
        const old = btnEl.innerHTML;
        btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-400"></i>';
        setTimeout(() => { btnEl.innerHTML = old; }, 1400);
      }
    } catch {}
  };

  window.openReelsHub = function () {
    injectReelsStyles();
    ensureStageDom();
    reelsOpen = true;
    document.body.classList.add('tc-reels-open');
    document.getElementById('tc-reels-stage')?.classList.add('reels-active');

    if (!window.history.state?.tcReels) {
      try { window.history.pushState({ tcReels: true }, ''); } catch {}
    }

    if (reelsDeck.length === 0) loadAndRenderReels(true);
    else renderThreeSlotStage(false);
  };

  function exitReels() {
    if (!reelsOpen) return;
    reelsOpen = false;
    if (mountTimer) clearTimeout(mountTimer);
    const vp = document.getElementById('tc-reels-viewport');
    if (vp) vp.innerHTML = '';
    const bin = document.getElementById('tc-reels-preload');
    if (bin) bin.innerHTML = '';
    document.body.classList.remove('tc-reels-open');
    document.getElementById('tc-reels-stage')?.classList.remove('reels-active');
    if (window.location.search.includes('reel=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (typeof window.switchMainTab === 'function') {
      window.switchMainTab('news');
    }
  }

  function injectReelsTabButton() {
    const nav = document.getElementById('tc-main-nav');
    if (!nav || document.getElementById('tab-btn-reels')) return;

    const btn = document.createElement('button');
    btn.id = 'tab-btn-reels';
    btn.type = 'button';
    btn.className = 'tab-btn flex-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-center';
    btn.style.color = 'var(--text-sub)';
    btn.innerHTML = '<i class="fa-solid fa-clapperboard text-red-500 mr-1"></i><span>Reels</span>';
    btn.onclick = () => window.openReelsHub();

    const moreBtn = document.getElementById('tab-btn-more');
    if (moreBtn) nav.insertBefore(btn, moreBtn);
    else nav.appendChild(btn);
  }

  function init() {
    injectReelsStyles();
    injectReelsTabButton();

    const params = new URLSearchParams(window.location.search);
    const sharedReel = params.get('reel');
    if (sharedReel) {
      setTimeout(() => window.openReelsHub(), 350);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
