import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTranslation } from 'react-i18next';
import { getCurrentLyricIndex, saveLyrics } from '../../services/lyricsLoader';
import { parseLrc } from '../../utils/lrcParser';
import { parseTxt } from '../../utils/txtParser';
import { LyricsDropZone } from './LyricsDropZone';
import { useSettings } from '../../context/SettingsContext';

export function LyricsPanel() {
  const theme = useTheme();
  const { lyrics, currentTime, seek, setCustomLyrics, currentBook } = usePlayer();
  const { settings } = useSettings();
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const isGrimoire = theme.fonts.family.includes('Crimson Text');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dragCounter = useRef(0);

  const lines = lyrics?.lines ?? [];
  const currentIndex = getCurrentLyricIndex(lines, currentTime);

  useEffect(() => {
    if (activeRef.current && listRef.current) {
      const container = listRef.current;
      const active = activeRef.current;
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      if (activeRect.top < containerRect.top || activeRect.bottom > containerRect.bottom) {
        active.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentIndex]);

  // Listen for custom file-drop event dispatched by GlobalDragDropGuard
  useEffect(() => {
    const handleFileDrop = (e: Event) => {
      const customEvent = e as CustomEvent<{ dataTransfer: DataTransfer }>;
      const dataTransfer = customEvent.detail?.dataTransfer;

      if (!dataTransfer) return;

      const files = dataTransfer.files;
      if (!files || files.length === 0) return;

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

          if (currentBook && settings.bookLyricsPath) {
            saveLyrics(settings.bookLyricsPath, `${currentBook.id}.json`, parsed);
          }
        } catch (err) {
          console.error('[LyricsPanel] parse error:', err);
          setError(t('lyrics.dropError'));
        }
      })();
    };

    window.addEventListener('file-drop', handleFileDrop);
    return () => window.removeEventListener('file-drop', handleFileDrop);
  }, [setCustomLyrics, t, currentBook, settings.bookLyricsPath]);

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
      if (currentBook && settings.bookLyricsPath) {
        const filename = `${currentBook.id}.json`;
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

  if (!lyrics) {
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
        const isActive = i === currentIndex;
        const isPast = i < currentIndex;

        return (
          <div
            key={i}
            ref={isActive ? activeRef : undefined}
            onClick={() => seek(line.start)}
            style={{
              padding: '8px 16px',
              cursor: 'pointer',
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
