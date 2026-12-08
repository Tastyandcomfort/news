(function () {
  'use strict';

  var CONFIG = {
    repoOwner: 'Tastyandcomfort',
    repoName: 'news',
    defaultQuery: 'ISRO space mission'
  };

  var state = {
    query: '',
    category: 'all',
    loading: false,
    results: new Array()
  };

  function injectStyles() {
    if (document.getElementById('tc-research-styles')) return;
    var style = document.createElement('style');
    style.id = 'tc-research-styles';
    style.textContent = [
      '#tab-view-research { display: none; position: relative; z-index: 30; max-width: 72rem; margin: 1.25rem auto 3rem auto; padding: 0 0.75rem; }',
      '#tab-view-research.tc-active-view { display: block !important; }',
      '.tc-res-box { background-color: var(--bg-card, #ffffff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 1rem; padding: 1.25rem; color: var(--text-main, #0f172a); box-shadow: 0 4px 20px rgba(0,0,0,0.08); }',
      '.tc-res-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.75rem; padding-bottom: 0.9rem; margin-bottom: 1rem; border-bottom: 1px solid var(--border-color, #e2e8f0); }',
      '.tc-res-title { margin: 0; font-size: 1.15rem; font-weight: 700; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }',
      '.tc-res-badge { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; padding: 0.15rem 0.55rem; border-radius: 9999px; background: rgba(16,185,129,0.15); color: #059669; border: 1px solid rgba(16,185,129,0.35); }',
      '.tc-res-sub { margin: 0.25rem 0 0 0; font-size: 0.78rem; color: var(--text-sub, #64748b); }',
      '.tc-res-add-btn { background: #0284c7; color: #ffffff !important; padding: 0.5rem 0.9rem; border-radius: 0.55rem; font-size: 0.75rem; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; gap: 0.35rem; }',
      '.tc-res-form { display: flex; gap: 0.5rem; margin-bottom: 0.85rem; }',
      '.tc-res-input { flex: 1; padding: 0.6rem 0.9rem; border-radius: 0.6rem; border: 1px solid var(--border-color, #cbd5e1); background-color: var(--bg-sub, #f8fafc); color: var(--text-main, #0f172a); font-size: 0.85rem; outline: none; }',
      '.tc-res-submit { padding: 0.6rem 1.15rem; border-radius: 0.6rem; border: none; background: #0284c7; color: #ffffff; font-size: 0.8rem; font-weight: 700; cursor: pointer; }',
      '.tc-res-pills { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 1.1rem; }',
      '.tc-res-pill { padding: 0.35rem 0.8rem; border-radius: 9999px; border: 1px solid var(--border-color, #cbd5e1); background: var(--bg-sub, #f1f5f9); color: var(--text-sub, #475569); font-size: 0.72rem; font-weight: 600; cursor: pointer; }',
      '.tc-res-pill.active, .tc-res-pill:hover { background: #0284c7; color: #ffffff; border-color: #0284c7; }',
      '.tc-res-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 0.9rem; }',
      '.tc-res-card { border: 1px solid var(--border-color, #e2e8f0); background-color: var(--bg-sub, #f8fafc); border-radius: 0.75rem; padding: 0.9rem; display: flex; flex-direction: column; justify-content: space-between; }',
      '.tc-res-card-meta { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; margin-bottom: 0.45rem; }',
      '.tc-res-tag { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; padding: 0.15rem 0.45rem; border-radius: 0.3rem; background: rgba(2,132,199,0.14); color: #0284c7; }',
      '.tc-res-src { font-size: 0.68rem; color: var(--text-sub, #64748b); }',
      '.tc-res-thumb { width: 100%; height: 145px; object-fit: cover; border-radius: 0.45rem; margin-bottom: 0.55rem; background: #0f172a; }',
      '.tc-res-card-title { margin: 0 0 0.35rem 0; font-size: 0.88rem; font-weight: 700; line-height: 1.35; color: var(--text-main, #0f172a); }',
      '.tc-res-card-desc { margin: 0 0 0.75rem 0; font-size: 0.76rem; color: var(--text-sub, #475569); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }',
      '.tc-res-card-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 0.5rem; border-top: 1px solid var(--border-color, #e2e8f0); font-size: 0.7rem; color: var(--text-sub, #64748b); }',
      '.tc-res-open { color: #0284c7; font-weight: 700; text-decoration: none; }',
      '.tc-res-msg { grid-column: 1 / -1; text-align: center; padding: 2rem 0.5rem; font-size: 0.85rem; color: var(--text-sub, #64748b); }'
    ].join('\n');
    document.head.appendChild(style);
  }

  // 1. Wikipedia Live Knowledge & Dossier API (Handles specific events, people, crashes, investigations)
  function fetchWikipediaDossiers(query) {
    var host = 'https://' + 'en.wikipedia.org' + '/w/api.php';
    var endpoint = host + '?action=query&generator=search&gsrsearch=' + encodeURIComponent(query) +
                   '&gsrlimit=6&prop=extracts|pageimages|info&exintro=1&explaintext=1&exchars=240&inprop=url&pithumbsize=480&format=json&origin=*';
    return fetch(endpoint).then(function (res) {
      if (!res.ok) return new Array();
      return res.json();
    }).then(function (data) {
      var pages = Object.values((data && data.query && data.query.pages) || {});
      return pages.map(function (p) {
        return {
          type: 'Verified Dossier / Report',
          source: 'Wikipedia Knowledge',
          title: p.title || 'Verified Entry',
          snippet: p.extract || 'Verified encyclopedic and investigative record.',
          date: p.touched ? p.touched.slice(0, 10) : 'Verified',
          url: p.fullurl || ('https://' + 'en.wikipedia.org/wiki/' + encodeURIComponent(p.title || '')),
          thumb: (p.thumbnail && p.thumbnail.source) || ''
        };
      });
    }).catch(function () { return new Array(); });
  }

  // 2. OpenAlex Live Research API (Academic Papers & Open-Access PDFs)
  function fetchOpenAlex(query) {
    var host = 'https://' + 'api.openalex.org' + '/works';
    var endpoint = host + '?search=' + encodeURIComponent(query) + '&per-page=6';
    return fetch(endpoint).then(function (res) {
      if (!res.ok) return new Array();
      return res.json();
    }).then(function (data) {
      var list = (data && data.results) || new Array();
      return list.map(function (item) {
        var pdfUrl = (item.open_access && item.open_access.oa_url) ||
                     (item.primary_location && item.primary_location.landing_page_url) ||
                     item.id;
        var authors = (item.authorships || new Array())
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
            : 'Academic research publication • Citations: ' + (item.cited_by_count || 0),
          date: item.publication_date || 'Latest',
          url: pdfUrl,
          thumb: ''
        };
      });
    }).catch(function () { return new Array(); });
  }

  // 3. Internet Archive Live API (Documents, Books, Datasets & Videos)
  function fetchInternetArchive(query, mediaType) {
    var filter = mediaType === 'videos' ? 'mediatype:(movies)' : 'mediatype:(texts OR data)';
    var q = '(' + query + ') AND ' + filter;
    var host = 'https://' + 'archive.org' + '/advancedsearch.php';
    var endpoint = host + '?q=' + encodeURIComponent(q) +
                   '&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=description&fl%5B%5D=date&fl%5B%5D=mediatype&rows=6&page=1&output=json';
    return fetch(endpoint).then(function (res) {
      if (!res.ok) return new Array();
      return res.json();
    }).then(function (data) {
      var docs = (data && data.response && data.response.docs) || new Array();
      return docs.map(function (doc) {
        var rawDesc = Array.isArray(doc.description)
          ? doc.description.at(0)
          : (doc.description || 'Verified archival record from Internet Archive.');
        var cleanDesc = String(rawDesc).replace(/<[^>]*>/g, '');
        return {
          type: doc.mediatype === 'movies' ? 'Video / Broadcast' : 'Document / Dataset',
          source: 'Internet Archive',
          title: doc.title || doc.identifier,
          snippet: cleanDesc,
          date: doc.date ? String(doc.date).slice(0, 10) : 'Archival',
          url: 'https://' + 'archive.org/details/' + encodeURIComponent(doc.identifier),
          thumb: 'https://' + 'archive.org/services/img/' + encodeURIComponent(doc.identifier)
        };
      });
    }).catch(function () { return new Array(); });
  }

  // 4. Wikimedia Commons Live API (Verified Images, Maps & Visual Evidence)
  function fetchWikimediaImages(query) {
    var host = 'https://' + 'commons.wikimedia.org' + '/w/api.php';
    var endpoint = host + '?action=query&generator=search&gsrsearch=' +
                   encodeURIComponent(query) +
                   '&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|timestamp|extmetadata&iiurlwidth=480&format=json&origin=*';
    return fetch(endpoint).then(function (res) {
      if (!res.ok) return new Array();
      return res.json();
    }).then(function (data) {
      var pages = Object.values((data && data.query && data.query.pages) || {});
      return pages.map(function (p) {
        var info = (p.imageinfo && p.imageinfo.at(0)) || {};
        var cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/\.[^/.]+$/, '');
        var desc = (info.extmetadata && info.extmetadata.ImageDescription && info.extmetadata.ImageDescription.value) ||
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
}).catch(function () { return new Array(); });
}
function renderGrid() {
var grid = document.getElementById('tc-res-grid');
if (!grid) return;
grid.innerHTML = '';
if (!state.results.length) {
var msg = document.createElement('div');
msg.className = 'tc-res-msg';
msg.textContent = 'No records found for that exact filter. Switch to "All Live Sources" or check spelling.';
grid.appendChild(msg);
return;
}
state.results.forEach(function (item) {
var card = document.createElement('article');
card.className = 'tc-res-card';
var top = document.createElement('div');
var meta = document.createElement('div');
meta.className = 'tc-res-card-meta';
var tag = document.createElement('span');
tag.className = 'tc-res-tag';
tag.textContent = item.type;
var src = document.createElement('span');
src.className = 'tc-res-src';
src.textContent = item.source;
meta.appendChild(tag);
meta.appendChild(src);
top.appendChild(meta);
if (item.thumb) {
var img = document.createElement('img');
img.className = 'tc-res-thumb';
img.src = item.thumb;
img.alt = item.title;
img.loading = 'lazy';
img.onerror = function () { this.style.display = 'none'; };
top.appendChild(img);
}
var h3 = document.createElement('h3');
h3.className = 'tc-res-card-title';
h3.textContent = item.title;
top.appendChild(h3);
var p = document.createElement('p');
p.className = 'tc-res-card-desc';
p.textContent = item.snippet;
top.appendChild(p);
var foot = document.createElement('div');
foot.className = 'tc-res-card-foot';
var dateSpan = document.createElement('span');
dateSpan.textContent = item.date;
var link = document.createElement('a');
link.className = 'tc-res-open';
link.href = item.url;
link.target = '_blank';
link.rel = 'noopener noreferrer';
link.textContent = 'Open Source ↗';
foot.appendChild(dateSpan);
foot.appendChild(link);
card.appendChild(top);
card.appendChild(foot);
grid.appendChild(card);
});
}
function runLiveSearch() {
var grid = document.getElementById('tc-res-grid');
if (!grid) return;
var q = state.query.trim() || CONFIG.defaultQuery;
state.loading = true;
grid.innerHTML = '';
var statusMsg = document.createElement('div');
statusMsg.className = 'tc-res-msg';
statusMsg.textContent = 'Searching live global research databases for "' + q + '"...';
grid.appendChild(statusMsg);
var jobs = new Array();
if (state.category === 'all') {
jobs.push(fetchWikipediaDossiers(q));
jobs.push(fetchOpenAlex(q));
jobs.push(fetchInternetArchive(q, 'docs'));
jobs.push(fetchWikimediaImages(q));
jobs.push(fetchInternetArchive(q, 'videos'));
} else if (state.category === 'papers') {
jobs.push(fetchOpenAlex(q));
jobs.push(fetchWikipediaDossiers(q));
} else if (state.category === 'docs') {
jobs.push(fetchInternetArchive(q, 'docs'));
jobs.push(fetchWikipediaDossiers(q));
} else if (state.category === 'images') {
jobs.push(fetchWikimediaImages(q));
} else if (state.category === 'videos') {
jobs.push(fetchInternetArchive(q, 'videos'));
}
Promise.all(jobs).then(function (groups) {
var combined = new Array();
groups.forEach(function (arr) {
if (Array.isArray(arr)) {
combined = combined.concat(arr);
}
});
state.results = combined;
state.loading = false;
renderGrid();
}).catch(function () {
state.loading = false;
grid.innerHTML = '';
var errMsg = document.createElement('div');
errMsg.className = 'tc-res-msg';
errMsg.textContent = 'Unable to reach live feeds right now. Please try again.';
grid.appendChild(errMsg);
});
}
function buildResearchView() {
if (document.getElementById('tab-view-research')) return;
var issueTitle = encodeURIComponent('[Research Contribution] New Verified Resource');
var issueBody = encodeURIComponent(
'### Resource Details\n' +
'- Topic / Keywords: \n' +
'- Media Type (Document / PDF / Image / Video / Dataset): \n' +
'- Direct Source URL (or drag & drop file below): \n' +
'- Summary / Research Notes: \n'
);
var contribUrl = 'https://' + 'github.com' + CONFIG.repoOwner + '/' + CONFIG.repoName + '/issues/new?title=' + issueTitle + '&body=' + issueBody;
var container = document.createElement('div');
container.id = 'tab-view-research';
var box = document.createElement('div');
box.className = 'tc-res-box';
var header = document.createElement('div');
header.className = 'tc-res-header';
var titleWrap = document.createElement('div');
var h2 = document.createElement('h2');
h2.className = 'tc-res-title';
h2.textContent = 'Global Real-Time Research & OSINT Hub ';
var badge = document.createElement('span');
badge.className = 'tc-res-badge';
badge.textContent = 'Live API Feed';
h2.appendChild(badge);
var sub = document.createElement('p');
sub.className = 'tc-res-sub';
sub.textContent = 'Search live global research papers, PDFs, dossiers, archival documents, images & videos in one place.';
titleWrap.appendChild(h2);
titleWrap.appendChild(sub);
var addBtn = document.createElement('a');
addBtn.className = 'tc-res-add-btn';
addBtn.href = contribUrl;
addBtn.target = '_blank';
addBtn.rel = 'noopener noreferrer';
addBtn.textContent = '+ Add Research / Evidence';
header.appendChild(titleWrap);
header.appendChild(addBtn);
var form = document.createElement('form');
form.className = 'tc-res-form';
form.id = 'tc-res-form';
var input = document.createElement('input');
input.type = 'search';
input.id = 'tc-res-input';
input.className = 'tc-res-input';
input.placeholder = 'Search any topic, event, paper, document, image, or video...';
var submitBtn = document.createElement('button');
submitBtn.type = 'submit';
submitBtn.className = 'tc-res-submit';
submitBtn.textContent = 'Search Live';
form.appendChild(input);
form.appendChild(submitBtn);
var pillsWrap = document.createElement('div');
pillsWrap.className = 'tc-res-pills';
pillsWrap.id = 'tc-res-pills';
var categories = new Array(
{ id: 'all', label: 'All Live Sources' },
{ id: 'papers', label: 'Research Papers & PDFs' },
{ id: 'docs', label: 'Documents & Archives' },
{ id: 'images', label: 'Images & Visuals' },
{ id: 'videos', label: 'Videos & Footage' }
);
categories.forEach(function (cat, idx) {
var pill = document.createElement('button');
pill.type = 'button';
pill.className = idx === 0 ? 'tc-res-pill active' : 'tc-res-pill';
pill.setAttribute('data-cat', cat.id);
pill.textContent = cat.label;
pillsWrap.appendChild(pill);
});
var grid = document.createElement('div');
grid.className = 'tc-res-grid';
grid.id = 'tc-res-grid';
box.appendChild(header);
box.appendChild(form);
box.appendChild(pillsWrap);
box.appendChild(grid);
container.appendChild(box);
var mainEl = document.querySelector('main');
if (mainEl && mainEl.parentNode) {
mainEl.parentNode.insertBefore(container, mainEl);
} else {
var headerEl = document.querySelector('header');
if (headerEl && headerEl.parentNode) {
headerEl.parentNode.insertBefore(container, headerEl.nextSibling);
} else {
document.body.appendChild(container);
}
}
form.addEventListener('submit', function (e) {
e.preventDefault();
state.query = input.value;
runLiveSearch();
});
pillsWrap.addEventListener('click', function (e) {
var pill = e.target.closest('.tc-res-pill');
if (!pill) return;
pillsWrap.querySelectorAll('.tc-res-pill').forEach(function (p) {
p.classList.remove('active');
});
pill.classList.add('active');
state.category = pill.getAttribute('data-cat');
runLiveSearch();
});
}
function activateResearchTab() {
document.querySelectorAll('.tab-btn').forEach(function (btn) {
btn.classList.remove('active-tab');
btn.style.color = 'var(--text-sub)';
});
var resBtn = document.getElementById('tab-btn-research');
if (resBtn) {
resBtn.classList.add('active-tab');
resBtn.style.color = '';
}
var mainEl = document.querySelector('main');
if (mainEl) {
if (!mainEl.hasAttribute('data-tc-orig-display')) {
mainEl.setAttribute('data-tc-orig-display', mainEl.style.display || '');
}
mainEl.style.display = 'none';
}
var view = document.getElementById('tab-view-research');
if (view && view.parentElement) {
Array.from(view.parentElement.children).forEach(function (sibling) {
var tag = sibling.tagName;
if (
sibling.id !== 'tab-view-research' &&
tag !== 'HEADER' &&
tag !== 'FOOTER' &&
tag !== 'SCRIPT' &&
tag !== 'STYLE' &&
!sibling.contains(document.querySelector('header'))
) {
if (!sibling.hasAttribute('data-tc-orig-display')) {
sibling.setAttribute('data-tc-orig-display', sibling.style.display || '');
}
sibling.style.display = 'none';
}
});
view.classList.add('tc-active-view');
view.style.display = 'block';
}
if (!state.results.length && !state.loading) {
runLiveSearch();
}
}
function restoreOtherViews() {
var view = document.getElementById('tab-view-research');
if (view) {
view.classList.remove('tc-active-view');
view.style.display = 'none';
}
var resBtn = document.getElementById('tab-btn-research');
if (resBtn) {
resBtn.classList.remove('active-tab');
resBtn.style.color = 'var(--text-sub)';
}
document.querySelectorAll('[data-tc-orig-display]').forEach(function (el) {
el.style.display = el.getAttribute('data-tc-orig-display');
el.removeAttribute('data-tc-orig-display');
});
}
function injectNavTab() {
if (document.getElementById('tab-btn-research')) return true;
var pressBtn = document.getElementById('tab-btn-press');
if (!pressBtn || !pressBtn.parentNode) return false;
var resBtn = document.createElement('button');
resBtn.id = 'tab-btn-research';
resBtn.type = 'button';
resBtn.className = 'tab-btn sm:flex-1 px-3 sm:px-2 py-1.5 rounded-lg text-xs font-semibold transition-all text-center';
resBtn.style.color = 'var(--text-sub)';
var icon = document.createElement('i');
icon.className = 'fa-solid fa-microscope text-sky-400 mr-1';
var label = document.createElement('span');
label.textContent = 'Research';
resBtn.appendChild(icon);
resBtn.appendChild(label);
resBtn.addEventListener('click', activateResearchTab);
pressBtn.parentNode.insertBefore(resBtn, pressBtn);
if (typeof window.switchMainTab === 'function' && !window.switchMainTab._tcWrapped) {
var originalSwitch = window.switchMainTab;
var wrappedSwitch = function (tabName) {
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
return true;
}
function init() {
injectStyles();
buildResearchView();
if (!injectNavTab()) {
var obs = new MutationObserver(function () {
if (injectNavTab()) obs.disconnect();
});
obs.observe(document.body, { childList: true, subtree: true });
}
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', init);
} else {
init();
}
})();
