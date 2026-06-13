import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import ePub from 'epubjs';

interface EpubReaderProps {
  itemId: string;
  onClose?: () => void;
}

export function EpubReader({ itemId, onClose }: EpubReaderProps) {
  const { client } = useAuth();
  const theme = useTheme();
  const bookRef = useRef<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readerHtml, setReaderHtml] = useState<string | null>(null);

  useEffect(() => {
    if (!client) {
      setError('Not authenticated');
      setLoading(false);
      return;
    }

    const c = client;
    let cancelled = false;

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

        const hrefs: string[] = [];
        book.spine.each((item: any) => hrefs.push(item.href));
        console.log('Total sections:', hrefs.length);

        // Debug: explore the book archive structure
        console.log('book.archive keys:', Object.keys(book.archive || {}));
        console.log('book.archive.resources:', book.archive?.resources?.length);
        console.log('book.archive.files:', Object.keys(book.archive?.files || {}).length);

        // Build a map of all image resources in the EPUB as data URLs
        const hrefToDataUrl = new Map<string, string>();
        try {
          // Get image files from the JSZip archive
          let imageFiles: string[] = [];
          const zip = book.archive?.zip;
          if (zip?.files) {
            imageFiles = Object.keys(zip.files)
              .filter(f => /\.(png|jpg|jpeg|gif|svg|webp|bmp)$/i.test(f));
            console.log('Zip files sample:', Object.keys(zip.files).slice(0, 10));
          }

          console.log('Found', imageFiles.length, 'image files in EPUB');
          if (imageFiles.length > 0) {
            console.log('Sample images:', imageFiles.slice(0, 5));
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
              hrefToDataUrl.set(filePath, dataUrl);
              const fileName = filePath.split('/').pop() || filePath;
              if (fileName !== filePath) hrefToDataUrl.set(fileName, dataUrl);
            } catch (e) {
              console.warn('Failed to load image:', filePath, e);
            }
          }
          console.log('Cached', hrefToDataUrl.size, 'image resources');
        } catch (e) {
          console.warn('Error building image cache:', e);
        }

        // Render all sections to HTML strings
        const sectionHTMLs: string[] = [];
        for (const href of hrefs) {
          try {
            const section = book.spine.get(href);
            const content = await section.load(book.load.bind(book));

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

            // Replace image src/href with data URLs
            htmlStr = htmlStr.replace(/(src|href|xlink:href)=["']([^"']+)["']/g, (match, attr, path) => {
              // Skip data: URLs and absolute URLs
              if (path.startsWith('data:') || path.startsWith('http')) return match;

              // Try to find the image in our cache
              const fileName = path.split('/').pop() || path;
              const dataUrl = hrefToDataUrl.get(path) || hrefToDataUrl.get(fileName);
              if (dataUrl) {
                return `${attr}="${dataUrl}"`;
              }
              return match;
            });

            sectionHTMLs.push(htmlStr);
            console.log('Rendered:', href, 'len:', htmlStr.length);
          } catch (err) {
            console.error('Error rendering section:', href, err);
            sectionHTMLs.push('');
          }
        }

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
var current = 0;
var viewer = document.getElementById('viewer');
var pageInfo = document.getElementById('pageInfo');

function showSection(idx) {
  if (idx < 0 || idx >= sections.length) return;
  current = idx;
  viewer.innerHTML = '<div class="section">' + sections[idx] + '</div>';
  viewer.scrollTop = 0;
  pageInfo.textContent = (idx + 1) + ' / ' + sections.length;
  // Re-attach link handlers after content change
  attachLinkHandlers();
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
        showSection(idx);
      }
      // If not found, let it do nothing (broken link)
    });
  });
}

document.getElementById('prevBtn').addEventListener('click', function() { showSection(current - 1); });
document.getElementById('nextBtn').addEventListener('click', function() { showSection(current + 1); });
document.addEventListener('keydown', function(e) {
  if (e.key === 'ArrowLeft') showSection(current - 1);
  if (e.key === 'ArrowRight') showSection(current + 1);
});

document.getElementById('loading').style.display = 'none';
document.getElementById('app').style.display = 'flex';
showSection(0);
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
          srcDoc={readerHtml}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          sandbox="allow-scripts"
          title="E-book Reader"
        />
      )}
    </div>
  );
}
