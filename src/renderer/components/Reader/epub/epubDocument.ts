interface ReaderDocumentOptions {
  hrefs: string[];
  initialSectionHtml: string;
  itemId: string;
  initialSection: number;
  initialScrollTop: number;
}

export function buildReaderDocument({
  hrefs,
  initialSectionHtml,
  itemId,
  initialSection,
  initialScrollTop,
}: ReaderDocumentOptions): string {
  const styles = `
          * { margin: 0; padding: 0; box-sizing: border-box; }
          html, body { height: 100%; overflow: hidden; }
          body { font-family: Georgia, 'Times New Roman', serif; background: #f5f0e8; color: #333; }
          #app { display: flex; flex-direction: column; height: 100%; }
          .toolbar { flex-shrink: 0; height: 40px; background: #e8e0d0; border-bottom: 1px solid #ccc; display: flex; align-items: center; justify-content: center; gap: 8px; }
          .toolbar button { background: none; border: none; color: #333; font-size: 20px; cursor: pointer; padding: 4px 12px; }
          .toolbar span { font-size: 12px; color: #666; }
          .viewer { flex: 1; overflow-y: auto; padding: 24px 48px 48px; }
          .section { max-width: 700px; margin: 0 auto 2em; line-height: 1.8; font-size: 18px; }
          .section img { max-width: 100%; height: auto; }
          .section svg { max-width: 100%; height: auto; }
          .section svg image { max-width: 100%; }
          .loading { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 12px; color: #666; }
          .spinner { width: 32px; height: 32px; border: 3px solid #ccc; border-top-color: #666; border-radius: 50%; animation: spin 0.8s linear infinite; }
          @keyframes spin { to { transform: rotate(360deg); } }
        `;

  const initialSectionHtmlJSON = JSON.stringify(initialSectionHtml);
  const hrefToIndex = new Map<string, number>();
  hrefs.forEach((href, index) => {
    hrefToIndex.set(href, index);
    const fileName = href.split('/').pop() || href;
    if (!hrefToIndex.has(fileName)) hrefToIndex.set(fileName, index);
    const baseName = fileName.split('#')[0];
    if (baseName && !hrefToIndex.has(baseName)) hrefToIndex.set(baseName, index);
  });
  const hrefMapJSON = JSON.stringify(Object.fromEntries(hrefToIndex));

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${styles}</style>
</head>
<body>
<div class="loading" id="loading">
  <div class="spinner"></div>
  <span>Loading book...</span>
</div>
<div id="app" style="display:none;">
  <div class="toolbar">
    <button id="prevBtn">‹</button>
    <span id="pageInfo">1 / ${hrefs.length}</span>
    <button id="nextBtn">›</button>
  </div>
  <div class="viewer" id="viewer"></div>
</div>
<script>
var initialSectionHtml = ${initialSectionHtmlJSON};
var sectionCount = ${hrefs.length};
var hrefMap = ${hrefMapJSON};
var itemId = ${JSON.stringify(itemId)};
var initialSection = ${JSON.stringify(initialSection)};
var initialScrollTop = ${JSON.stringify(initialScrollTop)};
var loadedSections = {};
loadedSections[initialSection] = initialSectionHtml;
var pendingLoad = null;
var current = initialSection;
var progressInitialized = false;
var scrollReportTimer = null;
var viewer = document.getElementById('viewer');
var pageInfo = document.getElementById('pageInfo');

function hasSection(idx) {
  return Object.prototype.hasOwnProperty.call(loadedSections, idx);
}

function renderSection(idx, fragment) {
  current = idx;
  viewer.innerHTML = '<div class="section">' + (loadedSections[idx] || '') + '</div>';
  viewer.scrollTop = 0;
  pageInfo.textContent = (idx + 1) + ' / ' + sectionCount;
  // Re-attach link handlers after content change
  attachLinkHandlers();
  if (fragment) {
    var target = document.getElementById(fragment);
    if (target && viewer.contains(target)) {
      var targetRect = target.getBoundingClientRect();
      var viewerRect = viewer.getBoundingClientRect();
      viewer.scrollTop += targetRect.top - viewerRect.top;
    }
  }
  if (progressInitialized) reportProgress();
}

function showSection(idx, fragment) {
  if (idx < 0 || idx >= sectionCount) return;
  if (!hasSection(idx)) {
    current = idx;
    pageInfo.textContent = (idx + 1) + ' / ' + sectionCount;
    viewer.innerHTML = '<div class="loading"><div class="spinner"></div><span>Loading chapter...</span></div>';
    pendingLoad = { idx: idx, fragment: fragment || '' };
    window.parent.postMessage({
      type: 'bookify-epub-request-section',
      itemId: itemId,
      section: idx
    }, '*');
    return;
  }
  renderSection(idx, fragment);
}

function reportProgress() {
  if (!progressInitialized) return;
  var scrollable = viewer.scrollHeight - viewer.clientHeight;
  var within = scrollable > 0 ? viewer.scrollTop / scrollable : 0;
  if (!isFinite(within)) within = 0;
  within = Math.max(0, Math.min(1, within));
  var progress = sectionCount ? (current + within) / sectionCount : 0;
  if (!isFinite(progress)) progress = 0;
  window.parent.postMessage({
    type: 'bookify-epub-progress',
    itemId: itemId,
    section: current,
    scrollTop: viewer.scrollTop,
    progress: Math.max(0, Math.min(1, progress))
  }, '*');
}

function resolveHref(href) {
  // Strip fragment (#note1)
  var base = href.split('#')[0];
  // Try full path, then filename only
  if (hrefMap[href] !== undefined) return hrefMap[href];
  if (hrefMap[base] !== undefined) return hrefMap[base];
  var fileName = base.split('/').pop() || base;
  if (hrefMap[fileName] !== undefined) return hrefMap[fileName];
  return -1;
}

function attachLinkHandlers() {
  var links = viewer.querySelectorAll('a[href]');
  links.forEach(function(a) {
    a.addEventListener('click', function(e) {
      var href = a.getAttribute('href');
      if (!href) return;
      // External links — open in new tab
      if (href.startsWith('http://') || href.startsWith('https://')) {
        e.preventDefault();
        window.open(href, '_blank');
        return;
      }
      // Internal link — try to resolve to a section
      var idx = resolveHref(href);
      if (idx >= 0) {
        e.preventDefault();
        var hashIndex = href.indexOf('#');
        var fragment = hashIndex >= 0 ? href.slice(hashIndex + 1) : '';
        showSection(idx, fragment);
      }
      // If not found, let it do nothing (broken link)
    });
  });
}

window.addEventListener('message', function(event) {
  var data = event.data;
  if (!data || data.itemId !== itemId) return;

  if (data.type === 'bookify-epub-section') {
    var loadedIndex = Number(data.section);
    if (!Number.isInteger(loadedIndex) || loadedIndex < 0 || loadedIndex >= sectionCount) return;
    loadedSections[loadedIndex] = typeof data.html === 'string' ? data.html : '';
    if (pendingLoad && pendingLoad.idx === loadedIndex) {
      var target = pendingLoad;
      pendingLoad = null;
      if (current === target.idx) {
        renderSection(target.idx, target.fragment);
      }
    }
    return;
  }

  if (data.type !== 'bookify-epub-show-section') return;
  var idx = Number(data.index);
  if (Number.isInteger(idx)) {
    showSection(idx, typeof data.fragment === 'string' ? data.fragment : '');
  }
});

viewer.addEventListener('scroll', function() {
  if (!progressInitialized) return;
  clearTimeout(scrollReportTimer);
  scrollReportTimer = setTimeout(reportProgress, 200);
});

document.getElementById('prevBtn').addEventListener('click', function() { showSection(current - 1); });
document.getElementById('nextBtn').addEventListener('click', function() { showSection(current + 1); });
document.addEventListener('keydown', function(e) {
  if (e.key === 'ArrowLeft') showSection(current - 1);
  if (e.key === 'ArrowRight') showSection(current + 1);
});

document.getElementById('loading').style.display = 'none';
document.getElementById('app').style.display = 'flex';
showSection(initialSection);
viewer.scrollTop = initialScrollTop;
progressInitialized = true;
</script>
</body>
</html>`;
}
