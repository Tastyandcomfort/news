/* ads-hub.js — Zero-Footprint Client Ads Engine (Renders ONLY when active, non-expired ads exist) */
(function () {
  let adsCache = [];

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
    return /^(https?:\/\/|mailto:|tel:)/i.test(s) ? s : '#';
  }

  function isAdActive(ad) {
    if (!ad || ad.active !== true || !ad.title) return false;
    const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
    const todayIst = nowIst.toISOString().slice(0, 10);
    const hourIst = nowIst.getUTCHours();

    if (ad.startsAt && String(ad.startsAt) > todayIst) return false;
    if (ad.expiresAt && String(ad.expiresAt) < todayIst) return false;
    if (typeof ad.startHour === 'number' && hourIst < ad.startHour) return false;
    if (typeof ad.endHour === 'number' && hourIst > ad.endHour) return false;
    return true;
  }

  function pickAdForSlot(slot) {
    const list = adsCache.filter((a) => String(a.slot || 'sidebar').toLowerCase() === slot);
    if (list.length === 0) return null;
    if (list.length === 1) return list[0];
    // Rotate fairly if multiple active ads exist in the same slot
    return list[Math.floor(Date.now() / 60000) % list.length];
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

  function removeIfPresent(id) {
    document.getElementById(id)?.remove();
  }

  function renderSidebarAd() {
    const ad = pickAdForSlot('sidebar');
    if (!ad) {
      removeIfPresent('tc-ad-sidebar');
      return;
    }
    const sidebar = document.querySelector('main .lg\\:col-span-4');
    if (!sidebar || document.getElementById('tc-ad-sidebar')) return;

    const url = safeUrl(ad.url);
    const isExt = /^https?:\/\//i.test(url);
    const card = document.createElement('div');
    card.id = 'tc-ad-sidebar';
    card.className = 'apple-card p-4';
    card.innerHTML = `
      <div class="flex items-center justify-between gap-2 mb-2.5">
        <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30">Sponsored</span>
        ${ad.expiresAt ? `<span class="text-[10px]" style="color: var(--text-sub);">Partner Notice</span>` : ''}
      </div>
      ${ad.image && /^https?:\/\//i.test(ad.image) ? `<img src="${esc(ad.image)}" alt="${esc(ad.title)}" loading="lazy" onerror="this.style.display='none'" class="w-full h-32 object-cover rounded-xl mb-2.5 border" style="border-color: var(--border-color);">` : ''}
      <h4 class="text-xs sm:text-sm font-extrabold mb-1" style="color: var(--text-main);">${esc(ad.title)}</h4>
      <p class="text-[11.5px] leading-relaxed mb-3" style="color: var(--text-sub);">${esc(ad.text || '')}</p>
      <a href="${esc(url)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(ad.id || ad.title)}')" class="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all">
        <span>${esc(ad.cta || 'Learn More')}</span>
        <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
      </a>
    `;
    sidebar.appendChild(card);
  }

  function renderFeedAd() {
    const ad = pickAdForSlot('feed');
    const feed = document.getElementById('news-feed-container');
    if (!ad || !feed) {
      removeIfPresent('tc-ad-feed');
      return;
    }
    if (feed.querySelector('#tc-ad-feed')) return;
    if (!feed.children.length || /Querying real-time RSS/i.test(feed.textContent || '')) return;

    const url = safeUrl(ad.url);
    const isExt = /^https?:\/\//i.test(url);
    const card = document.createElement('div');
    card.id = 'tc-ad-feed';
    card.className = 'p-3.5 rounded-2xl border transition-all';
    card.style.backgroundColor = 'var(--bg-sub)';
    card.style.borderColor = 'rgba(245, 158, 11, 0.35)';
    card.innerHTML = `
      <div class="flex items-center justify-between gap-2 mb-1">
        <span class="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-600">Sponsored</span>
        <span class="text-[10px]" style="color: var(--text-sub);">Partner Highlight</span>
      </div>
      <h4 class="text-xs sm:text-sm font-extrabold mb-1" style="color: var(--text-main);">${esc(ad.title)}</h4>
      <p class="text-[11px] leading-relaxed mb-2.5" style="color: var(--text-sub);">${esc(ad.text || '')}</p>
      <a href="${esc(url)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(ad.id || ad.title)}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold">
        <span>${esc(ad.cta || 'Visit')}</span>
        <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
      </a>
    `;

    const insertAfter = feed.children[3] || feed.lastElementChild;
    if (insertAfter) insertAfter.insertAdjacentElement('afterend', card);
  }

  function renderEpaperAd() {
    const ad = pickAdForSlot('epaper');
    const ep = document.getElementById('view-epaper');
    if (!ad || !ep) {
      removeIfPresent('tc-ad-epaper');
      return;
    }
    if (ep.querySelector('#tc-ad-epaper')) return;
    const paper = ep.querySelector('.tc-epaper-paper');
    if (!paper) return;

    const url = safeUrl(ad.url);
    const isExt = /^https?:\/\//i.test(url);
    const box = document.createElement('div');
    box.id = 'tc-ad-epaper';
    box.className = 'mb-4 p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-sans';
    box.style.borderColor = 'rgba(217, 119, 6, 0.45)';
    box.style.backgroundColor = 'rgba(245, 158, 11, 0.08)';
    box.innerHTML = `
      <div class="min-w-0">
        <span class="text-[9.5px] font-black uppercase tracking-wider text-amber-600">E-Paper Sponsor • ${esc(ad.title)}</span>
        <p class="text-[11px] opacity-90 truncate">${esc(ad.text || '')}</p>
      </div>
      <a href="${esc(url)}" ${isExt ? 'target="_blank" rel="noopener sponsored"' : ''} onclick="tcTrackAdClick('${esc(ad.id || ad.title)}')" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold whitespace-nowrap self-start sm:self-auto">
        ${esc(ad.cta || 'Know More')} ↗
      </a>
    `;

    const masthead = paper.querySelector('.tc-epaper-masthead');
    if (masthead) masthead.insertAdjacentElement('afterend', box);
  }

  function renderAllActiveAds() {
    renderSidebarAd();
    renderFeedAd();
    renderEpaperAd();
  }

  function observeDynamicAdContainers() {
    if (typeof MutationObserver === 'undefined') return;
    const feed = document.getElementById('news-feed-container');
    if (feed) {
      new MutationObserver(() => {
        if (adsCache.length > 0) renderFeedAd();
      }).observe(feed, { childList: true });
    }
    const ep = document.getElementById('view-epaper');
    if (ep) {
      new MutationObserver(() => {
        if (adsCache.length > 0) renderEpaperAd();
      }).observe(ep, { childList: true, subtree: true });
    }
  }

  async function initAds() {
    try {
      const res = await fetch(`./ads.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const raw = await res.json();
      adsCache = (Array.isArray(raw) ? raw : []).filter(isAdActive);
    } catch {
      adsCache = [];
    }

    // If 0 active ads exist, clean up and exit — zero DOM elements, zero empty space!
    if (adsCache.length === 0) {
      removeIfPresent('tc-ad-sidebar');
      removeIfPresent('tc-ad-feed');
      removeIfPresent('tc-ad-epaper');
      return;
    }

    renderAllActiveAds();
    observeDynamicAdContainers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAds);
  } else {
    initAds();
  }
})();
