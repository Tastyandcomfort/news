/* reels-hub.js — Butter-Smooth Minimal Reels Player (All-YouTube Shorts + Manual MP4s + Reels Ads) */
(function () {
  const REELS_API = 'https://news-lemon-two.vercel.app/api/reels';
  const BASE_URL = 'https://tastyandcomfort.github.io/news/';

  const REEL_CATEGORIES = [
    { id: 'all', label: 'All' },
    { id: 'trending', label: 'Trending' },
    { id: 'entertainment', label: 'Entertainment' },
    { id: 'tech', label: 'Tech' },
    { id: 'sports', label: 'Sports' },
    { id: 'comedy', label: 'Comedy' },
    { id: 'telangana', label: 'Telangana' },
    { id: 'india', label: 'India' },
    { id: 'world', label: 'World' },
    { id: 'space', label: 'Space' },
    { id: 'manual', label: 'T&C Clips' }
  ];

  let reelsOpen = false;
  let currentCat = 'all';
  let reelsDeck = [];
  let activeSlideIdx = 0;
  let isMuted = true;
  let slideObserver = null;
  let mountDebounceTimer = null;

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

  function getYoutubeId(url) {
    const m = String(url || '').match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/
    );
    return m ? m[1] : '';
  }

  function timeAgo(isoStr) {
    const ts = Date.parse(isoStr || '');
    if (!ts || isNaN(ts)) return 'Latest';
    const mins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  /* =========================================================================
     STYLES & FULLSCREEN STAGE DOM
     ========================================================================= */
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
        transition: background-image 0.3s ease;
      }

      .tc-reels-shell {
        position: relative;
        z-index: 2;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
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

      .tc-reels-scroller {
        width: 100%;
        height: 100%;
        overflow-y: auto;
        scroll-snap-type: y mandatory;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;
        scrollbar-width: none;
      }
      .tc-reels-scroller::-webkit-scrollbar { display: none; }

      .tc-reel-slide {
        position: relative;
        width: 100%;
        height: 100%;
        scroll-snap-align: start;
        scroll-snap-stop: always;
        background: #000;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .tc-reel-media-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: #000;
      }

      /* Transparent Touch Shield prevents YouTube iframe from blocking finger swipes */
      .tc-reel-touch-shield {
        position: absolute;
        inset: 0;
        z-index: 12;
        background: transparent;
        touch-action: pan-y;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .tc-reel-play-pulse {
        width: 58px;
        height: 58px;
        border-radius: 9999px;
        background: rgba(0, 0, 0, 0.62);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        opacity: 0;
        transform: scale(0.8);
        transition: opacity 0.2s ease, transform 0.2s ease;
        pointer-events: none;
      }
      .tc-reel-play-pulse.show {
        opacity: 1;
        transform: scale(1);
      }

      .tc-reel-top-hud {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        z-index: 25;
        padding: calc(10px + env(safe-area-inset-top)) 12px 14px;
        background: linear-gradient(to bottom, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.35) 65%, transparent 100%);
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
        color: rgba(255, 255, 255, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.18);
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .tc-reel-cat-pill.active {
        background: #0071e3;
        border-color: #0071e3;
        color: #ffffff;
      }

      /* Clean minimal right controls (Only Mute & Share) */
      .tc-reel-right-rail {
        position: absolute;
        right: 12px;
        bottom: calc(20px + env(safe-area-inset-bottom));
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
        transition: transform 0.15s ease;
      }
      .tc-reel-rail-btn:active { transform: scale(0.9); }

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
              <span style="font-size:12px;font-weight:900;letter-spacing:0.5px;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,0.6);">
                T&amp;C REELS
              </span>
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
          <div class="tc-reels-scroller" id="tc-reels-scroller"></div>
        </div>
        <div class="tc-reels-desktop-arrows">
          <button type="button" id="tc-reels-prev" class="tc-reel-desktop-arrow" title="Previous Reel"><i class="fa-solid fa-chevron-up"></i></button>
          <button type="button" id="tc-reels-next" class="tc-reel-desktop-arrow" title="Next Reel"><i class="fa-solid fa-chevron-down"></i></button>
        </div>
      </div>
    `);

    document.getElementById('tc-reels-exit').addEventListener('click', exitReels);
    document.getElementById('tc-reels-refresh').addEventListener('click', () => loadAndRenderReels(true));
    document.getElementById('tc-reels-prev').addEventListener('click', () => scrollToSlide(activeSlideIdx - 1));
    document.getElementById('tc-reels-next').addEventListener('click', () => scrollToSlide(activeSlideIdx + 1));

    document.getElementById('tc-reels-cats').addEventListener('click', (e) => {
      const btn = e.target.closest('.tc-reel-cat-pill');
      if (!btn) return;
      currentCat = btn.dataset.rcat || 'all';
      document.querySelectorAll('#tc-reels-cats .tc-reel-cat-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.rcat === currentCat);
      });
      loadAndRenderReels(true);
    });

    document.addEventListener('keydown', (e) => {
      if (!reelsOpen) return;
      if (e.key === 'Escape') exitReels();
      else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); scrollToSlide(activeSlideIdx + 1); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); scrollToSlide(activeSlideIdx - 1); }
    });

    window.addEventListener('popstate', () => {
      if (reelsOpen) exitReels();
    });
  }

  /* =========================================================================
     DATA SOURCES: MANUAL reels.json + LIVE /api/reels + NASA FALLBACK + ADS
     ========================================================================= */
  async function loadManualReels() {
    try {
      const res = await fetch(`./reels.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return [];
      const raw = await res.json();
      const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : []);
      return arr
        .filter((r) => r && r.active !== false && (r.media || r.video || r.youtubeId))
        .map((r, i) => {
          const ytId = r.youtubeId || getYoutubeId(r.media || r.video || r.url || '');
          const mp4 = ytId ? '' : safeMediaPath(r.media || r.video || '', 'reels-media');
          return {
            id: String(r.id || `manual-${i}`),
            type: ytId ? 'youtube' : 'mp4',
            youtubeId: ytId,
            mp4Url: mp4,
            poster: safeMediaPath(r.poster || r.thumb || '', 'reels-media') || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : ''),
            title: r.title || 'T&C Reel',
            channel: r.channel || r.source || 'T&C Originals',
            category: String(r.category || 'manual').toLowerCase(),
            publishedAt: r.publishedAt || '',
            link: r.url || (ytId ? `https://www.youtube.com/shorts/${ytId}` : BASE_URL),
            isManual: true
          };
        });
    } catch {
      return [];
    }
  }

  async function loadYoutubeReels(category) {
    if (category === 'manual') return [];
    try {
      const res = await fetch(`${REELS_API}?category=${encodeURIComponent(category)}&_ts=${Date.now()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.items) && data.items.length > 0) {
          return data.items.map((it) => ({
            id: String(it.id || it.youtubeId),
            type: 'youtube',
            youtubeId: it.youtubeId,
            mp4Url: '',
            poster: it.thumb || `https://i.ytimg.com/vi/${it.youtubeId}/hqdefault.jpg`,
            title: it.title || 'YouTube Short',
            channel: it.channel || 'YouTube Shorts',
            category: it.category || category,
            publishedAt: it.publishedAt || '',
            link: it.link || `https://www.youtube.com/shorts/${it.youtubeId}`
          }));
        }
      }
    } catch {}

    if (category === 'all' || category === 'space') {
      try {
        const nRes = await fetch('https://images-api.nasa.gov/search?q=rocket%20launch%20earth&media_type=video&page_size=8');
        if (nRes.ok) {
          const nd = await nRes.json();
          const col = (nd?.collection?.items || []).slice(0, 6);
          const resolved = await Promise.all(col.map(async (it) => {
            const d = it.data?.[0];
            if (!d?.nasa_id || !it.href) return null;
            try {
              const mRes = await fetch(it.href);
              const files = await mRes.json();
              const mp4 = (Array.isArray(files) ? files : []).find((u) => /\.mp4$/i.test(u) && /mobile|small|medium/i.test(u))
                || (Array.isArray(files) ? files : []).find((u) => /\.mp4$/i.test(u));
              if (!mp4) return null;
              return {
                id: `nasa-${d.nasa_id}`,
                type: 'mp4',
                youtubeId: '',
                mp4Url: mp4.replace(/^http:\/\//i, 'https://'),
                poster: it.links?.[0]?.href || '',
                title: d.title || 'NASA Space Clip',
                channel: 'NASA Media',
                category: 'space',
                publishedAt: d.date_created || '',
                link: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`
              };
            } catch { return null; }
          }));
          return resolved.filter(Boolean);
        }
      } catch {}
    }

    return [];
  }

  function isAdCurrentlyActive(ad) {
    if (!ad || ad.active !== true || !ad.title) return false;
    const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
    const todayIst = nowIst.toISOString().slice(0, 10);
    const hrIst = nowIst.getUTCHours();
    if (ad.startsAt && String(ad.startsAt) > todayIst) return false;
    if (ad.expiresAt && String(ad.expiresAt) < todayIst) return false;
    if (typeof ad.startHour === 'number' && hrIst < ad.startHour) return false;
    if (typeof ad.endHour === 'number' && hrIst > ad.endHour) return false;
    const slots = Array.isArray(ad.slots)
      ? ad.slots.map((s) => String(s).toLowerCase())
      : [String(ad.slot || '').toLowerCase()];
    return slots.includes('reels');
  }

  async function loadReelsAds() {
    if (typeof window.tcGetAdsForSlot === 'function') {
      return window.tcGetAdsForSlot('reels').map((ad, i) => ({
        id: String(ad.id || `reel-ad-${i}`),
        isAd: true,
        type: ad.resolvedMediaType === 'youtube' ? 'youtube' : (ad.resolvedMediaType === 'image' ? 'image' : 'mp4'),
        youtubeId: ad.youtubeId || '',
        mp4Url: ad.resolvedMediaType === 'video' ? ad.resolvedMediaUrl : '',
        poster: ad.resolvedPosterUrl || '',
        title: ad.title,
        summary: ad.text || '',
        channel: ad.badge || 'Sponsored',
        cta: ad.cta || 'Know More',
        link: ad.resolvedUrl || '#'
      }));
    }
    try {
      const res = await fetch(`./ads/ads.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return [];
      const raw = await res.json();
      const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.ads) ? raw.ads : []);
      return arr.filter(isAdCurrentlyActive).map((ad, i) => {
        const mediaRaw = ad.media || ad.video || ad.image || '';
        const ytId = getYoutubeId(mediaRaw);
        const resolvedMedia = ytId ? '' : safeMediaPath(mediaRaw, 'ads/ads-media');
        const isImg = !ytId && /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(resolvedMedia);
        return {
          id: String(ad.id || `reel-ad-${i}`),
          isAd: true,
          type: ytId ? 'youtube' : (isImg ? 'image' : 'mp4'),
          youtubeId: ytId,
          mp4Url: isImg ? '' : resolvedMedia,
          poster: safeMediaPath(ad.poster || (isImg ? resolvedMedia : ''), 'ads/ads-media'),
          title: ad.title,
          summary: ad.text || '',
          channel: ad.badge || 'Sponsored',
          cta: ad.cta || 'Know More',
          link: safeUrl(ad.url)
        };
      });
    } catch {
      return [];
    }
  }

  function trackReelAdClick(adId) {
    if (typeof window.tcTrackAdClick === 'function') {
      window.tcTrackAdClick(adId);
    }
  }

  /* =========================================================================
     MINIMAL CLEAN SLIDES & DEBOUNCED 1-ACTIVE-PLAYER MOUNTING
     ========================================================================= */
  function buildSlideShellHtml(item, idx) {
    const thumbHtml = item.poster
      ? `<img src="${esc(item.poster)}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.92;">`
      : `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#0f172a,#1e3a8a);display:flex;align-items:center;justify-content:center;"><i class="fa-solid fa-play text-white/40 text-4xl"></i></div>`;

    const badge = item.isAd
      ? `<span style="display:inline-block;padding:3px 9px;border-radius:9999px;background:#f59e0b;color:#111827;font-size:9.5px;font-weight:900;text-transform:uppercase;margin-bottom:6px;">${esc(item.channel)}</span>`
      : `<span style="display:inline-block;font-size:11px;font-weight:700;color:rgba(255,255,255,0.82);margin-bottom:4px;">${esc(item.channel)} • ${esc(timeAgo(item.publishedAt))}</span>`;

    const isAdvertise = item.link === '#advertise';
    const ctaHtml = item.isAd && item.link !== '#'
      ? `<a href="${esc(item.link)}" ${isAdvertise ? '' : 'target="_blank" rel="noopener sponsored"'} onclick="${isAdvertise ? `event.preventDefault(); window._tcReelAdClick('${esc(item.id)}'); window.openAdvertiseModal && openAdvertiseModal();` : `window._tcReelAdClick('${esc(item.id)}')`}" style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:8px 14px;border-radius:10px;background:#0071e3;color:#fff;font-size:12px;font-weight:800;text-decoration:none;">${esc(item.cta)} <i class="fa-solid ${isAdvertise ? 'fa-bullhorn' : 'fa-arrow-up-right-from-square'} text-[10px]"></i></a>`
      : '';

    return `
      <div class="tc-reel-slide" data-slide-idx="${idx}" data-reel-id="${esc(item.id)}">
        <div class="tc-reel-media-layer" data-media-slot="${idx}">
          ${thumbHtml}
        </div>

        <!-- Transparent Shield: Lets fingers swipe cleanly over YouTube iframes + 1-tap Pause/Play -->
        <div class="tc-reel-touch-shield" onclick="window._tcToggleReelPlay(${idx}, this)">
          <div class="tc-reel-play-pulse"><i class="fa-solid fa-play"></i></div>
        </div>

        <!-- Minimal Right Controls: Mute & Share only -->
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
      </div>
    `;
  }

  function mountMediaOnSlide(slideEl, item) {
    const mediaLayer = slideEl.querySelector('.tc-reel-media-layer');
    if (!mediaLayer || mediaLayer.dataset.mounted === '1') return;
    mediaLayer.dataset.mounted = '1';
    slideEl.dataset.paused = '0';

    if (item.isAd && typeof window.tcTrackAdImpression === 'function') {
      window.tcTrackAdImpression(item.id);
    }

    if (item.type === 'youtube' && item.youtubeId) {
      const muteParam = isMuted ? 1 : 0;
      const ytSrc = `https://www.youtube.com/embed/${esc(item.youtubeId)}?autoplay=1&mute=${muteParam}&playsinline=1&controls=0&modestbranding=1&loop=1&playlist=${esc(item.youtubeId)}&rel=0&enablejsapi=1`;
      mediaLayer.innerHTML = `
        ${item.poster ? `<img src="${esc(item.poster)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;">` : ''}
        <iframe class="tc-reel-yt-frame w-full h-full border-0" style="position:relative;z-index:2;opacity:0;transition:opacity 0.25s ease;" onload="this.style.opacity='1';" src="${ytSrc}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      `;
      return;
    }

    if (item.type === 'mp4' && item.mp4Url) {
      mediaLayer.innerHTML = `
        <video class="tc-reel-mp4 w-full h-full object-cover" ${isMuted ? 'muted' : ''} loop playsinline disablepictureinpicture preload="auto" ${item.poster ? `poster="${esc(item.poster)}"` : ''} src="${esc(item.mp4Url)}"></video>
      `;
      const vid = mediaLayer.querySelector('video');
      if (vid) {
        vid.muted = isMuted;
        vid.play().catch(() => {});
      }
      return;
    }

    if (item.poster) {
      mediaLayer.innerHTML = `<img src="${esc(item.poster)}" alt="" class="w-full h-full object-cover">`;
    }
  }

  function unmountMediaOnSlide(slideEl, item) {
    const mediaLayer = slideEl.querySelector('.tc-reel-media-layer');
    if (!mediaLayer || mediaLayer.dataset.mounted !== '1') return;
    mediaLayer.dataset.mounted = '0';

    const vid = mediaLayer.querySelector('video');
    if (vid) { try { vid.pause(); } catch {} }

    mediaLayer.innerHTML = item.poster
      ? `<img src="${esc(item.poster)}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.92;">`
      : `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#0f172a,#1e3a8a);"></div>`;
  }

  function syncAmbientAndMuteIcons(idx) {
    const item = reelsDeck[idx];
    const amb = document.getElementById('tc-reels-ambient');
    if (amb && item?.poster) {
      amb.style.backgroundImage = `url("${item.poster.replace(/"/g, '%22')}")`;
    }
    document.querySelectorAll('.tc-reel-mute-btn').forEach((btn) => {
      btn.innerHTML = `<i class="fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'}"></i>`;
    });
  }

  function attachSlideObserver() {
    if (slideObserver) { slideObserver.disconnect(); slideObserver = null; }
    const scroller = document.getElementById('tc-reels-scroller');
    if (!scroller) return;

    slideObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const slide = entry.target;
          const idx = Number(slide.dataset.slideIdx);
          const item = reelsDeck[idx];
          if (!item) return;

          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            activeSlideIdx = idx;
            syncAmbientAndMuteIcons(idx);
            if (mountDebounceTimer) clearTimeout(mountDebounceTimer);
            mountDebounceTimer = setTimeout(() => {
              if (reelsOpen && activeSlideIdx === idx) {
                mountMediaOnSlide(slide, item);
              }
            }, 120);
          } else if (entry.intersectionRatio < 0.25) {
            unmountMediaOnSlide(slide, item);
          }
        });
      },
      { root: scroller, threshold: [0.15, 0.7] }
    );

    scroller.querySelectorAll('.tc-reel-slide').forEach((s) => slideObserver.observe(s));
  }

  function scrollToSlide(targetIdx) {
    const scroller = document.getElementById('tc-reels-scroller');
    if (!scroller || targetIdx < 0 || targetIdx >= reelsDeck.length) return;
    const target = scroller.querySelector(`.tc-reel-slide[data-slide-idx="${targetIdx}"]`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function loadAndRenderReels(forceReload = false) {
    const scroller = document.getElementById('tc-reels-scroller');
    const icon = document.getElementById('tc-reels-refresh-icon');
    if (!scroller) return;

    if (icon) icon.classList.add('fa-spin');
    if (forceReload || reelsDeck.length === 0) {
      scroller.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;gap:10px;"><i class="fa-solid fa-spinner fa-spin text-2xl text-blue-500"></i><span style="font-size:12px;opacity:0.8;">Loading Reels...</span></div>`;
    }

    const [manual, ytList, reelAds] = await Promise.all([
      loadManualReels(),
      loadYoutubeReels(currentCat),
      loadReelsAds()
    ]);

    const manualFiltered = currentCat === 'all' || currentCat === 'manual'
      ? manual
      : manual.filter((m) => m.category === currentCat);

    const combined = [...manualFiltered, ...ytList];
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
    activeSlideIdx = 0;

    if (icon) icon.classList.remove('fa-spin');

    if (reelsDeck.length === 0) {
      scroller.innerHTML = `
        <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;padding:24px;text-align:center;gap:10px;">
          <i class="fa-solid fa-film text-3xl text-amber-500"></i>
          <div style="font-size:14px;font-weight:800;">No Reels Found Right Now</div>
          <p style="font-size:12px;opacity:0.75;max-width:280px;">Tap Refresh or switch categories above.</p>
        </div>
      `;
      return;
    }

    scroller.innerHTML = reelsDeck.map((item, idx) => buildSlideShellHtml(item, idx)).join('');
    attachSlideObserver();

    const firstSlide = scroller.querySelector('.tc-reel-slide[data-slide-idx="0"]');
    if (firstSlide) {
      mountMediaOnSlide(firstSlide, reelsDeck[0]);
      syncAmbientAndMuteIcons(0);
    }
  }

  /* =========================================================================
     GLOBAL CONTROLS & NAVIGATION INTEGRATION
     ========================================================================= */
  window._tcReelAdClick = trackReelAdClick;

  window._tcToggleReelPlay = function (idx, shieldEl) {
    const slide = shieldEl?.closest('.tc-reel-slide');
    if (!slide) return;
    const pulse = shieldEl.querySelector('.tc-reel-play-pulse');
    const isPaused = slide.dataset.paused === '1';
    const nextPaused = !isPaused;
    slide.dataset.paused = nextPaused ? '1' : '0';

    const vid = slide.querySelector('video');
    if (vid) {
      if (nextPaused) vid.pause();
      else vid.play().catch(() => {});
    }

    const yt = slide.querySelector('.tc-reel-yt-frame');
    if (yt && yt.contentWindow) {
      yt.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: nextPaused ? 'pauseVideo' : 'playVideo', args: [] }),
        '*'
      );
    }

    if (pulse) {
      pulse.innerHTML = `<i class="fa-solid ${nextPaused ? 'fa-pause' : 'fa-play'}"></i>`;
      pulse.classList.add('show');
      setTimeout(() => pulse.classList.remove('show'), 450);
    }
  };

  window._tcToggleReelMute = function () {
    isMuted = !isMuted;
    syncAmbientAndMuteIcons(activeSlideIdx);

    const activeSlide = document.querySelector(`.tc-reel-slide[data-slide-idx="${activeSlideIdx}"]`);
    if (!activeSlide) return;

    const vid = activeSlide.querySelector('video');
    if (vid) vid.muted = isMuted;

    const yt = activeSlide.querySelector('.tc-reel-yt-frame');
    if (yt && yt.contentWindow) {
      const cmd = isMuted ? 'mute' : 'unMute';
      yt.contentWindow.postMessage(JSON.stringify({ event: 'command', func: cmd, args: [] }), '*');
    }
  };

  window._tcShareReel = async function (idx, btnEl) {
    const item = reelsDeck[idx];
    if (!item) return;
    const url = item.isAd && item.link !== '#advertise'
      ? item.link
      : `${BASE_URL}?reel=${encodeURIComponent(item.youtubeId || item.id)}`;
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

  function pauseAllReels() {
    if (mountDebounceTimer) clearTimeout(mountDebounceTimer);
    document.querySelectorAll('#tc-reels-scroller .tc-reel-slide').forEach((s) => {
      const idx = Number(s.dataset.slideIdx);
      if (reelsDeck[idx]) unmountMediaOnSlide(s, reelsDeck[idx]);
    });
  }

  window.openReelsHub = function () {
    injectReelsStyles();
    ensureStageDom();
    reelsOpen = true;
    document.body.classList.add('tc-reels-open');
    document.getElementById('tc-reels-stage')?.classList.add('reels-active');

    if (!window.history.state?.tcReels) {
      try { window.history.pushState({ tcReels: true }, ''); } catch {}
    }

    if (reelsDeck.length === 0) {
      loadAndRenderReels(true);
    } else {
      const s = document.querySelector(`.tc-reel-slide[data-slide-idx="${activeSlideIdx}"]`);
      if (s && reelsDeck[activeSlideIdx]) mountMediaOnSlide(s, reelsDeck[activeSlideIdx]);
    }
  };

  function exitReels() {
    if (!reelsOpen) return;
    reelsOpen = false;
    pauseAllReels();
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
      setTimeout(() => {
        window.openReelsHub();
        if (/^[a-zA-Z0-9_-]{11}$/.test(sharedReel)) {
          reelsDeck.unshift({
            id: sharedReel,
            type: 'youtube',
            youtubeId: sharedReel,
            mp4Url: '',
            poster: `https://i.ytimg.com/vi/${sharedReel}/hqdefault.jpg`,
            title: 'Shared T&C Reel',
            channel: 'T&C Reels',
            category: 'all',
            publishedAt: new Date().toISOString(),
            link: `https://www.youtube.com/shorts/${sharedReel}`
          });
        }
      }, 350);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
