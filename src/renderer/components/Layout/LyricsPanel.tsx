import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  Fragment,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTranslation } from 'react-i18next';
import {
  getCurrentLyricIndex,
  isBookLyricsData,
  loadBookLyrics,
  saveLyrics,
  type BookLyricsChapter,
  type BookLyricsWord,
  type LyricsContent,
} from '../../services/lyricsLoader';
import type { LyricsSyncerUpdate, LyricsSyncerJobStatus } from '../../../shared/lyricsSyncer';
import type { LibraryItem } from '../../types/abs';
import { parseLrc } from '../../utils/lrcParser';
import { parseTxt } from '../../utils/txtParser';
import { LyricsDropZone } from './LyricsDropZone';
import { useSettings } from '../../context/SettingsContext';

interface ActiveWordEntry {
  chapterIndex: number;
  wordIndex: number;
  word: BookLyricsWord;
}

type LyricsChapterMode = 'past' | 'active' | 'future';

interface WordLyricsChapterProps {
  chapter: BookLyricsChapter;
  mode: LyricsChapterMode;
  activeWordIndex: number | null;
  onSeek: (time: number) => void;
  setActiveNode: (element: HTMLElement | null) => void;
}

function getTextOffsetAtPoint(clientX: number, clientY: number): number | null {
  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };

  if (typeof doc.caretRangeFromPoint === 'function') {
    const range = doc.caretRangeFromPoint(clientX, clientY);
    if (range && range.startContainer.nodeType === Node.TEXT_NODE) {
      return range.startOffset;
    }
  }

  if (typeof doc.caretPositionFromPoint === 'function') {
    const position = doc.caretPositionFromPoint(clientX, clientY);
    if (position && position.offsetNode.nodeType === Node.TEXT_NODE) {
      return position.offset;
    }
  }

  return null;
}

function getWordIndexAtTextOffset(words: BookLyricsWord[], offset: number): number {
  let cursor = 0;
  for (let index = 0; index < words.length; index += 1) {
    const wordEnd = cursor + words[index].w.length;
    if (offset <= wordEnd) return index;
    cursor = wordEnd + 1;
  }
  return words.length - 1;
}

/**
 * Rendering every word as an interactive DOM node for a full-length audiobook
 * creates hundreds of thousands of elements. Only the chapter containing the
 * current word needs per-word nodes; all other chapters can stay as plain text
 * and still support click-to-seek through the caret position.
 */
const WordLyricsChapter = memo(function WordLyricsChapter({
  chapter,
  mode,
  activeWordIndex,
  onSeek,
  setActiveNode,
}: WordLyricsChapterProps) {
  const theme = useTheme();

  if (mode !== 'active') {
    const text = chapter.words.map((word) => word.w).join(' ');
    const handleClick = (event: MouseEvent<HTMLDivElement>) => {
      const offset = getTextOffsetAtPoint(event.clientX, event.clientY);
      if (offset === null) return;
      const wordIndex = getWordIndexAtTextOffset(chapter.words, offset);
      const word = chapter.words[wordIndex];
      if (word) onSeek(word.s);
    };

    const style: CSSProperties = {
      marginBottom: 10,
      color: mode === 'past' ? theme.colors.textMuted : theme.colors.textSecondary,
      cursor: 'pointer',
    };

    return (
      <div style={style} onClick={handleClick}>
        {text}
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 10 }}>
      {chapter.words.map((word, wordIndex) => {
        const isActive = activeWordIndex === wordIndex;
        const isPast = activeWordIndex !== null && wordIndex < activeWordIndex;

        const activate = () => onSeek(word.s);
        const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            activate();
          }
        };

        return (
          <Fragment key={`${chapter.chapterId}-${wordIndex}`}>
            <span
              ref={isActive ? setActiveNode : undefined}
              role="button"
              tabIndex={0}
              aria-current={isActive ? 'true' : undefined}
              onClick={activate}
              onKeyDown={handleKeyDown}
              style={{
                cursor: 'pointer',
                color: isActive
                  ? theme.colors.accent
                  : isPast
                    ? theme.colors.textMuted
                    : theme.colors.textSecondary,
                fontWeight: isActive ? 600 : 400,
                transition: 'color 0.2s',
              }}
            >
              {word.w}
            </span>
            {' '}
          </Fragment>
        );
      })}
    </div>
  );
});

const TERMINAL_STATUSES: LyricsSyncerJobStatus[] = ['done', 'failed', 'cancelled'];

function hasEpubEbook(book: LibraryItem | null | undefined): boolean {
  const file = book?.media?.ebookFile;
  if (!file) return false;

  const format = file.format ?? file.ebookFormat ?? file.metadata?.ext;
  const extension = file.extension ?? file.metadata?.ext ?? file.metadata?.filename;
  const normalizedFormat = format?.replace(/^\./, '').toLowerCase();
  const normalizedExtension = extension?.toLowerCase();

  return (
    normalizedFormat === 'epub' ||
    normalizedExtension === 'epub' ||
    normalizedExtension === '.epub' ||
    normalizedExtension?.endsWith('.epub') === true
  );
}

export function LyricsPanel() {
  const theme = useTheme();
  const {
    lyrics,
    currentTime,
    seek,
    setCustomLyrics,
    currentBook,
    viewedBook,
    isPlaying,
    loadLyrics: reloadPlayerLyrics,
  } = usePlayer();
  const [viewedLyrics, setViewedLyrics] = useState<LyricsContent | null>(null);
  const { settings } = useSettings();
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLElement | null>(null);
  const setActiveRef = useCallback((element: HTMLElement | null) => {
    activeRef.current = element;
  }, []);
  const isGrimoire = theme.fonts.family.includes('Crimson Text');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dragCounter = useRef(0);

  const [syncerJob, setSyncerJob] = useState<LyricsSyncerUpdate | null>(null);
  const [syncerError, setSyncerError] = useState<string | null>(null);
  const autoStartedRef = useRef<Set<string>>(new Set());

  // Priority: playing → currentBook lyrics; paused → viewedBook lyrics
  const showViewedLyrics = !isPlaying && viewedBook !== null;
  const activeLyrics = showViewedLyrics ? viewedLyrics : lyrics;
  const activeBook = showViewedLyrics ? viewedBook : (currentBook ?? viewedBook);
  const activeBookId = activeBook?.id;

  const syncedData = activeLyrics && isBookLyricsData(activeLyrics) ? activeLyrics : null;
  const lineData = activeLyrics && !isBookLyricsData(activeLyrics) ? activeLyrics : null;
  const lines = lineData?.lines ?? [];
  const currentIndex = isPlaying && lines.length > 0 ? getCurrentLyricIndex(lines, currentTime) : -1;

  const wordEntries = useMemo<ActiveWordEntry[]>(() => {
    if (!syncedData) return [];
    const entries: ActiveWordEntry[] = [];
    syncedData.chapters.forEach((chapter, chapterIndex) => {
      chapter.words.forEach((word, wordIndex) => {
        entries.push({ chapterIndex, wordIndex, word });
      });
    });
    return entries;
  }, [syncedData]);

  const activeWordPosition = useMemo<ActiveWordEntry | null>(() => {
    if (!isPlaying || wordEntries.length === 0) return null;

    let low = 0;
    let high = wordEntries.length - 1;
    let found = -1;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (wordEntries[mid].word.s <= currentTime) {
        found = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return found >= 0 ? wordEntries[found] : null;
  }, [isPlaying, wordEntries, currentTime]);

  const activeWordKey = activeWordPosition
    ? `${activeWordPosition.chapterIndex}:${activeWordPosition.wordIndex}`
    : '';
  const activeKey = syncedData ? activeWordKey : String(currentIndex);

  // Clear a previous parse error when the user moves to another book.
  useEffect(() => {
    setError(null);
  }, [currentBook?.id, viewedBook?.id]);

  // Load lyrics for viewedBook (used when paused).
  useEffect(() => {
    if (!viewedBook) {
      setViewedLyrics(null);
      return;
    }
    if (!settings.bookLyricsPath) {
      setViewedLyrics(null);
      return;
    }

    let cancelled = false;
    loadBookLyrics(settings.bookLyricsPath, viewedBook.id).then((data) => {
      if (!cancelled) {
        setViewedLyrics(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [viewedBook?.id, settings.bookLyricsPath]);

  // Restore an already running syncer job when the panel is opened.
  useEffect(() => {
    setSyncerJob(null);
    setSyncerError(null);
    if (!activeBookId) return;

    const api = window.api?.lyricsSyncer;
    if (!api?.getStatus) return;

    let cancelled = false;
    api.getStatus(activeBookId)
      .then((job) => {
        if (!cancelled && job) {
          setSyncerJob(job);
        }
      })
      .catch(() => {
        // A missing/unreachable syncer is reflected by the generation button.
      });

    return () => {
      cancelled = true;
    };
  }, [activeBookId]);

  const reloadActiveLyrics = useCallback(async () => {
    if (!activeBook || !settings.bookLyricsPath) return;

    if (showViewedLyrics) {
      const data = await loadBookLyrics(settings.bookLyricsPath, activeBook.id);
      setViewedLyrics(data);
      return;
    }

    if (reloadPlayerLyrics) {
      await reloadPlayerLyrics(activeBook.id, { force: true });
    }
  }, [activeBook, settings.bookLyricsPath, showViewedLyrics, reloadPlayerLyrics]);

  useEffect(() => {
    const api = window.api?.lyricsSyncer;
    if (!api?.onUpdate || !activeBook) return;

    return api.onUpdate((update) => {
      if (update.libraryItemId !== activeBook.id) return;
      setSyncerJob(update);
      if (update.status === 'done') {
        void reloadActiveLyrics();
      }
    });
  }, [activeBook, reloadActiveLyrics]);

  const handleGenerateLyrics = useCallback(async () => {
    if (!activeBook) return;
    setSyncerError(null);

    try {
      const response = await window.api.lyricsSyncer.start(activeBook.id);
      const update: LyricsSyncerUpdate = {
        jobId: response.jobId,
        libraryItemId: response.libraryItemId,
        status: response.status,
        progress: null,
        error: null,
      };
      setSyncerJob(update);
      if (response.status === 'done') {
        void reloadActiveLyrics();
      }
    } catch {
      setSyncerError(t('lyrics.syncerError'));
    }
  }, [activeBook, reloadActiveLyrics, t]);

  const handleCancelGeneration = useCallback(async () => {
    if (!activeBook) return;
    try {
      await window.api.lyricsSyncer.cancel(activeBook.id);
    } catch {
      // The main process keeps the previous job state on cancellation failure.
    }
  }, [activeBook]);

  // Optionally start generation when the panel is opened for a book that has
  // no local lyrics yet. The on-disk check also covers manually imported lyrics.
  useEffect(() => {
    if (!settings.lyricsSyncerAutoGenerate) return;
    if (!settings.lyricsSyncerUrl?.trim() || !settings.bookLyricsPath) return;
    if (!activeBook || !hasEpubEbook(activeBook)) return;

    const bookId = activeBook.id;
    if (autoStartedRef.current.has(bookId)) return;

    let cancelled = false;
    loadBookLyrics(settings.bookLyricsPath, bookId)
      .then((data) => {
        if (cancelled || data || autoStartedRef.current.has(bookId)) return;
        autoStartedRef.current.add(bookId);
        void handleGenerateLyrics();
      })
      .catch(() => {
        // Leave manual generation available if the local check fails.
      });

    return () => {
      cancelled = true;
    };
  }, [
    settings.lyricsSyncerAutoGenerate,
    settings.lyricsSyncerUrl,
    settings.bookLyricsPath,
    activeBook,
    handleGenerateLyrics,
  ]);

  const shouldCenterRef = useRef(false);

  useEffect(() => {
    if (activeRef.current && listRef.current) {
      const container = listRef.current;
      const active = activeRef.current;
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const containerCenter = containerRect.top + containerRect.height / 2;

      // Once the active line/word passes the center point, lock to center mode
      if (!shouldCenterRef.current && activeRect.top <= containerCenter) {
        shouldCenterRef.current = true;
      }

      // If the element is out of view OR we're in center mode, scroll to center
      if (shouldCenterRef.current || activeRect.top < containerRect.top || activeRect.bottom > containerRect.bottom) {
        active.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeKey]);

  // Reset center mode when lyrics change (new book / new file)
  useEffect(() => {
    shouldCenterRef.current = false;
  }, [activeLyrics]);

  // Listen for custom file-drop event dispatched by GlobalDragDropGuard
  useEffect(() => {
    const handleFileDrop = (e: Event) => {
      const customEvent = e as CustomEvent<{ dataTransfer: DataTransfer }>;
      const dataTransfer = customEvent.detail?.dataTransfer;

      if (!dataTransfer) return;

      const files = dataTransfer.files;
      if (!files || files.length === 0) return;

      setError(null);

      const file = files[0];
      const ext = file.name.split('.').pop()?.toLowerCase();

      if (!ext || !['lrc', 'json', 'txt'].includes(ext)) {
        setError(t('lyrics.unsupportedFormat'));
        return;
      }

      (async () => {
        try {
          const text = await file.text();
          let parsed = null;

          if (ext === 'lrc') {
            parsed = parseLrc(text);
          } else if (ext === 'json') {
            const json = JSON.parse(text);
            if (json.lines && Array.isArray(json.lines)) {
              parsed = {
                title: json.title || '',
                language: json.language || 'und',
                lines: json.lines,
              };
            }
          } else if (ext === 'txt') {
            parsed = parseTxt(text);
          }

          if (!parsed) {
            setError(t('lyrics.dropEmpty'));
            return;
          }

          setCustomLyrics(parsed);

          if (activeBook && settings.bookLyricsPath) {
            saveLyrics(settings.bookLyricsPath, `${activeBook.id}.json`, parsed);
          }
        } catch (err) {
          console.error('[LyricsPanel] parse error:', err);
          setError(t('lyrics.dropError'));
        }
      })();
    };

    window.addEventListener('file-drop', handleFileDrop);
    return () => window.removeEventListener('file-drop', handleFileDrop);
  }, [setCustomLyrics, t, activeBook, settings.bookLyricsPath]);

  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);
    setError(null);

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (!ext || !['lrc', 'json', 'txt'].includes(ext)) {
      setError(t('lyrics.unsupportedFormat'));
      return;
    }

    try {
      const text = await file.text();
      let parsed = null;

      if (ext === 'lrc') {
        parsed = parseLrc(text);
      } else if (ext === 'json') {
        const json = JSON.parse(text);
        if (json.lines && Array.isArray(json.lines)) {
          parsed = {
            title: json.title || '',
            language: json.language || 'und',
            lines: json.lines,
          };
        }
      } else if (ext === 'txt') {
        parsed = parseTxt(text);
      }

      if (!parsed) {
        setError(t('lyrics.dropEmpty'));
        return;
      }

      setCustomLyrics(parsed);

      // Save to disk only if a book is currently active (has correct bookId)
      if (activeBook && settings.bookLyricsPath) {
        const filename = `${activeBook.id}.json`;
        saveLyrics(settings.bookLyricsPath, filename, parsed);
      }
    } catch (err) {
      console.error('[LyricsPanel] parse error:', err);
      setError(t('lyrics.dropError'));
    }
  };

  const jobActive = syncerJob ? !TERMINAL_STATUSES.includes(syncerJob.status) : false;
  const syncerConfigured = !!settings.lyricsSyncerUrl?.trim();
  const canGenerate =
    !!activeBook &&
    syncerConfigured &&
    hasEpubEbook(activeBook) &&
    !!settings.bookLyricsPath;
  const generateDisabled = !canGenerate || jobActive;

  const renderSyncerControls = () => {
    if (!activeBook) return null;

    return (
      <div style={{
        padding: '8px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => { void handleGenerateLyrics(); }}
            disabled={generateDisabled}
            style={{
              backgroundColor: generateDisabled ? theme.colors.bgHover : theme.colors.accent,
              color: generateDisabled ? theme.colors.textMuted : theme.colors.accentText,
              border: 'none',
              borderRadius: theme.radius.md,
              padding: '8px 14px',
              fontSize: theme.fonts.sizeSm,
              fontWeight: 600,
              cursor: generateDisabled ? 'not-allowed' : 'pointer',
            }}
          >
            {t('lyrics.generate')}
          </button>
          {jobActive && (
            <button
              type="button"
              onClick={() => { void handleCancelGeneration(); }}
              style={{
                backgroundColor: 'transparent',
                color: theme.colors.textMuted,
                border: `1px solid ${theme.colors.border}`,
                borderRadius: theme.radius.md,
                padding: '8px 14px',
                fontSize: theme.fonts.sizeSm,
                cursor: 'pointer',
              }}
            >
              {t('lyrics.cancel')}
            </button>
          )}
        </div>
        {syncerJob && (
          <div role="status" style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeSm }}>
            {t(`lyrics.syncerStatus.${syncerJob.status}`)}
            {typeof syncerJob.progress === 'number' && ` ${Math.round(syncerJob.progress * 100)}%`}
          </div>
        )}
        {syncerError && (
          <div role="alert" style={{ color: theme.colors.danger, fontSize: theme.fonts.sizeSm }}>
            {syncerError}
          </div>
        )}
      </div>
    );
  };

  const renderEmptyState = () => (
    <div
      style={{
        padding: 20,
        color: theme.colors.textMuted,
        textAlign: 'center',
        fontSize: theme.fonts.sizeSm,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 8,
      }}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {renderSyncerControls()}
      {t('sidebar.noLyrics')}
      <LyricsDropZone isDragging={isDragging} />
    </div>
  );

  if (error) {
    return (
      <div style={{
        padding: 20,
        color: theme.colors.danger,
        textAlign: 'center',
        fontSize: theme.fonts.sizeSm,
        position: 'relative',
      }}>
        {error}
      </div>
    );
  }

  if (!activeLyrics) {
    return renderEmptyState();
  }

  if (syncedData) {
    const activeWord = activeWordPosition;
    const focusChapterIndex = activeWord?.chapterIndex ?? 0;

    return (
      <div
        ref={listRef}
        style={{
          overflowY: 'auto',
          flex: 1,
          padding: '16px 0',
          fontFamily: isGrimoire ? theme.fonts.family : undefined,
          position: 'relative',
        }}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {renderSyncerControls()}
        <div style={{
          padding: '8px 16px',
          textAlign: 'center',
          fontSize: theme.fonts.sizeLg,
          lineHeight: 1.9,
        }}>
          {syncedData.chapters.map((chapter, chapterIndex) => {
            const mode: LyricsChapterMode =
              chapterIndex === focusChapterIndex
                ? 'active'
                : activeWord && chapterIndex < activeWord.chapterIndex
                  ? 'past'
                  : 'future';

            return (
              <WordLyricsChapter
                key={`${chapter.chapterId}-${chapterIndex}`}
                chapter={chapter}
                mode={mode}
                activeWordIndex={
                  chapterIndex === focusChapterIndex && activeWord
                    ? activeWord.wordIndex
                    : null
                }
                onSeek={seek}
                setActiveNode={setActiveRef}
              />
            );
          })}
        </div>
        <LyricsDropZone isDragging={isDragging} />
      </div>
    );
  }

  if (!lineData || lineData.lines.length === 0) {
    return renderEmptyState();
  }

  return (
    <div
      ref={listRef}
      style={{ overflowY: 'auto', flex: 1, padding: '16px 0', fontFamily: isGrimoire ? theme.fonts.family : undefined, position: 'relative' }}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {renderSyncerControls()}
      {lineData.lines.map((line, i) => {
        const isActive = isPlaying && i === currentIndex;
        const isPast = isPlaying && i < currentIndex;

        return (
          <div
            key={i}
            ref={isActive ? setActiveRef : undefined}
            onClick={() => { if (isPlaying) seek(line.start); }}
            style={{
              padding: '8px 16px',
              cursor: isPlaying ? 'pointer' : 'default',
              fontSize: isActive ? theme.fonts.sizeLg : theme.fonts.sizeMd,
              color: isActive
                ? theme.colors.accent
                : isPast
                  ? theme.colors.textMuted
                  : theme.colors.textSecondary,
              fontWeight: isActive ? 600 : 400,
              lineHeight: 1.6,
              transition: 'color 0.2s, font-size 0.2s',
              textAlign: 'center' as const,
            }}
          >
            {line.text}
          </div>
        );
      })}
      <LyricsDropZone isDragging={isDragging} />
    </div>
  );
}
