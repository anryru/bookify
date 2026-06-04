import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { formatTime } from '../../utils/formatTime';

const BAR_STYLE: React.CSSProperties = {
  position: 'fixed',
  bottom: 0,
  left: 0,
  right: 0,
  height: 80,
  backgroundColor: '#181818',
  borderTop: '1px solid #282828',
  zIndex: 100,
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  padding: '0 16px',
};

const PLAY_BUTTON_STYLE: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: '50%',
  backgroundColor: '#ffffff',
  color: '#181818',
  border: 'none',
  fontSize: 20,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  lineHeight: 1,
  padding: 0,
};

const CONTROL_BUTTON_STYLE: React.CSSProperties = {
  backgroundColor: 'transparent',
  color: '#ffffff',
  border: 'none',
  fontSize: 20,
  cursor: 'pointer',
  padding: '0 8px',
  lineHeight: 1,
};

const SMALL_BUTTON_STYLE: React.CSSProperties = {
  backgroundColor: 'transparent',
  color: '#aaaaaa',
  border: 'none',
  fontSize: 14,
  cursor: 'pointer',
  padding: '0 6px',
  lineHeight: 1,
};

const RANGE_STYLE: React.CSSProperties = {
  accentColor: '#1db954',
  cursor: 'pointer',
};

export function PlayerBar() {
  const { t } = useTranslation();
  const { client } = useAuth();
  const {
    currentBook,
    isPlaying,
    currentTime,
    duration,
    currentChapter,
    playbackRate,
    volume,
    progressMode,
    togglePlay,
    seek,
    nextChapter,
    prevChapter,
    cyclePlaybackRate,
    setVolume,
    toggleProgressMode,
    bookmark,
  } = usePlayer();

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

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseFloat(e.target.value);
      if (progressMode === 'chapter' && currentChapter) {
        seek(currentChapter.start + value);
      } else {
        seek(value);
      }
    },
    [progressMode, currentChapter, seek]
  );

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setVolume(parseFloat(e.target.value));
    },
    [setVolume]
  );

  if (!currentBook) {
    return (
      <div style={BAR_STYLE}>
        <span style={{ color: '#aaaaaa', fontSize: 14 }}>
          {t('player.noBookPlaying')}
        </span>
      </div>
    );
  }

  const coverUrl = client?.getItemCoverUrl(currentBook.id, 160);
  const displayAuthor = currentBook.media.displayAuthor ?? currentBook.author;
  const sliderValue = getSliderValue();
  const sliderMax = getSliderMax();

  return (
    <div style={BAR_STYLE}>
      {/* Left: Now playing info */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          minWidth: 200,
          maxWidth: 300,
          flex: '0 0 auto',
        }}
      >
        {coverUrl && (
          <img
            src={coverUrl}
            alt={currentBook.name}
            style={{ width: 48, height: 48, borderRadius: 4, objectFit: 'cover' }}
          />
        )}
        <div
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          <div
            style={{
              color: '#ffffff',
              fontSize: 13,
              fontWeight: 500,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {currentBook.name}
          </div>
          <div
            style={{
              color: '#aaaaaa',
              fontSize: 12,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {displayAuthor}
          </div>
        </div>
      </div>

      {/* Center: Playback controls + progress */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          padding: '0 24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button style={CONTROL_BUTTON_STYLE} onClick={prevChapter} title={t('player.prevChapter')}>
            ⏮
          </button>
          <button style={PLAY_BUTTON_STYLE} onClick={togglePlay} title={t('player.playPause')}>
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button style={CONTROL_BUTTON_STYLE} onClick={nextChapter} title={t('player.nextChapter')}>
            ⏭
          </button>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            maxWidth: 600,
          }}
        >
          <span style={{ color: '#aaaaaa', fontSize: 11, minWidth: 40, textAlign: 'right' }}>
            {formatTime(sliderValue)}
          </span>
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={0.1}
            value={sliderValue}
            onChange={handleSeek}
            style={{ ...RANGE_STYLE, flex: 1, height: 4 }}
          />
          <span style={{ color: '#aaaaaa', fontSize: 11, minWidth: 40 }}>
            {formatTime(sliderMax)}
          </span>
        </div>
      </div>

      {/* Right: Mode toggle, bookmark, speed, volume */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minWidth: 200,
          maxWidth: 280,
          flex: '0 0 auto',
          justifyContent: 'flex-end',
        }}
      >
        <button
          style={SMALL_BUTTON_STYLE}
          onClick={toggleProgressMode}
          title={t('player.toggleProgressMode')}
        >
          {progressMode === 'book' ? '📖' : '📑'}
        </button>
        <button style={SMALL_BUTTON_STYLE} onClick={bookmark} title={t('player.bookmark')}>
          🔖
        </button>
        <button
          style={SMALL_BUTTON_STYLE}
          onClick={cyclePlaybackRate}
          title={t('player.speed')}
        >
          {playbackRate}x
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={handleVolumeChange}
          style={{ ...RANGE_STYLE, width: 80, height: 4 }}
          title={t('player.volume')}
        />
      </div>
    </div>
  );
}
