import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer, PLAYBACK_RATES } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { formatTime } from '../../utils/formatTime';
import { getBookAuthor, getBookTitle, resolveBookAuthor } from '../../utils/bookInfo';
import { PlayerTextLink } from '../../components/Player/PlayerTextLink';
import type { Author, LibraryItem } from '../../types/abs';

interface BookFooterProps {
  onOpenBook?: (book: LibraryItem) => void;
  onOpenAuthor?: (author: Author) => void;
}

export function BookFooter({ onOpenBook, onOpenAuthor }: BookFooterProps = {}) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const { refreshBookmarks, authors } = useLibrary();
  const theme = useTheme();
  const c = theme.colors;
  const {
    currentBook, isPlaying, currentTime, duration, currentChapter,
    playbackRate, volume, progressMode, togglePlay, seek,
    nextChapter, prevChapter, setPlaybackRate, setVolume,
    toggleProgressMode, bookmark,
  } = usePlayer();

  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const speedMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSpeedMenu) return;
    const handler = (e: MouseEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setShowSpeedMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSpeedMenu]);

  const getSliderValue = useCallback((): number => {
    if (progressMode === 'chapter' && currentChapter) {
      return Math.max(0, currentTime - currentChapter.start);
    }
    return currentTime;
  }, [progressMode, currentChapter, currentTime]);

  const getSliderMax = useCallback((): number => {
    if (progressMode === 'chapter' && currentChapter) {
      return Math.max(0, currentChapter.end - currentChapter.start);
    }
    return duration;
  }, [progressMode, currentChapter, duration]);

  const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    if (progressMode === 'chapter' && currentChapter) {
      seek(currentChapter.start + value);
    } else {
      seek(value);
    }
  }, [progressMode, currentChapter, seek]);

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value));
  }, [setVolume]);

  const volumePercent = Math.round(volume * 100);

  if (!currentBook) {
    return null;
  }

  const coverUrl = client?.getItemCoverUrl(currentBook.id, 160);
  const displayTitle = getBookTitle(currentBook);
  const displayAuthor = getBookAuthor(currentBook);
  const resolvedAuthor = resolveBookAuthor(currentBook, authors ?? []);
  const sliderValue = getSliderValue();
  const sliderMax = getSliderMax();
  const titleStyle: React.CSSProperties = {
    color: c.textPrimary,
    fontSize: theme.fonts.sizeMd,
    fontWeight: 600,
  };
  const authorStyle: React.CSSProperties = {
    color: c.textMuted,
    fontSize: theme.fonts.sizeSm,
  };

  return (
    <div style={{
      background: `linear-gradient(180deg, ${c.bgOverlay} 0%, ${c.bg} 100%)`,
      borderTop: `1px solid ${c.border}`,
      padding: '10px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      height: 72,
      flexShrink: 0,
      position: 'relative',
      fontFamily: theme.fonts.family,
    }}>
      {/* Ink line top border */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 1,
        background: `linear-gradient(90deg, transparent 0%, ${c.accent} 15%, ${c.accent} 85%, transparent 100%)`,
        opacity: 0.2,
      }} />

      {/* Cover thumbnail */}
      {coverUrl && (
        <div style={{
          width: 48, height: 48, borderRadius: theme.radius.sm,
          overflow: 'hidden', flexShrink: 0,
          border: `1px solid ${c.border}`,
          boxShadow: `0 2px 8px rgba(0,0,0,0.4)`,
        }}>
          <img src={coverUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      )}

      {/* Track info */}
      <div style={{ flex: '0 1 180px', minWidth: 0, overflow: 'hidden' }}>
        {onOpenBook ? (
          <PlayerTextLink
            label={displayTitle}
            onClick={() => onOpenBook(currentBook)}
            hoverColor={c.accent}
            style={titleStyle}
          />
        ) : (
          <div style={{ ...titleStyle, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {displayTitle}
          </div>
        )}
        {displayAuthor && (
          onOpenAuthor && resolvedAuthor ? (
            <PlayerTextLink
              label={displayAuthor}
              onClick={() => onOpenAuthor(resolvedAuthor)}
              hoverColor={c.accent}
              style={authorStyle}
            />
          ) : (
            <div style={{ ...authorStyle, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {displayAuthor}
            </div>
          )
        )}
      </div>

      {/* Center: Controls + Progress */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: 2, minWidth: 0,
      }}>
        {/* Buttons row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Progress mode toggle */}
          <button
            onClick={toggleProgressMode}
            title={t('player.toggleProgressMode')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: c.textMuted, fontSize: theme.fonts.sizeMd,
              padding: '2px 6px', fontFamily: theme.fonts.family,
            }}
          >
            {progressMode === 'chapter' ? '📑' : '📖'}
          </button>

          {/* Bookmark */}
          <button
            onClick={() => bookmark(refreshBookmarks)}
            title={t('player.bookmark')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: c.textMuted, fontSize: theme.fonts.sizeMd,
              padding: '2px 4px',
            }}
          >
            🔖
          </button>

          {/* Speed selector */}
          <div style={{ position: 'relative' }} ref={speedMenuRef}>
            <button
              onClick={() => setShowSpeedMenu(!showSpeedMenu)}
              title={t('player.speed')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: c.textMuted, fontSize: theme.fonts.sizeSm,
                padding: '2px 6px', fontFamily: theme.fonts.family,
                fontWeight: 600,
              }}
            >
              {playbackRate}x
            </button>
            {showSpeedMenu && (
              <div style={{
                position: 'absolute', bottom: '100%', right: 0, marginBottom: 8,
                backgroundColor: c.bgOverlay, borderRadius: theme.radius.md,
                padding: '4px 0', boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                zIndex: 200, minWidth: 80, border: `1px solid ${c.border}`,
              }}>
                {PLAYBACK_RATES.map((rate) => (
                  <button key={rate} style={{
                    display: 'block', width: '100%', padding: '8px 16px',
                    backgroundColor: rate === playbackRate ? c.accent : 'transparent',
                    color: rate === playbackRate ? c.accentText : c.textPrimary,
                    border: 'none', fontSize: theme.fonts.sizeSm, cursor: 'pointer',
                    textAlign: 'center', fontFamily: theme.fonts.family,
                  }} onClick={() => { setPlaybackRate(rate); setShowSpeedMenu(false); }}>
                    {rate}x
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ width: 1, height: 16, backgroundColor: c.border, margin: '0 4px' }} />

          {/* Prev chapter */}
          <button
            onClick={prevChapter}
            title={t('player.prevChapter')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: c.textSecondary, fontSize: 18,
              padding: 4, display: 'flex', alignItems: 'center',
            }}
          >
            ⏮
          </button>

          {/* Play/Pause */}
          <button
            onClick={togglePlay}
            title={isPlaying ? 'Pause' : 'Play'}
            style={{
              width: 38, height: 38, borderRadius: '50%',
              border: `1px solid ${c.accent}`,
              background: `linear-gradient(135deg, ${c.bgCard}, ${c.bgSurface})`,
              color: c.accent, fontSize: 16,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `0 2px 8px ${c.accent}26`,
            }}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          {/* Next chapter */}
          <button
            onClick={nextChapter}
            title={t('player.nextChapter')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: c.textSecondary, fontSize: 18,
              padding: 4, display: 'flex', alignItems: 'center',
            }}
          >
            ⏭
          </button>
        </div>

        {/* Progress bar — styled as ink line */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 500,
        }}>
          <span style={{ color: c.textMuted, fontSize: theme.fonts.sizeXs, minWidth: 40, textAlign: 'right' }}>
            {formatTime(sliderValue)}
          </span>
          <div style={{ flex: 1, position: 'relative' }}>
            <input
              type="range" min={0} max={sliderMax} step={0.1} value={sliderValue}
              onChange={handleSeek}
              style={{
                accentColor: c.accent, cursor: 'pointer', width: '100%', height: 4,
              }}
            />
          </div>
          <span style={{ color: c.textMuted, fontSize: theme.fonts.sizeXs, minWidth: 40 }}>
            {formatTime(sliderMax)}
          </span>
        </div>
      </div>

      {/* Right: Volume */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <button
          type="button"
          onClick={() => { void window.api?.miniPlayer?.open(); }}
          title={t('player.openMiniPlayer')}
          aria-label={t('player.openMiniPlayer')}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: c.textMuted, fontSize: 16, padding: '2px 6px',
            display: 'flex', alignItems: 'center',
          }}
        >
          ⧉
        </button>
        <span style={{ color: c.textMuted, fontSize: theme.fonts.sizeSm }}>🔊</span>
        <input
          type="range" min={0} max={1} step={0.01} value={volume}
          onChange={handleVolumeChange}
          style={{ accentColor: c.accent, cursor: 'pointer', width: 80, height: 4 }}
          title={t('player.volume')}
        />
        <span style={{
          color: c.textMuted, fontSize: theme.fonts.sizeXs, minWidth: 30, textAlign: 'right',
        }}>
          {volumePercent}%
        </span>
      </div>
    </div>
  );
}
