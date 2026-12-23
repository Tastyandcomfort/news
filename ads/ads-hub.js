/* ads/ads-hub.js — Universal Media Ads (Landscape/Portrait/Square/Auto Images, Videos & YouTube) + Quick News Bridge */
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
          resolvedMediaUrl,
          resolvedMediaType,
          resolvedPosterUrl,
          youtubeId,
          resolvedUrl: safeActionUrl(ad.url),
          resolvedSecondaryUrl: safeActionUrl(ad.secondaryUrl)
        };
      });
  };

  function getNormalSlotFrameClass(aspect, isYoutube = false) {
    if (aspect === 'portrait') {
      return isYoutube
        ? 'w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-black'
        : 'w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-black relative';
    }
    if (aspect === 'square') {
      return 'w-full max-w-[320px] mx-auto aspect-square rounded-xl overflow-hidden mb-2.5 border bg-black relative';
    }
    return isYoutube
      ? 'w-full aspect-video rounded-xl overflow-hidden mb-2.5 border bg-black'
      : 'w-full rounded-xl overflow-hidden mb-2.5 border bg-black relative';
  }

  function buildMediaHtml(ad) {
    const rawMedia = ad.media || ad.video || ad.image || '';
    const url = safeMediaUrl(rawMedia);
    if (!url) return '';

    const type = detectMediaType(ad, url);
    const isYtShort = /youtube\.com\/shorts\//i.test(url);
    const aspect = String(ad.aspect || (isYtShort ? 'portrait' : 'auto')).toLowerCase();

    if (type === 'youtube') {
      const ytId = getYoutubeId(url);
      if (!ytId) return '';
      const frameClass = getNormalSlotFrameClass(aspect, true);
      return `
        <div class="${frameClass}" style="border-color: var(--border-color);">
          <iframe class="w-full h-full border-0" src="https://www.youtube.com/embed/${esc(ytId)}?rel=0&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
        </div>
      `;
    }

    if (type === 'video') {
      const poster = safeMediaUrl(ad.poster || '');
      const showControls = ad.controls === true;
      const showMute = !showControls && ad.muteButton !== false;
      const frameClass = getNormalSlotFrameClass(aspect, false);
      const vidClass = aspect === 'landscape'
        ? 'w-full max-h-56 object-cover'
        : (aspect === 'portrait' || aspect === 'square' ? 'w-full h-full object-cover' : 'w-full max-h-56 object-cover');

      const autoDetectAttr = aspect === 'auto'
        ? `onloadedmetadata="if(this.videoHeight>this.videoWidth){this.className='w-full h-full object-cover pointer-events-none';this.parentElement.className='w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-black relative';}"`
        : '';

      return `
        <div class="${frameClass}" style="border-color: var(--border-color);">
          <video class="${vidClass} ${showControls ? '' : 'pointer-events-none'}" autoplay muted loop playsinline ${showControls ? 'controls' : 'disablepictureinpicture controlslist="nodownload noplaybackrate"'} preload="metadata" ${poster ? `poster="${esc(poster)}"` : ''} ${autoDetectAttr}>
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

    const imgClass = aspect === 'portrait'
      ? 'w-full max-w-[260px] mx-auto aspect-[9/16] object-cover rounded-xl mb-2.5 border block'
      : (aspect === 'square'
        ? 'w-full max-w-[320px] mx-auto aspect-square object-cover rounded-xl mb-2.5 border block'
        : 'w-full max-h-56 object-cover rounded-xl mb-2.5 border block');

    const imgAutoDetect = aspect === 'auto'
      ? `onload="if(this.naturalHeight>this.naturalWidth*1.15){this.className='w-full max-w-[260px] mx-auto max-h-80 object-contain rounded-xl mb-2.5 border block';}"`
      : '';

    return `
      <img src="${esc(url)}" alt="${esc(ad.title)}" loading="lazy" ${imgAutoDetect} onerror="this.style.display='none'" class="${imgClass}" style="border-color: var(--border-color);">
    `;
  }

  function buildCardHtml(ad, slot) {
    const adId = String(ad.id || ad.title);
    const badge = ad.badge || 'Sponsored';
    const actionUrl = safeActionUrl(ad.url);
    const secondaryUrl = safeActionUrl(ad.secondaryUrl);
    const hasLink = actionUrl !== '#';
    const hasSecondary = secondaryUrl !== '#';
    const isExt = /^https?:\/\//i.test(actionUrl);
    const isSecExt = /^https?:\/\//i.test(secondaryUrl);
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
      ${(hasLink || hasSecondary) ? `
        <div class="flex items-center gap-2 flex-wrap">
          ${hasLink ? `
            <a href="${esc(actionUrl)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-sm transition-all">
              <span>${esc(ad.cta || 'Know More')}</span>
              <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
            </a>
          ` : ''}
          ${hasSecondary ? `
            <a href="${esc(secondaryUrl)}" ${isSecExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all" style="background-color: var(--bg-card); border-color: var(--border-color); color: var(--text-main);">
              <span>${esc(ad.secondaryCta || 'More Info')}</span>
              <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
            </a>
          ` : ''}
        </div>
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

    const adKey = `${ad.id || ad.title}::${ad.media || ad.image || ''}::${ad.aspect || 'auto'}`;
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
      const adKey = `${feedAd.id || feedAd.title}::${feedAd.media || feedAd.image || ''}::${feedAd.aspect || 'auto'}`;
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
