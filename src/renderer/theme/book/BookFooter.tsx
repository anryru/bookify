import { useTheme } from '../ThemeContext';
import { useTranslation } from 'react-i18next';

interface BookFooterProps {
  title?: string;
  author?: string;
  coverUrl?: string;
  progress: number;
  currentTime: string;
  duration: string;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onPrevChapter?: () => void;
  onNextChapter?: () => void;
  onSeek?: (percent: number) => void;
  progressModeTimes?: number[];
  progressModeIndex?: number;
  onToggleProgressMode?: () => void;
}

export function BookFooter({
  title,
  author,
  coverUrl,
  progress,
  currentTime,
  duration,
  isPlaying,
  onTogglePlay,
  onPrevChapter,
  onNextChapter,
  onSeek,
  progressModeTimes,
  progressModeIndex,
  onToggleProgressMode,
}: BookFooterProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    onSeek(Math.max(0, Math.min(1, pct)));
  };

  return (
    <div style={{
      background: `linear-gradient(180deg, #221608 0%, #1a0e06 100%)`,
      borderTop: `1px solid ${theme.colors.border}`,
      padding: '12px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      height: 72,
      flexShrink: 0,
      position: 'relative',
      fontFamily: theme.fonts.family,
    }}>
      {/* Ink line top border */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 1,
        background: `linear-gradient(90deg, transparent 0%, ${theme.colors.accent} 15%, ${theme.colors.accent} 85%, transparent 100%)`,
        opacity: 0.2,
      }} />

      {/* Cover thumbnail */}
      {coverUrl && (
        <div style={{
          width: 48, height: 48, borderRadius: theme.radius.sm,
          overflow: 'hidden', flexShrink: 0,
          border: `1px solid ${theme.colors.border}`,
          boxShadow: `0 2px 8px rgba(0,0,0,0.4)`,
        }}>
          <img src={coverUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      )}

      {/* Track info */}
      <div style={{
        flex: '0 1 200px', minWidth: 0, overflow: 'hidden',
      }}>
        <div style={{
          color: theme.colors.textPrimary, fontSize: theme.fonts.sizeMd,
          fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {title || '—'}
        </div>
        {author && (
          <div style={{
            color: theme.colors.textMuted, fontSize: theme.fonts.sizeSm,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {author}
          </div>
        )}
      </div>

      {/* Controls */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        justifyContent: 'center', flex: 1,
      }}>
        {/* Progress mode toggle */}
        {onToggleProgressMode && (
          <button
            onClick={onToggleProgressMode}
            title={t('player.toggleProgressMode')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: theme.colors.textMuted, fontSize: theme.fonts.sizeSm,
              padding: '4px 8px', fontFamily: theme.fonts.family,
            }}
          >
            {progressModeTimes && progressModeIndex !== undefined && progressModeIndex >= 0
              ? `${progressModeIndex + 1}/${progressModeTimes.length}`
              : '◆'}
          </button>
        )}

        {/* Previous chapter */}
        {onPrevChapter && (
          <button
            onClick={onPrevChapter}
            title={t('player.prevChapter')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: theme.colors.textSecondary, fontSize: 18,
              padding: 4, display: 'flex', alignItems: 'center',
            }}
          >
            ⏮
          </button>
        )}

        {/* Play/Pause */}
        <button
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause' : 'Play'}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            border: `1px solid ${theme.colors.accent}`,
            background: `linear-gradient(135deg, #342010, #2a1a0a)`,
            color: theme.colors.accent, fontSize: 16,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 2px 8px rgba(196,152,48,0.15)`,
          }}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>

        {/* Next chapter */}
        {onNextChapter && (
          <button
            onClick={onNextChapter}
            title={t('player.nextChapter')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: theme.colors.textSecondary, fontSize: 18,
              padding: 4, display: 'flex', alignItems: 'center',
            }}
          >
            ⏭
          </button>
        )}
      </div>

      {/* Progress bar — styled as ink line */}
      <div
        onClick={handleProgressClick}
        style={{
          flex: '0 1 300px', height: 24, cursor: onSeek ? 'pointer' : 'default',
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
          position: 'relative',
        }}
      >
        {/* Time labels */}
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          marginBottom: 4,
        }}>
          <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeXs }}>
            {currentTime}
          </span>
          <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeXs }}>
            {duration}
          </span>
        </div>

        {/* Ink progress track */}
        <div style={{
          height: 3,
          background: `linear-gradient(90deg, ${theme.colors.border} 0%, ${theme.colors.borderLight} 100%)`,
          borderRadius: 2,
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Filled portion — gold ink */}
          <div style={{
            position: 'absolute', top: 0, left: 0, bottom: 0,
            width: `${Math.min(100, Math.max(0, progress * 100))}%`,
            background: `linear-gradient(90deg, #8a6820 0%, #c49830 50%, #d4a840 100%)`,
            borderRadius: 2,
            transition: 'width 0.3s linear',
          }} />
          {/* Glow effect at progress tip */}
          {progress > 0.01 && (
            <div style={{
              position: 'absolute',
              left: `${Math.min(100, Math.max(0, progress * 100))}%`,
              top: -3, width: 9, height: 9, marginLeft: -4.5,
              borderRadius: '50%',
              background: 'radial-gradient(circle, #d4a840 0%, rgba(196,152,48,0.4) 60%, transparent 100%)',
              boxShadow: `0 0 6px rgba(196,152,48,0.4)`,
            }} />
          )}
        </div>
      </div>
    </div>
  );
}
