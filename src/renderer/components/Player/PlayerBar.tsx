import { useCallback, useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer, PLAYBACK_RATES } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { formatTime } from '../../utils/formatTime';
import { getBookAuthor, getBookTitle, resolveBookAuthor } from '../../utils/bookInfo';
import { PlayerTextLink } from './PlayerTextLink';
import type { Author, LibraryItem } from '../../types/abs';
import type { CSSProperties } from 'react';

interface PlayerBarProps {
  onOpenBook?: (book: LibraryItem) => void;
  onOpenAuthor?: (author: Author) => void;
}

export function PlayerBar({ onOpenBook, onOpenAuthor }: PlayerBarProps = {}) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const { refreshBookmarks, authors } = useLibrary();
  const theme = useTheme();
  const {
    currentBook, isPlaying, currentTime, duration, currentChapter,
    playbackRate, volume, progressMode, togglePlay, seek,
    nextChapter, prevChapter, setPlaybackRate, setVolume,
    toggleProgressMode, bookmark, sleepTimer, setSleepTimer,
  } = usePlayer();

  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const speedMenuRef = useRef<HTMLDivElement>(null);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const sleepMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSleepMenu) return;
    const handler = (e: MouseEvent) => {
      if (sleepMenuRef.current && !sleepMenuRef.current.contains(e.target as Node)) {
        setShowSleepMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSleepMenu]);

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

  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  const BAR_STYLE: CSSProperties = {
    position: 'fixed', bottom: 0, left: 0, right: 0, height: 80,
    backgroundColor: isGrimoire ? theme.colors.bgSurface : theme.colors.bgSurface,
    borderTop: `1px solid ${theme.colors.border}`,
    zIndex: 100, display: 'flex', flexDirection: 'row', alignItems: 'center', padding: '0 16px',
    fontFamily: theme.fonts.family,
  };

  const PLAY_BUTTON_STYLE: CSSProperties = {
    width: 36, height: 36, borderRadius: '50%',
    backgroundColor: theme.colors.textPrimary, color: theme.colors.bg,
    border: 'none', fontSize: 20, cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1, padding: 0,
  };

  const CONTROL_BUTTON_STYLE: CSSProperties = {
    backgroundColor: 'transparent', color: theme.colors.textPrimary,
    border: 'none', fontSize: 20, cursor: 'pointer', padding: '0 8px', lineHeight: 1,
  };

  const SMALL_BUTTON_STYLE: CSSProperties = {
    backgroundColor: 'transparent', color: theme.colors.textMuted,
    border: 'none', fontSize: theme.fonts.sizeMd, cursor: 'pointer', padding: '0 6px', lineHeight: 1,
  };

  const RANGE_STYLE: CSSProperties = {
    accentColor: theme.colors.accent, cursor: 'pointer',
  };

  if (!currentBook) {
    return null;
  }

  const coverUrl = client?.getItemCoverUrl(currentBook.id, 160);
  const displayTitle = getBookTitle(currentBook);
  const displayAuthor = getBookAuthor(currentBook);
  const resolvedAuthor = resolveBookAuthor(currentBook, authors ?? []);
  const sliderValue = getSliderValue();
  const sliderMax = getSliderMax();
  const titleStyle: CSSProperties = {
    color: theme.colors.textPrimary,
    fontSize: theme.fonts.sizeSm,
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };
  const authorStyle: CSSProperties = {
    color: theme.colors.textMuted,
    fontSize: 12,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };

  return (
    <div style={BAR_STYLE}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 200, maxWidth: 300, flex: '0 0 auto', overflow: 'hidden' }}>
        {coverUrl && (
          <img src={coverUrl} alt={displayTitle} style={{ width: 48, height: 48, borderRadius: theme.radius.sm, objectFit: 'cover' }} />
        )}
        <div style={{ minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {onOpenBook ? (
            <PlayerTextLink
              label={displayTitle}
              onClick={() => onOpenBook(currentBook)}
              hoverColor={theme.colors.accent}
              style={titleStyle}
            />
          ) : (
            <div style={titleStyle}>{displayTitle}</div>
          )}
          {displayAuthor && (
            onOpenAuthor && resolvedAuthor ? (
              <PlayerTextLink
                label={displayAuthor}
                onClick={() => onOpenAuthor(resolvedAuthor)}
                hoverColor={theme.colors.accent}
                style={authorStyle}
              />
            ) : (
              <div style={authorStyle}>{displayAuthor}</div>
            )
          )}
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '0 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button style={CONTROL_BUTTON_STYLE} onClick={prevChapter} title={t('player.prevChapter')}>⏮</button>
          <button style={PLAY_BUTTON_STYLE} onClick={togglePlay} title={t('player.playPause')}>
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button style={CONTROL_BUTTON_STYLE} onClick={nextChapter} title={t('player.nextChapter')}>⏭</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 600 }}>
          <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeXs, minWidth: 40, textAlign: 'right' }}>
            {formatTime(sliderValue)}
          </span>
          <input type="range" min={0} max={sliderMax} step={0.1} value={sliderValue} onChange={handleSeek} style={{ ...RANGE_STYLE, flex: 1, height: 4 }} />
          <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeXs, minWidth: 40 }}>
            {formatTime(sliderMax)}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 200, maxWidth: 280, flex: '0 0 auto', justifyContent: 'flex-end' }}>
        <button style={SMALL_BUTTON_STYLE} onClick={toggleProgressMode} title={t('player.toggleProgressMode')}>
          {progressMode === 'book' ? '📖' : '📑'}
        </button>
        <button style={SMALL_BUTTON_STYLE} onClick={() => bookmark(refreshBookmarks)} title={t('player.bookmark')}>🔖</button>
        <div style={{ position: 'relative' }} ref={sleepMenuRef}>
          <button
            style={{
              ...SMALL_BUTTON_STYLE,
              color: sleepTimer ? theme.colors.accent : theme.colors.textMuted,
            }}
            onClick={() => setShowSleepMenu(!showSleepMenu)}
            title={t('player.sleepTimer')}
          >
            ⏱
          </button>
          {showSleepMenu && (
            <div style={{
              position: 'absolute', bottom: '100%', right: 0, marginBottom: 8,
              backgroundColor: theme.colors.bgOverlay, borderRadius: theme.radius.md,
              padding: '4px 0', boxShadow: '0 4px 12px rgba(0,0,0,0.5)', zIndex: 200, minWidth: 140,
            }}>
              <button style={{
                display: 'block', width: '100%', padding: '8px 16px',
                backgroundColor: !sleepTimer ? theme.colors.accent : 'transparent',
                color: !sleepTimer ? theme.colors.accentText : theme.colors.textPrimary,
                border: 'none', fontSize: theme.fonts.sizeSm, cursor: 'pointer', textAlign: 'left',
              }} onClick={() => { setSleepTimer?.(null); setShowSleepMenu(false); }}>
                {t('player.sleepOff')}
              </button>
              {[5, 10, 15, 30, 45, 60].map((minutes) => (
                <button key={minutes} style={{
                  display: 'block', width: '100%', padding: '8px 16px',
                  backgroundColor: sleepTimer?.mode === 'duration' && sleepTimer.minutes === minutes ? theme.colors.accent : 'transparent',
                  color: sleepTimer?.mode === 'duration' && sleepTimer.minutes === minutes ? theme.colors.accentText : theme.colors.textPrimary,
                  border: 'none', fontSize: theme.fonts.sizeSm, cursor: 'pointer', textAlign: 'left',
                }} onClick={() => { setSleepTimer?.(minutes); setShowSleepMenu(false); }}>
                  {t('player.sleepMinutes', { minutes })}
                </button>
              ))}
              <button style={{
                display: 'block', width: '100%', padding: '8px 16px',
                backgroundColor: sleepTimer?.mode === 'chapter' ? theme.colors.accent : 'transparent',
                color: sleepTimer?.mode === 'chapter' ? theme.colors.accentText : theme.colors.textPrimary,
                border: 'none', fontSize: theme.fonts.sizeSm, cursor: 'pointer', textAlign: 'left',
              }} onClick={() => { setSleepTimer?.('chapter'); setShowSleepMenu(false); }}>
                {t('player.endOfChapter')}
              </button>
            </div>
          )}
        </div>
        <div style={{ position: 'relative' }} ref={speedMenuRef}>
          <button style={SMALL_BUTTON_STYLE} onClick={() => setShowSpeedMenu(!showSpeedMenu)} title={t('player.speed')}>
            {playbackRate}x
          </button>
          {showSpeedMenu && (
            <div style={{
              position: 'absolute', bottom: '100%', right: 0, marginBottom: 8,
              backgroundColor: theme.colors.bgOverlay, borderRadius: theme.radius.md,
              padding: '4px 0', boxShadow: '0 4px 12px rgba(0,0,0,0.5)', zIndex: 200, minWidth: 80,
            }}>
              {PLAYBACK_RATES.map((rate) => (
                <button key={rate} style={{
                  display: 'block', width: '100%', padding: '8px 16px',
                  backgroundColor: rate === playbackRate ? theme.colors.accent : 'transparent',
                  color: rate === playbackRate ? theme.colors.accentText : theme.colors.textPrimary,
                  border: 'none', fontSize: theme.fonts.sizeSm, cursor: 'pointer', textAlign: 'center',
                }} onClick={() => { setPlaybackRate(rate); setShowSpeedMenu(false); }}>
                  {rate}x
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          style={SMALL_BUTTON_STYLE}
          title={t('player.openMiniPlayer')}
          aria-label={t('player.openMiniPlayer')}
          onClick={() => { void window.api?.miniPlayer?.open(); }}
        >
          ⧉
        </button>
        <input type="range" min={0} max={1} step={0.01} value={volume} onChange={handleVolumeChange}
          style={{ ...RANGE_STYLE, width: 80, height: 4 }} title={t('player.volume')} />
      </div>
    </div>
  );
}
