(function () {
  'use strict';

  var CONFIG = {
    defaultQuery: 'ISRO Chandrayaan mission'
  };

  var state = {
    query: '',
    category: 'all',
    loading: false,
    results: new Array(),
    suggestTimer: null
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
      '.tc-res-badge { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; padding: 0.15rem 0.55rem; border-radius: 9999px; background: rgba(2,132,199,0.14); color: #0284c7; border: 1px solid rgba(2,132,199,0.35); }',
      '.tc-res-sub { margin: 0.25rem 0 0 0; font-size: 0.78rem; color: var(--text-sub, #64748b); }',
      '.tc-res-search-wrap { position: relative; margin-bottom: 0.85rem; }',
      '.tc-res-form { display: flex; gap: 0.5rem; }',
      '.tc-res-input { flex: 1; padding: 0.65rem 0.95rem; border-radius: 0.6rem; border: 1px solid var(--border-color, #cbd5e1); background-color: var(--bg-sub, #f8fafc); color: var(--text-main, #0f172a); font-size: 0.88rem; outline: none; }',
      '.tc-res-input:focus { border-color: #0284c7; box-shadow: 0 0 0 3px rgba(2,132,199,0.15); }',
      '.tc-res-submit { padding: 0.65rem 1.2rem; border-radius: 0.6rem; border: none; background: #0284c7; color: #ffffff; font-size: 0.82rem; font-weight: 700; cursor: pointer; }',
      /* Live Autocomplete Suggestions Dropdown */
      '.tc-suggest-box { display: none; position: absolute; top: 100%; left: 0; right: 0; margin-top: 0.35rem; background-color: var(--bg-card, #ffffff); border: 1px solid var(--border-color, #cbd5e1); border-radius: 0.75rem; box-shadow: 0 12px 28px rgba(0,0,0,0.16); z-index: 50; overflow: hidden; }',
      '.tc-suggest-box.open { display: block; }',
      '.tc-suggest-item { padding: 0.65rem 0.95rem; border-bottom: 1px solid var(--border-color, #f1f5f9); cursor: pointer; display: flex; flex-direction: column; gap: 0.15rem; }',
      '.tc-suggest-item:last-child { border-bottom: none; }',
      '.tc-suggest-item:hover { background-color: var(--bg-sub, #f1f5f9); }',
      '.tc-suggest-title { font-size: 0.84rem; font-weight: 700; color: var(--text-main, #0f172a); }',
      '.tc-suggest-desc { font-size: 0.72rem; color: var(--text-sub, #64748b); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.tc-res-pills { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 1.1rem; }',
      '.tc-res-pill { padding: 0.35rem 0.8rem; border-radius: 9999px; border: 1px solid var(--border-color, #cbd5e1); background: var(--bg-sub, #f1f5f9); color: var(--text-sub, #475569); font-size: 0.72rem; font-weight: 600; cursor: pointer; }',
      '.tc-res-pill.active, .tc-res-pill:hover { background: #0284c7; color: #ffffff; border-color: #0284c7; }',
      '.tc-res-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 0.9rem; }',
      '.tc-res-card { border: 1px solid var(--border-color, #e2e8f0); background-color: var(--bg-sub, #f8fafc); border-radius: 0.75rem; padding: 0.95rem; display: flex; flex-direction: column; justify-content: space-between; cursor: pointer; transition: border-color 0.15s, transform 0.15s; }',
      '.tc-res-card:hover { border-color: #0284c7; transform: translateY(-2px); }',
      '.tc-res-card-meta { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; margin-bottom: 0.45rem; }',
      '.tc-res-tag { font-size: 0.64rem; font-weight: 700; text-transform: uppercase; padding: 0.15rem 0.45rem; border-radius: 0.3rem; background: rgba(2,132,199,0.14); color: #0284c7; }',
      '.tc-res-src { font-size: 0.68rem; color: var(--text-sub, #64748b); font-weight: 600; }',
      '.tc-res-thumb { width: 100%; height: 150px; object-fit: cover; border-radius: 0.45rem; margin-bottom: 0.55rem; background: #0f172a; }',
      '.tc-res-card-title { margin: 0 0 0.35rem 0; font-size: 0.9rem; font-weight: 700; line-height: 1.35; color: var(--text-main, #0f172a); }',
      '.tc-res-card-desc { margin: 0 0 0.75rem 0; font-size: 0.76rem; color: var(--text-sub, #475569); line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }',
      '.tc-res-card-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 0.5rem; border-top: 1px solid var(--border-color, #e2e8f0); font-size: 0.7rem; color: var(--text-sub, #64748b); }',
      '.tc-res-open { color: #0284c7; font-weight: 700; background: none; border: none; padding: 0; cursor: pointer; font-size: 0.72rem; }',
      '.tc-res-msg { grid-column: 1 / -1; text-align: center; padding: 2rem 0.5rem; font-size: 0.85rem; color: var(--text-sub, #64748b); }',
      /* In-App Modal Reader */
      '#tc-res-modal { display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(2,6,23,0.82); backdrop-filter: blur(4px); padding: 1rem; align-items: center; justify-content: center; }',
      '#tc-res-modal.tc-modal-open { display: flex !important; }',
      '.tc-modal-dialog { width: 100%; max-width: 68rem; height: 88vh; background-color: var(--bg-card, #ffffff); color: var(--text-main, #0f172a); border: 1px solid var(--border-color, #cbd5e1); border-radius: 1rem; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 50px rgba(0,0,0,0.45); }',
      '.tc-modal-bar { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border-bottom: 1px solid var(--border-color, #e2e8f0); background-color: var(--bg-sub, #f8fafc); }',
      '.tc-modal-title { margin: 0; font-size: 0.92rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.tc-modal-actions { display: flex; align-items: center; gap: 0.5rem; flex-shrink: 0; }',
      '.tc-modal-ext { font-size: 0.72rem; font-weight: 600; color: #0284c7; text-decoration: none; padding: 0.35rem 0.65rem; border-radius: 0.45rem; border: 1px solid rgba(2,132,199,0.3); }',
      '.tc-modal-close { background: #ef4444; color: #ffffff; border: none; border-radius: 0.45rem; padding: 0.35rem 0.75rem; font-size: 0.75rem; font-weight: 700; cursor: pointer; }',
      '.tc-modal-body { flex: 1; overflow-y: auto; position: relative; background: var(--bg-card, #ffffff); }',
      '.tc-modal-iframe { width: 100%; height: 100%; border: none; display: block; }',
      '.tc-modal-native { padding: 1.5rem; max-width: 54rem; margin: 0 auto; font-size: 0.9rem; line-height: 1.7; }',
      '.tc-modal-native img { max-width: 100%; max-height: 360px; border-radius: 0.65rem; margin-bottom: 1rem; border: 1px solid var(--border-color, #e2e8f0); }',
      '.tc-modal-article p { margin: 0 0 1rem 0; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  // Live Autocomplete Suggestions as User Types (Resolves shorthand like "ysr death" -> exact verified topics)
  function fetchLiveSuggestions(term) {
    var box = document.getElementById('tc-suggest-box');
    if (!box) return;
    if (!term || term.trim().length < 2) {
      box.classList.remove('open');
      box.innerHTML = '';
      return;
    }
    var host = 'https://' + 'en.wikipedia.org' + '/w/api.php';
    var endpoint = host + '?action=query&generator=prefixsearch&gpssearch=' + encodeURIComponent(term.trim()) +
                   '&gpslimit=6&prop=description&format=json&origin=*';

    // Also run opensearch fallback for natural phrases like "ysr death"
    var openSearchUrl = host + '?action=opensearch&search=' + encodeURIComponent(term.trim()) +
                        '&limit=6&namespace=0&format=json&origin=*';

    Promise.all([
      fetch(endpoint).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(openSearchUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (responses) {
      var suggestions = new Array();
      var seen = {};

      var prefixData = responses[0];
      if (prefixData && prefixData.query && prefixData.query.pages) {
        Object.values(prefixData.query.pages).forEach(function (p) {
          if (p.title && !seen[p.title]) {
            seen[p.title] = true;
            suggestions.push({ title: p.title, desc: p.description || 'Verified topic dossier' });
          }
        });
      }

      var osData = responses[1];
      if (Array.isArray(osData) && Array.isArray(osData[1])) {
        osData[1].forEach(function (title, idx) {
          if (title && !seen[title]) {
            seen[title] = true;
            var desc = (Array.isArray(osData[2]) && osData[2][idx]) || 'Research topic & archival records';
            suggestions.push({ title: title, desc: desc });
          }
        });
      }

      box.innerHTML = '';
      if (!suggestions.length) {
        box.classList.remove('open');
        return;
      }

      suggestions.slice(0, 6).forEach(function (s) {
        var row = document.createElement('div');
        row.className = 'tc-suggest-item';

        var t = document.createElement('span');
t.className = 'tc-suggest-title';
t.textContent = s.title;
var d = document.createElement('span');
d.className = 'tc-suggest-desc';
d.textContent = s.desc;
row.appendChild(t);
row.appendChild(d);
row.addEventListener('click', function () {
var input = document.getElementById('tc-res-input');
if (input) input.value = s.title;
state.query = s.title;
box.classList.remove('open');
runGlobalResearch();
});
box.appendChild(row);
});
box.classList.add('open');
});
}
// 1. Verified Case & Topic Dossiers (Full in-app investigative report reader)
function fetchVerifiedDossiers(query) {
var host = 'https://' + 'en.wikipedia.org' + '/w/api.php';
var endpoint = host + '?action=query&generator=search&gsrsearch=' + encodeURIComponent(query) +
'&gsrlimit=5∝=extracts|pageimages|info&exintro=1&explaintext=1&exchars=260&inprop=url&pithumbsize=480&format=json&origin=*';
return fetch(endpoint).then(function (res) {
if (!res.ok) return new Array();
return res.json();
}).then(function (data) {
var pages = Object.values((data && data.query && data.query.pages) || {});
pages.sort(function (a, b) { return (a.index || 99) - (b.index || 99); });
return pages.map(function (p) {
return {
provider: 'dossier',
pageTitle: p.title,
type: 'Verified Case Dossier',
source: 'Global Knowledge Index',
title: p.title || 'Verified Dossier',
snippet: p.extract || 'Verified factual dossier and timeline.',
date: p.touched ? p.touched.slice(0, 10) : 'Verified',
url: p.fullurl || ('https://' + 'en.wikipedia.org/wiki/' + encodeURIComponent(p.title || '')),
thumb: (p.thumbnail && p.thumbnail.source) || ''
};
});
}).catch(function () { return new Array(); });
}
// 2. DocumentCloud Primary Documents & Inquiry PDFs (Strict query matching)
function fetchDocumentCloud(query) {
var host = 'https://' + 'api.www.documentcloud.org' + '/api/documents/search/';
var endpoint = host + '?q=' + encodeURIComponent(query) + '&per_page=6';
return fetch(endpoint).then(function (res) {
if (!res.ok) return new Array();
return res.json();
}).then(function (data) {
var list = (data && data.results) || new Array();
return list.map(function (doc) {
var orgName = (doc.organization && doc.organization.name) || 'Investigative Archive';
var pages = doc.pages ? doc.pages + ' pages • ' : '';
return {
provider: 'documentcloud',
type: 'Primary Inquiry PDF',
source: 'DocumentCloud (' + orgName + ')',
title: doc.title || 'Primary Case Document',
snippet: pages + (doc.description || 'Primary investigative PDF document.'),
date: doc.created_at ? String(doc.created_at).slice(0, 10) : 'Document',
url: doc.canonical_url || ('https://' + 'www.documentcloud.org/documents/' + doc.id),
embedUrl: 'https://' + 'www.documentcloud.org/documents/' + doc.id,
thumb: (doc.asset_url && doc.id) ? ('https://' + 'assets.documentcloud.org/documents/' + doc.id + '/pages/p1-small.gif') : ''
};
});
}).catch(function () { return new Array(); });
}
// 3. OpenAlex Academic & Scientific Research Papers (Direct Open-Access PDFs)
function fetchOpenAlex(query) {
var host = 'https://' + 'api.openalex.org' + '/works';
var endpoint = host + '?search=' + encodeURIComponent(query) + '&per-page=5';
return fetch(endpoint).then(function (res) {
if (!res.ok) return new Array();
return res.json();
}).then(function (data) {
var list = (data && data.results) || new Array();
return list.map(function (item) {
var oaUrl = (item.open_access && item.open_access.oa_url) || '';
var landingUrl = (item.primary_location && item.primary_location.landing_page_url) || item.id;
var authors = (item.authorships || new Array())
.slice(0, 2)
.map(function (a) { return a.author && a.author.display_name; })
.filter(Boolean)
.join(', ');
return {
provider: 'paper',
type: 'Research Study / Paper',
source: 'OpenAlex Research',
title: item.title || 'Research Publication',
snippet: authors
? 'Researchers: ' + authors + ' • Cited by ' + (item.cited_by_count || 0) + ' studies.'
: 'Peer-reviewed research record • Cited by ' + (item.cited_by_count || 0) + ' studies.',
date: item.publication_date || 'Published',
url: oaUrl || landingUrl,
pdfUrl: oaUrl,
thumb: ''
};
});
}).catch(function () { return new Array(); });
}
// 4. Internet Archive Primary Reports, Audio & Video Footage
function fetchInternetArchive(query, mode) {
var filter = mode === 'media'
? 'mediatype:(movies OR audio)'
: 'mediatype:(texts OR data) AND -collection:(wikipedia)';
var q = '(' + query + ') AND ' + filter;
var host = 'https://' + 'archive.org' + '/advancedsearch.php';
var endpoint = host + '?q=' + encodeURIComponent(q) +
'&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=description&fl%5B%5D=date&fl%5B%5D=mediatype&rows=5&page=1&output=json';
return fetch(endpoint).then(function (res) {
if (!res.ok) return new Array();
return res.json();
}).then(function (data) {
var docs = (data && data.response && data.response.docs) || new Array();
return docs.map(function (doc) {
var rawDesc = Array.isArray(doc.description)
? doc.description.at(0)
: (doc.description || 'Primary archival record from Internet Archive.');
var cleanDesc = String(rawDesc).replace(/<[^>]*>/g, '');
var encId = encodeURIComponent(doc.identifier);
return {
provider: 'archive',
type: (doc.mediatype === 'movies' || doc.mediatype === 'audio') ? 'Archival Video / Audio' : 'Archival Document / Book',
source: 'Internet Archive',
title: doc.title || doc.identifier,
snippet: cleanDesc,
date: doc.date ? String(doc.date).slice(0, 10) : 'Archive',
url: 'https://' + 'archive.org/details/' + encId,
embedUrl: 'https://' + 'archive.org/embed/' + encId,
thumb: 'https://' + 'archive.org/services/img/' + encId
};
});
}).catch(function () { return new Array(); });
}
// 5. Wikimedia Commons Verified Images, Maps & Visual Evidence
function fetchWikimediaImages(query) {
var host = 'https://' + 'commons.wikimedia.org' + '/w/api.php';
var endpoint = host + '?action=query&generator=search&gsrsearch=' +
encodeURIComponent(query) +
'&gsrnamespace=6&gsrlimit=6∝=imageinfo&iiprop=url|timestamp|extmetadata&iiurlwidth=640&format=json&origin=';
return fetch(endpoint).then(function (res) {
if (!res.ok) return new Array();
return res.json();
}).then(function (data) {
var pages = Object.values((data && data.query && data.query.pages) || {});
return pages.map(function (p) {
var info = (p.imageinfo && p.imageinfo.at(0)) || {};
var cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/.[^/.]+$/, '');
var desc = (info.extmetadata && info.extmetadata.ImageDescription && info.extmetadata.ImageDescription.value) ||
'Verified visual evidence / photograph.';
return {
provider: 'image',
type: 'Verified Photo / Map',
source: 'Wikimedia Commons',
title: cleanTitle,
snippet: String(desc).replace(/<[^>]>/g, ''),
date: info.timestamp ? info.timestamp.slice(0, 10) : 'Verified',
url: info.descriptionurl || info.url,
fullImageUrl: info.url || info.thumburl || '',
thumb: info.thumburl || info.url || ''
};
});
}).catch(function () { return new Array(); });
}
// In-App Modal Reader (Opens Dossiers, PDFs, Images, Videos & Papers inside T&C News Hub)
function buildViewerModal() {
if (document.getElementById('tc-res-modal')) return;
var modal = document.createElement('div');
modal.id = 'tc-res-modal';
modal.setAttribute('role', 'dialog');
modal.setAttribute('aria-modal', 'true');
var dialog = document.createElement('div');
dialog.className = 'tc-modal-dialog';
var bar = document.createElement('div');
bar.className = 'tc-modal-bar';
var title = document.createElement('h3');
title.className = 'tc-modal-title';
title.id = 'tc-modal-title';
var actions = document.createElement('div');
actions.className = 'tc-modal-actions';
var extLink = document.createElement('a');
extLink.className = 'tc-modal-ext';
extLink.id = 'tc-modal-ext';
extLink.target = '_blank';
extLink.rel = 'noopener noreferrer';
extLink.textContent = 'Source Link ↗';
var closeBtn = document.createElement('button');
closeBtn.type = 'button';
closeBtn.className = 'tc-modal-close';
closeBtn.textContent = '✕ Close';
closeBtn.addEventListener('click', closeViewerModal);
actions.appendChild(extLink);
actions.appendChild(closeBtn);
bar.appendChild(title);
bar.appendChild(actions);
var body = document.createElement('div');
body.className = 'tc-modal-body';
body.id = 'tc-modal-body';
dialog.appendChild(bar);
dialog.appendChild(body);
modal.appendChild(dialog);
document.body.appendChild(modal);
modal.addEventListener('click', function (e) {
if (e.target === modal) closeViewerModal();
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape' && modal.classList.contains('tc-modal-open')) {
closeViewerModal();
}
});
}
function closeViewerModal() {
var modal = document.getElementById('tc-res-modal');
var body = document.getElementById('tc-modal-body');
if (modal) modal.classList.remove('tc-modal-open');
if (body) body.innerHTML = '';
}
function openInAppViewer(item) {
buildViewerModal();
var modal = document.getElementById('tc-res-modal');
var titleEl = document.getElementById('tc-modal-title');
var extEl = document.getElementById('tc-modal-ext');
var bodyEl = document.getElementById('tc-modal-body');
titleEl.textContent = item.title;
extEl.href = item.url;
bodyEl.innerHTML = '';
modal.classList.add('tc-modal-open');
// 1. Full Verified Case Dossier (Fetches complete detailed report natively inside modal)
if (item.provider === 'dossier' && item.pageTitle) {
var wrap = document.createElement('div');
wrap.className = 'tc-modal-native';
wrap.textContent = 'Loading complete verified investigation dossier...';
bodyEl.appendChild(wrap);
var host = 'https://' + 'en.wikipedia.org' + '/w/api.php';
var fullUrl = host + '?action=query&titles=' + encodeURIComponent(item.pageTitle) +
'∝=extracts|pageimages&explaintext=1&pithumbsize=800&format=json&origin=*';
fetch(fullUrl).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
wrap.innerHTML = '';
var pages = Object.values((data && data.query && data.query.pages) || {});
var page = pages[0];
if (!page) {
wrap.textContent = item.snippet;
return;
}
if (page.thumbnail && page.thumbnail.source) {
var img = document.createElement('img');
img.src = page.thumbnail.source;
img.alt = item.title;
wrap.appendChild(img);
}
var article = document.createElement('div');
article.className = 'tc-modal-article';
var paragraphs = String(page.extract || item.snippet).split('\n').filter(Boolean);
paragraphs.forEach(function (paraText) {
if (/^==+.*==+$/.test(paraText.trim())) {
var h4 = document.createElement('h4');
h4.style.fontWeight = '700';
h4.style.margin = '1.1rem 0 0.4rem 0';
h4.textContent = paraText.replace(/=/g, '').trim();
article.appendChild(h4);
} else {
var p = document.createElement('p');
p.textContent = paraText;
article.appendChild(p);
}
});
wrap.appendChild(article);
}).catch(function () {
wrap.textContent = item.snippet;
});
return;
}
// 2. DocumentCloud or Internet Archive Native Embed
if ((item.provider === 'documentcloud' || item.provider === 'archive') && item.embedUrl) {
var frame = document.createElement('iframe');
frame.className = 'tc-modal-iframe';
frame.src = item.embedUrl;
frame.setAttribute('allowfullscreen', 'true');
bodyEl.appendChild(frame);
return;
}
// 3. Verified Image / Map Full Inspection
if (item.provider === 'image' && item.fullImageUrl) {
var imgWrap = document.createElement('div');
imgWrap.className = 'tc-modal-native';
var fullImg = document.createElement('img');
fullImg.src = item.fullImageUrl;
fullImg.alt = item.title;
fullImg.style.maxHeight = '65vh';
var caption = document.createElement('p');
caption.textContent = item.snippet;
imgWrap.appendChild(fullImg);
imgWrap.appendChild(caption);
bodyEl.appendChild(imgWrap);
return;
}
// 4. Academic / Research Paper PDF or Abstract View
if (item.provider === 'paper') {
if (item.pdfUrl && /.pdf(?|$)/i.test(item.pdfUrl)) {
var pdfFrame = document.createElement('iframe');
pdfFrame.className = 'tc-modal-iframe';
pdfFrame.src = item.pdfUrl;
bodyEl.appendChild(pdfFrame);
} else {
var pWrap = document.createElement('div');
pWrap.className = 'tc-modal-native';
var pTitle = document.createElement('h3');
pTitle.style.fontWeight = '700';
pTitle.style.marginBottom = '0.5rem';
pTitle.textContent = item.title;
var pMeta = document.createElement('p');
pMeta.textContent = item.snippet;
var pBtn = document.createElement('a');
pBtn.className = 'tc-modal-ext';
pBtn.href = item.url;
pBtn.target = '_blank';
pBtn.rel = 'noopener noreferrer';
pBtn.textContent = 'Read Full Study / PDF ↗';
pWrap.appendChild(pTitle);
pWrap.appendChild(pMeta);
pWrap.appendChild(pBtn);
bodyEl.appendChild(pWrap);
}
}
}
function renderGrid() {
var grid = document.getElementById('tc-res-grid');
if (!grid) return;
grid.innerHTML = '';
if (!state.results.length) {
var msg = document.createElement('div');
msg.className = 'tc-res-msg';
msg.textContent = 'No exact records matched this filter. Select one of the suggested topics or switch to "All Research Sources".';
grid.appendChild(msg);
return;
}
state.results.forEach(function (item) {
var card = document.createElement('article');
card.className = 'tc-res-card';
card.addEventListener('click', function () {
openInAppViewer(item);
});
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
var openBtn = document.createElement('button');
openBtn.type = 'button';
openBtn.className = 'tc-res-open';
openBtn.textContent = 'Read Inside Hub →';
foot.appendChild(dateSpan);
foot.appendChild(openBtn);
card.appendChild(top);
card.appendChild(foot);
grid.appendChild(card);
});
}
function runGlobalResearch() {
var grid = document.getElementById('tc-res-grid');
if (!grid) return;
var q = state.query.trim() || CONFIG.defaultQuery;
state.loading = true;
grid.innerHTML = '';
var statusMsg = document.createElement('div');
statusMsg.className = 'tc-res-msg';
statusMsg.textContent = 'Researching global dossiers, primary documents, studies, images & recordings for "' + q + '"...';
grid.appendChild(statusMsg);
var jobs = new Array();
if (state.category === 'all') {
jobs.push(fetchVerifiedDossiers(q));
jobs.push(fetchDocumentCloud(q));
jobs.push(fetchOpenAlex(q));
jobs.push(fetchInternetArchive(q, 'docs'));
jobs.push(fetchWikimediaImages(q));
jobs.push(fetchInternetArchive(q, 'media'));
} else if (state.category === 'dossiers') {
jobs.push(fetchVerifiedDossiers(q));
} else if (state.category === 'docs') {
jobs.push(fetchDocumentCloud(q));
jobs.push(fetchInternetArchive(q, 'docs'));
} else if (state.category === 'papers') {
jobs.push(fetchOpenAlex(q));
} else if (state.category === 'images') {
jobs.push(fetchWikimediaImages(q));
} else if (state.category === 'media') {
jobs.push(fetchInternetArchive(q, 'media'));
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
errMsg.textContent = 'Unable to reach research indexes right now. Please try again.';
grid.appendChild(errMsg);
});
}
function buildResearchView() {
if (document.getElementById('tab-view-research')) return;
var container = document.createElement('div');
container.id = 'tab-view-research';
var box = document.createElement('div');
box.className = 'tc-res-box';
var header = document.createElement('div');
header.className = 'tc-res-header';
var titleWrap = document.createElement('div');
var h2 = document.createElement('h2');
h2.className = 'tc-res-title';
h2.textContent = 'Global Research & Intelligence Encyclopedia ';
var badge = document.createElement('span');
badge.className = 'tc-res-badge';
badge.textContent = 'Smart Autocomplete + In-App Reader';
h2.appendChild(badge);
var sub = document.createElement('p');
sub.className = 'tc-res-sub';
sub.textContent = 'Search any event, person, case, or scientific topic worldwide. Select a live suggestion for exact dossiers, documents, images & recordings.';
titleWrap.appendChild(h2);
titleWrap.appendChild(sub);
header.appendChild(titleWrap);
var searchWrap = document.createElement('div');
searchWrap.className = 'tc-res-search-wrap';
var form = document.createElement('form');
form.className = 'tc-res-form';
form.id = 'tc-res-form';
var input = document.createElement('input');
input.type = 'search';
input.id = 'tc-res-input';
input.className = 'tc-res-input';
input.setAttribute('autocomplete', 'off');
input.placeholder = 'Type any topic worldwide (e.g., YSR helicopter crash, ISRO, quantum computing, climate)...';
var submitBtn = document.createElement('button');
submitBtn.type = 'submit';
submitBtn.className = 'tc-res-submit';
submitBtn.textContent = 'Research';
var suggestBox = document.createElement('div');
suggestBox.className = 'tc-suggest-box';
suggestBox.id = 'tc-suggest-box';
form.appendChild(input);
form.appendChild(submitBtn);
searchWrap.appendChild(form);
searchWrap.appendChild(suggestBox);
var pillsWrap = document.createElement('div');
pillsWrap.className = 'tc-res-pills';
pillsWrap.id = 'tc-res-pills';
var categories = new Array(
{ id: 'all', label: 'All Research Sources' },
{ id: 'dossiers', label: 'Verified Case Dossiers' },
{ id: 'docs', label: 'Primary PDFs & Archives' },
{ id: 'papers', label: 'Scientific Studies' },
{ id: 'images', label: 'Verified Photos & Maps' },
{ id: 'media', label: 'Recordings & Video' }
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
box.appendChild(searchWrap);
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
input.addEventListener('input', function () {
clearTimeout(state.suggestTimer);
var val = input.value;
state.suggestTimer = setTimeout(function () {
fetchLiveSuggestions(val);
}, 220);
});
document.addEventListener('click', function (e) {
if (!searchWrap.contains(e.target)) {
suggestBox.classList.remove('open');
}
});
form.addEventListener('submit', function (e) {
e.preventDefault();
suggestBox.classList.remove('open');
state.query = input.value;
runGlobalResearch();
});
pillsWrap.addEventListener('click', function (e) {
var pill = e.target.closest('.tc-res-pill');
if (!pill) return;
pillsWrap.querySelectorAll('.tc-res-pill').forEach(function (p) {
p.classList.remove('active');
});
pill.classList.add('active');
state.category = pill.getAttribute('data-cat');
runGlobalResearch();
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
runGlobalResearch();
}
}
function restoreOtherViews() {
closeViewerModal();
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

