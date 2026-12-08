/* tc-research-hub.js — Global Wikipedia-Grade Research Hub (Articles, PDFs, Papers, Photos & Videos) */
(function () {
  'use strict';

  const RESEARCH_API = 'https://news-lemon-two.vercel.app/api/research';
  const CONFIG = { defaultQuery: 'ISRO Chandrayaan mission' };
  const WIKI_LANGS = [
    { code: 'en', label: 'EN' },
    { code: 'te', label: 'తెలుగు' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'kn', label: 'ಕನ್ನಡ' },
    { code: 'ta', label: 'தமிழ்' },
    { code: 'ml', label: 'മലയാളം' }
  ];

  const state = {
    query: '',
    wikiLang: 'en',
    category: 'all',
    loading: false,
    leadArticle: null,
    results: [],
    suggestTimer: null,
    searchSeq: 0
  };

  function stripHtml(html) {
    return String(html || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function injectStyles() {
    if (document.getElementById('tc-research-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-research-styles';
    style.textContent = `
      .tc-res-search-wrap { position: relative; margin-bottom: 0.85rem; }
      .tc-suggest-box {
        display: none; position: absolute; top: 100%; left: 0; right: 0; margin-top: 0.35rem;
        background-color: var(--bg-card); border: 1px solid var(--border-color);
        border-radius: 1rem; box-shadow: 0 16px 36px rgba(0,0,0,0.22); z-index: 60; overflow: hidden;
      }
      .tc-suggest-box.open { display: block; }
      .tc-suggest-item {
        padding: 0.65rem 0.95rem; border-bottom: 1px solid var(--border-color);
        cursor: pointer; display: flex; flex-direction: column; gap: 0.12rem;
      }
      .tc-suggest-item:last-child { border-bottom: none; }
      .tc-suggest-item:hover { background-color: var(--bg-sub); }
      .tc-suggest-title { font-size: 0.82rem; font-weight: 700; color: var(--text-main); }
      .tc-suggest-desc { font-size: 0.7rem; color: var(--text-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .tc-res-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 0.85rem; }
      .tc-res-card {
        border: 1px solid var(--border-color); background-color: var(--bg-sub);
        border-radius: 1rem; padding: 0.85rem; display: flex; flex-direction: column;
        justify-content: space-between; cursor: pointer; transition: border-color 0.15s, transform 0.15s;
      }
      .tc-res-card:hover { border-color: #0071e3; transform: translateY(-2px); }
      .tc-res-thumb { width: 100%; height: 148px; object-fit: cover; border-radius: 0.65rem; margin-bottom: 0.6rem; background: #0f172a; }
      #tc-res-modal {
        display: none; position: fixed; inset: 0; z-index: 132; background: rgba(2,6,23,0.82);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); padding: 0.75rem;
        align-items: center; justify-content: center;
      }
      #tc-res-modal.tc-modal-open { display: flex !important; }
      .tc-modal-dialog {
        width: 100%; max-width: 64rem; height: 88dvh; background-color: var(--bg-card);
        color: var(--text-main); border: 1px solid var(--border-color); border-radius: 1.15rem;
        display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 60px rgba(0,0,0,0.5);
      }
      .tc-modal-bar {
        display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
        padding: 0.75rem 1rem; border-bottom: 1px solid var(--border-color); background-color: var(--bg-sub);
      }
      .tc-modal-body { flex: 1; overflow-y: auto; position: relative; background: var(--bg-card); }
      .tc-modal-iframe { width: 100%; height: 100%; border: none; display: block; background: #fff; }
      .tc-modal-native { padding: 1.25rem 1.5rem; max-width: 50rem; margin: 0 auto; font-size: 0.88rem; line-height: 1.72; }
      .tc-modal-native img { max-width: 100%; max-height: 360px; border-radius: 0.75rem; margin-bottom: 1rem; border: 1px solid var(--border-color); }
      .tc-modal-article p { margin: 0 0 0.95rem 0; }
      .tc-modal-article h4 { font-weight: 800; font-size: 1rem; margin: 1.25rem 0 0.45rem 0; color: #0071e3; }
    `;
    document.head.appendChild(style);
  }

  function getWikiHost() {
    const code = WIKI_LANGS.some(l => l.code === state.wikiLang) ? state.wikiLang : 'en';
    return `https://${code}.wikipedia.org/w/api.php`;
  }

  function fetchLiveSuggestions(term) {
    const box = document.getElementById('tc-suggest-box');
    if (!box) return;
    if (!term || term.trim().length < 2) {
      box.classList.remove('open');
      box.innerHTML = '';
      return;
    }

    const host = getWikiHost();
    const qParams = new URLSearchParams({
      action: 'query', generator: 'prefixsearch', gpssearch: term.trim(),
      gpslimit: '6', prop: 'description', format: 'json', origin: '*'
    });
    const osParams = new URLSearchParams({
      action: 'opensearch', search: term.trim(), limit: '6', namespace: '0', format: 'json', origin: '*'
    });

    Promise.all([
      fetch(`${host}?${qParams}`).then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${host}?${osParams}`).then(r => (r.ok ? r.json() : null)).catch(() => null)
    ]).then(([prefixData, osData]) => {
      const suggestions = [];
      const seen = new Set();

      if (prefixData?.query?.pages) {
        Object.values(prefixData.query.pages).forEach((p) => {
          if (p.title && !seen.has(p.title)) {
            seen.add(p.title);
            suggestions.push({ title: p.title, desc: p.description || 'Verified encyclopedia article' });
          }
        });
      }
      if (Array.isArray(osData) && Array.isArray(osData[1])) {
        const titles = osData[1];
        const descs = osData[2] || [];
        titles.forEach((title, idx) => {
          if (title && !seen.has(title)) {
            seen.add(title);
            suggestions.push({ title, desc: descs[idx] || 'Encyclopedia & archival records' });
          }
        });
      }

      box.innerHTML = '';
      if (!suggestions.length) {
        box.classList.remove('open');
        return;
      }

      suggestions.slice(0, 6).forEach((s) => {
        const row = document.createElement('div');
        row.className = 'tc-suggest-item';
        const t = document.createElement('span');
        t.className = 'tc-suggest-title';
        t.textContent = s.title;
        const d = document.createElement('span');
        d.className = 'tc-suggest-desc';
        d.textContent = s.desc;
        row.appendChild(t);
        row.appendChild(d);
        row.addEventListener('click', () => {
          const inp = document.getElementById('tc-res-input');
          if (inp) inp.value = s.title;
          state.query = s.title;
          box.classList.remove('open');
          runGlobalResearch();
        });
        box.appendChild(row);
      });
      box.classList.add('open');
    });
  }

  async function fetchWikipediaDossiers(query) {
    const host = getWikiHost();
    const params = new URLSearchParams({
      action: 'query', generator: 'search', gsrsearch: query, gsrlimit: '6',
      prop: 'extracts|pageimages|info|description', exintro: '1', explaintext: '1',
      exchars: '520', inprop: 'url', pithumbsize: '720', format: 'json', origin: '*'
    });
    try {
      const res = await fetch(`${host}?${params}`);
      if (!res.ok) return [];
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      pages.sort((a, b) => (a.index || 99) - (b.index || 99));
      return pages.map((p) => ({
        provider: 'dossier',
        wikiHost: host,
        pageTitle: p.title,
        type: 'Wikipedia Article',
        source: `Wikipedia (${state.wikiLang.toUpperCase()})`,
        title: p.title || 'Encyclopedia Article',
        subtitle: p.description || '',
        snippet: p.extract || 'Verified factual article and timeline.',
        date: p.touched ? p.touched.slice(0, 10) : 'Verified',
        url: p.fullurl || `https://${state.wikiLang}.wikipedia.org/wiki/${encodeURIComponent(p.title || '')}`,
        thumb: p.thumbnail?.source || ''
      }));
    } catch {
      return [];
    }
  }

  async function fetchOpenAlexPapers(query) {
    const params = new URLSearchParams({ search: query, 'per-page': '6' });
    try {
      const res = await fetch(`https://api.openalex.org/works?${params}`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.results || []).map((item) => {
        const oaUrl = item.open_access?.oa_url || '';
        const landingUrl = item.primary_location?.landing_page_url || item.id;
        const authors = (item.authorships || []).slice(0, 2).map(a => a.author?.display_name).filter(Boolean).join(', ');
        return {
          provider: 'paper',
          type: 'Research Paper',
          source: 'OpenAlex Scholar',
          title: item.title || 'Research Publication',
          snippet: authors
            ? `Authors: ${authors} • Cited by ${item.cited_by_count || 0} studies.`
            : `Peer-reviewed publication • Cited by ${item.cited_by_count || 0} studies.`,
          date: item.publication_date || 'Published',
          url: oaUrl || landingUrl,
          pdfUrl: oaUrl,
          thumb: ''
        };
      });
    } catch {
      return [];
    }
  }

  async function fetchWikimediaMedia(query, mediaKind) {
    const isVideo = mediaKind === 'video';
    const gsr = isVideo ? `${query} filetype:video|audio` : `${query} filetype:bitmap`;
    const params = new URLSearchParams({
      action: 'query', generator: 'search', gsrsearch: gsr, gsrnamespace: '6',
      gsrlimit: '8', prop: 'imageinfo', iiprop: 'url|mime|timestamp|extmetadata',
      iiurlwidth: '640', format: 'json', origin: '*'
    });
    try {
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
      if (!res.ok) return [];
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      return pages.map((p) => {
        const info = p.imageinfo?.[0] || {};
        const mime = (info.mime || '').toLowerCase();
        const fileUrl = info.url || '';
        if (!fileUrl) return null;
        if (isVideo && !mime.startsWith('video/') && !mime.startsWith('audio/')) return null;

        const cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/\.[^/.]+$/, '');
        const rawDesc = info.extmetadata?.ImageDescription?.value || '';
        const cleanDesc = stripHtml(rawDesc) || (isVideo ? 'Wikimedia Commons media recording.' : 'Verified photograph / illustration.');
        return {
          provider: isVideo ? 'commons_media' : 'image',
          mime,
          type: mime.startsWith('audio/') ? 'Audio Recording' : (isVideo ? 'Video Recording' : 'Verified Photo / Map'),
          source: 'Wikimedia Commons',
          title: cleanTitle,
          snippet: cleanDesc.slice(0, 240),
          date: info.timestamp ? info.timestamp.slice(0, 10) : 'Verified',
          url: info.descriptionurl || fileUrl,
          mediaUrl: fileUrl,
          fullImageUrl: fileUrl,
          thumb: info.thumburl || (!isVideo ? fileUrl : '')
        };
      }).filter(Boolean);
    } catch {
      return [];
    }
  }

  async function fetchNasaMedia(query, mediaKind) {
    const mType = mediaKind === 'video' ? 'video' : 'image';
    const params = new URLSearchParams({ q: query, media_type: mType, page_size: '6' });
    try {
      const res = await fetch(`https://images-api.nasa.gov/search?${params}`);
      if (!res.ok) return [];
      const data = await res.json();
      const items = data?.collection?.items || [];
      return items.slice(0, 6).map((it) => {
        const meta = it.data?.[0] || {};
        const thumb = (it.links || []).find(l => l.rel === 'preview')?.href || '';
        const nasaId = meta.nasa_id || '';
        return {
          provider: mType === 'video' ? 'nasa_video' : 'image',
          type: mType === 'video' ? 'NASA Official Video' : 'NASA Official Photo',
          source: `NASA (${meta.center || 'HQ'})`,
          title: meta.title || nasaId || 'NASA Media Asset',
          snippet: stripHtml(meta.description || 'Official NASA multimedia archive record.').slice(0, 240),
          date: meta.date_created ? meta.date_created.slice(0, 10) : 'NASA',
          url: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
          nasaAssetCollection: it.href || `https://images-api.nasa.gov/asset/${encodeURIComponent(nasaId)}`,
          fullImageUrl: thumb.replace('~thumb.', '~medium.'),
          thumb
        };
      });
    } catch {
      return [];
    }
  }

  async function fetchBackendDocsAndArchive(query, kind) {
    try {
      const res = await fetch(`${RESEARCH_API}?q=${encodeURIComponent(query)}&type=${encodeURIComponent(kind)}`);
      if (!res.ok) return { docs: [], media: [] };
      const data = await res.json();
      return {
        docs: Array.isArray(data?.docs) ? data.docs : [],
        media: Array.isArray(data?.media) ? data.media : []
      };
    } catch {
      return { docs: [], media: [] };
    }
  }

  function buildViewerModal() {
    if (document.getElementById('tc-res-modal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="tc-res-modal" role="dialog" aria-modal="true" onclick="if(event.target===this) closeResearchViewerModal()">
        <div class="tc-modal-dialog">
          <div class="tc-modal-bar">
            <h3 class="text-sm font-extrabold truncate" id="tc-modal-title" style="color: var(--text-main);">Research Reader</h3>
            <div class="flex items-center gap-2 flex-shrink-0">
              <a id="tc-modal-ext" href="#" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg text-xs font-bold text-blue-500 border border-blue-500/30 hover:bg-blue-600 hover:text-white transition-all">Source Link ↗</a>
              <button type="button" onclick="closeResearchViewerModal()" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold">✕ Close</button>
            </div>
          </div>
          <div class="tc-modal-body" id="tc-modal-body"></div>
        </div>
      </div>
    `);
    document.addEventListener('keydown', (e) => {
      const modal = document.getElementById('tc-res-modal');
      if (e.key === 'Escape' && modal?.classList.contains('tc-modal-open')) closeResearchViewerModal();
    });
  }

  window.closeResearchViewerModal = function () {
    const modal = document.getElementById('tc-res-modal');
    const body = document.getElementById('tc-modal-body');
    if (modal) modal.classList.remove('tc-modal-open');
    if (body) body.innerHTML = '';
  };

  async function openInAppViewer(item) {
    buildViewerModal();
    const modal = document.getElementById('tc-res-modal');
    const titleEl = document.getElementById('tc-modal-title');
    const extEl = document.getElementById('tc-modal-ext');
    const bodyEl = document.getElementById('tc-modal-body');

    titleEl.textContent = item.title;
    extEl.href = item.url;
    bodyEl.innerHTML = '';
    modal.classList.add('tc-modal-open');

    if (item.provider === 'dossier' && item.pageTitle) {
      const wrap = document.createElement('div');
      wrap.className = 'tc-modal-native';
      wrap.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2 text-blue-500"></i>Loading complete Wikipedia article...';
      bodyEl.appendChild(wrap);

      const host = item.wikiHost || getWikiHost();
      const params = new URLSearchParams({
        action: 'query', titles: item.pageTitle, prop: 'extracts|pageimages',
        explaintext: '1', pithumbsize: '960', format: 'json', origin: '*'
      });
      try {
        const res = await fetch(`${host}?${params}`);
        const data = res.ok ? await res.json() : null;
        const page = Object.values(data?.query?.pages || {})[0];
        wrap.innerHTML = '';
        if (!page) {
          wrap.textContent = item.snippet;
          return;
        }
        if (page.thumbnail?.source) {
          const img = document.createElement('img');
          img.src = page.thumbnail.source;
          img.alt = item.title;
          wrap.appendChild(img);
        }
        const article = document.createElement('div');
        article.className = 'tc-modal-article';
        String(page.extract || item.snippet).split('\n').filter(Boolean).forEach((line) => {
          const t = line.trim();
          if (/^==+.*==+$/.test(t)) {
            const h4 = document.createElement('h4');
            h4.textContent = t.replace(/=/g, '').trim();
            article.appendChild(h4);
          } else {
            const p = document.createElement('p');
            p.textContent = t;
            article.appendChild(p);
          }
        });
        wrap.appendChild(article);
      } catch {
        wrap.textContent = item.snippet;
      }
      return;
    }

    if (item.provider === 'commons_media' && item.mediaUrl) {
      const wrap = document.createElement('div');
      wrap.className = 'tc-modal-native';
      const isAudio = (item.mime || '').startsWith('audio/');
      const player = document.createElement(isAudio ? 'audio' : 'video');
      player.controls = true;
      player.playsInline = true;
      player.src = item.mediaUrl;
      player.style.cssText = isAudio ? 'width:100%;margin-bottom:1rem;' : 'width:100%;max-height:62vh;border-radius:0.75rem;background:#000;margin-bottom:1rem;';
      const desc = document.createElement('p');
      desc.textContent = item.snippet;
      wrap.appendChild(player);
      wrap.appendChild(desc);
      bodyEl.appendChild(wrap);
      return;
    }

    if (item.provider === 'nasa_video' && item.nasaAssetCollection) {
      const wrap = document.createElement('div');
      wrap.className = 'tc-modal-native';
      wrap.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2 text-blue-500"></i>Resolving NASA video stream...';
      bodyEl.appendChild(wrap);
      try {
        const res = await fetch(item.nasaAssetCollection);
        const data = res.ok ? await res.json() : [];
        const mp4 = (Array.isArray(data) ? data : (data?.collection?.items || []).map(x => x.href))
          .find(u => /\.mp4$/i.test(u || ''));
        wrap.innerHTML = '';
        if (mp4) {
          const v = document.createElement('video');
          v.controls = true; v.autoplay = true; v.playsInline = true;
          v.src = mp4.replace(/^http:\/\//i, 'https://');
          v.poster = item.thumb || '';
          v.style.cssText = 'width:100%;max-height:62vh;border-radius:0.75rem;background:#000;margin-bottom:1rem;';
          wrap.appendChild(v);
        } else if (item.thumb) {
          const img = document.createElement('img');
          img.src = item.thumb;
          wrap.appendChild(img);
        }
        const desc = document.createElement('p');
        desc.textContent = item.snippet;
        wrap.appendChild(desc);
      } catch {
        wrap.textContent = item.snippet;
      }
      return;
    }

    if ((item.provider === 'documentcloud' || item.provider === 'archive') && item.embedUrl) {
      const frame = document.createElement('iframe');
      frame.className = 'tc-modal-iframe';
      frame.src = item.embedUrl;
      frame.setAttribute('allowfullscreen', 'true');
      bodyEl.appendChild(frame);
      return;
    }

    if (item.provider === 'image' && item.fullImageUrl) {
      const imgWrap = document.createElement('div');
      imgWrap.className = 'tc-modal-native';
      const fullImg = document.createElement('img');
      fullImg.src = item.fullImageUrl;
      fullImg.alt = item.title;
      fullImg.style.maxHeight = '65vh';
      const caption = document.createElement('p');
      caption.textContent = item.snippet;
      imgWrap.appendChild(fullImg);
      imgWrap.appendChild(caption);
      bodyEl.appendChild(imgWrap);
      return;
    }

    if (item.provider === 'paper') {
      if (item.pdfUrl && item.pdfUrl.toLowerCase().includes('.pdf')) {
        const pdfFrame = document.createElement('iframe');
        pdfFrame.className = 'tc-modal-iframe';
        pdfFrame.src = item.pdfUrl;
        bodyEl.appendChild(pdfFrame);
      } else {
        const pWrap = document.createElement('div');
        pWrap.className = 'tc-modal-native';
        const h3 = document.createElement('h3');
        h3.style.cssText = 'font-weight:800;font-size:1.1rem;margin-bottom:0.6rem;';
        h3.textContent = item.title;
        const pMeta = document.createElement('p');
        pMeta.style.marginBottom = '1rem';
        pMeta.textContent = item.snippet;
        const btn = document.createElement('a');
        btn.href = item.url;
        btn.target = '_blank';
        btn.rel = 'noopener noreferrer';
        btn.className = 'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold';
        btn.textContent = 'Read Full Study / Paper ↗';
        pWrap.appendChild(h3);
        pWrap.appendChild(pMeta);
        pWrap.appendChild(btn);
        bodyEl.appendChild(pWrap);
      }
    }
  }

  function renderResearchView() {
    const heroBox = document.getElementById('tc-res-hero');
    const grid = document.getElementById('tc-res-grid');
    if (!grid || !heroBox) return;

    heroBox.innerHTML = '';
    grid.innerHTML = '';

    if (state.loading) {
      grid.innerHTML = `<div class="col-span-full text-center py-10 text-xs" style="color: var(--text-sub);"><i class="fa-solid fa-spinner fa-spin mr-2 text-blue-500"></i>Searching Wikipedia, Wikimedia Media, NASA, OpenAlex &amp; Primary Archives...</div>`;
      return;
    }

    // Lead Wikipedia Hero Card
    if (state.leadArticle && (state.category === 'all' || state.category === 'dossiers')) {
      const lead = state.leadArticle;
      const card = document.createElement('div');
      card.className = 'mb-4 p-4 rounded-2xl border flex flex-col md:flex-row gap-4 cursor-pointer hover:border-blue-500/45 transition-all';
      card.style.cssText = 'background-color: var(--bg-sub); border-color: var(--border-color);';
      card.addEventListener('click', () => openInAppViewer(lead));

      if (lead.thumb) {
        const img = document.createElement('img');
        img.src = lead.thumb;
        img.alt = lead.title;
        img.className = 'w-full md:w-56 h-44 object-cover rounded-xl flex-shrink-0 border';
        img.style.borderColor = 'var(--border-color)';
        img.onerror = function () { this.style.display = 'none'; };
        card.appendChild(img);
      }

      const content = document.createElement('div');
      content.className = 'flex-1 min-w-0 flex flex-col justify-between gap-2';
      content.innerHTML = `
        <div>
          <div class="flex items-center gap-2 flex-wrap mb-1.5">
            <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-500/15 text-blue-500 border border-blue-500/30">PRIMARY ENCYCLOPEDIA DOSSIER</span>
            <span class="text-[10.5px] font-bold" style="color: var(--text-sub);"></span>
          </div>
          <h3 class="text-base sm:text-lg font-extrabold leading-snug mb-1.5" style="color: var(--text-main);"></h3>
          <p class="text-xs leading-relaxed line-clamp-4" style="color: var(--text-sub);"></p>
        </div>
        <div class="pt-2 border-t flex items-center justify-between text-[11px]" style="border-color: var(--border-color);">
          <span style="color: var(--text-sub);">Updated: ${lead.date}</span>
          <span class="text-blue-500 font-bold">Read Complete Article →</span>
        </div>
      `;
      content.querySelector('span:nth-child(2)').textContent = lead.source + (lead.subtitle ? ` • ${lead.subtitle}` : '');
      content.querySelector('h3').textContent = lead.title;
      content.querySelector('p').textContent = lead.snippet;
      card.appendChild(content);
      heroBox.appendChild(card);
    }

    if (!state.results.length && !state.leadArticle) {
      grid.innerHTML = `<div class="col-span-full text-center py-8 text-xs" style="color: var(--text-sub);">No records matched this filter. Try another query or switch to <b>All Sources</b>.</div>`;
      return;
    }

    state.results.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'tc-res-card';
      card.addEventListener('click', () => openInAppViewer(item));

      const top = document.createElement('div');
      const meta = document.createElement('div');
      meta.className = 'flex items-center justify-between gap-2 mb-2';
      const tag = document.createElement('span');
      tag.className = 'px-2 py-0.5 rounded text-[9.5px] font-black uppercase bg-blue-500/15 text-blue-500';
      tag.textContent = item.type;
      const src = document.createElement('span');
      src.className = 'text-[10px] font-bold truncate';
      src.style.color = 'var(--text-sub)';
      src.textContent = item.source;
      meta.appendChild(tag);
      meta.appendChild(src);
      top.appendChild(meta);

      if (item.thumb) {
        const img = document.createElement('img');
        img.className = 'tc-res-thumb';
        img.src = item.thumb;
        img.alt = item.title;
        img.loading = 'lazy';
        img.onerror = function () { this.style.display = 'none'; };
        top.appendChild(img);
      }

      const h3 = document.createElement('h3');
      h3.className = 'text-xs sm:text-sm font-extrabold leading-snug mb-1.5 line-clamp-2';
      h3.style.color = 'var(--text-main)';
      h3.textContent = item.title;
      top.appendChild(h3);

      const p = document.createElement('p');
      p.className = 'text-[11px] leading-relaxed mb-3 line-clamp-3';
      p.style.color = 'var(--text-sub)';
      p.textContent = item.snippet;
      top.appendChild(p);

      const foot = document.createElement('div');
      foot.className = 'pt-2 border-t flex items-center justify-between text-[10.5px]';
      foot.style.borderColor = 'var(--border-color)';
      foot.style.color = 'var(--text-sub)';
      const dateSpan = document.createElement('span');
      dateSpan.textContent = item.date;
      const openBtn = document.createElement('span');
      openBtn.className = 'text-blue-500 font-bold';
      openBtn.textContent = 'Open →';
      foot.appendChild(dateSpan);
      foot.appendChild(openBtn);

      card.appendChild(top);
      card.appendChild(foot);
      grid.appendChild(card);
    });
  }

  async function runGlobalResearch() {
    const q = state.query.trim() || CONFIG.defaultQuery;
    const seq = ++state.searchSeq;
    state.loading = true;
    state.leadArticle = null;
    state.results = [];
    renderResearchView();

    const jobs = {};
    if (state.category === 'all' || state.category === 'dossiers') jobs.wiki = fetchWikipediaDossiers(q);
    if (state.category === 'all' || state.category === 'docs') jobs.backendDocs = fetchBackendDocsAndArchive(q, 'docs');
    if (state.category === 'all' || state.category === 'papers') jobs.papers = fetchOpenAlexPapers(q);
    if (state.category === 'all' || state.category === 'images') {
      jobs.wikiImgs = fetchWikimediaMedia(q, 'image');
      jobs.nasaImgs = fetchNasaMedia(q, 'image');
    }
    if (state.category === 'all' || state.category === 'media') {
      jobs.wikiVids = fetchWikimediaMedia(q, 'video');
      jobs.nasaVids = fetchNasaMedia(q, 'video');
      jobs.backendMedia = fetchBackendDocsAndArchive(q, 'media');
    }

    const keys = Object.keys(jobs);
    const resolved = await Promise.allSettled(keys.map(k => jobs[k]));
    if (seq !== state.searchSeq) return;

    const map = {};
    keys.forEach((k, i) => { map[k] = resolved[i].status === 'fulfilled' ? resolved[i].value : null; });

    const wikiList = map.wiki || [];
    state.leadArticle = wikiList[0] || null;

    const combined = [
      ...wikiList.slice(1),
      ...(map.wikiVids || []),
      ...(map.nasaVids || []),
      ...(map.backendMedia?.media || []),
      ...(map.backendDocs?.docs || []),
      ...(map.papers || []),
      ...(map.wikiImgs || []),
      ...(map.nasaImgs || [])
    ];

    state.results = combined;
    state.loading = false;
    renderResearchView();
  }

  function buildResearchView() {
    if (document.getElementById('view-research')) return;
    const targetParent = document.getElementById('view-news')?.parentElement;
    if (!targetParent) return;

    targetParent.insertAdjacentHTML('beforeend', `
      <section id="view-research" class="hidden flex-col gap-5">
        <div class="apple-card p-4 sm:p-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 mb-4" style="border-color: var(--border-color);">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-sm font-bold border border-blue-500/20">
                <i class="fa-solid fa-microscope"></i>
              </div>
              <div>
                <h2 class="text-base font-extrabold" style="color: var(--text-main);">Global Research Encyclopedia</h2>
                <p class="text-[10.5px]" style="color: var(--text-sub);">Verified Wikipedia articles, primary PDFs, scientific papers, photos &amp; videos</p>
              </div>
            </div>
            <select id="tc-res-lang-select" class="px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer self-start sm:self-auto focus:outline-none" style="background-color: var(--bg-sub); color: var(--text-main); border-color: var(--border-color);">
              ${WIKI_LANGS.map(l => `<option value="${l.code}">${l.label}</option>`).join('')}
            </select>
          </div>

          <div class="tc-res-search-wrap">
            <form id="tc-res-form" class="flex items-center gap-2 px-3 py-1.5 rounded-xl" style="background-color: var(--bg-sub); border: 1px solid var(--border-color);">
              <i class="fa-solid fa-magnifying-glass text-xs" style="color: var(--text-sub);"></i>
              <input type="search" id="tc-res-input" autocomplete="off" placeholder="Search any event, person, science, or history worldwide (e.g. ISRO, Quantum Computing)..." class="bg-transparent text-xs focus:outline-none w-full py-1.5" style="color: var(--text-main);">
              <button type="submit" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap">Research</button>
            </form>
            <div id="tc-suggest-box" class="tc-suggest-box"></div>
          </div>

          <div id="tc-res-pills" class="flex items-center gap-2 overflow-x-auto desktop-scrollbar pb-2 mb-4" style="-webkit-overflow-scrolling: touch;">
            <button type="button" data-cat="all" class="choice-pill selected">All Sources</button>
            <button type="button" data-cat="dossiers" class="choice-pill">Articles (Wiki)</button>
            <button type="button" data-cat="docs" class="choice-pill">Documents &amp; PDFs</button>
            <button type="button" data-cat="papers" class="choice-pill">Research Papers</button>
            <button type="button" data-cat="images" class="choice-pill">Photos &amp; Maps</button>
            <button type="button" data-cat="media" class="choice-pill">Videos &amp; Audio</button>
          </div>

          <div id="tc-res-hero"></div>
          <div id="tc-res-grid" class="tc-res-grid"></div>
        </div>
      </section>
    `);

    const form = document.getElementById('tc-res-form');
    const input = document.getElementById('tc-res-input');
    const suggestBox = document.getElementById('tc-suggest-box');
    const pills = document.getElementById('tc-res-pills');
    const langSel = document.getElementById('tc-res-lang-select');

    input.addEventListener('input', () => {
      clearTimeout(state.suggestTimer);
      state.suggestTimer = setTimeout(() => fetchLiveSuggestions(input.value), 220);
    });
    document.addEventListener('click', (e) => {
      if (!form.parentElement.contains(e.target)) suggestBox.classList.remove('open');
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      suggestBox.classList.remove('open');
      state.query = input.value;
      runGlobalResearch();
    });
    pills.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-cat]');
      if (!btn) return;
      pills.querySelectorAll('.choice-pill').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      state.category = btn.getAttribute('data-cat');
      runGlobalResearch();
    });
    langSel.addEventListener('change', () => {
      state.wikiLang = langSel.value;
      runGlobalResearch();
    });
  }

  function injectNavAndWireSwitch() {
    const pressBtn = document.getElementById('tab-btn-press');
    if (pressBtn && !document.getElementById('tab-btn-research')) {
      pressBtn.insertAdjacentHTML('beforebegin', `
        <button id="tab-btn-research" type="button" onclick="switchMainTab('research')" class="tab-btn sm:flex-1 px-3 sm:px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-center" style="color: var(--text-sub);">
          <i class="fa-solid fa-microscope text-sky-400 mr-1"></i><span>Research</span>
        </button>
      `);
    }

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab._tcResWrapped) {
      const origSwitch = window.switchMainTab;
      const wrapped = function (tab) {
        const viewEl = document.getElementById('view-research');
        const btnEl = document.getElementById('tab-btn-research');

        if (tab === 'research') {
          origSwitch('news');
          const newsView = document.getElementById('view-news');
          const newsBtn = document.getElementById('tab-btn-news');
          if (newsView) newsView.classList.add('hidden');
          if (newsBtn) {
            newsBtn.classList.remove('active-tab', 'active-tab-red');
            newsBtn.style.backgroundColor = 'transparent';
            newsBtn.style.color = 'var(--text-sub)';
            newsBtn.style.boxShadow = 'none';
          }
          if (viewEl) {
            viewEl.classList.remove('hidden');
            viewEl.classList.add('flex');
          }
          if (btnEl) {
            btnEl.classList.add('active-tab');
            btnEl.style.backgroundColor = '#0071e3';
            btnEl.style.color = '#ffffff';
            btnEl.style.boxShadow = '0 2px 8px rgba(0, 113, 227, 0.35)';
          }
          if (typeof currentLanguage !== 'undefined' && WIKI_LANGS.some(l => l.code === currentLanguage)) {
            state.wikiLang = currentLanguage;
            const sel = document.getElementById('tc-res-lang-select');
            if (sel) sel.value = currentLanguage;
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
          if (!state.leadArticle && !state.results.length && !state.loading) runGlobalResearch();
          return;
        }

        if (viewEl) {
          viewEl.classList.add('hidden');
          viewEl.classList.remove('flex');
        }
        if (btnEl) {
          btnEl.classList.remove('active-tab', 'active-tab-red');
          btnEl.style.backgroundColor = 'transparent';
          btnEl.style.color = 'var(--text-sub)';
          btnEl.style.boxShadow = 'none';
        }
        return origSwitch.apply(this, arguments);
      };
      wrapped._tcResWrapped = true;
      window.switchMainTab = wrapped;
    }
  }

  function init() {
    injectStyles();
    buildResearchView();
    injectNavAndWireSwitch();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
