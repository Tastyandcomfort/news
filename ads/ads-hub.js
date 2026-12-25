/* ads/ads-hub.js — Pre-Filled WhatsApp/SMS Ads, Smooth-Buffer Video Ads, Single-Stream Coordinator, Lazy Slots & Impressions */
(function () {
  const DEFAULT_SETTINGS = {
    defaultRotateSeconds: 20,
    quickNewsEveryCards: 4,
    wantedSlideSeconds: 4.5,
    wantedYoutubeSlideSeconds: 15,
    wantedMaxVideoSeconds: 90
  };

  const DEFAULT_ADVERTISE = {
    headline: 'Grow Your Business on T&C News Hub',
    subtext: 'Reach daily Telangana, India & Global readers across Desktop, Mobile & Installed App.',
    whatsapp: '',
    email: 'muralimanohar.in@gmail.com',
    packages: [
      { id: 'prime-top', name: 'Prime Home-Top Spot', price: 'Contact for Pricing', badge: 'Most Visible', desc: 'Featured card directly below World Highlights on Headlines.' },
      { id: 'quick-shorts', name: 'Quick News Video Reel (Shorts)', price: 'Contact for Pricing', badge: 'High Engagement', desc: 'Full-screen flippable video / poster card inside Quick News.' },
      { id: 'wanted-carousel', name: 'Most Wanted & Sidebar Slider', price: 'Contact for Pricing', badge: 'Persistent', desc: 'Native slide inside the always-visible right sidebar alerts.' },
      { id: 'all-tabs', name: 'All-Tabs Combo Bundle', price: 'Best Value', badge: 'Full Site', desc: 'Headlines, Quick News, Press, Jobs, TV, Radar, E-Paper & Research.' }
    ]
  };

  let adSettings = { ...DEFAULT_SETTINGS };
  let advertiseConfig = { ...DEFAULT_ADVERTISE };
  let adsCache = [];
  const firstShownAt = {};
  const dismissedIds = new Set();
  const preloadedImages = new Set();
  const viewedSessionIds = new Set();
  try {
    const saved = JSON.parse(sessionStorage.getItem('tc_ads_viewed_v1') || '[]');
    if (Array.isArray(saved)) saved.forEach((id) => viewedSessionIds.add(String(id)));
  } catch {}

  let renderTimer = null;
  let tickTimer = null;
  const observedDynamicRoots = new WeakSet();
  const observedTabAttrs = new WeakSet();
  let videoObserver = null;
  let impressionObserver = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildAdPrefillMessage(ad) {
    if (ad && ad.whatsappMessage && String(ad.whatsappMessage).trim()) {
      return String(ad.whatsappMessage).trim();
    }
    const title = ad?.title ? `"${ad.title}"` : 'featured';
    let msg = `Hi, I saw your ${title} offer on T&C News Hub and would like to enquire.`;
    if (ad?.promoCode && String(ad.promoCode).trim()) {
      msg += `\nPromo Code: ${String(ad.promoCode).trim()}`;
    }
    return msg;
  }

  function safeActionUrl(raw, ad = null) {
    let s = String(raw || '').trim();
    if (s === '#advertise') return '#advertise';
    if (!s) return '#';

    // Auto-fix missing slash typos like "https://wa.me918297771122"
    s = s.replace(/^(https?:\/\/wa\.me)(\d+)/i, '$1/$2');

    if (!/^(https?:\/\/|mailto:|tel:|sms:)/i.test(s)) return '#';

    // Auto-attach pre-filled message to any WhatsApp link that doesn't already have ?text=
    if (ad && /^(https?:\/\/(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)|whatsapp:\/\/)/i.test(s)) {
      if (/wa\.me\/\d{10}(?:[/?]|$)/i.test(s)) {
        s = s.replace(/(wa\.me\/)(\d{10})(?=[/?]|$)/i, '$191$2');
      }
      if (!/chat\.whatsapp\.com/i.test(s) && !/[?&]text=/i.test(s)) {
        const sep = s.includes('?') ? '&' : '?';
        s = `${s}${sep}text=${encodeURIComponent(buildAdPrefillMessage(ad))}`;
      }
    }
    return s;
  }

  function safePhoneHref(raw) {
    const cleaned = String(raw || '').replace(/[^\d+]/g, '');
    return cleaned.replace(/\D/g, '').length >= 7 ? `tel:${cleaned}` : '';
  }

  function buildWaHrefFromNumber(rawNum, ad) {
    let digits = String(rawNum || '').replace(/\D/g, '');
    if (digits.length < 10) return '';
    if (digits.length === 10) digits = '91' + digits;
    return `https://wa.me/${digits}?text=${encodeURIComponent(buildAdPrefillMessage(ad))}`;
  }

  function buildSmsHref(telHref, ad) {
    if (!telHref) return '';
    const sep = /iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?';
    return `${telHref.replace(/^tel:/i, 'sms:')}${sep}body=${encodeURIComponent(buildAdPrefillMessage(ad))}`;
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

  function preloadImageAsset(url) {
    if (!url || preloadedImages.has(url)) return;
    preloadedImages.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }

  /* Ensure only 1 ad video uses slow internet bandwidth at a time */
  window.tcPauseOtherAdVideos = function (keepVideoEl) {
    document
      .querySelectorAll('[id^="tc-ad-slot-"] video, #text-view video, #wanted-home-strip video, #w2n-base-card-slot video')
      .forEach((v) => {
        if (v !== keepVideoEl && !v.paused) {
          try { v.pause(); } catch {}
        }
      });
  };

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

    const resolvedUrl = safeActionUrl(ad.url, ad);
    const resolvedSecondaryUrl = safeActionUrl(ad.secondaryUrl, ad);
    const safePhone = safePhoneHref(ad.phone);
    const safeSms = buildSmsHref(safePhone, ad);
    const hasExistingWa = /wa\.me|whatsapp\.com/i.test(`${resolvedUrl} ${resolvedSecondaryUrl}`);
    const resolvedWhatsappUrl = (!hasExistingWa && ad.whatsapp) ? buildWaHrefFromNumber(ad.whatsapp, ad) : '';

    return {
      ...ad,
      url: resolvedUrl !== '#' ? resolvedUrl : (ad.url || ''),
      secondaryUrl: resolvedSecondaryUrl !== '#' ? resolvedSecondaryUrl : (ad.secondaryUrl || ''),
      aspect: rawAspect,
      muteButton: ad.muteButton !== false,
      slideSeconds: Number(ad.slideSeconds || 0),
      safePhone,
      safeSms,
      resolvedWhatsappUrl,
      promoCode: String(ad.promoCode || '').trim(),
      resolvedMediaUrl,
      resolvedMediaType,
      resolvedPosterUrl,
      youtubeId,
      resolvedUrl,
      resolvedSecondaryUrl
    };
  }

  function getActiveAdsForSlots(slotList) {
    const wanted = new Set((Array.isArray(slotList) ? slotList : [slotList]).map((s) => String(s).toLowerCase()));
    const seen = new Set();
    const matching = adsCache
      .filter((ad) => {
        if (!isAdActiveNow(ad)) return false;
        if (!getSlotsForAd(ad).some((s) => wanted.has(s))) return false;
        const key = String(ad.id || ad.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(resolveAd);

    const paid = matching.filter((a) => a.house !== true);
    if (paid.length > 0) return paid;
    return matching.filter((a) => a.house === true);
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
        vid.dataset.tcInView = entry.isIntersecting ? '1' : '0';
        if (entry.isIntersecting && isContainerVisible(vid) && !document.hidden) {
          if (typeof vid._tcTrySmoothPlay === 'function') vid._tcTrySmoothPlay();
          else vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      });
    }, { threshold: 0.2 });
  }

  function ensureImpressionObserver() {
    if (impressionObserver || typeof IntersectionObserver === 'undefined') return;
    impressionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || document.hidden) return;
        const el = entry.target;
        const adId = el?.dataset?.tcAdId;
        if (adId && isContainerVisible(el)) {
          window.tcTrackAdImpression(adId);
          impressionObserver.unobserve(el);
        }
      });
    }, { threshold: 0.45 });
  }

  function wireSlotMedia(el, ad) {
    if (!el) return;

    /* Smooth image fade-in + auto portrait aspect detection */
    el.querySelectorAll('img.tc-ad-img').forEach((img) => {
      const reveal = () => { img.style.opacity = '1'; };
      if (img.complete && img.naturalWidth > 0) reveal();
      else img.addEventListener('load', reveal, { once: true });

      if ((ad.aspect || 'auto') === 'auto') {
        const adjustAspect = () => {
          if (img.naturalHeight > img.naturalWidth * 1.15) {
            img.className = 'tc-ad-img w-full max-w-[260px] mx-auto max-h-80 object-contain rounded-xl mb-2.5 border block transition-opacity duration-300';
          }
        };
        if (img.complete && img.naturalWidth > 0) adjustAspect();
        else img.addEventListener('load', adjustAspect, { once: true });
      }
    });

    /* Smooth video playback (no buffer deadlock, auto-hides loader) */
    el.querySelectorAll('video.tc-ad-video').forEach((vid) => {
      const frame = vid.parentElement;
      const posterCover = frame?.querySelector('.tc-vid-poster');
      const loaderPill = frame?.querySelector('.tc-vid-loader');
      let hasStarted = false;
      let loaderTimeout = null;

      vid.muted = true;
      vid.defaultMuted = true;

      if ((ad.aspect || 'auto') === 'auto') {
        vid.addEventListener('loadedmetadata', () => {
          if (vid.videoHeight > vid.videoWidth && frame) {
            vid.className = 'tc-ad-video w-full h-full object-cover pointer-events-none';
            frame.className = 'w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-slate-900 relative';
          }
        });
      }

      const hideLoaderOnly = () => {
        if (loaderTimeout) { clearTimeout(loaderTimeout); loaderTimeout = null; }
        if (loaderPill) loaderPill.style.display = 'none';
      };

      const hideOverlay = () => {
        hideLoaderOnly();
        if (posterCover) {
          posterCover.style.opacity = '0';
          posterCover.style.pointerEvents = 'none';
        }
      };

      const showBuffering = () => {
        if (!loaderPill || !isContainerVisible(vid)) return;
        loaderPill.style.display = 'inline-flex';
        if (loaderTimeout) clearTimeout(loaderTimeout);
        loaderTimeout = setTimeout(() => {
          if (loaderPill) loaderPill.style.display = 'none';
        }, 3500);
      };

      const trySmoothPlay = () => {
        if (!isContainerVisible(vid) || document.hidden || vid.dataset.tcInView === '0') return;
        if (vid.readyState >= 2) {
          window.tcPauseOtherAdVideos(vid);
          vid.muted = true;
          vid.play().then(() => {
            hasStarted = true;
            hideOverlay();
          }).catch(() => {
            hideLoaderOnly();
          });
        } else {
          showBuffering();
        }
      };

      vid._tcTrySmoothPlay = trySmoothPlay;

      vid.addEventListener('loadeddata', trySmoothPlay);
      vid.addEventListener('canplay', trySmoothPlay);
      vid.addEventListener('canplaythrough', trySmoothPlay);
      vid.addEventListener('playing', () => {
        hasStarted = true;
        hideOverlay();
      });
      vid.addEventListener('timeupdate', () => {
        if (!vid.paused && vid.readyState >= 2) {
          hasStarted = true;
          hideOverlay();
        }
      });
      vid.addEventListener('waiting', () => {
        if (!hasStarted || vid.readyState < 3) showBuffering();
      });
      vid.addEventListener('stalled', hideLoaderOnly);
      vid.addEventListener('error', () => {
        hideLoaderOnly();
        if (posterCover) posterCover.style.opacity = '1';
        else if (frame) frame.style.display = 'none';
      });

      if (!vid.paused && vid.readyState >= 2) {
        hasStarted = true;
        hideOverlay();
      } else {
        loaderTimeout = setTimeout(hideLoaderOnly, 3500);
      }

      ensureVideoObserver();
      if (videoObserver) videoObserver.observe(vid);
    });
  }

  function observeSlotContainer(el, ad) {
    if (!el) return;
    const adId = ad.id || ad.title;
    el.dataset.tcAdId = String(adId);
    wireSlotMedia(el, ad);
    ensureImpressionObserver();
    if (impressionObserver) impressionObserver.observe(el);
  }

  function pauseHiddenSlotVideos() {
    document.querySelectorAll('[id^="tc-ad-slot-"] video, #text-view video').forEach((vid) => {
      if (!isContainerVisible(vid) || document.hidden) {
        try { vid.pause(); } catch {}
      }
    });
  }

  window.tcTrackAdImpression = function (adId) {
    try {
      const id = String(adId || '').trim();
      if (!id || viewedSessionIds.has(id)) return;
      viewedSessionIds.add(id);
      try {
        sessionStorage.setItem('tc_ads_viewed_v1', JSON.stringify(Array.from(viewedSessionIds).slice(-100)));
      } catch {}
      if (typeof db !== 'undefined' && typeof firebase !== 'undefined') {
        db.collection('ad_clicks').doc(id).set(
          {
            impressions: firebase.firestore.FieldValue.increment(1),
            lastViewedAt: new Date()
          },
          { merge: true }
        ).catch(() => {});
      }
    } catch {}
  };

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

  window.tcCopyPromoCode = async function (btnEl, code) {
    if (!code) return;
    const old = btnEl ? btnEl.innerHTML : '';
    try {
      await navigator.clipboard.writeText(code);
      if (btnEl) {
        btnEl.innerHTML = `<i class="fa-solid fa-check text-emerald-500"></i> <span>Copied ${esc(code)}!</span>`;
        setTimeout(() => { btnEl.innerHTML = old; }, 1800);
      }
    } catch {
      prompt('Copy Promo Code:', code);
    }
  };

  window.tcDismissAd = function (adId, slot) {
    dismissedIds.add(String(adId));
    if (slot === 'video') {
      const tvBox = document.getElementById('text-view');
      if (tvBox && tvBox.dataset.origHtml) {
        tvBox.innerHTML = tvBox.dataset.origHtml;
        tvBox.className = tvBox.dataset.origClass || 'p-6 rounded-xl text-center text-xs';
        delete tvBox.dataset.tcAdKey;
        delete tvBox.dataset.tcAdId;
      }
      return;
    }
    document.getElementById(`tc-ad-slot-${slot}`)?.remove();
    if (slot === 'wanted-home' && typeof window.renderWantedHomeStrip === 'function') {
      window.renderWantedHomeStrip();
    }
  };

  window.tcGetAdSettings = function () {
    return { ...adSettings };
  };

  window.tcGetAdsForSlot = function (slot) {
    return getActiveAdsForSlots(Array.isArray(slot) ? slot : [slot]);
  };

  window.tcGetQuickNewsAds = function () {
    return getActiveAdsForSlots(['news', 'shorts']);
  };

  /* =========================================================
     INTERACTIVE "ADVERTISE WITH US" RATE CARD & BOOKING MODAL
     ========================================================= */
  let selectedPkgIdx = 0;

  async function loadAdvertiseReachBadge() {
    const el = document.getElementById('tc-adv-reach-badge');
    if (!el || typeof db === 'undefined') return;
    try {
      const cached = JSON.parse(sessionStorage.getItem('tc_adv_reach_v1') || 'null');
      let visits = cached?.visits || 0;
      let pageviews = cached?.pageviews || 0;
      if (!cached) {
        const keys = Array.from({ length: 7 }, (_, i) =>
          new Date(Date.now() + 5.5 * 3600 * 1000 - i * 86400000).toISOString().slice(0, 10)
        );
        const snaps = await Promise.allSettled(keys.map((k) => db.collection('traffic_daily').doc(k).get()));
        snaps.forEach((s) => {
          if (s.status === 'fulfilled' && s.value?.exists) {
            const d = s.value.data() || {};
            visits += Number(d.visits || 0);
            pageviews += Number(d.pageviews || 0);
          }
        });
        sessionStorage.setItem('tc_adv_reach_v1', JSON.stringify({ visits, pageviews }));
      }
      if (pageviews > 0) {
        el.innerHTML = `<i class="fa-solid fa-chart-line"></i><span>Live 7-Day Site Reach: <b>${pageviews.toLocaleString('en-IN')}+</b> Views • <b>${visits.toLocaleString('en-IN')}+</b> Readers</span>`;
        el.classList.remove('hidden');
      }
    } catch {}
  }

  window.openAdvertiseModal = function (pkgId) {
    let modal = document.getElementById('tc-advertise-modal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="tc-advertise-modal" class="hidden fixed inset-0 z-[135] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md overflow-y-auto">
          <div class="apple-card max-w-xl w-full p-5 sm:p-6 shadow-2xl relative border border-amber-500/30 my-auto">
            <div class="flex items-center justify-between pb-3 border-b mb-4" style="border-color: var(--border-color);">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center justify-center text-sm font-bold">
                  <i class="fa-solid fa-bullhorn"></i>
                </div>
                <div>
                  <h3 id="tc-adv-headline" class="text-sm sm:text-base font-extrabold" style="color: var(--text-main);">Advertise on T&amp;C News Hub</h3>
                  <p id="tc-adv-subtext" class="text-[10.5px]" style="color: var(--text-sub);"></p>
                </div>
              </div>
              <button type="button" onclick="closeAdvertiseModal()" class="w-7 h-7 rounded-full flex items-center justify-center text-xs" style="background-color: var(--bg-sub); color: var(--text-sub);"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div id="tc-adv-packages" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3"></div>
            <div id="tc-adv-reach-badge" class="hidden mb-3 px-3 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 text-[11px] font-bold flex items-center gap-2"></div>

            <div class="p-3 rounded-xl border text-[11px] mb-4 leading-relaxed" style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-sub);">
              <b style="color: var(--text-main);"><i class="fa-solid fa-circle-check text-emerald-500 mr-1"></i> What to send:</b>
              Your poster image (JPG/PNG) or short video (720p MP4 under 5 MB), offer text, and WhatsApp/Website link. Ads go live within hours after confirmation.
            </div>

            <div id="tc-adv-actions" class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"></div>
          </div>
        </div>
      `);
      modal = document.getElementById('tc-advertise-modal');
      modal.addEventListener('click', (e) => {
        if (e.target === modal) window.closeAdvertiseModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) window.closeAdvertiseModal();
      });
    }

    const pkgs = Array.isArray(advertiseConfig.packages) && advertiseConfig.packages.length
      ? advertiseConfig.packages
      : DEFAULT_ADVERTISE.packages;

    if (pkgId) {
      const found = pkgs.findIndex((p) => p.id === pkgId);
      if (found >= 0) selectedPkgIdx = found;
    }

    document.getElementById('tc-adv-headline').textContent = advertiseConfig.headline || DEFAULT_ADVERTISE.headline;
    document.getElementById('tc-adv-subtext').textContent = advertiseConfig.subtext || DEFAULT_ADVERTISE.subtext;

    renderAdvertisePackages(pkgs);
    loadAdvertiseReachBadge();
    modal.classList.remove('hidden');
  };

  window.closeAdvertiseModal = function () {
    document.getElementById('tc-advertise-modal')?.classList.add('hidden');
  };

  window.selectAdvertisePkg = function (idx) {
    selectedPkgIdx = idx;
    const pkgs = Array.isArray(advertiseConfig.packages) && advertiseConfig.packages.length
      ? advertiseConfig.packages
      : DEFAULT_ADVERTISE.packages;
    renderAdvertisePackages(pkgs);
  };

  function renderAdvertisePackages(pkgs) {
    const grid = document.getElementById('tc-adv-packages');
    const actions = document.getElementById('tc-adv-actions');
    if (!grid || !actions) return;

    grid.innerHTML = pkgs.map((p, idx) => {
      const active = idx === selectedPkgIdx;
      return `
        <button type="button" onclick="selectAdvertisePkg(${idx})" class="text-left p-3 rounded-2xl border transition-all flex flex-col justify-between gap-1.5" style="background-color: var(--bg-sub); border-color: ${active ? '#0071e3' : 'var(--border-color)'}; box-shadow: ${active ? '0 0 0 2px rgba(0,113,227,0.25)' : 'none'};">
          <div class="flex items-center justify-between gap-2 w-full">
            <span class="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full ${active ? 'bg-blue-600 text-white' : 'bg-amber-500/15 text-amber-600'}">${esc(p.badge || 'Ad Plan')}</span>
            <span class="text-[11px] font-extrabold text-blue-500">${esc(p.price || 'Enquire')}</span>
          </div>
          <h4 class="text-xs font-extrabold mt-0.5" style="color: var(--text-main);">${esc(p.name)}</h4>
          <p class="text-[10.5px] leading-snug" style="color: var(--text-sub);">${esc(p.desc)}</p>
        </button>
      `;
    }).join('');

    const chosen = pkgs[selectedPkgIdx] || pkgs[0];
    const msg = `Hello T&C News Hub, I would like to advertise with the "${chosen.name}" (${chosen.price}) package.`;
    const waDigits = String(advertiseConfig.whatsapp || '').replace(/\D/g, '');
    const hasWa = waDigits.length >= 10;
    const email = String(advertiseConfig.email || DEFAULT_ADVERTISE.email).trim();

    actions.innerHTML = `
      ${hasWa ? `
        <a href="https://wa.me/${esc(waDigits)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" class="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md inline-flex items-center justify-center gap-2 transition-all">
          <i class="fa-brands fa-whatsapp text-sm"></i>
          <span>Book "${esc(chosen.name)}" on WhatsApp</span>
        </a>
      ` : ''}
      ${email ? `
        <a href="mailto:${esc(email)}?subject=${encodeURIComponent('Ad Enquiry: ' + chosen.name)}&body=${encodeURIComponent(msg)}" class="${hasWa ? '' : 'flex-1'} py-2.5 px-4 rounded-xl ${hasWa ? 'border' : 'bg-blue-600 hover:bg-blue-500 text-white shadow-md'} text-xs font-bold inline-flex items-center justify-center gap-2 transition-all" ${hasWa ? 'style="background-color: var(--bg-sub); border-color: var(--border-color); color: var(--text-main);"' : ''}>
          <i class="fa-regular fa-envelope"></i>
          <span>${hasWa ? 'Email' : 'Book via Email (' + esc(chosen.name) + ')'}</span>
        </a>
      ` : ''}
    `;
  }

  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || target.closest('[id^="tc-ad-slot-"], #wanted-home-strip, #w2n-fullscreen-stage, #tc-advertise-modal')) return;
    const clickable = target.closest('a, button, [onclick], .cursor-pointer');
    const holder = clickable || target.closest('div');
    const txt = (holder?.textContent || '').trim();
    if (/\bADVERTISE\b/i.test(txt) && /Post Your Ad|Business Notice|contact us/i.test(txt)) {
      e.preventDefault();
      e.stopPropagation();
      window.openAdvertiseModal();
    }
  }, true);

  function getNormalSlotFrameClass(aspect, isYoutube = false, compact = false) {
    if (compact) {
      return isYoutube
        ? 'w-28 sm:w-36 aspect-video rounded-xl overflow-hidden border bg-slate-900 flex-shrink-0'
        : 'w-28 sm:w-36 h-20 sm:h-24 rounded-xl overflow-hidden border bg-slate-900 relative flex-shrink-0';
    }
    if (aspect === 'portrait') {
      return 'w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl overflow-hidden mb-2.5 border bg-slate-900 relative';
    }
    if (aspect === 'square') {
      return 'w-full max-w-[320px] mx-auto aspect-square rounded-xl overflow-hidden mb-2.5 border bg-slate-900 relative';
    }
    return isYoutube
      ? 'w-full aspect-video rounded-xl overflow-hidden mb-2.5 border bg-slate-900'
      : 'w-full rounded-xl overflow-hidden mb-2.5 border bg-slate-900 relative';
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
        ? 'tc-ad-video w-full h-full object-cover'
        : (aspect === 'portrait' || aspect === 'square' ? 'tc-ad-video w-full h-full object-cover' : 'tc-ad-video w-full max-h-56 object-cover');

      return `
        <div class="${frameClass}" style="border-color: var(--border-color);">
          <video class="${vidClass} ${showControls ? '' : 'pointer-events-none'}" muted loop playsinline ${showControls ? 'controls' : 'disablepictureinpicture controlslist="nodownload noplaybackrate"'} preload="auto" ${poster ? `poster="${esc(poster)}"` : ''} src="${esc(url)}"></video>
          ${poster ? `<img src="${esc(poster)}" alt="" class="tc-vid-poster absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300" style="z-index:2;opacity:1;">` : ''}
          <span class="tc-vid-loader absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[9.5px] font-bold items-center gap-1.5 backdrop-blur-sm pointer-events-none" style="z-index:3;display:inline-flex;">
            <i class="fa-solid fa-spinner fa-spin text-[9px] text-amber-400"></i>
            <span>Loading video...</span>
          </span>
          ${showMute ? `
            <button type="button" onclick="event.preventDefault(); event.stopPropagation(); const v=this.parentElement.querySelector('video'); v.muted=!v.muted; this.innerHTML=v.muted?'<i class=\\'fa-solid fa-volume-xmark\\'></i>':'<i class=\\'fa-solid fa-volume-high\\'></i>';" class="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white border border-white/25 flex items-center justify-center text-[11px]" style="z-index:4;" title="Mute / Unmute">
              <i class="fa-solid fa-volume-xmark"></i>
            </button>
          ` : ''}
        </div>
      `;
    }

    const imgClass = compact
      ? 'tc-ad-img w-28 sm:w-36 h-20 sm:h-24 object-cover rounded-xl border flex-shrink-0 transition-opacity duration-300'
      : (aspect === 'portrait'
        ? 'tc-ad-img w-full max-w-[260px] mx-auto aspect-[9/16] object-cover rounded-xl mb-2.5 border block transition-opacity duration-300'
        : (aspect === 'square'
          ? 'tc-ad-img w-full max-w-[320px] mx-auto aspect-square object-cover rounded-xl mb-2.5 border block transition-opacity duration-300'
          : 'tc-ad-img w-full max-h-52 object-cover rounded-xl mb-2.5 border block transition-opacity duration-300'));

    return `
      <img src="${esc(url)}" alt="${esc(ad.title)}" loading="eager" decoding="async" onerror="this.style.display='none'" class="${imgClass}" style="border-color: var(--border-color); background-color: var(--bg-card); opacity: 0;">
    `;
  }

  function buildCtaBlock(ad, adId) {
    const actionUrl = ad.resolvedUrl;
    const secondaryUrl = ad.resolvedSecondaryUrl;
    const waExtraUrl = ad.resolvedWhatsappUrl || '';
    const hasLink = actionUrl !== '#';
    const hasSecondary = secondaryUrl !== '#';
    const hasPhone = Boolean(ad.safePhone);
    const hasSms = Boolean(ad.safeSms);
    const hasPromo = Boolean(ad.promoCode);
    const isAdvertise = actionUrl === '#advertise';
    const isExt = /^https?:\/\//i.test(actionUrl);
    const isSecExt = /^https?:\/\//i.test(secondaryUrl);

    const promoHtml = hasPromo ? `
      <button type="button" onclick="event.preventDefault(); tcCopyPromoCode(this, '${esc(ad.promoCode)}')" class="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-dashed border-amber-500/60 bg-amber-500/10 text-amber-600 text-[10.5px] font-extrabold hover:bg-amber-500/15 transition-all" title="Tap to copy promo code">
        <i class="fa-solid fa-tag text-[9px]"></i>
        <span>Code: ${esc(ad.promoCode)}</span>
        <i class="fa-regular fa-copy text-[9px] opacity-80"></i>
      </button>
    ` : '';

    const buttonsHtml = (hasLink || hasSecondary || hasPhone || waExtraUrl) ? `
      <div class="flex items-center gap-2 flex-wrap">
        ${hasLink ? `
          <a href="${esc(actionUrl)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="${isAdvertise ? `event.preventDefault(); tcTrackAdClick('${esc(adId)}'); openAdvertiseModal();` : `tcTrackAdClick('${esc(adId)}')`}" class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-sm transition-all">
            <span>${esc(ad.cta || 'Know More')}</span>
            <i class="fa-solid ${isAdvertise ? 'fa-bullhorn' : 'fa-arrow-up-right-from-square'} text-[9px]"></i>
          </a>
        ` : ''}
        ${waExtraUrl ? `
          <a href="${esc(waExtraUrl)}" target="_blank" rel="noopener sponsored" onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-sm transition-all">
            <i class="fa-brands fa-whatsapp text-xs"></i>
            <span>WhatsApp</span>
          </a>
        ` : ''}
        ${hasPhone ? `
          <a href="${esc(ad.safePhone)}" onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-sm transition-all">
            <i class="fa-solid fa-phone text-[9px]"></i>
            <span>Call Now</span>
          </a>
        ` : ''}
        ${hasSms ? `
          <a href="${esc(ad.safeSms)}" onclick="tcTrackAdClick('${esc(adId)}')" class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold shadow-sm transition-all" title="Send pre-filled SMS enquiry">
            <i class="fa-solid fa-comment-sms text-[10px]"></i>
            <span>SMS</span>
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

    return `${promoHtml}${buttonsHtml}`;
  }

  function buildCardHtml(ad, slot, compact = false) {
    const adId = String(ad.id || ad.title);
    const badge = ad.badge || 'Sponsored';
    const mediaHtml = buildMediaHtml(ad, compact);
    const ctasHtml = buildCtaBlock(ad, adId);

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

    const adKey = `${ad.id || ad.title}::${ad.resolvedMediaUrl}::${ad.aspect}::${ad.house ? 1 : 0}`;
    if (existing && existing.dataset.tcAdKey === adKey) return;
    if (existing) existing.remove();

    mountFn(ad, elId, adKey);
    observeSlotContainer(document.getElementById(elId), ad);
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

    // 1. HEADLINES PRIME SPOT
    const viewNews = document.getElementById('view-news');
    mountSlot('home-top', 'home-top', viewNews, (ad, elId, adKey) => {
      if (!viewNews.firstElementChild) return;
      const box = createStyledWrapper(elId, adKey, 'apple-card p-4 border border-amber-500/30', true, true);
      box.innerHTML = buildCardHtml(ad, 'home-top', false);
      viewNews.firstElementChild.insertAdjacentElement('afterend', box);
    });

    // 2. HEADLINES FEED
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

    // 3. BULLETINS ARCHIVE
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

    // 4. MOST WANTED TAB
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

    // 5. PRESS RELEASES TAB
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

    // 6. FIND JOBS TAB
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
          delete tvBox.dataset.tcAdId;
        }
      } else {
        const adKey = `${tvAd.id || tvAd.title}::${tvAd.resolvedMediaUrl}::${tvAd.aspect}`;
        if (tvBox.dataset.tcAdKey !== adKey) {
          tvBox.dataset.tcAdKey = adKey;
          tvBox.className = 'p-3.5 rounded-xl text-left text-xs';
          tvBox.innerHTML = buildCardHtml(tvAd, 'video', false);
          observeSlotContainer(tvBox, tvAd);
        } else {
          tvBox.querySelectorAll('video').forEach((v) => {
            if (v.paused && typeof v._tcTrySmoothPlay === 'function') v._tcTrySmoothPlay();
          });
        }
      }
    }

    // 8. RADAR TAB
    const radarCard = document.querySelector('#view-osint .apple-card');
    mountSlot('radar', 'radar', radarCard, (ad, elId, adKey) => {
      const box = createStyledWrapper(elId, adKey, 'mt-3 p-3 rounded-xl border', false);
      box.innerHTML = buildCardHtml(ad, 'radar', true);
      radarCard.appendChild(box);
    });

    // 9. E-PAPER TAB
    const paper = document.querySelector('#view-epaper .tc-epaper-paper');
    mountSlot('epaper', 'epaper', paper, (ad, elId, adKey) => {
      const box = createStyledWrapper(elId, adKey, 'mb-4 p-3.5 rounded-xl border font-sans', false);
      box.innerHTML = buildCardHtml(ad, 'epaper', true);
      const masthead = paper.querySelector('.tc-epaper-masthead');
      if (masthead) masthead.insertAdjacentElement('afterend', box);
      else paper.insertAdjacentElement('afterbegin', box);
    });

    // 10. RESEARCH TAB
    mountBlendedDynamicTab('research', 'research');

    // 11. CORPORATE TAB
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
        advertiseConfig = { ...DEFAULT_ADVERTISE };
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
        if (raw.advertise && typeof raw.advertise === 'object') {
          advertiseConfig = { ...DEFAULT_ADVERTISE, ...raw.advertise };
        }
        adsCache = Array.isArray(raw.ads) ? raw.ads.filter((a) => a && a.active === true) : [];
      }
    } catch {
      adsCache = [];
    }

    if (adsCache.length === 0) return;

    /* Preload active ad images & posters immediately for smooth display on slow networks */
    adsCache.forEach((ad) => {
      if (!isAdActiveNow(ad)) return;
      const r = resolveAd(ad);
      if (r.resolvedPosterUrl) preloadImageAsset(r.resolvedPosterUrl);
      if (r.resolvedMediaType === 'image' && r.resolvedMediaUrl) preloadImageAsset(r.resolvedMediaUrl);
    });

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
