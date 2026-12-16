import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import ePub from 'epubjs';
import type { MediaProgress } from '../../types/abs';

interface EpubReaderProps {
  itemId: string;
  onClose?: () => void;
}

interface EpubTocEntry {
  label: string;
  index: number;
  fragment: string;
  subitems: EpubTocEntry[];
}

interface EpubReadingProgress {
  section: number;
  scrollTop: number;
  updatedAt: number;
}

const EPUB_PROGRESS_STORAGE_PREFIX = 'bookify_epub_progress_';

function loadReadingProgress(itemId: string): EpubReadingProgress | null {
  try {
    const raw = localStorage.getItem(`${EPUB_PROGRESS_STORAGE_PREFIX}${itemId}`);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.section !== 'number' || typeof parsed.scrollTop !== 'number') {
      return null;
    }

    return {
      section: parsed.section,
      scrollTop: parsed.scrollTop,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

function saveReadingProgress(itemId: string, progress: EpubReadingProgress): void {
  try {
    localStorage.setItem(
      `${EPUB_PROGRESS_STORAGE_PREFIX}${itemId}`,
      JSON.stringify(progress)
    );
  } catch {
    // Reading can continue if local persistence is unavailable.
  }
}

function mapTocEntries(
  items: any,
  book: any,
  sectionIndexByPath: Map<string, number>,
  sectionIndexByFileName: Map<string, number>
): EpubTocEntry[] {
  if (!Array.isArray(items)) return [];

  const navBase = book.packaging?.navPath ?? book.packaging?.ncxPath ?? '';

  const resolveIndex = (href: string): number => {
    if (!href) return -1;

    const candidates = [
      navBase ? resolveEpubReference(navBase, href) : normalizeEpubPath(href),
      normalizeEpubPath(href),
    ];

    for (const candidate of candidates) {
      const index = sectionIndexByPath.get(
        normalizeEpubPath(splitFragment(candidate).path)
      );
      if (index !== undefined) return index;
    }

    const fileName = normalizeEpubPath(splitFragment(href).path).split('/').pop() ?? '';
    return fileName ? sectionIndexByFileName.get(fileName) ?? -1 : -1;
  };

  const entries: EpubTocEntry[] = [];
  for (const item of items) {
    const label = String(item?.label ?? '').replace(/\s+/g, ' ').trim();
    const index = resolveIndex(typeof item?.href === 'string' ? item.href : '');
    const subitems = mapTocEntries(
      item?.subitems,
      book,
      sectionIndexByPath,
      sectionIndexByFileName
    );

    if (!label && subitems.length === 0) continue;
    if (index < 0 && subitems.length === 0) continue;

    const rawHref = typeof item?.href === 'string' ? item.href : '';
    const fragment = rawHref
      ? safeDecodePath(splitFragment(rawHref).fragment.replace(/^#/, ''))
      : '';

    entries.push({ label, index, fragment, subitems });
  }

  return entries;
}

function resolveServerProgressSection(
  progress: MediaProgress,
  book: any,
  hrefs: string[],
  sectionIndexByPath: Map<string, number>,
  sectionCfis: string[]
): number {
  if (progress.ebookLocation) {
    try {
      const section = book.spine?.get?.(progress.ebookLocation);
      if (section?.href) {
        const index = sectionIndexByPath.get(normalizeEpubPath(splitFragment(section.href).path));
        if (index !== undefined) return index;
      }
    } catch {
      // Invalid or unsupported CFI.
    }

    const cfiIndex = sectionCfis.indexOf(progress.ebookLocation);
    if (cfiIndex >= 0) return cfiIndex;
  }

  if (typeof progress.ebookProgress === 'number' && hrefs.length > 0) {
    return Math.min(
      hrefs.length - 1,
      Math.max(0, Math.floor(progress.ebookProgress * hrefs.length))
    );
  }

  return -1;
}

function safeDecodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function splitFragment(reference: string): { path: string; fragment: string } {
  const hashIndex = reference.indexOf('#');
  if (hashIndex === -1) return { path: reference, fragment: '' };
  return { path: reference.slice(0, hashIndex), fragment: reference.slice(hashIndex) };
}

function normalizeEpubPath(value: string): string {
  const decoded = safeDecodePath(value).replace(/\\/g, '/');
  const parts: string[] = [];

  for (const part of decoded.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      parts.pop();
      continue;
    }
    parts.push(part);
  }

  return parts.join('/');
}

function isExternalReference(reference: string): boolean {
  return (
    reference.startsWith('#') ||
    reference.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(reference)
  );
}

function resolveEpubReference(sectionHref: string, reference: string): string {
  const pathOnly = splitFragment(reference).path.split('?')[0];
  if (!pathOnly) return '';

  if (pathOnly.startsWith('/')) {
    return normalizeEpubPath(pathOnly);
  }

  const sectionPath = normalizeEpubPath(splitFragment(sectionHref).path);
  const slashIndex = sectionPath.lastIndexOf('/');
  const sectionDir = slashIndex === -1 ? '' : sectionPath.slice(0, slashIndex);

  return normalizeEpubPath(sectionDir ? `${sectionDir}/${pathOnly}` : pathOnly);
}

export function EpubReader({ itemId, onClose }: EpubReaderProps) {
  const { client } = useAuth();
  const { t } = useTranslation();
  const theme = useTheme();
  const bookRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const sectionCfisRef = useRef<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readerHtml, setReaderHtml] = useState<string | null>(null);
  const [tocEntries, setTocEntries] = useState<EpubTocEntry[]>([]);
  const [tocOpen, setTocOpen] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== 'bookify-epub-progress' || data.itemId !== itemId) {
        return;
      }

      const section = Number(data.section);
      const scrollTop = Number(data.scrollTop);
      if (!Number.isInteger(section) || section < 0) return;

      const safeScrollTop = Number.isFinite(scrollTop) ? Math.max(0, scrollTop) : 0;
      saveReadingProgress(itemId, {
        section,
        scrollTop: safeScrollTop,
        updatedAt: Date.now(),
      });

      const cfi = sectionCfisRef.current[section];
      const rawProgress = Number(data.progress);
      const ebookProgress = Number.isFinite(rawProgress)
        ? Math.min(1, Math.max(0, rawProgress))
        : undefined;

      if (client && typeof client.updateProgress === 'function' && (cfi || ebookProgress !== undefined)) {
        void Promise.resolve(
          client.updateProgress(itemId, {
            ...(cfi ? { ebookLocation: cfi } : {}),
            ...(ebookProgress !== undefined ? { ebookProgress } : {}),
          })
        ).catch(() => {
          // Reading can continue if server synchronization fails.
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [client, itemId]);

  useEffect(() => {
    if (!client) {
      setError('Not authenticated');
      setLoading(false);
      return;
    }

    const c = client;
    let cancelled = false;
    setTocEntries([]);
    setTocOpen(false);
    sectionCfisRef.current = [];

    async function loadBook() {
      try {
        const item = await c.getItem(itemId);
        const ebookFile = item.media?.ebookFile;
        if (!ebookFile) {
          if (!cancelled) setError('No ebook file found');
          return;
        }

        const serverUrl = c.serverUrl;
        const token = c.authToken;

        let response = await fetch(`${serverUrl}/api/items/${itemId}/ebook`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          const fallbackUrl = `${serverUrl}${ebookFile.path}`;
          response = await fetch(fallbackUrl, {
            headers: { Authorization: `Bearer ${token}` },
          });
        }

        if (!response.ok) {
          if (!cancelled) setError(`Failed to download ebook: ${response.status}`);
          return;
        }

        const buffer = await response.arrayBuffer();
        if (cancelled) return;

        const book = (ePub as any)();
        await book.open(buffer, 'binary');
        bookRef.current = book;

        if (book.ready && typeof book.ready.then === 'function') {
          try {
            await book.ready;
          } catch {
            // The spine can still be usable without a resolved ready promise.
          }
        }

        const hrefs: string[] = [];
        book.spine.each((item: any) => hrefs.push(item.href));
        const spineSections = hrefs.map((href) => book.spine.get(href));

        const sectionIndexByPath = new Map<string, number>();
        const sectionIndexByFileName = new Map<string, number>();
        hrefs.forEach((href, index) => {
          const section = spineSections[index];
          const path = normalizeEpubPath(splitFragment(href).path);
          sectionIndexByPath.set(path, index);
          if (section?.url) {
            sectionIndexByPath.set(
              normalizeEpubPath(splitFragment(section.url).path),
              index
            );
          }
          const fileName = path.split('/').pop() ?? '';
          if (fileName && !sectionIndexByFileName.has(fileName)) {
            sectionIndexByFileName.set(fileName, index);
          }
        });

        // Build a map of all image resources in the EPUB as data URLs.
        // Paths are normalized and resolved relative to the section that references them.
        const imageDataUrlByPath = new Map<string, string>();
        try {
          // Get image files from the JSZip archive
          let imageFiles: string[] = [];
          const zip = book.archive?.zip;
          if (zip?.files) {
            imageFiles = Object.keys(zip.files)
              .filter(f => /\.(png|jpg|jpeg|gif|svg|webp|bmp)$/i.test(f));
          }

          for (const filePath of imageFiles) {
            try {
              // Load directly from JSZip
              const fileData = await zip.file(filePath).async('base64');
              // Determine MIME type from extension
              const ext = filePath.split('.').pop()?.toLowerCase() || '';
              const mimeMap: Record<string, string> = {
                png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
                gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp',
              };
              const mime = mimeMap[ext] || 'image/png';
              const dataUrl = `data:${mime};base64,${fileData}`;
              imageDataUrlByPath.set(normalizeEpubPath(filePath), dataUrl);
            } catch (e) {
              console.warn('Failed to load image:', filePath, e);
            }
          }
        } catch (e) {
          console.warn('Error building image cache:', e);
        }

        const sectionHrefByPath = new Map<string, string>();
        hrefs.forEach((href, index) => {
          sectionHrefByPath.set(normalizeEpubPath(splitFragment(href).path), href);
          const sectionUrl = spineSections[index]?.url;
          if (sectionUrl) {
            sectionHrefByPath.set(normalizeEpubPath(splitFragment(sectionUrl).path), href);
          }
        });

        // Render all sections to HTML strings
        const sectionHTMLs: string[] = [];
        const sectionCfis: string[] = [];
        for (const [index, href] of hrefs.entries()) {
          try {
            const section = spineSections[index];
            const content = await section.load(book.load.bind(book));

            let sectionCfi = '';
            try {
              if (typeof section.cfiFromElement === 'function' && section.document?.body) {
                sectionCfi = section.cfiFromElement(section.document.body);
              } else if (typeof section.cfiBase === 'string') {
                sectionCfi = section.cfiBase;
              }
            } catch {
              sectionCfi = '';
            }
            sectionCfis.push(sectionCfi);

            // Get the raw HTML content from the section
            let htmlStr = '';
            if (typeof content === 'string') {
              htmlStr = content;
            } else if (content instanceof Document) {
              htmlStr = content.documentElement.outerHTML;
            } else if (content instanceof HTMLElement) {
              htmlStr = content.outerHTML;
            } else if (content) {
              htmlStr = content.toString();
            }

            // Remove <base> tags
            htmlStr = htmlStr.replace(/<base[^>]*>/gi, '');

            // Resolve URLs relative to the section and replace images with data URLs.
            htmlStr = htmlStr.replace(/(src|href|xlink:href)=["']([^"']+)["']/g, (match, attr, reference) => {
              if (isExternalReference(reference)) return match;

              const { fragment } = splitFragment(reference);
              const resolutionBase = section.url || href;
              const resolved = resolveEpubReference(resolutionBase, reference);
              if (!resolved) return match;
              const direct = normalizeEpubPath(splitFragment(reference).path.split('?')[0]);

              const dataUrl = imageDataUrlByPath.get(resolved) ?? imageDataUrlByPath.get(direct);
              if (dataUrl) {
                return `${attr}="${dataUrl}"`;
              }

              const sectionHref = sectionHrefByPath.get(resolved) ?? sectionHrefByPath.get(direct);
              if (sectionHref) {
                return `${attr}="${sectionHref}${fragment}"`;
              }

              return match;
            });

            sectionHTMLs.push(htmlStr);
          } catch (err) {
            console.error('Error rendering section:', href, err);
            sectionHTMLs.push('');
            sectionCfis.push('');
          }
        }

        if (cancelled) return;

        if (book.loaded?.navigation) {
          try {
            await book.loaded.navigation;
          } catch {
            // Table of contents is optional.
          }
        }

        const rawToc = Array.isArray(book.navigation?.toc) ? book.navigation.toc : [];
        const toc = mapTocEntries(rawToc, book, sectionIndexByPath, sectionIndexByFileName);
        if (!cancelled) {
          setTocEntries(toc);
        }

        const localProgress = loadReadingProgress(itemId);
        let initialSection = localProgress?.section ?? 0;
        let initialScrollTop = localProgress?.scrollTop ?? 0;

        let serverProgress: MediaProgress | null = null;
        if (typeof c.getProgress === 'function') {
          try {
            serverProgress = await c.getProgress(itemId);
          } catch {
            serverProgress = null;
          }
        }

        if (
          serverProgress
          && (serverProgress.ebookLocation || typeof serverProgress.ebookProgress === 'number')
        ) {
          const serverIsNewer = !localProgress
            || (serverProgress.lastUpdate ?? 0) > (localProgress.updatedAt ?? 0);

          if (serverIsNewer) {
            const serverSection = resolveServerProgressSection(
              serverProgress,
              book,
              hrefs,
              sectionIndexByPath,
              sectionCfis
            );
            if (serverSection >= 0) {
              initialSection = serverSection;
              initialScrollTop = 0;
            }
          }
        }

        initialSection = Math.min(Math.max(0, initialSection), Math.max(0, hrefs.length - 1));
        initialScrollTop = Math.max(0, Number(initialScrollTop) || 0);
        sectionCfisRef.current = sectionCfis;

        if (cancelled) return;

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

        const sectionsJSON = JSON.stringify(sectionHTMLs);

        // Build href → section index map for link navigation
        const hrefToIndex = new Map<string, number>();
        hrefs.forEach((href, idx) => {
          hrefToIndex.set(href, idx);
          // Also map by filename only (e.g. "notes.xhtml")
          const fileName = href.split('/').pop() || href;
          if (!hrefToIndex.has(fileName)) hrefToIndex.set(fileName, idx);
          // Also map by filename without fragment (e.g. "notes.xhtml#note1")
          const baseName = fileName.split('#')[0];
          if (baseName && !hrefToIndex.has(baseName)) hrefToIndex.set(baseName, idx);
        });
        const hrefMapJSON = JSON.stringify(Object.fromEntries(hrefToIndex));

        const html = `<!DOCTYPE html>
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
var sections = ${sectionsJSON};
var hrefMap = ${hrefMapJSON};
var itemId = ${JSON.stringify(itemId)};
var initialSection = ${JSON.stringify(initialSection)};
var initialScrollTop = ${JSON.stringify(initialScrollTop)};
var current = 0;
var progressInitialized = false;
var scrollReportTimer = null;
var viewer = document.getElementById('viewer');
var pageInfo = document.getElementById('pageInfo');

function showSection(idx, fragment) {
  if (idx < 0 || idx >= sections.length) return;
  current = idx;
  viewer.innerHTML = '<div class="section">' + sections[idx] + '</div>';
  viewer.scrollTop = 0;
  pageInfo.textContent = (idx + 1) + ' / ' + sections.length;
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

function reportProgress() {
  if (!progressInitialized) return;
  var scrollable = viewer.scrollHeight - viewer.clientHeight;
  var within = scrollable > 0 ? viewer.scrollTop / scrollable : 0;
  if (!isFinite(within)) within = 0;
  within = Math.max(0, Math.min(1, within));
  var progress = sections.length ? (current + within) / sections.length : 0;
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
  if (!data || data.type !== 'bookify-epub-show-section') return;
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

        setReaderHtml(html);
        setLoading(false);
      } catch (err) {
        console.error('EpubReader error:', err);
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load book');
      }
    }

    loadBook();

    return () => {
      cancelled = true;
      if (bookRef.current) bookRef.current.destroy();
    };
  }, [client, itemId]);

  const handleTocSelect = (index: number, fragment: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'bookify-epub-show-section', index, fragment },
      '*'
    );
    setTocOpen(false);
  };

  const renderTocEntries = (entries: EpubTocEntry[], depth = 0): ReactNode => (
    <>
      {entries.map((entry, index) => (
        <div
          key={`${depth}-${index}-${entry.label}`}
          style={{ paddingLeft: depth * 12 }}
        >
          {entry.index >= 0 ? (
            <button
              type="button"
              onClick={() => handleTocSelect(entry.index, entry.fragment)}
              style={{
                display: 'block',
                width: '100%',
                padding: '6px 12px',
                border: 'none',
                background: 'transparent',
                color: theme.colors.textSecondary,
                fontFamily: theme.fonts.family,
                fontSize: theme.fonts.sizeSm,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {entry.label}
            </button>
          ) : (
            <div
              style={{
                padding: '6px 12px',
                color: theme.colors.textMuted,
                fontFamily: theme.fonts.family,
                fontSize: theme.fonts.sizeSm,
                fontWeight: 600,
              }}
            >
              {entry.label}
            </div>
          )}
          {entry.subitems.length > 0 && renderTocEntries(entry.subitems, depth + 1)}
        </div>
      ))}
    </>
  );

  if (error) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 16, color: theme.colors.textMuted,
      }}>
        <p>{error}</p>
        {onClose && (
          <button onClick={onClose} style={{
            background: 'none', border: `1px solid ${theme.colors.border}`,
            color: theme.colors.textSecondary, padding: '8px 16px', borderRadius: theme.radius.md,
            cursor: 'pointer',
          }}>Close</button>
        )}
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '100%', background: '#f5f0e8', position: 'relative' }}>
      {loading && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: '#f5f0e8', zIndex: 5, gap: 12, color: '#666',
        }}>
          <div style={{
            width: 32, height: 32, border: '3px solid #ccc',
            borderTopColor: '#666', borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }} />
          Loading book...
        </div>
      )}
      {readerHtml && (
        <iframe
          ref={iframeRef}
          srcDoc={readerHtml}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          sandbox="allow-scripts"
          title="E-book Reader"
        />
      )}
      {readerHtml && tocEntries.length > 0 && (
        <button
          type="button"
          aria-label={t('book.toc')}
          title={t('book.toc')}
          onClick={() => setTocOpen((open) => !open)}
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            zIndex: 10,
            width: 36,
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: `1px solid ${theme.colors.border}`,
            borderRadius: theme.radius.sm,
            backgroundColor: theme.colors.bgSurface,
            color: theme.colors.textSecondary,
            cursor: 'pointer',
            fontSize: 16,
          }}
        >
          ☰
        </button>
      )}
      {readerHtml && tocOpen && (
        <div
          role="dialog"
          aria-label={t('book.toc')}
          style={{
            position: 'absolute',
            top: 48,
            left: 8,
            zIndex: 11,
            width: 300,
            maxHeight: 'calc(100% - 64px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            border: `1px solid ${theme.colors.border}`,
            borderRadius: theme.radius.md,
            backgroundColor: theme.colors.bgSurface,
            color: theme.colors.textSecondary,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderBottom: `1px solid ${theme.colors.border}`,
              fontFamily: theme.fonts.family,
              fontSize: theme.fonts.sizeSm,
              fontWeight: 600,
            }}
          >
            <span>{t('book.toc')}</span>
            <button
              type="button"
              aria-label={t('common.close')}
              title={t('common.close')}
              onClick={() => setTocOpen(false)}
              style={{
                border: 'none',
                background: 'transparent',
                color: theme.colors.textSecondary,
                cursor: 'pointer',
                fontSize: 16,
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ overflowY: 'auto', padding: '8px 0' }}>
            {renderTocEntries(tocEntries)}
          </div>
        </div>
      )}
    </div>
  );
}
