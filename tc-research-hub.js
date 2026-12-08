/**
 * T&C News Hub - Standalone Real-Time Research & OSINT Hub Plugin
 * Includes dynamic DOM observer for async navbars & single-line <script> integration.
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
      #tc-research-section {
        max-width: 1280px;
        margin: 24px auto;
        padding: 20px;
        background: rgba(15, 23, 42, 0.95);
        border: 1px solid rgba(56, 189, 248, 0.3);
        border-radius: 14px;
        color: #f1f5f9;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      }
      .tc-res-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.2);
        padding-bottom: 14px;
        margin-bottom: 16px;
      }
      .tc-res-title-group h2 {
        margin: 0;
        font-size: 1.35rem;
        font-weight: 700;
        color: #ffffff;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      .tc-res-live-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.18);
        color: #34d399;
        border: 1px solid rgba(52, 211, 153, 0.4);
      }
      .tc-res-live-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #10b981;
        box-shadow: 0 0 8px #10b981;
      }
      .tc-res-subtitle {
        margin: 4px 0 0;
        font-size: 0.85rem;
        color: #94a3b8;
      }
      .tc-res-contrib-btn {
        background: linear-gradient(135deg, #0284c7, #2563eb);
        color: #ffffff;
        border: none;
        padding: 8px 14px;
        border-radius: 8px;
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .tc-res-search-bar {
        display: flex;
        gap: 10px;
        margin-bottom: 14px;
      }
      .tc-res-input {
        flex: 1;
        padding: 11px 14px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.3);
        background: rgba(30, 41, 59, 0.9);
        color: #ffffff;
        font-size: 0.95rem;
        outline: none;
      }
      .tc-res-input:focus {
        border-color: #38bdf8;
      }
      .tc-res-search-btn {
        padding: 11px 20px;
        border-radius: 8px;
        border: none;
        background: #38bdf8;
        color: #0f172a;
        font-weight: 700;
        font-size: 0.9rem;
        cursor: pointer;
      }
      .tc-res-filters {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 18px;
      }
      .tc-res-pill {
        padding: 6px 13px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.25);
        background: rgba(30, 41, 59, 0.65);
        color: #cbd5e1;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
      }
      .tc-res-pill.active,
      .tc-res-pill:hover {
        background: #0284c7;
        color: #ffffff;
        border-color: #38bdf8;
      }
      .tc-res-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
        gap: 14px;
      }
      .tc-res-card {
        background: rgba(30, 41, 59, 0.78);
        border: 1px solid rgba(148, 163, 184, 0.18);
        border-radius: 10px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .tc-res-card-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }
      .tc-res-type-tag {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        padding: 2px 8px;
        border-radius: 4px;
        background: rgba(56, 189, 248, 0.16);
        color: #38bdf8;
      }
      .tc-res-source {
        font-size: 0.72rem;
        color: #94a3b8;
      }
      .tc-res-thumb {
        width: 100%;
        height: 150px;
        object-fit: cover;
        border-radius: 6px;
        margin-bottom: 10px;
        background: #0f172a;
      }
      .tc-res-card h3 {
        margin: 0 0 6px;
        font-size: 0.98rem;
        line-height: 1.35;
        color: #f8fafc;
      }
      .tc-res-snippet {
        font-size: 0.82rem;
        color: #cbd5e1;
        line-height: 1.45;
        margin: 0 0 12px;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .tc-res-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1px solid rgba(148, 163, 184, 0.12);
        padding-top: 8px;
        font-size: 0.75rem;
        color: #94a3b8;
      }
      .tc-res-link {
        color: #38bdf8;
        font-weight: 600;
        text-decoration: none;
      }
      .tc-res-status {
        grid-column: 1 / -1;
        text-align: center;
        padding: 28px 12px;
        color: #94a3b8;
        font-size: 0.9rem;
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

  async function fetchOpenAlex(query) {
    const url = 'https://openalex.org' + encodeURIComponent(query) + '&sort=publication_date:desc&per-page=6';
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map(item => {
      const pdfUrl = (item.open_access && item.open_access.oa_url) ||
                     (item.primary_location && item.primary_location.landing_page_url) ||
                     item.id;
      const authors = (item.authorships || [])
        .slice(0, 2)
        .map(a => a.author && a.author.display_name)
        .filter(Boolean)
        .join(', ');
      return {
        type: 'Research Paper / PDF',
        source: 'OpenAlex Live',
        title: item.title || 'Untitled Research Work',
        snippet: authors
          ? 'Authors: ' + authors + '. Citations: ' + (item.cited_by_count || 0) + '.'
          : 'Citations: ' + (item.cited_by_count || 0) + '.',
        date: item.publication_date || 'Latest',
        url: pdfUrl,
        thumb: null
      };
    });
  }

  async function fetchInternetArchive(query, mediaType) {
    const typeFilter = mediaType === 'videos' ? 'mediatype:(movies)' : 'mediatype:(texts OR data)';
    const q = '(' + query + ') AND ' + typeFilter;
    const url = 'https://archive.org' + encodeURIComponent(q) +
                '&fl[]=identifier,title,description,date,mediatype&sort[]=date+desc&rows=6&page=1&output=json';
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const docs = (data.response && data.response.docs) || [];
    return docs.map(doc => {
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

  async function fetchWikimediaImages(query) {
    const url = 'https://wikimedia.org|drawing+' +
                encodeURIComponent(query) +
                '&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|timestamp|extmetadata&iiurlwidth=480&format=json&origin=*';
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values((data.query && data.query.pages) || {});
    return pages.map(p => {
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
        thumb: info.thumburl || info.url
      };
    });
  }

  async function executeSearch() {
    const container = document.getElementById('tc-res-results');
    if (!container) return;

    const activeQuery = state.query.trim() || CONFIG.defaultQuery;
    state.loading = true;
container.innerHTML = 'Syncing live global research feeds for "' + escapeHtml(activeQuery) + '"...';
try {
const tasks = [];
if (state.category === 'all' || state.category === 'papers') {
tasks.push(fetchOpenAlex(activeQuery));
}
if (state.category === 'all' || state.category === 'docs') {
tasks.push(fetchInternetArchive(activeQuery, 'docs'));
}
if (state.category === 'all' || state.category === 'images') {
tasks.push(fetchWikimediaImages(activeQuery));
}
if (state.category === 'all' || state.category === 'videos') {
tasks.push(fetchInternetArchive(activeQuery, 'videos'));
}
const settled = await Promise.allSettled(tasks);
let combined = [];
settled.forEach(res => {
if (res.status === 'fulfilled' && Array.isArray(res.value)) {
combined = combined.concat(res.value);
}
});
state.results = combined;
renderResults();
} catch (err) {
container.innerHTML = 'Unable to reach live feeds right now. Please try another search term.';
} finally {
state.loading = false;
}
}
function renderResults() {
const container = document.getElementById('tc-res-results');
if (!container) return;
if (!state.results.length) {
container.innerHTML = 'No live records matched your filter. Try broader keywords (e.g., "ISRO", "cybersecurity", "climate", "economy").';
return;
}
container.innerHTML = state.results.map(item => {
const thumbHtml = item.thumb
? ''
: '';
return (
'' +
'' +
'' +
'' + escapeHtml(item.type) + '' +
'' + escapeHtml(item.source) + '' +
'' +
thumbHtml +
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
function buildResearchSection() {
if (document.getElementById('tc-research-section')) return true;
const issueTitle = encodeURIComponent('[Research Contribution] New Verified Resource');
const issueBody = encodeURIComponent(
'### Resource Details\n' +
'- Topic / Keywords: \n' +
'- Media Type (Document / PDF / Image / Video / Dataset): \n' +
'- Direct Source URL (or drag & drop file below): \n' +
'- Summary / Research Notes: \n'
);
const contribUrl = 'github.com' + CONFIG.repoOwner + '/' + CONFIG.repoName + '/issues/new?title=' + issueTitle + '&body=' + issueBody;
const section = document.createElement('section');
section.id = 'tc-research-section';
section.setAttribute('aria-label', 'Global Real-Time Research Hub');
section.innerHTML =
'' +
'' +
'Global Real-Time Research & OSINT Hub  Live API Feed' +
'Unified real-time search across global research papers, archival documents, datasets, images & videos.' +
'' +
'+ Add Research / Evidence' +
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
'';
const headings = Array.from(document.querySelectorAll('h1, h2, h3'));
const anchorHeading = headings.find(h =>
/Official Press Releases Hub|Official Most Wanted Alerts/i.test(h.textContent)
);
if (anchorHeading) {
const targetContainer = anchorHeading.closest('section, div') || anchorHeading;
targetContainer.parentNode.insertBefore(section, targetContainer);
} else {
document.body.appendChild(section);
}
document.getElementById('tc-res-form').addEventListener('submit', function (e) {
e.preventDefault();
state.query = document.getElementById('tc-res-input').value;
executeSearch();
});
document.getElementById('tc-res-filters').addEventListener('click', function (e) {
const btn = e.target.closest('.tc-res-pill');
if (!btn) return;
document.querySelectorAll('.tc-res-pill').forEach(p => p.classList.remove('active'));
btn.classList.add('active');
state.category = btn.getAttribute('data-cat');
executeSearch();
});
return true;
}
function injectNavTab() {
if (document.getElementById('tc-nav-research-tab')) return true;
// Look for any clickable nav item whose normalized text matches "Press Releases"
const allElements = Array.from(document.querySelectorAll('a, button, [role="tab"], nav *'));
const pressTarget = allElements.find(el => {
const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
return /^Press Releases$/i.test(text) && (el.tagName === 'A' || el.tagName === 'BUTTON' || el.closest('nav, header'));
});
if (!pressTarget) return false;
const clickableTarget = pressTarget.closest('a, button') || pressTarget;
const researchTab = clickableTarget.cloneNode(true);
researchTab.id = 'tc-nav-research-tab';
if (researchTab.tagName === 'A') {
researchTab.setAttribute('href', '#tc-research-section');
}
researchTab.removeAttribute('onclick');
// Replace only the text node containing "Press Releases" while preserving icons
const walker = document.createTreeWalker(researchTab, NodeFilter.SHOW_TEXT, null, false);
let node;
let replaced = false;
while ((node = walker.nextNode())) {
if (/Press Releases/i.test(node.nodeValue)) {
node.nodeValue = node.nodeValue.replace(/Press Releases/i, 'Research');
replaced = true;
}
}
if (!replaced) {
researchTab.textContent = 'Research';
}
researchTab.addEventListener('click', function (e) {
e.preventDefault();
e.stopPropagation();
buildResearchSection();
const target = document.getElementById('tc-research-section');
if (target) {
target.scrollIntoView({ behavior: 'smooth', block: 'start' });
const input = document.getElementById('tc-res-input');
if (input) setTimeout(() => input.focus(), 350);
}
});
// If wrapped in an , clone the  wrapper so flex/grid spacing matches identically
if (clickableTarget.parentElement && clickableTarget.parentElement.tagName === 'LI') {
const liWrapper = clickableTarget.parentElement.cloneNode(false);
liWrapper.appendChild(researchTab);
clickableTarget.parentElement.parentNode.insertBefore(liWrapper, clickableTarget.parentElement);
} else {
clickableTarget.parentNode.insertBefore(researchTab, clickableTarget);
}
return true;
}
function bootstrap() {
injectStyles();
buildResearchSection();
const navReady = injectNavTab();
executeSearch();
// Watch for dynamically rendered navigation bars for up to 10 seconds
if (!navReady) {
const observer = new MutationObserver(() => {
if (injectNavTab() && buildResearchSection()) {
observer.disconnect();
}
});
observer.observe(document.body, { childList: true, subtree: true });
setTimeout(() => observer.disconnect(), 10000);
}
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', bootstrap);
} else {
bootstrap();
}
})();
