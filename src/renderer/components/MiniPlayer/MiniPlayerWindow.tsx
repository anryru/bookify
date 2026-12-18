import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { ThemeProvider, useTheme } from '../../theme/ThemeContext';
import { formatTime } from '../../utils/formatTime';
import type { MiniPlayerCommand, MiniPlayerState } from '../../../shared/miniPlayer';
import { PLAYBACK_RATES, type PlaybackRate } from '../../../shared/playback';

function sendMiniPlayerCommand(command: MiniPlayerCommand): void {
  window.api?.miniPlayer?.command?.(command);
}

const noDrag: CSSProperties = { WebkitAppRegion: 'no-drag' };

function MiniPlayerEmpty() {
  const { t } = useTranslation();
  return (
    <div style={{
      height: '100vh',
      padding: 14,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      background: '#151515',
      color: '#ddd',
      fontFamily: 'Segoe UI, Arial, sans-serif',
      WebkitAppRegion: 'drag',
    }}>
      <span>{t('player.noBookPlaying')}</span>
      <button
        type="button"
        onClick={() => sendMiniPlayerCommand({ type: 'close' })}
        title={t('common.close')}
        style={{ ...noDrag, border: 'none', background: 'transparent', color: '#aaa', cursor: 'pointer', fontSize: 16 }}
      >
        ✕
      </button>
    </div>
  );
}

export function MiniPlayerContent({ state }: { state: MiniPlayerState }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;
  const [speedFocused, setSpeedFocused] = useState(false);
  const duration = Math.max(0, state.duration || 0);
  const chapterProgress = state.progressMode === 'chapter' && state.chapterEnd > state.chapterStart;
  const progressStart = chapterProgress ? Math.max(0, state.chapterStart) : 0;
  const progressEnd = chapterProgress ? Math.max(progressStart, state.chapterEnd) : duration;
  const progressMax = Math.max(0, progressEnd - progressStart);
  const progressValue = Math.min(
    Math.max(0, state.currentTime - progressStart),
    progressMax
  );
  const coverUrl = state.coverUrl;

  const iconButtonStyle: CSSProperties = {
    ...noDrag,
    width: 30,
    height: 30,
    border: 'none',
    borderRadius: theme.radius.sm,
    background: 'transparent',
    color: c.textMuted,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 16,
    flexShrink: 0,
  };

  return (
    <div style={{
      height: '100vh',
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      overflow: 'hidden',
      background: `linear-gradient(180deg, ${c.bgOverlay} 0%, ${c.bg} 100%)`,
      borderTop: `1px solid ${c.border}`,
      color: c.textPrimary,
      fontFamily: theme.fonts.family,
      WebkitAppRegion: 'drag',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minHeight: 0 }}>
        {coverUrl ? (
          <img
            src={coverUrl}
            alt=""
            draggable={false}
            style={{
              width: 62,
              height: 62,
              borderRadius: theme.radius.sm,
              objectFit: 'cover',
              border: `1px solid ${c.border}`,
              flexShrink: 0,
            }}
          />
        ) : (
          <div style={{
            width: 62,
            height: 62,
            borderRadius: theme.radius.sm,
            background: c.bgCard,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 24,
            flexShrink: 0,
          }}>
            📚
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            title={state.title}
            style={{
              fontSize: theme.fonts.sizeSm,
              fontWeight: 700,
              color: c.textPrimary,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {state.title}
          </div>
          {state.author && (
            <div
              title={state.author}
              style={{
                marginTop: 2,
                fontSize: theme.fonts.sizeXs,
                color: c.textMuted,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {state.author}
            </div>
          )}
          {state.chapterTitle && (
            <div
              title={state.chapterTitle}
              style={{
                marginTop: 2,
                fontSize: theme.fonts.sizeXs,
                color: c.textFaint,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {state.chapterTitle}
            </div>
          )}
        </div>

        <select
          value={state.playbackRate}
          onChange={(event) => {
            sendMiniPlayerCommand({
              type: 'set-rate',
              rate: Number(event.target.value) as PlaybackRate,
            });
            event.currentTarget.blur();
          }}
          onFocus={() => setSpeedFocused(true)}
          onBlur={() => setSpeedFocused(false)}
          title={t('player.speed')}
          aria-label={t('player.speed')}
          style={{
            ...noDrag,
            width: 48,
            height: 26,
            padding: '2px 4px',
            border: `1px solid ${speedFocused ? c.accent : c.border}`,
            borderRadius: theme.radius.sm,
            outline: 'none',
            boxShadow: speedFocused ? `0 0 0 1px ${c.accent}` : 'none',
            background: c.bgCard,
            color: c.textPrimary,
            fontFamily: theme.fonts.family,
            fontSize: theme.fonts.sizeXs,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {PLAYBACK_RATES.map((rate) => (
            <option key={rate} value={rate}>{rate}x</option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => sendMiniPlayerCommand({ type: 'play-pause' })}
          title={t('player.playPause')}
          aria-label={t('player.playPause')}
          style={{
            ...noDrag,
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: `1px solid ${c.accent}`,
            background: c.bgCard,
            color: c.accent,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 16,
            flexShrink: 0,
          }}
        >
          {state.isPlaying ? '⏸' : '▶'}
        </button>

        <button
          type="button"
          onClick={() => sendMiniPlayerCommand({ type: 'close' })}
          title={t('common.close')}
          aria-label={t('common.close')}
          style={{ ...iconButtonStyle, width: 22, height: 22 }}
        >
          ✕
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={() => sendMiniPlayerCommand({ type: 'previous' })}
          title={t('player.prevChapter')}
          aria-label={t('player.prevChapter')}
          style={iconButtonStyle}
        >
          ⏮
        </button>
        <span style={{ fontSize: theme.fonts.sizeXs, color: c.textMuted, minWidth: 38, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
          {formatTime(progressValue)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(1, progressMax)}
          step={0.1}
          value={progressValue}
          onChange={(event) => {
            sendMiniPlayerCommand({
              type: 'seek',
              time: progressStart + Number(event.target.value),
            });
          }}
          aria-label={chapterProgress ? t('player.chapterProgress') : t('player.bookProgress')}
          title={chapterProgress ? t('player.chapterProgress') : t('player.bookProgress')}
          style={{ ...noDrag, flex: 1, minWidth: 0, accentColor: c.accent, cursor: 'pointer', height: 4 }}
        />
        <span style={{ fontSize: theme.fonts.sizeXs, color: c.textMuted, minWidth: 38, fontVariantNumeric: 'tabular-nums' }}>
          {formatTime(progressMax)}
        </span>
        <button
          type="button"
          onClick={() => sendMiniPlayerCommand({ type: 'next' })}
          title={t('player.nextChapter')}
          aria-label={t('player.nextChapter')}
          style={iconButtonStyle}
        >
          ⏭
        </button>
        <button
          type="button"
          onClick={() => sendMiniPlayerCommand({ type: 'show-main' })}
          title={t('player.showMainWindow')}
          aria-label={t('player.showMainWindow')}
          style={iconButtonStyle}
        >
          ⧉
        </button>
      </div>
    </div>
  );
}

export function MiniPlayerWindow() {
  const [state, setState] = useState<MiniPlayerState | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const api = window.api?.miniPlayer;
    if (!api) {
      setReady(true);
      return;
    }

    let cancelled = false;
    api.getState()
      .then((nextState) => {
        if (!cancelled) {
          setState(nextState);
          setReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });

    const unsubscribe = api.onState((nextState) => {
      if (!cancelled) setState(nextState);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (state?.language) {
      void i18n.changeLanguage(state.language);
    }
  }, [state?.language]);

  if (!ready) return null;
  if (!state) return <MiniPlayerEmpty />;

  return (
    <ThemeProvider design={state.design} themeMode={state.theme}>
      <MiniPlayerContent state={state} />
    </ThemeProvider>
  );
}
