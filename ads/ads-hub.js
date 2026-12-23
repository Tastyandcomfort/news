/* ads/ads-hub.js — High-Performance Lazy & Viewport-Aware Inline Ads + JSON Settings */
(function () {
  const DEFAULT_SETTINGS = {
    defaultRotateSeconds: 20,
    quickNewsEveryCards: 4,
    wantedSlideSeconds: 4.5,
    wantedYoutubeSlideSeconds: 15,
    wantedMaxVideoSeconds: 90
  };

  let adSettings = { ...DEFAULT_SETTINGS };
  let adsCache = [];
  const firstShownAt = {};
  const dismissedIds = new Set();
  let renderTimer = null;
  let tickTimer = null;
  const observedDynamicRoots = new WeakSet();
  const observedTabAttrs = new WeakSet();
  let videoObserver = null;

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

  function isContainerVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('.hidden')) return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  }

  function isSlowNetwork() {
    return document.body.classList.contains('net-slow') || document.body.classList.contains('net-offline');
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
    return [String(ad.slot || 'feed').trim().toLowerCase()];
  }

  function resolveAd(ad) {
    const resolvedMediaUrl = safeMediaUrl(ad.media || ad.video || ad.image || '');
    const resolvedMediaType = detectMediaType(ad, resolvedMediaUrl);
    const youtubeId = resolvedMediaType === 'youtube' ? getYoutubeId(resolvedMediaUrl) : '';
    const isYtShort = /youtube\.com\/shorts\//i.test(resolvedMediaUrl);
    const rawAspect = String(ad.aspect || (isYtShort ? 'portrait' : 'auto')).toLowerCase();
    const resolvedPosterUrl =
      safeMediaUrl(ad.poster || '') ||
      (youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : '') ||
      (resolvedMediaType === 'image' ? resolvedMediaUrl : '');

    return {
      ...ad,
      aspect: rawAspect,
      muteButton: ad.muteButton !== false,
      slideSeconds: Number(ad.slideSeconds || 0),
      resolvedMediaUrl,
      resolvedMediaType,
      resolvedPosterUrl,
      youtubeId,
      resolvedUrl: safeActionUrl(ad.url),
      resolvedSecondaryUrl: safeActionUrl(ad.secondaryUrl)
    };
  }

  function getActiveAdsForSlots(slotList) {
    const wanted = new Set((Array.isArray(slotList) ? slotList : [slotList]).map((s) => String(s).toLowerCase()));
    const seen = new Set();
    return adsCache
      .filter((ad) => {
        if (!isAdActiveNow(ad)) return false;
        if (!getSlotsForAd(ad).some((s) => wanted.has(s))) return false;
        const key = String(ad.id || ad.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(resolveAd);
  }

  function pickAdForSlots(slotList) {
    const matching = getActiveAdsForSlots(slotList);
    if (matching.length === 0) return null;
    if (matching.length === 1) return matching[0];
    const rotSec = Math.max(5, Number(matching[0].rotateSeconds || adSettings.defaultRotateSeconds));
    const idx = Math.floor(Date.now() / (rotSec * 1000)) % matching.length;
    return matching[idx];
  }

  function ensureVideoObserver() {
    if (videoObserver || typeof IntersectionObserver === 'undefined') return;
    videoObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const vid = entry.target;
        if (!vid || vid.tagName !== 'VIDEO') return;
        if (entry.isIntersecting && isContainerVisible(vid) && !isSlowNetwork() && !document.hidden) {
          vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      });
    }, { threshold: 0.25 });
  }

  function watchVideosIn(rootEl) {
    if (!rootEl) return;
    ensureVideoObserver();
    rootEl.querySelectorAll('video').forEach((vid) => {
      if (videoObserver) videoObserver.observe(vid);
    });
  }

  function pauseHiddenSlotVideos() {
    document.querySelectorAll('[id^="tc-ad-slot-"] video, #text-view video').forEach((vid) => {
      if (!isContainerVisible(vid) || document.hidden) {
        try { vid.pause(); } catch {}
      }
    });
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
    if (slot === 'video') {
      const tvBox = document.getElementById('text-view');
      if (tvBox && tvBox.dataset.origHtml) {
        tvBox.innerHTML = tvBox.dataset.origHtml;
        tvBox.className = tvBox.dataset.origClass || 'p-6 rounded-xl text-center text-xs';
        delete tvBox.dataset.tcAdKey;
      }
      return;
    }
    document.getElementById(`tc-ad-slot-${slot}`)?.remove();
    if (slot === 'wanted-home' && typeof window.renderWantedHomeStrip === 'function') {
      window.renderWantedHomeStrip();
    }
  };

  /* Expose settings & pre-resolved ads to index.html and tc-addons.js */
  window.tcGetAdSettings = function () {
    return { ...adSettings };
  };

  window.tcGetAdsForSlot = function (slot) {
    return getActiveAdsForSlots(Array.isArray(slot) ? slot : [slot]);
  };

  window.tcGetQuickNewsAds = function () {
    return getActiveAdsForSlots(['news', 'shorts']);
  };

  function getNormalSlotFrameClass(aspect, isYoutube = false, compact = false) {
    if (compact) {
      return isYoutube
        ? 'w-28 sm:w-36 aspect-video rounded-xl overflow-hidden border bg-black flex-shrink-0'
        : 'w-28 sm:w-36 h-20 sm:h-24 rounded-xl overflow-hidden border bg-black relative flex-shrink-0';
    }
    if (aspect === 'portrait') {
      return 'w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-black relative';
    }
    if (aspect === 'square') {
      return 'w-full max-w-[320px] mx-auto aspect-square rounded-xl overflow-hidden mb-2.5 border bg-black relative';
    }
    return isYoutube
      ? 'w-full aspect-video rounded-xl overflow-hidden mb-2.5 border bg-black'
      : 'w-full rounded-xl overflow-hidden mb-2.5 border bg-black relative';
  }

  function buildMediaHtml(ad, compact = false) {
    const url = ad.resolvedMediaUrl;
    if (!url) return '';
    const type = ad.resolvedMediaType;
    const aspect = ad.aspect || 'auto';

    if (type === 'youtube') {
      const ytId = ad.youtubeId;
      if (!ytId) return '';
      return `
        <div class="${getNormalSlotFrameClass(aspect, true, compact)}" style="border-color: var(--border-color);">
          <iframe class="w-full h-full border-0" src="https://www.youtube.com/embed/${esc(ytId)}?rel=0&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
        </div>
      `;
    }

    if (type === 'video') {
      const poster = ad.resolvedPosterUrl;
      const showControls = ad.controls === true && !compact;
      const showMute = !showControls && ad.muteButton !== false && !compact;
      const frameClass = getNormalSlotFrameClass(aspect, false, compact);
      const vidClass = compact
        ? 'w-full h-full object-cover'
        : (aspect === 'portrait' || aspect === 'square' ? 'w-full h-full object-cover' : 'w-full max-h-56 object-cover');

      const autoDetectAttr = !compact && aspect === 'auto'
        ? `onloadedmetadata="if(this.videoHeight>this.videoWidth){this.className='w-full h-full object-cover pointer-events-none';this.parentElement.className='w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-black relative';}"`
        : '';

      return `
        <div class="${frameClass}" style="border-color: var(--border-color);">
          <video class="${vidClass} ${showControls ? '' : 'pointer-events-none'}" muted loop playsinline ${showControls ? 'controls' : 'disablepictureinpicture controlslist="nodownload noplaybackrate"'} preload="${isSlowNetwork() ? 'none' : 'metadata'}" ${poster ? `poster="${esc(poster)}"` : ''} ${autoDetectAttr}>
            <source src="${esc(url)}" type="video/mp4">
          </video>
          ${showMute ? `
            <button type="button" onclick="event.preventDefault(); event.stopPropagation(); const v=this.previousElementSibling; v.muted=!v.muted; this.innerHTML=v.muted?'<i class=\\'fa-solid fa-volume-xmark\\'></i>':'<i class=\\'fa-solid fa-volume-high\\'></i>';" class="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white border border-white/25 flex items-center justify-center text-[11px]" title="Mute / Unmute">
              <i class="fa-solid fa-volume-xmark"></i>
            </button>
          ` : ''}
        </div>
      `;
    }

    const imgClass = compact
      ? 'w-28 sm:w-36 h-20 sm:h-24 object-cover rounded-xl border flex-shrink-0'
      : (aspect === 'portrait'
        ? 'w-full max-w-[260px] mx-auto aspect-[9/16] object-cover rounded-xl mb-2.5 border block'
        : (aspect === 'square'
          ? 'w-full max-w-[320px] mx-auto aspect-square object-cover rounded-xl mb-2.5 border block'
          : 'w-full max-h-52 object-cover rounded-xl mb-2.5 border block'));

    const imgAutoDetect = !compact && aspect === 'auto'
      ? `onload="if(this.naturalHeight>this.naturalWidth*1.15){this.className='w-full max-w-[260px] mx-auto max-h-80 object-contain rounded-xl mb-2.5 border block';}"`
      : '';

    return `
      <img src="${esc(url)}" alt="${esc(ad.title)}" loading="lazy" ${imgAutoDetect} onerror="this.style.display='none'" class="${imgClass}" style="border-color: var(--border-color);">
    `;
  }

  function buildCardHtml(ad, slot, compact = false) {
    const adId = String(ad.id || ad.title);
    const badge = ad.badge || 'Sponsored';
    const actionUrl = ad.resolvedUrl;
    const secondaryUrl = ad.resolvedSecondaryUrl;
    const hasLink = actionUrl !== '#';
    const hasSecondary = secondaryUrl !== '#';
    const isExt = /^https?:\/\//i.test(actionUrl);
    const isSecExt = /^https?:\/\//i.test(secondaryUrl);
    const mediaHtml = buildMediaHtml(ad, compact);

    const ctasHtml = (hasLink || hasSecondary) ? `
      <div class="flex items-center gap-2 flex-wrap">
        ${hasLink ? `
          <a href="${esc(actionUrl)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-sm transition-all">
            <span>${esc(ad.cta || 'Know More')}</span>
            <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
          </a>
        ` : ''}
        ${hasSecondary ? `
          <a href="${esc(secondaryUrl)}" ${isSecExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all" style="background-color: var(--bg-card); border-color: var(--border-color); color: var(--text-main);">
            <span>${esc(ad.secondaryCta || 'More Info')}</span>
            <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
          </a>
        ` : ''}
      </div>
    ` : '';

    if (compact) {
      return `
        <div class="flex items-start justify-between gap-3 text-left">
          <div class="flex items-start gap-3 min-w-0 flex-grow">
            ${mediaHtml}
            <div class="min-w-0 flex-grow">
              <div class="flex items-center gap-2 flex-wrap mb-1">
                <span class="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30">${esc(badge)}</span>
                <span class="text-[10px]" style="color: var(--text-sub);">${esc(ad.tag || 'T&C apply')}</span>
              </div>
              <h4 class="text-xs sm:text-sm font-extrabold truncate" style="color: var(--text-main);">${esc(ad.title)}</h4>
              ${ad.text ? `<p class="text-[11px] line-clamp-2 mt-0.5 mb-2" style="color: var(--text-sub);">${esc(ad.text)}</p>` : ''}
              ${ctasHtml}
            </div>
          </div>
          ${ad.dismissible !== false ? `<button type="button" onclick="event.preventDefault(); tcDismissAd('${esc(adId)}', '${esc(slot)}')" class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] opacity-65 hover:opacity-100 flex-shrink-0" style="background-color: var(--bg-card); color: var(--text-sub);" title="Hide"><i class="fa-solid fa-xmark"></i></button>` : ''}
        </div>
      `;
    }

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
      ${ctasHtml}
    `;
  }

  function mountSlot(slotOrList, slotKey, containerEl, mountFn) {
    const elId = `tc-ad-slot-${slotKey}`;
    const existing = document.getElementById(elId);

    if (!containerEl || !isContainerVisible(containerEl)) return;

    const ad = pickAdForSlots(slotOrList);
    if (!ad) {
      if (existing) existing.remove();
      return;
    }

    const adKey = `${ad.id || ad.title}::${ad.resolvedMediaUrl}::${ad.aspect}`;
    if (existing && existing.dataset.tcAdKey === adKey) return;
    if (existing) existing.remove();

    mountFn(ad, elId, adKey);
    watchVideosIn(document.getElementById(elId));
  }

  function createStyledWrapper(elId, adKey, extraClass, useCardSurface = false, accentBorder = false) {
    const el = document.createElement('div');
    el.id = elId;
    el.dataset.tcAdKey = adKey;
    el.className = extraClass;
    if (!useCardSurface) {
      el.style.backgroundColor = 'var(--bg-sub)';
      el.style.borderColor = accentBorder ? 'rgba(245, 158, 11, 0.38)' : 'var(--border-color)';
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

  function observeDynamicSectionOnce(el) {
    if (!el || typeof MutationObserver === 'undefined') return;
    if (!observedDynamicRoots.has(el)) {
      observedDynamicRoots.add(el);
      const obs = new MutationObserver((mutations) => {
        const isOwn = mutations.every((m) =>
          Array.from(m.addedNodes).every((n) => n.nodeType === 1 && String(n.id || '').startsWith('tc-ad-slot-')) &&
          Array.from(m.removedNodes).every((n) => n.nodeType === 1 && String(n.id || '').startsWith('tc-ad-slot-'))
        );
        if (!isOwn && adsCache.length > 0 && isContainerVisible(el)) scheduleRender();
      });
      obs.observe(el, { childList: true, subtree: true });
    }
    if (!observedTabAttrs.has(el)) {
      observedTabAttrs.add(el);
      const attrObs = new MutationObserver(() => {
        if (adsCache.length > 0) scheduleRender();
      });
      attrObs.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
    }
  }

  function mountBlendedDynamicTab(keyword, slotKey) {
    const sec = findDynamicTabContainer(keyword);
    if (!sec) return;
    observeDynamicSectionOnce(sec);

    mountSlot(slotKey, slotKey, sec, (ad, elId, adKey) => {
      const listTarget = sec.querySelector(
        '[id*="list"], [id*="feed"], [id*="results"], [id*="container"], [id*="grid"], .space-y-3, .space-y-3\\.5, .space-y-4'
      );
      if (listTarget && listTarget.children.length > 0) {
        const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-xl border', false);
        box.innerHTML = buildCardHtml(ad, slotKey, false);
        const anchor = listTarget.children[1] || listTarget.firstElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else listTarget.appendChild(box);
      } else {
        const firstAppleCard = sec.querySelector('.apple-card');
        if (firstAppleCard) {
          const box = createStyledWrapper(elId, adKey, 'mt-3 p-3.5 rounded-xl border', false);
          box.innerHTML = buildCardHtml(ad, slotKey, true);
          firstAppleCard.appendChild(box);
        } else {
          const box = createStyledWrapper(elId, adKey, 'apple-card p-4 border', true);
          box.innerHTML = buildCardHtml(ad, slotKey, true);
          sec.appendChild(box);
        }
      }
    });
  }

  function renderAllSlots() {
    if (document.hidden) return;
    pauseHiddenSlotVideos();

    // 1. HEADLINES PRIME SPOT — Extra card directly below World Highlights
    const viewNews = document.getElementById('view-news');
    mountSlot('home-top', 'home-top', viewNews, (ad, elId, adKey) => {
      if (!viewNews.firstElementChild) return;
      const box = createStyledWrapper(elId, adKey, 'apple-card p-4 border border-amber-500/30', true, true);
      box.innerHTML = buildCardHtml(ad, 'home-top', false);
      viewNews.firstElementChild.insertAdjacentElement('afterend', box);
    });

    // 2. HEADLINES FEED — Inline inside #news-feed-container
    const feedEl = document.getElementById('news-feed-container');
    if (feedEl && isContainerVisible(feedEl) && !feedEl.querySelector('.fa-spinner')) {
      mountSlot(['feed', 'headlines'], 'feed', feedEl, (ad, elId, adKey) => {
        const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-xl border', false);
        box.innerHTML = buildCardHtml(ad, 'feed', false);
        const anchor = feedEl.children[3] || feedEl.lastElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else feedEl.appendChild(box);
      });
    }

    // 3. BULLETINS ARCHIVE — Inline inside All Bulletins modal (#bulletin-modal-body)
    const bulBody = document.getElementById('bulletin-modal-body');
    const bulModal = document.getElementById('bulletin-modal');
    const bulHeader = document.getElementById('bulletin-modal-header');
    const isBulArchive = bulModal && !bulModal.classList.contains('hidden') && /ARCHIVE/i.test(bulHeader?.textContent || '');
    if (isBulArchive && bulBody) {
      mountSlot('bulletins', 'bulletins', bulBody, (ad, elId, adKey) => {
        const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-2xl border', false);
        box.innerHTML = buildCardHtml(ad, 'bulletins', true);
        const anchor = bulBody.children[0] || bulBody.lastElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else bulBody.appendChild(box);
      });
    } else {
      document.getElementById('tc-ad-slot-bulletins')?.remove();
    }

    // 4. MOST WANTED TAB — Inline inside #wanted-directory-container
    const dir = document.getElementById('wanted-directory-container');
    if (dir && isContainerVisible(dir) && !dir.querySelector('.fa-spinner')) {
      mountSlot('wanted', 'wanted', dir, (ad, elId, adKey) => {
        const box = createStyledWrapper(elId, adKey, 'p-4 rounded-2xl border', false);
        box.innerHTML = buildCardHtml(ad, 'wanted', false);
        const anchor = dir.children[1] || dir.lastElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else dir.appendChild(box);
      });
    }

    // 5. PRESS RELEASES TAB — Inline inside #press-feed-container
    const press = document.getElementById('press-feed-container');
    if (press && isContainerVisible(press) && !press.querySelector('.fa-spinner')) {
      mountSlot('press', 'press', press, (ad, elId, adKey) => {
        const box = createStyledWrapper(elId, adKey, 'p-3.5 rounded-xl border', false);
        box.innerHTML = buildCardHtml(ad, 'press', false);
        const anchor = press.children[1] || press.lastElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else press.appendChild(box);
      });
    }

    // 6. FIND JOBS TAB — Inline inside #job-listings-container
    const jobs = document.getElementById('job-listings-container');
    if (jobs && isContainerVisible(jobs) && !jobs.querySelector('.fa-spinner')) {
      mountSlot('jobs', 'jobs', jobs, (ad, elId, adKey) => {
        const box = createStyledWrapper(elId, adKey, 'p-4 rounded-2xl border', false);
        box.innerHTML = buildCardHtml(ad, 'jobs', false);
        const anchor = jobs.children[0] || jobs.lastElementChild;
        if (anchor) anchor.insertAdjacentElement('afterend', box);
        else jobs.appendChild(box);
      });
    }

    // 7. TV & MEDIA TAB — Inside existing #text-view idle box
    const tvView = document.getElementById('view-video');
    const tvBox = document.getElementById('text-view');
    const tvAd = pickAdForSlots('video');
    const tvTabVisible = tvView && !tvView.classList.contains('hidden');
    const tvIdleVisible = tvBox && tvBox.style.display !== 'none';
    if (tvBox) {
      if (!tvBox.dataset.origHtml) {
        tvBox.dataset.origHtml = tvBox.innerHTML;
        tvBox.dataset.origClass = tvBox.className;
      }
      if (!tvAd || !tvTabVisible || !tvIdleVisible) {
        tvBox.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
        if (!tvAd && tvBox.dataset.tcAdKey) {
          tvBox.innerHTML = tvBox.dataset.origHtml;
          tvBox.className = tvBox.dataset.origClass;
          delete tvBox.dataset.tcAdKey;
        }
      } else {
        const adKey = `${tvAd.id || tvAd.title}::${tvAd.resolvedMediaUrl}::${tvAd.aspect}`;
        if (tvBox.dataset.tcAdKey !== adKey) {
          tvBox.dataset.tcAdKey = adKey;
          tvBox.className = 'p-3.5 rounded-xl text-left text-xs';
          tvBox.innerHTML = buildCardHtml(tvAd, 'video', false);
          watchVideosIn(tvBox);
        } else {
          tvBox.querySelectorAll('video').forEach((v) => { if (v.paused && !isSlowNetwork()) v.play().catch(() => {}); });
        }
      }
    }

    // 8. RADAR TAB — Compact inline strip inside #view-osint .apple-card
    const radarCard = document.querySelector('#view-osint .apple-card');
    mountSlot('radar', 'radar', radarCard, (ad, elId, adKey) => {
      const box = createStyledWrapper(elId, adKey, 'mt-3 p-3 rounded-xl border', false);
      box.innerHTML = buildCardHtml(ad, 'radar', true);
      radarCard.appendChild(box);
    });

    // 9. E-PAPER TAB — Newspaper-style inline ad inside .tc-epaper-paper
    const paper = document.querySelector('#view-epaper .tc-epaper-paper');
    mountSlot('epaper', 'epaper', paper, (ad, elId, adKey) => {
      const box = createStyledWrapper(elId, adKey, 'mb-4 p-3.5 rounded-xl border font-sans', false);
      box.innerHTML = buildCardHtml(ad, 'epaper', true);
      const masthead = paper.querySelector('.tc-epaper-masthead');
      if (masthead) masthead.insertAdjacentElement('afterend', box);
      else paper.insertAdjacentElement('afterbegin', box);
    });

    // 10. RESEARCH TAB — Blended inline inside Research tab
    mountBlendedDynamicTab('research', 'research');

    // 11. CORPORATE TAB — Blended inline inside Corporate tab
    mountBlendedDynamicTab('corporate', 'corporate');
  }

  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(renderAllSlots, 90);
  }

  function startObservers() {
    if (typeof MutationObserver === 'undefined') return;
    const childTargets = [
      document.getElementById('view-news'),
      document.getElementById('news-feed-container'),
      document.getElementById('wanted-directory-container'),
      document.getElementById('press-feed-container'),
      document.getElementById('job-listings-container'),
      document.getElementById('bulletin-modal-body'),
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

    childTargets.forEach((t) => obs.observe(t, { childList: true }));

    const attrTargets = [
      document.getElementById('view-news'),
      document.getElementById('view-wanted'),
      document.getElementById('view-press'),
      document.getElementById('view-jobs'),
      document.getElementById('view-osint'),
      document.getElementById('view-epaper'),
      document.getElementById('view-video'),
      document.getElementById('text-view'),
      document.getElementById('bulletin-modal')
    ].filter(Boolean);

    const attrObs = new MutationObserver(() => {
      if (adsCache.length > 0) scheduleRender();
    });
    attrTargets.forEach((t) => {
      observedTabAttrs.add(t);
      attrObs.observe(t, { attributes: true, attributeFilter: ['class', 'style'] });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseHiddenSlotVideos();
      else if (adsCache.length > 0) scheduleRender();
    });
  }

  async function initAds() {
    try {
      const res = await fetch(`./ads/ads.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const raw = await res.json();
      if (Array.isArray(raw)) {
        adSettings = { ...DEFAULT_SETTINGS };
        adsCache = raw.filter((a) => a && a.active === true);
      } else if (raw && typeof raw === 'object') {
        const s = raw.settings || {};
        adSettings = {
          defaultRotateSeconds: Math.max(5, Number(s.defaultRotateSeconds || DEFAULT_SETTINGS.defaultRotateSeconds)),
          quickNewsEveryCards: Math.max(1, Number(s.quickNewsEveryCards || DEFAULT_SETTINGS.quickNewsEveryCards)),
          wantedSlideSeconds: Math.max(2, Number(s.wantedSlideSeconds || DEFAULT_SETTINGS.wantedSlideSeconds)),
          wantedYoutubeSlideSeconds: Math.max(3, Number(s.wantedYoutubeSlideSeconds || DEFAULT_SETTINGS.wantedYoutubeSlideSeconds)),
          wantedMaxVideoSeconds: Math.max(10, Number(s.wantedMaxVideoSeconds || DEFAULT_SETTINGS.wantedMaxVideoSeconds))
        };
        adsCache = Array.isArray(raw.ads) ? raw.ads.filter((a) => a && a.active === true) : [];
      }
    } catch {
      adsCache = [];
    }

    if (adsCache.length === 0) return;

    renderAllSlots();
    startObservers();
    if (typeof window.renderWantedHomeStrip === 'function') window.renderWantedHomeStrip();
    window.dispatchEvent(new CustomEvent('tc-ads-ready', { detail: { count: adsCache.length } }));

    const needsRotation = adsCache.length > 1;
    const needsSchedule = adsCache.some(
      (a) =>
        Number(a.showSeconds || 0) > 0 ||
        Number(a.repeatEverySeconds || 0) > 0 ||
        (typeof a.startHour === 'number' && a.startHour > 0) ||
        (typeof a.endHour === 'number' && a.endHour < 23)
    );
    if ((needsRotation || needsSchedule) && !tickTimer) {
      const intervalMs = needsSchedule ? 5000 : 10000;
      tickTimer = setInterval(renderAllSlots, intervalMs);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAds);
  } else {
    initAds();
  }
})();
