import { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import ePub from 'epubjs';
import type { MediaProgress } from '../../types/abs';
import type {
  EpubBook,
  EpubFactory,
  EpubSection,
  EpubTocEntry,
  EpubZip,
} from './epub/epubTypes';
import { normalizeEpubPath, splitFragment } from './epub/epubPaths';
import { mapTocEntries, resolveServerProgressSection } from './epub/epubToc';
import {
  collectImageReferences,
  contentToHtml,
  imageMimeType,
  rewriteSectionResources,
} from './epub/epubResources';
import { loadReadingProgress, saveReadingProgress } from './epub/epubProgress';
import { buildReaderDocument } from './epub/epubDocument';
import { EpubTocTree } from './epub/EpubTocTree';

interface EpubReaderProps {
  itemId: string;
  onClose?: () => void;
}

export function EpubReader({ itemId, onClose }: EpubReaderProps) {
  const { client } = useAuth();
  const { t } = useTranslation();
  const theme = useTheme();
  const bookRef = useRef<EpubBook | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hrefsRef = useRef<string[]>([]);
  const spineSectionsRef = useRef<EpubSection[]>([]);
  const sectionIndexByPathRef = useRef<Map<string, number>>(new Map());
  const sectionHrefByPathRef = useRef<Map<string, string>>(new Map());
  const imageFileByPathRef = useRef<Map<string, string>>(new Map());
  const imagePathsRef = useRef<Set<string>>(new Set());
  const imageCacheRef = useRef<Map<string, string>>(new Map());
  const zipRef = useRef<EpubZip | null>(null);
  const sectionHtmlCacheRef = useRef<Map<number, string>>(new Map());
  const sectionPendingRef = useRef<Map<number, Promise<string>>>(new Map());
  const sectionCfisRef = useRef<Map<number, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readerHtml, setReaderHtml] = useState<string | null>(null);
  const [tocEntries, setTocEntries] = useState<EpubTocEntry[]>([]);
  const [tocOpen, setTocOpen] = useState(false);

  const loadImageData = useCallback(async (normalizedPath: string): Promise<string> => {
    const cached = imageCacheRef.current.get(normalizedPath);
    if (cached) return cached;

    const originalPath = imageFileByPathRef.current.get(normalizedPath);
    const zip = zipRef.current;
    if (!originalPath || !zip) return '';

    try {
      const file = zip.file(originalPath);
      if (!file) return '';
      const base64 = await file.async('base64');
      const dataUrl = `data:${imageMimeType(originalPath)};base64,${base64}`;
      imageCacheRef.current.set(normalizedPath, dataUrl);
      return dataUrl;
    } catch (error) {
      console.warn('Failed to load image:', originalPath, error);
      return '';
    }
  }, []);

  const loadSectionHtml = useCallback(async (index: number): Promise<string> => {
    const cached = sectionHtmlCacheRef.current.get(index);
    if (cached !== undefined) return cached;

    const pending = sectionPendingRef.current.get(index);
    if (pending) return pending;

    const book = bookRef.current;
    const section = spineSectionsRef.current[index];
    const href = hrefsRef.current[index];
    if (!book || !section || !href) return '';

    const loadPromise = (async () => {
      try {
        const content = await section.load(book.load.bind(book));

        let cfi = '';
        try {
          if (typeof section.cfiFromElement === 'function' && section.document?.body) {
            cfi = section.cfiFromElement(section.document.body);
          } else if (typeof section.cfiBase === 'string') {
            cfi = section.cfiBase;
          }
        } catch {
          cfi = '';
        }
        if (cfi) sectionCfisRef.current.set(index, cfi);

        let htmlStr = contentToHtml(content);
        htmlStr = htmlStr.replace(/<base[^>]*>/gi, '');

        const imageReferences = collectImageReferences(
          htmlStr,
          section.url || href,
          imagePathsRef.current
        );
        await Promise.all(imageReferences.map(loadImageData));

        htmlStr = rewriteSectionResources(
          htmlStr,
          href,
          section.url,
          imageCacheRef.current,
          sectionHrefByPathRef.current
        );

        sectionHtmlCacheRef.current.set(index, htmlStr);
        return htmlStr;
      } catch (err) {
        console.error('Error rendering section:', href, err);
        sectionHtmlCacheRef.current.set(index, '');
        return '';
      }
    })();

    sectionPendingRef.current.set(index, loadPromise);
    try {
      return await loadPromise;
    } finally {
      sectionPendingRef.current.delete(index);
    }
  }, [loadImageData]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.itemId !== itemId) {
        return;
      }

      if (data.type === 'bookify-epub-request-section') {
        const requestedSection = Number(data.section);
        if (!Number.isInteger(requestedSection) || requestedSection < 0) return;

        void loadSectionHtml(requestedSection).then((html) => {
          iframeRef.current?.contentWindow?.postMessage(
            {
              type: 'bookify-epub-section',
              itemId,
              section: requestedSection,
              html,
            },
            '*'
          );
        });
        return;
      }

      if (data.type !== 'bookify-epub-progress') {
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

      const cfi = sectionCfisRef.current.get(section) ?? '';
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
  }, [client, itemId, loadSectionHtml]);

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
    sectionCfisRef.current = new Map();
    sectionHtmlCacheRef.current = new Map();
    sectionPendingRef.current = new Map();
    imageCacheRef.current = new Map();
    imageFileByPathRef.current = new Map();
    imagePathsRef.current = new Set();
    hrefsRef.current = [];
    spineSectionsRef.current = [];
    sectionIndexByPathRef.current = new Map();
    sectionHrefByPathRef.current = new Map();
    zipRef.current = null;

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

        const book = (ePub as unknown as EpubFactory)();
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
        book.spine.each((section) => hrefs.push(section.href));
        const spineSections = hrefs.map((href) => book.spine.get(href) as EpubSection);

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

        const sectionHrefByPath = new Map<string, string>();
        hrefs.forEach((href, index) => {
          sectionHrefByPath.set(normalizeEpubPath(splitFragment(href).path), href);
          const sectionUrl = spineSections[index]?.url;
          if (sectionUrl) {
            sectionHrefByPath.set(normalizeEpubPath(splitFragment(sectionUrl).path), href);
          }
        });

        const imageFileByPath = new Map<string, string>();
        const zip = book.archive?.zip ?? null;
        if (zip?.files) {
          for (const filePath of Object.keys(zip.files)) {
            if (/\.(png|jpg|jpeg|gif|svg|webp|bmp)$/i.test(filePath)) {
              imageFileByPath.set(normalizeEpubPath(filePath), filePath);
            }
          }
        }

        hrefsRef.current = hrefs;
        spineSectionsRef.current = spineSections;
        sectionIndexByPathRef.current = sectionIndexByPath;
        sectionHrefByPathRef.current = sectionHrefByPath;
        imageFileByPathRef.current = imageFileByPath;
        imagePathsRef.current = new Set(imageFileByPath.keys());
        zipRef.current = zip;
        imageCacheRef.current = new Map();
        sectionHtmlCacheRef.current = new Map();
        sectionPendingRef.current = new Map();
        sectionCfisRef.current = new Map();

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
              sectionCfisRef.current
            );
            if (serverSection >= 0) {
              initialSection = serverSection;
              initialScrollTop = 0;
            }
          }
        }

        initialSection = Math.min(Math.max(0, initialSection), Math.max(0, hrefs.length - 1));
        initialScrollTop = Math.max(0, Number(initialScrollTop) || 0);

        const initialSectionHtml = await loadSectionHtml(initialSection);
        if (cancelled) return;

        const html = buildReaderDocument({
          hrefs,
          initialSectionHtml,
          itemId,
          initialSection,
          initialScrollTop,
        });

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
      bookRef.current?.destroy?.();
      bookRef.current = null;
      sectionHtmlCacheRef.current = new Map();
      sectionPendingRef.current = new Map();
    };
  }, [client, itemId, loadSectionHtml]);

  const handleTocSelect = (index: number, fragment: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'bookify-epub-show-section', index, fragment },
      '*'
    );
    setTocOpen(false);
  };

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
            <EpubTocTree entries={tocEntries} onSelect={handleTocSelect} />
          </div>
        </div>
      )}
    </div>
  );
}
