/**
 * T&C News Hub - Standalone Real-Time Research & OSINT Hub Plugin
 * Tailored for Tailwind + switchMainTab() architecture.
 * Connects via single line in index.html: <script src="tc-research-hub.js" defer></script>
 */
(function () {
  'use strict';

  const CONFIG = {
    repoOwner: 'Tastyandcomfort',
    repoName: 'news',
    defaultQuery: 'artificial intelligence cybersecurity'
  };

  let state = {
    query: '',
    category: 'all',
    loading: false,
    results: []
  };

  function injectStyles() {
    if (document.getElementById('tc-research-styles')) return;
    const style = document.createElement('style');
    style.id = 'tc-research-styles';
    style.textContent = `
      #tab-view-research {
        display: none;
        max-width: 64rem;
        margin: 1rem auto 2rem auto;
        padding: 0 0.5rem;
      }
      #tab-view-research.tc-active-view {
        display: block;
      }
      .tc-res-box {
        background-color: var(--bg-sub, #0f172a);
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
        border-radius: 1rem;
        padding: 1.25rem;
        color: var(--text-main, #f1f5f9);
      }
      .tc-res-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
        padding-bottom: 0.9rem;
        margin-bottom: 1rem;
        border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, 0.2));
      }
      .tc-res-title {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .tc-res-badge {
        font-size: 0.65rem;
        font-weight: 700;
        text-transform: uppercase;
        padding: 0.15rem 0.55rem;
        border-radius: 9999px;
        background: rgba(16, 185, 129, 0.16);
        color: #10b981;
        border: 1px solid rgba(16, 185, 129, 0.35);
      }
      .tc-res-sub {
        margin: 0.25rem 0 0 0;
        font-size: 0.78rem;
        color: var(--text-sub, #94a3b8);
      }
      .tc-res-add-btn {
        background: #0284c7;
        color: #ffffff;
        padding: 0.45rem 0.85rem;
        border-radius: 0.5rem;
        font-size: 0.75rem;
        font-weight: 600;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
      }
      .tc-res-add-btn:hover {
        opacity: 0.9;
      }
      .tc-res-form {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 0.85rem;
      }
      .tc-res-input {
        flex: 1;
        padding: 0.55rem 0.85rem;
        border-radius: 0.6rem;
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
        background-color: var(--bg-main, rgba(15, 23, 42, 0.65));
        color: inherit;
        font-size: 0.85rem;
        outline: none;
      }
      .tc-res-input:focus {
        border-color: #38bdf8;
      }
      .tc-res-submit {
        padding: 0.55rem 1.1rem;
        border-radius: 0.6rem;
        border: none;
        background: #0284c7;
        color: #ffffff;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
      }
      .tc-res-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-bottom: 1rem;
      }
      .tc-res-pill {
        padding: 0.35rem 0.75rem;
        border-radius: 9999px;
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
        background: transparent;
        color: var(--text-sub, #94a3b8);
        font-size: 0.72rem;
        font-weight: 600;
        cursor: pointer;
      }
      .tc-res-pill.active,
      .tc-res-pill:hover {
        background: #0284c7;
        color: #ffffff;
        border-color: #0284c7;
      }
      .tc-res-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
        gap: 0.85rem;
      }
      .tc-res-card {
        border: 1px solid var(--border-color, rgba(148, 163, 184, 0.2));
        background-color: var(--bg-main, rgba(15, 23, 42, 0.45));
        border-radius: 0.75rem;
        padding: 0.85rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .tc-res-card-meta {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.4rem;
        margin-bottom: 0.45rem;
      }
      .tc-res-tag {
        font-size: 0.65rem;
        font-weight: 700;
        text-transform: uppercase;
        padding: 0.12rem 0.45rem;
        border-radius: 0.3rem;
        background: rgba(2, 132, 199, 0.15);
        color: #38bdf8;
      }
      .tc-res-src {
        font-size: 0.68rem;
        color: var(--text-sub, #94a3b8);
      }
      .tc-res-thumb {
        width: 100%;
        height: 135px;
        object-fit: cover;
        border-radius: 0.45rem;
        margin-bottom: 0.55rem;
        background: #020617;
      }
      .tc-res-card-title {
        margin: 0 0 0.35rem 0;
        font-size: 0.88rem;
        font-weight: 700;
        line-height: 1.35;
      }
      .tc-res-card-desc {
        margin: 0 0 0.75rem 0;
        font-size: 0.76rem;
        color: var(--text-sub, #94a3b8);
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .tc-res-card-foot {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-top: 0.5rem;
        border-top: 1px solid var(--border-color, rgba(148, 163, 184, 0.15));
        font-size: 0.7rem;
        color: var(--text-sub, #94a3b8);
      }
      .tc-res-open {
        color: #38bdf8;
        font-weight: 700;
        text-decoration: none;
      }
      .tc-res-open:hover {
        text-decoration: underline;
      }
      .tc-res-msg {
        grid-column: 1 / -1;
        text-align: center;
        padding: 1.75rem 0.5rem;
        font-size: 0.82rem;
        color: var(--text-sub, #94a3b8);
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 1. OpenAlex Live API (Academic Papers & Direct Open-Access PDFs)
  async function fetchOpenAlex(query) {
    const endpoint = 'https://openalex.org' + encodeURIComponent(query) + '&sort=publication_date:desc&per-page=6';
    const res = await fetch(endpoint);
    if (!res.ok) return [];
    const data = await res.json();
    const list = data.results || [];
    return list.map(function (item) {
      const pdfUrl = (item.open_access && item.open_access.oa_url) ||
                     (item.primary_location && item.primary_location.landing_page_url) ||
                     item.id;
      const authors = (item.authorships || [])
        .slice(0, 2)
        .map(function (a) { return a.author && a.author.display_name; })
        .filter(Boolean)
        .join(', ');
      return {
        type: 'Research Paper / PDF',
        source: 'OpenAlex Live',
        title: item.title || 'Untitled Research Work',
        snippet: authors
          ? 'Authors: ' + authors + ' • Citations: ' + (item.cited_by_count || 0)
          : 'Citations: ' + (item.cited_by_count || 0),
        date: item.publication_date || 'Latest',
        url: pdfUrl,
        thumb: ''
      };
    });
  }

  // 2. Internet Archive Live API (Documents, Datasets & Videos)
  async function fetchInternetArchive(query, mediaType) {
    const filter = mediaType === 'videos' ? 'mediatype:(movies)' : 'mediatype:(texts OR data)';
    const q = '(' + query + ') AND ' + filter;
    const endpoint = 'https://archive.org' + encodeURIComponent(q) +
                     '&fl[]=identifier,title,description,date,mediatype&sort[]=date+desc&rows=6&page=1&output=json';
    const res = await fetch(endpoint);
    if (!res.ok) return [];
    const data = await res.json();
    const docs = (data.response && data.response.docs) || [];
    return docs.map(function (doc) {
      const rawDesc = Array.isArray(doc.description)
        ? doc.description[0]
        : (doc.description || 'Verified archival record from Internet Archive.');
      const cleanDesc = String(rawDesc).replace(/<[^>]*>/g, '');
      return {
        type: doc.mediatype === 'movies' ? 'Video / Broadcast' : 'Document / Dataset',
        source: 'Internet Archive',
        title: doc.title || doc.identifier,
        snippet: cleanDesc,
        date: doc.date ? String(doc.date).slice(0, 10) : 'Archival',
        url: 'https://archive.org' + encodeURIComponent(doc.identifier),
        thumb: 'https://archive.org' + encodeURIComponent(doc.identifier)
      };
    });
  }

  // 3. Wikimedia Commons Live API (Verified Images, Maps & Diagrams)
  async function fetchWikimediaImages(query) {
    const endpoint = 'https://wikimedia.org|drawing+' +
                     encodeURIComponent(query) +
                     '&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|timestamp|extmetadata&iiurlwidth=480&format=json&origin=*';
    const res = await fetch(endpoint);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values((data.query && data.query.pages) || {});
    return pages.map(function (p) {
      const info = (p.imageinfo && p.imageinfo[0]) || {};
      const cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/\.[^/.]+$/, '');
      const desc = (info.extmetadata && info.extmetadata.ImageDescription && info.extmetadata.ImageDescription.value) ||
                   'Openly licensed visual media record.';
      return {
        type: 'Image / Visual',
source: 'Wikimedia Commons',
title: cleanTitle,
snippet: String(desc).replace(/<[^>]*>/g, ''),
date: info.timestamp ? info.timestamp.slice(0, 10) : 'Verified',
url: info.descriptionurl || info.url,
thumb: info.thumburl || info.url || ''
};
});
}
async function runLiveSearch() {
const grid = document.getElementById('tc-res-grid');
if (!grid) return;
const q = state.query.trim() || CONFIG.defaultQuery;
state.loading = true;
grid.innerHTML = ' Syncing live global research feeds for "' + escapeHtml(q) + '"...';
try {
const jobs = [];
if (state.category === 'all' || state.category === 'papers') jobs.push(fetchOpenAlex(q));
if (state.category === 'all' || state.category === 'docs') jobs.push(fetchInternetArchive(q, 'docs'));
if (state.category === 'all' || state.category === 'images') jobs.push(fetchWikimediaImages(q));
if (state.category === 'all' || state.category === 'videos') jobs.push(fetchInternetArchive(q, 'videos'));
const settled = await Promise.allSettled(jobs);
let combined = [];
settled.forEach(function (r) {
if (r.status === 'fulfilled' && Array.isArray(r.value)) {
combined = combined.concat(r.value);
}
});
state.results = combined;
renderGrid();
} catch (e) {
grid.innerHTML = 'Unable to reach live feeds right now. Please try another query.';
} finally {
state.loading = false;
}
}
function renderGrid() {
const grid = document.getElementById('tc-res-grid');
if (!grid) return;
if (!state.results.length) {
grid.innerHTML = 'No live records matched this filter. Try broader terms (e.g., "ISRO", "cybersecurity", "climate", "economy").';
return;
}
grid.innerHTML = state.results.map(function (item) {
const imgTag = item.thumb
? ''
: '';
return (
'' +
'' +
'' +
'' + escapeHtml(item.type) + '' +
'' + escapeHtml(item.source) + '' +
'' +
imgTag +
'' + escapeHtml(item.title) + '' +
'' + escapeHtml(item.snippet) + '' +
'' +
'' +
'' + escapeHtml(item.date) + '' +
'Open Source ↗' +
'' +
''
);
}).join('');
}
function buildResearchView() {
if (document.getElementById('tab-view-research')) return;
const issueTitle = encodeURIComponent('[Research Contribution] New Verified Resource');
const issueBody = encodeURIComponent(
'### Resource Details\n' +
'- Topic / Keywords: \n' +
'- Media Type (Document / PDF / Image / Video / Dataset): \n' +
'- Direct Source URL (or drag & drop file below): \n' +
'- Summary / Research Notes: \n'
);
const contribUrl = 'github.com' + CONFIG.repoOwner + '/' + CONFIG.repoName + '/issues/new?title=' + issueTitle + '&body=' + issueBody;
const container = document.createElement('div');
container.id = 'tab-view-research';
container.innerHTML =
'' +
'' +
'' +
' Global Real-Time Research Hub Live API Feed' +
'Search live global research papers, PDFs, archival documents, datasets, verified images & videos in one place.' +
'' +
' Add Research / Evidence' +
'' +
'' +
'' +
'Search Live' +
'' +
'' +
'All Live Sources' +
'Research Papers & PDFs' +
'Documents & Datasets' +
'Images & Maps' +
'Videos & Footage' +
'' +
'' +
'';
const headerEl = document.querySelector('header');
if (headerEl && headerEl.parentNode) {
headerEl.parentNode.insertBefore(container, headerEl.nextSibling);
} else {
document.body.appendChild(container);
}
document.getElementById('tc-res-form').addEventListener('submit', function (e) {
e.preventDefault();
state.query = document.getElementById('tc-res-input').value;
runLiveSearch();
});
document.getElementById('tc-res-pills').addEventListener('click', function (e) {
const pill = e.target.closest('.tc-res-pill');
if (!pill) return;
document.querySelectorAll('.tc-res-pill').forEach(function (p) { p.classList.remove('active'); });
pill.classList.add('active');
state.category = pill.getAttribute('data-cat');
runLiveSearch();
});
}
function activateResearchTab() {
// 1. Deactivate all existing nav tab buttons
document.querySelectorAll('.tab-btn').forEach(function (btn) {
btn.classList.remove('active-tab');
btn.style.color = 'var(--text-sub)';
});
// 2. Activate our Research tab button
const resBtn = document.getElementById('tab-btn-research');
if (resBtn) {
resBtn.classList.add('active-tab');
resBtn.style.color = '';
}
// 3. Hide all other tab content sections (matching how switchMainTab hides views)
const knownViews = document.querySelectorAll('[id^="tab-content-"], [id^="tab-view-"], [id^="section-"], main > section, main > div[id]');
knownViews.forEach(function (el) {
if (el.id !== 'tab-view-research' && !el.contains(document.getElementById('tab-view-research'))) {
el.dataset.tcPrevDisplay = el.style.display || '';
el.style.display = 'none';
}
});
// 4. Show Research View & load live data if empty
const view = document.getElementById('tab-view-research');
if (view) {
view.classList.add('tc-active-view');
view.style.display = 'block';
}
if (!state.results.length && !state.loading) {
runLiveSearch();
}
}
function restoreOtherViews() {
const view = document.getElementById('tab-view-research');
if (view) {
view.classList.remove('tc-active-view');
view.style.display = 'none';
}
const resBtn = document.getElementById('tab-btn-research');
if (resBtn) {
resBtn.classList.remove('active-tab');
resBtn.style.color = 'var(--text-sub)';
}
document.querySelectorAll('[data-tc-prev-display]').forEach(function (el) {
el.style.display = el.dataset.tcPrevDisplay;
delete el.dataset.tcPrevDisplay;
});
}
function injectNavTab() {
if (document.getElementById('tab-btn-research')) return;
const pressBtn = document.getElementById('tab-btn-press');
if (!pressBtn || !pressBtn.parentNode) return;
const resBtn = document.createElement('button');
resBtn.id = 'tab-btn-research';
resBtn.type = 'button';
resBtn.className = 'tab-btn sm:flex-1 px-3 sm:px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-center inline-flex items-center justify-center gap-1';
resBtn.style.color = 'var(--text-sub)';
resBtn.innerHTML = 'Research';
resBtn.addEventListener('click', activateResearchTab);
// Inserts directly between #tab-btn-shorts (News) and #tab-btn-press (Press Releases)
pressBtn.parentNode.insertBefore(resBtn, pressBtn);
// Wrap window.switchMainTab so clicking any other tab cleanly closes Research view
if (typeof window.switchMainTab === 'function' && !window.switchMainTab._tcWrapped) {
const originalSwitch = window.switchMainTab;
const wrappedSwitch = function (tabName) {
if (tabName === 'research') {
activateResearchTab();
return;
}
restoreOtherViews();
return originalSwitch.apply(this, arguments);
};
wrappedSwitch._tcWrapped = true;
window.switchMainTab = wrappedSwitch;
}
}
function init() {
injectStyles();
buildResearchView();
injectNavTab();
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', init);
} else {
init();
}
})();

