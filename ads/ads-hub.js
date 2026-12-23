/* ads/ads-hub.js — Zero-Footprint Media Ads, Timed Promo Cards & Flippable Quick-News Short Videos */
(function () {
  const DEFAULT_ROTATE_SEC = 20;
  let adsCache = [];
  const firstShownAt = {};
  const dismissedIds = new Set();
  let renderTimer = null;
  let tickTimer = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeActionUrl(raw) {
    const s = String(raw || '').trim();
    return /^(https?:\/\/|mailto:|tel:)/i.test(s) ? s : '#';
  }

  function safeMediaUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^(javascript|data|vbscript):/i.test(s)) return '';
    if (/^\.?\/?ads-media\//i.test(s)) return `./ads/${s.replace(/^\.?\/?/, '')}`;
    if (/^ads\//i.test(s)) return `./${s}`;
    if (/^(https?:\/\/|\.\/|\/)/i.test(s)) return s;
    if (/^[a-z0-9_.\-\/]+\.(jpg|jpeg|png|webp|gif|svg|mp4|webm|mov|m4v)$/i.test(s)) {
      return `./ads/ads-media/${s}`;
    }
    return '';
  }

  function getYoutubeId(url) {
    const m = String(url || '').match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/
    );
    return m ? m[1] : '';
  }

  function detectMediaType(ad, url) {
    const explicit = String(ad.mediaType || '').toLowerCase();
    if (explicit === 'video' || explicit === 'image' || explicit === 'youtube') return explicit;
    if (getYoutubeId(url)) return 'youtube';
    if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) return 'video';
    return 'image';
  }

  function isAdActiveNow(ad) {
    if (!ad || ad.active !== true || !ad.title) return false;
    if (dismissedIds.has(String(ad.id || ad.title))) return false;

    const nowMs = Date.now();
    const nowIst = new Date(nowMs + 5.5 * 3600 * 1000);
    const todayIst = nowIst.toISOString().slice(0, 10);
    const hourIst = nowIst.getUTCHours();

    if (ad.startsAt && String(ad.startsAt) > todayIst) return false;
    if (ad.expiresAt && String(ad.expiresAt) < todayIst) return false;
    if (typeof ad.startHour === 'number' && hourIst < ad.startHour) return false;
    if (typeof ad.endHour === 'number' && hourIst > ad.endHour) return false;

    const showSec = Number(ad.showSeconds || 0);
    const repeatSec = Number(ad.repeatEverySeconds || 0);
    if (showSec > 0) {
      if (repeatSec > showSec) {
        const cyclePos = Math.floor(nowMs / 1000) % repeatSec;
        if (cyclePos >= showSec) return false;
      } else {
        const id = String(ad.id || ad.title);
        if (!firstShownAt[id]) firstShownAt[id] = nowMs;
        if (nowMs - firstShownAt[id] >= showSec * 1000) return false;
      }
    }

    return true;
  }

  function getSlotsForAd(ad) {
    if (Array.isArray(ad.slots) && ad.slots.length > 0) {
      return ad.slots.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    }
    return [String(ad.slot || 'sidebar').trim().toLowerCase()];
  }

  function pickAdForSlot(slot) {
    const matching = adsCache.filter((ad) => isAdActiveNow(ad) && getSlotsForAd(ad).includes(slot));
    if (matching.length === 0) return null;
    if (matching.length === 1) return matching[0];
    const rotSec = Math.max(4, Number(matching[0].rotateSeconds || DEFAULT_ROTATE_SEC));
    const idx = Math.floor(Date.now() / (rotSec * 1000)) % matching.length;
    return matching[idx];
  }

  function getActiveAdsForAnySlot(slotNames) {
    const wanted = new Set(slotNames.map((s) => String(s).toLowerCase()));
    const seen = new Set();
    return adsCache.filter((ad) => {
      if (!isAdActiveNow(ad)) return false;
      const matches = getSlotsForAd(ad).some((s) => wanted.has(s));
      if (!matches) return false;
      const key = String(ad.id || ad.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function ensureFlipStyles() {
    if (document.getElementById('tc-ads-flip-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-ads-flip-styles';
    style.textContent = `
      .tc-flip-scene { perspective: 1200px; }
      .tc-flip-card {
        position: relative;
        width: 100%;
        height: 100%;
        min-height: 390px;
        transform-style: preserve-3d;
        transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .tc-flip-card.tc-is-flipped { transform: rotateY(180deg); }
      .tc-flip-face {
        position: relative;
        width: 100%;
        min-height: 390px;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
      }
      .tc-flip-back {
        position: absolute;
        inset: 0;
        transform: rotateY(180deg);
        overflow-y: auto;
      }
      .tc-flip-card.tc-is-flipped .tc-flip-front { pointer-events: none; }
      .tc-flip-card:not(.tc-is-flipped) .tc-flip-back { pointer-events: none; }
    `;
    document.head.appendChild(style);
  }

  window.tcTrackAdClick = function (adId) {
    try {
      if (typeof db !== 'undefined' && typeof firebase !== 'undefined' && adId) {
        db.collection('ad_clicks').doc(String(adId)).set(
          {
            clicks: firebase.firestore.FieldValue.increment(1),
            lastClickedAt: new Date()
          },
          { merge: true }
        ).catch(() => {});
      }
    } catch {}
  };

  window.tcDismissAd = function (adId, slot) {
    dismissedIds.add(String(adId));
    document.getElementById(`tc-ad-slot-${slot}`)?.remove();
  };

  /* Expose active Quick News / Shorts ads for tc-addons.js */
  window.tcGetQuickNewsAds = function () {
    return getActiveAdsForAnySlot(['news', 'shorts']);
  };

  /* Build a 3D Flippable Short Video Ad card for insertion between Quick News swipe cards */
  window.tcBuildFlipShortAdElement = function (adInput, options = {}) {
    ensureFlipStyles();
    const adList = Array.isArray(adInput) ? adInput.filter(Boolean) : [adInput].filter(Boolean);
    if (adList.length === 0) return null;

    let currentIdx = 0;
    const isSlowNet = () => document.body.classList.contains('net-slow') || document.body.classList.contains('net-offline');

    const root = document.createElement('div');
    root.className = `tc-flip-scene w-full select-none ${options.className || ''}`.trim();
    root.dataset.tcShortAd = '1';

    function stopSwipePropagation(el) {
      if (!el) return;
      ['touchstart', 'pointerdown', 'mousedown'].forEach((evt) => {
        el.addEventListener(evt, (e) => e.stopPropagation(), { passive: true });
      });
    }

    function renderFace() {
      const ad = adList[currentIdx];
      const adId = String(ad.id || ad.title);
      const rawMedia = ad.media || ad.video || ad.image || '';
      const url = safeMediaUrl(rawMedia);
      const type = detectMediaType(ad, url);
      const poster = safeMediaUrl(ad.poster || '');
      const actionUrl = safeActionUrl(ad.url);
      const secondaryUrl = safeActionUrl(ad.secondaryUrl);
      const hasPrimary = actionUrl !== '#';
      const hasSecondary = secondaryUrl !== '#';
      const isPortrait = String(ad.aspect || '').toLowerCase() === 'portrait';

      let mediaMarkup = '';
      if (type === 'video' && url) {
        mediaMarkup = `
          <div class="relative w-full ${isPortrait ? 'aspect-[9/14] max-h-[340px]' : 'aspect-video max-h-[260px]'} rounded-2xl overflow-hidden bg-black border" style="border-color: var(--border-color);">
            <video
              class="tc-short-vid w-full h-full object-cover"
              muted
              loop
              playsinline
              preload="${isSlowNet() ? 'none' : 'metadata'}"
              ${poster ? `poster="${esc(poster)}"` : ''}
              src="${esc(url)}">
            </video>
            <div class="absolute top-0 left-0 right-0 h-1 bg-white/20">
              <div class="tc-short-prog h-full bg-amber-400 transition-all duration-150" style="width:0%"></div>
            </div>
            <button type="button" class="tc-short-play-overlay ${isSlowNet() ? 'flex' : 'hidden'} absolute inset-0 items-center justify-center bg-black/45 text-white">
              <span class="px-3.5 py-2 rounded-full bg-black/75 border border-white/25 text-xs font-bold flex items-center gap-2">
                <i class="fa-solid fa-play"></i> Play Short Video
              </span>
            </button>
            <div class="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
              <button type="button" class="tc-short-mute w-8 h-8 rounded-full bg-black/65 text-white border border-white/20 flex items-center justify-center text-xs backdrop-blur-sm" title="Mute / Unmute">
                <i class="fa-solid fa-volume-xmark"></i>
              </button>
            </div>
          </div>
        `;
      } else if (type === 'youtube' && url) {
        const ytId = getYoutubeId(url);
        mediaMarkup = ytId ? `
          <div class="w-full ${isPortrait ? 'aspect-[9/14] max-h-[340px]' : 'aspect-video max-h-[260px]'} rounded-2xl overflow-hidden bg-black border" style="border-color: var(--border-color);">
            <iframe class="w-full h-full border-0" src="https://www.youtube.com/embed/${esc(ytId)}?rel=0&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
          </div>
        ` : '';
      } else if (url) {
        mediaMarkup = `
          <img src="${esc(url)}" alt="${esc(ad.title)}" loading="lazy" class="w-full max-h-[300px] object-cover rounded-2xl border" style="border-color: var(--border-color);">
        `;
      }

      const switcherHtml = adList.length > 1 ? `
        <div class="flex items-center gap-1.5">
          <button type="button" class="tc-short-prev w-6 h-6 rounded-full border flex items-center justify-center text-[10px]" style="border-color: var(--border-color); color: var(--text-main);" title="Previous Ad">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          <span class="text-[10px] font-bold" style="color: var(--text-sub);">${currentIdx + 1}/${adList.length}</span>
          <button type="button" class="tc-short-next w-6 h-6 rounded-full border flex items-center justify-center text-[10px]" style="border-color: var(--border-color); color: var(--text-main);" title="Next Ad">
            <i class="fa-solid fa-chevron-right"></i>
          </button>
        </div>
      ` : '';

      root.innerHTML = `
        <div class="tc-flip-card">
          <!-- FRONT FACE: Short Video / Media -->
          <div class="tc-flip-face tc-flip-front apple-card p-3.5 sm:p-4 rounded-2xl border flex flex-col justify-between gap-2.5" style="border-color: rgba(245, 158, 11, 0.45);">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30">${esc(ad.badge || 'Sponsored')}</span>
                <span class="text-[10px]" style="color: var(--text-sub);">${esc(ad.tag || 'T&C apply')}</span>
              </div>
              <div class="flex items-center gap-2">
                ${switcherHtml}
                <button type="button" class="tc-flip-btn px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1 transition-all" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
                  <span>Details</span>
                  <i class="fa-solid fa-rotate"></i>
                </button>
              </div>
            </div>

            ${mediaMarkup}

            <div>
              <h4 class="text-sm font-extrabold leading-snug" style="color: var(--text-main);">${esc(ad.title)}</h4>
              ${ad.text ? `<p class="text-[11.5px] mt-0.5 line-clamp-2" style="color: var(--text-sub);">${esc(ad.text)}</p>` : ''}
            </div>

            <div class="flex items-center justify-between gap-2 pt-1">
              ${hasPrimary ? `
                <a href="${esc(actionUrl)}" target="_blank" rel="noopener sponsored" onclick="tcTrackAdClick('${esc(adId)}')" class="tc-short-cta flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm transition-all">
                  <span>${esc(ad.cta || 'Know More')}</span>
                  <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                </a>
              ` : ''}
            </div>
          </div>

          <!-- BACK FACE: Offer Details & Dual CTAs -->
          <div class="tc-flip-face tc-flip-back apple-card p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-3" style="border-color: rgba(245, 158, 11, 0.45);">
            <div>
              <div class="flex items-center justify-between gap-2 mb-3">
                <span class="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30">${esc(ad.badge || 'Sponsored')} • Info</span>
                <button type="button" class="tc-flip-back-btn px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
                  <i class="fa-solid fa-rotate-left"></i>
                  <span>Back to Video</span>
                </button>
              </div>
              <h4 class="text-base font-extrabold mb-2" style="color: var(--text-main);">${esc(ad.title)}</h4>
              <p class="text-xs leading-relaxed mb-3" style="color: var(--text-sub);">${esc(ad.backText || ad.text || '')}</p>
              <div class="p-2.5 rounded-xl border text-[11px]" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-sub);">
                <i class="fa-solid fa-circle-info mr-1 text-amber-500"></i> ${esc(ad.tag || 'Partner Highlight • T&C apply')}
              </div>
            </div>

            <div class="flex flex-col gap-2">
              ${hasPrimary ? `
                <a href="${esc(actionUrl)}" target="_blank" rel="noopener sponsored" onclick="tcTrackAdClick('${esc(adId)}')" class="tc-short-cta w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm transition-all">
                  <span>${esc(ad.cta || 'Know More')}</span>
                  <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                </a>
              ` : ''}
              ${hasSecondary ? `
                <a href="${esc(secondaryUrl)}" target="_blank" rel="noopener sponsored" onclick="tcTrackAdClick('${esc(adId)}')" class="tc-short-cta w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);">
                  <span>${esc(ad.secondaryCta || 'More Info')}</span>
                  <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                </a>
              ` : ''}
            </div>
          </div>
        </div>
      `;

      const cardEl = root.querySelector('.tc-flip-card');
      const vid = root.querySelector('.tc-short-vid');
      const prog = root.querySelector('.tc-short-prog');
      const muteBtn = root.querySelector('.tc-short-mute');
      const playOverlay = root.querySelector('.tc-short-play-overlay');
      const flipBtn = root.querySelector('.tc-flip-btn');
      const flipBackBtn = root.querySelector('.tc-flip-back-btn');
      const prevBtn = root.querySelector('.tc-short-prev');
      const nextBtn = root.querySelector('.tc-short-next');

      [muteBtn, playOverlay, flipBtn, flipBackBtn, prevBtn, nextBtn, ...root.querySelectorAll('.tc-short-cta')]
        .forEach(stopSwipePropagation);

      flipBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        cardEl.classList.add('tc-is-flipped');
        if (vid && !vid.paused) vid.pause();
      });

      flipBackBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        cardEl.classList.remove('tc-is-flipped');
        if (vid && !isSlowNet()) vid.play().catch(() => {});
      });

      if (vid) {
        vid.addEventListener('timeupdate', () => {
          if (prog && vid.duration) {
            prog.style.width = `${Math.min(100, (vid.currentTime / vid.duration) * 100)}%`;
          }
        });

        vid.addEventListener('click', (e) => {
          e.stopPropagation();
          if (vid.paused) {
            vid.play().catch(() => {});
            playOverlay?.classList.add('hidden');
            playOverlay?.classList.remove('flex');
          } else {
            vid.pause();
          }
        });

        playOverlay?.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          playOverlay.classList.add('hidden');
          playOverlay.classList.remove('flex');
          vid.play().catch(() => {});
        });

        muteBtn?.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          vid.muted = !vid.muted;
          muteBtn.innerHTML = vid.muted
            ? '<i class="fa-solid fa-volume-xmark"></i>'
            : '<i class="fa-solid fa-volume-high"></i>';
        });
      }

      prevBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        currentIdx = (currentIdx - 1 + adList.length) % adList.length;
        renderFace();
      });

      nextBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        currentIdx = (currentIdx + 1) % adList.length;
        renderFace();
      });

      /* Auto-play when visible in viewport & tab is open; pause when swiped away */
      if (vid && typeof IntersectionObserver !== 'undefined') {
        const io = new IntersectionObserver((entries) => {
          const entry = entries[0];
          const viewShorts = document.getElementById('view-shorts');
          const tabOpen = !viewShorts || !viewShorts.classList.contains('hidden');
          if (entry && entry.isIntersecting && tabOpen && !cardEl.classList.contains('tc-is-flipped')) {
            if (!isSlowNet()) {
              vid.play().catch(() => {
                playOverlay?.classList.remove('hidden');
                playOverlay?.classList.add('flex');
              });
            }
          } else {
            vid.pause();
          }
        }, { threshold: 0.45 });
        io.observe(root);
      }
    }

    renderFace();
    return root;
  };

  /* Expose pre-resolved Quick News / Shorts ads for tc-addons.js */
  window.tcGetQuickNewsAds = function () {
    const wanted = new Set(['news', 'shorts']);
    const seen = new Set();
    return adsCache
      .filter((ad) => {
        if (!isAdActiveNow(ad)) return false;
        const matches = getSlotsForAd(ad).some((s) => wanted.has(s));
        if (!matches) return false;
        const key = String(ad.id || ad.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((ad) => {
        const resolvedMediaUrl = safeMediaUrl(ad.media || ad.video || ad.image || '');
        const resolvedMediaType = detectMediaType(ad, resolvedMediaUrl);
        const youtubeId = resolvedMediaType === 'youtube' ? getYoutubeId(resolvedMediaUrl) : '';
        const resolvedPosterUrl =
          safeMediaUrl(ad.poster || '') ||
          (youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : '') ||
          (resolvedMediaType === 'image' ? resolvedMediaUrl : '');

        return {
          ...ad,
          resolvedMediaUrl,
          resolvedMediaType,
          resolvedPosterUrl,
          youtubeId,
          resolvedUrl: safeActionUrl(ad.url),
          resolvedSecondaryUrl: safeActionUrl(ad.secondaryUrl)
        };
      });
  };

  function buildMediaHtml(ad) {
    const rawMedia = ad.media || ad.video || ad.image || '';
    const url = safeMediaUrl(rawMedia);
    if (!url) return '';

    const type = detectMediaType(ad, url);
    if (type === 'youtube') {
      const ytId = getYoutubeId(url);
      if (!ytId) return '';
      return `
        <div class="w-full aspect-video rounded-xl overflow-hidden mb-2.5 border" style="border-color: var(--border-color); background:#000;">
          <iframe class="w-full h-full border-0" src="https://www.youtube.com/embed/${esc(ytId)}?rel=0&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
        </div>
      `;
    }

if (type === 'video') {
      const poster = safeMediaUrl(ad.poster || '');
      return `
        <div class="relative w-full rounded-xl overflow-hidden mb-2.5 border" style="border-color: var(--border-color); background:#000;">
          <video class="w-full max-h-56 object-cover pointer-events-none" autoplay muted loop playsinline disablepictureinpicture controlslist="nodownload noplaybackrate" preload="metadata" ${poster ? `poster="${esc(poster)}"` : ''}>
            <source src="${esc(url)}" type="video/mp4">
          </video>
          <button type="button" onclick="event.preventDefault(); event.stopPropagation(); const v=this.previousElementSibling; v.muted=!v.muted; this.innerHTML=v.muted?'<i class=\\'fa-solid fa-volume-xmark\\'></i>':'<i class=\\'fa-solid fa-volume-high\\'></i>';" class="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white border border-white/25 flex items-center justify-center text-[11px]" title="Mute / Unmute">
            <i class="fa-solid fa-volume-xmark"></i>
          </button>
        </div>
      `;
    }    
    
    return `
      <img src="${esc(url)}" alt="${esc(ad.title)}" loading="lazy" onerror="this.style.display='none'" class="w-full max-h-52 object-cover rounded-xl mb-2.5 border" style="border-color: var(--border-color);">
    `;
  }

  function buildCardHtml(ad, slot) {
    const adId = String(ad.id || ad.title);
    const badge = ad.badge || 'Sponsored';
    const actionUrl = safeActionUrl(ad.url);
    const hasLink = actionUrl !== '#';
    const isExt = /^https?:\/\//i.test(actionUrl);
    const mediaHtml = buildMediaHtml(ad);

    return `
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30">${esc(badge)}</span>
        <div class="flex items-center gap-2">
          <span class="text-[10px]" style="color: var(--text-sub);">${esc(ad.tag || 'Partner Highlight')}</span>
          ${ad.dismissible !== false ? `<button type="button" onclick="event.preventDefault(); tcDismissAd('${esc(adId)}', '${esc(slot)}')" class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] opacity-65 hover:opacity-100" style="background-color: var(--bg-card); color: var(--text-sub);" title="Hide"><i class="fa-solid fa-xmark"></i></button>` : ''}
        </div>
      </div>
      ${mediaHtml}
      <h4 class="text-xs sm:text-sm font-extrabold mb-1" style="color: var(--text-main);">${esc(ad.title)}</h4>
      ${ad.text ? `<p class="text-[11.5px] leading-relaxed mb-2.5" style="color: var(--text-sub);">${esc(ad.text)}</p>` : ''}
      ${hasLink ? `
        <a href="${esc(actionUrl)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-sm transition-all">
          <span>${esc(ad.cta || 'Know More')}</span>
          <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
        </a>
      ` : ''}
    `;
  }

  function mountSlot(slot, mountFn) {
    const ad = pickAdForSlot(slot);
    const elId = `tc-ad-slot-${slot}`;
    const existing = document.getElementById(elId);

    if (!ad) {
      if (existing) existing.remove();
      return;
    }

    const adKey = `${ad.id || ad.title}::${ad.media || ad.image || ''}`;
    if (existing && existing.dataset.tcAdKey === adKey) return;
    if (existing) existing.remove();

    mountFn(ad, elId, adKey);
  }

  function createStyledWrapper(elId, adKey, extraClass, useCardSurface = false) {
    const el = document.createElement('div');
    el.id = elId;
    el.dataset.tcAdKey = adKey;
    el.className = extraClass;
    if (!useCardSurface) {
      el.style.backgroundColor = 'var(--bg-sub)';
      el.style.borderColor = 'rgba(245, 158, 11, 0.38)';
    }
    return el;
  }

  function findDynamicTabContainer(keyword) {
    const mainCol = document.querySelector('main .lg\\:col-span-8');
    if (!mainCol) return null;
    return Array.from(mainCol.children).find(
      (el) => el.id && el.id.toLowerCase().includes(keyword)
    ) || null;
  }

  function findBulletinsCardInHome() {
    const viewNews = document.getElementById('view-news');
    if (!viewNews) return null;
    const headings = Array.from(viewNews.querySelectorAll('h2, h3'));
    const h = headings.find((el) => /bulletins/i.test(el.textContent || ''));
    return h ? h.closest('.apple-card') : null;
  }

  function renderAllSlots() {
    mountSlot('sidebar', (ad, elId, adKey) => {
      const sidebar = document.querySelector('main .lg\\:col-span-4');
      if (!sidebar) return;
      const box = createStyledWrapper(elId, adKey, 'apple-card p-4', true);
      box.innerHTML = buildCardHtml(ad, 'sidebar');
      sidebar.appendChild(box);
    });

    mountSlot('home-top', (ad, elId, adKey) => {
      const viewNews = document.getElementById('view-news');
      if (!viewNews || !viewNews.firstElementChild) return;
      const box = createStyledWrapper(elId, adKey, 'apple-card p-4 border border-amber-500/30', true);
      box.innerHTML = buildCardHtml(ad, 'home-top');
      viewNews.firstElementChild.insertAdjacentElement('afterend', box);
    });

    const feedAd = pickAdForSlot('feed') || pickAdForSlot('headlines');
    const feedEl = document.getElementById('news-feed-container');
    if (!feedAd || !feedEl || /Querying real-time RSS/i.test(feedEl.textContent || '')) {
      document.getElementById('tc-ad-slot-feed')?.remove();
    } else {
      const adKey = `${feedAd.id || feedAd.title}::${feedAd.media || feedAd.image || ''}`;
      const ex = document.getElementById('tc-ad-slot-feed');
      if (!ex || ex.dataset.tcAdKey !== adKey) {
        ex?.remove();
        const box = createStyledWrapper('tc-ad-slot-feed', adKey, 'p-3.5 rounded-2xl border', false);
        box.innerHTML = buildCardHtml(feedAd, 'feed');
        const anchor = feedEl.children[3] || feedEl.lastElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else feedEl.appendChild(box);
      }
    }

    mountSlot('bulletins', (ad, elId, adKey) => {
      const bulCard = findBulletinsCardInHome();
      if (!bulCard) return;
      const box = createStyledWrapper(elId, adKey, 'mt-3 p-3.5 rounded-2xl border', false);
      box.innerHTML = buildCardHtml(ad, 'bulletins');
      bulCard.appendChild(box);
    });

    mountSlot('wanted-home', (ad, elId, adKey) => {
      const strip = document.getElementById('wanted-home-strip');
      if (!strip || !strip.parentElement) return;
      const box = createStyledWrapper(elId, adKey, 'mt-3 p-3.5 rounded-2xl border', false);
      box.innerHTML = buildCardHtml(ad, 'wanted-home');
      strip.insertAdjacentElement('afterend', box);
    });

    mountSlot('wanted', (ad, elId, adKey) => {
      const dir = document.getElementById('wanted-directory-container');
      if (!dir || /Fetching verified/i.test(dir.textContent || '')) return;
      const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-2xl border mb-3', false);
      box.innerHTML = buildCardHtml(ad, 'wanted');
      dir.insertAdjacentElement('afterbegin', box);
    });

    mountSlot('press', (ad, elId, adKey) => {
      const press = document.getElementById('press-feed-container');
      if (!press || /Loading official/i.test(press.textContent || '')) return;
      const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-2xl border', false);
      box.innerHTML = buildCardHtml(ad, 'press');
      const anchor = press.children[2] || press.lastElementChild;
      if (anchor) anchor.insertAdjacentElement('afterend', box);
      else press.appendChild(box);
    });

    mountSlot('jobs', (ad, elId, adKey) => {
      const jobs = document.getElementById('job-listings-container');
      if (!jobs || /Loading live verified/i.test(jobs.textContent || '')) return;
      const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-2xl border mb-3', false);
      box.innerHTML = buildCardHtml(ad, 'jobs');
      const anchor = jobs.children[1] || jobs.firstElementChild;
      if (anchor) anchor.insertAdjacentElement('afterend', box);
      else jobs.appendChild(box);
    });

    mountSlot('video', (ad, elId, adKey) => {
      const tvCard = document.getElementById('tv-main-card');
      if (!tvCard) return;
      const box = createStyledWrapper(elId, adKey, 'mt-4 p-3.5 rounded-2xl border', false);
      box.innerHTML = buildCardHtml(ad, 'video');
      tvCard.appendChild(box);
    });

    mountSlot('radar', (ad, elId, adKey) => {
      const radarCard = document.querySelector('#view-osint .apple-card');
      if (!radarCard) return;
      const box = createStyledWrapper(elId, adKey, 'mt-4 p-3.5 rounded-2xl border', false);
      box.innerHTML = buildCardHtml(ad, 'radar');
      radarCard.appendChild(box);
    });

    mountSlot('epaper', (ad, elId, adKey) => {
      const paper = document.querySelector('#view-epaper .tc-epaper-paper');
      if (!paper) return;
      const box = createStyledWrapper(elId, adKey, 'mb-4 p-3.5 rounded-xl border font-sans', false);
      box.innerHTML = buildCardHtml(ad, 'epaper');
      const masthead = paper.querySelector('.tc-epaper-masthead');
      if (masthead) masthead.insertAdjacentElement('afterend', box);
      else paper.insertAdjacentElement('afterbegin', box);
    });

    mountSlot('research', (ad, elId, adKey) => {
      const resSec = findDynamicTabContainer('research');
      if (!resSec) return;
      const box = createStyledWrapper(elId, adKey, 'apple-card p-4 border border-amber-500/30', true);
      box.innerHTML = buildCardHtml(ad, 'research');
      resSec.appendChild(box);
    });

    mountSlot('corporate', (ad, elId, adKey) => {
      const corpSec = findDynamicTabContainer('corporate');
      if (!corpSec) return;
      const box = createStyledWrapper(elId, adKey, 'apple-card p-4 border border-amber-500/30', true);
      box.innerHTML = buildCardHtml(ad, 'corporate');
      corpSec.appendChild(box);
    });
  }

  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(renderAllSlots, 90);
  }

  function startObservers() {
    if (typeof MutationObserver === 'undefined') return;
    const targets = [
      document.getElementById('news-feed-container'),
      document.getElementById('wanted-directory-container'),
      document.getElementById('press-feed-container'),
      document.getElementById('job-listings-container'),
      document.getElementById('view-news'),
      document.getElementById('view-epaper'),
      document.querySelector('main .lg\\:col-span-8')
    ].filter(Boolean);

    const obs = new MutationObserver((mutations) => {
      const isOwn = mutations.every((m) =>
        Array.from(m.addedNodes).every((n) => n.nodeType === 1 && String(n.id || '').startsWith('tc-ad-slot-')) &&
        Array.from(m.removedNodes).every((n) => n.nodeType === 1 && String(n.id || '').startsWith('tc-ad-slot-'))
      );
      if (!isOwn && adsCache.length > 0) scheduleRender();
    });

    targets.forEach((t) => obs.observe(t, { childList: true }));
  }

  async function initAds() {
    try {
      const res = await fetch(`./ads/ads.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const raw = await res.json();
      adsCache = Array.isArray(raw) ? raw.filter((a) => a && a.active === true) : [];
    } catch {
      adsCache = [];
    }

    if (adsCache.length === 0) return;

    renderAllSlots();
    startObservers();
    window.dispatchEvent(new CustomEvent('tc-ads-ready', { detail: { count: adsCache.length } }));

    const needsTimer = adsCache.some(
      (a) => a.showSeconds || a.repeatEverySeconds || a.startHour != null || a.endHour != null || adsCache.length > 1
    );
    if (needsTimer && !tickTimer) {
      tickTimer = setInterval(renderAllSlots, 2000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAds);
  } else {
    initAds();
  }
})();
