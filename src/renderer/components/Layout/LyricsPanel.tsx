import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTranslation } from 'react-i18next';
import { getCurrentLyricIndex, loadLyrics as loadLyricsFromDisk, saveLyrics, type LyricsData } from '../../services/lyricsLoader';
import { parseLrc } from '../../utils/lrcParser';
import { parseTxt } from '../../utils/txtParser';
import { LyricsDropZone } from './LyricsDropZone';
import { useSettings } from '../../context/SettingsContext';

export function LyricsPanel() {
  const theme = useTheme();
  const { lyrics, currentTime, seek, setCustomLyrics, currentBook, viewedBook, isPlaying } = usePlayer();
  const [viewedLyrics, setViewedLyrics] = useState<LyricsData | null>(null);
  const { settings } = useSettings();
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const isGrimoire = theme.fonts.family.includes('Crimson Text');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dragCounter = useRef(0);

  // Priority: playing → currentBook lyrics; paused → viewedBook lyrics
  const showViewedLyrics = !isPlaying && viewedBook !== null;
  const activeLyrics = showViewedLyrics ? viewedLyrics : lyrics;
  const activeBook = showViewedLyrics ? viewedBook : (currentBook ?? viewedBook);

  const lines = activeLyrics?.lines ?? [];
  const currentIndex = isPlaying ? getCurrentLyricIndex(lines, currentTime) : -1;

  // Clear a previous parse error when the user moves to another book.
  useEffect(() => {
    setError(null);
  }, [currentBook?.id, viewedBook?.id]);

  // Load lyrics for viewedBook (used when paused)
  useEffect(() => {
    if (!viewedBook) {
      setViewedLyrics(null);
      return;
    }
    if (!settings.bookLyricsPath) {
      setViewedLyrics(null);
      return;
    }
    const lyricsPath = `${settings.bookLyricsPath}/${viewedBook.id}.json`;
    loadLyricsFromDisk(lyricsPath).then((data) => {
      setViewedLyrics(data);
    });
  }, [viewedBook?.id, settings.bookLyricsPath]);

  const shouldCenterRef = useRef(false);

  useEffect(() => {
    if (activeRef.current && listRef.current) {
      const container = listRef.current;
      const active = activeRef.current;
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const containerCenter = containerRect.top + containerRect.height / 2;

      // Once the active line passes the center point, lock to center mode
      if (!shouldCenterRef.current && activeRect.top <= containerCenter) {
        shouldCenterRef.current = true;
      }

      // If the line is out of view OR we're in center mode, scroll to center
      if (shouldCenterRef.current || activeRect.top < containerRect.top || activeRect.bottom > containerRect.bottom) {
        active.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentIndex]);

  // Reset center mode when lyrics change (new book / new file)
  useEffect(() => {
    shouldCenterRef.current = false;
  }, [activeLyrics?.title]);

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
    return (
      <div
        style={{
          padding: 20,
          color: theme.colors.textMuted,
          textAlign: 'center',
          fontSize: theme.fonts.sizeSm,
          position: 'relative',
        }}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {t('sidebar.noLyrics')}
        <LyricsDropZone isDragging={isDragging} />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div
        style={{
          padding: 20,
          color: theme.colors.textMuted,
          textAlign: 'center',
          fontSize: theme.fonts.sizeSm,
          position: 'relative',
        }}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {t('sidebar.noLyrics')}
        <LyricsDropZone isDragging={isDragging} />
      </div>
    );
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
      {lines.map((line, i) => {
        const isActive = isPlaying && i === currentIndex;
        const isPast = isPlaying && i < currentIndex;

        return (
          <div
            key={i}
            ref={isActive ? activeRef : undefined}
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
