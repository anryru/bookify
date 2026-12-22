import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { ThemeProvider, useTheme } from '../../theme/ThemeContext';
import { formatTime } from '../../utils/formatTime';
import type { MiniPlayerCommand, MiniPlayerLyric, MiniPlayerState } from '../../../shared/miniPlayer';
import { PLAYBACK_RATES, type PlaybackRate } from '../../../shared/playback';

function sendMiniPlayerCommand(command: MiniPlayerCommand): void {
  window.api?.miniPlayer?.command?.(command);
}

const noDrag: CSSProperties = { WebkitAppRegion: 'no-drag' };

const LYRIC_MARQUEE_CSS = `
@keyframes bookify-mini-lyrics-marquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}
`;

const LINK_BUTTON_BASE: CSSProperties = {
  ...noDrag,
  display: 'block',
  width: '100%',
  padding: 0,
  margin: 0,
  border: 'none',
  background: 'transparent',
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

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

const ATTACHED_PUNCTUATION = /^[,.;:!?…)»”’\]]/u;
const LYRIC_MARQUEE_SPEED_PX_PER_SECOND = 100;

function LineLyricsTicker({ text }: { text: string }) {
  const theme = useTheme();
  const c = theme.colors;
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(8);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const update = () => {
      const measure = measureRef.current;
      if (!measure) return;
      const width = measure.scrollWidth;
      setOverflow(width > container.clientWidth + 1);
      setDurationSeconds(
        Math.max(3, width / LYRIC_MARQUEE_SPEED_PX_PER_SECOND)
      );
    };
    update();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div
      ref={containerRef}
      data-testid="mini-player-lyrics"
      title={text}
      style={{
        height: 15,
        lineHeight: '15px',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        fontSize: theme.fonts.sizeXs,
        color: c.accent,
      }}
    >
      {overflow ? (
        <div
          key={text}
          data-testid="mini-player-lyrics-track"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            whiteSpace: 'nowrap',
            animationName: 'bookify-mini-lyrics-marquee',
            animationDuration: `${durationSeconds}s`,
            animationTimingFunction: 'linear',
            animationIterationCount: 'infinite',
            willChange: 'transform',
          }}
        >
          <span ref={measureRef} style={{ paddingRight: 28 }}>{text}</span>
          <span aria-hidden="true" style={{ paddingRight: 28 }}>{text}</span>
        </div>
      ) : (
        <span ref={measureRef} style={{ display: 'inline-block' }}>{text}</span>
      )}
    </div>
  );
}

function SyncedLyricsTicker({ lyric }: { lyric: MiniPlayerLyric }) {
  const theme = useTheme();
  const c = theme.colors;
  const viewportRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLSpanElement>(null);
  const [offset, setOffset] = useState<number | null>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const update = () => {
      const active = activeRef.current;
      if (!active) return;
      const nextOffset = viewport.clientWidth / 2 - (active.offsetLeft + active.offsetWidth / 2);
      setOffset(nextOffset);
    };
    update();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [lyric.activeWordIndex, lyric.text]);

  return (
    <div
      ref={viewportRef}
      data-testid="mini-player-lyrics"
      title={lyric.text}
      style={{
        height: 15,
        lineHeight: '15px',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        fontSize: theme.fonts.sizeXs,
      }}
    >
      <div
        data-testid="mini-player-lyrics-track"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          whiteSpace: 'nowrap',
          position: 'relative',
          transform: `translateX(${offset ?? 0}px)`,
          transition: offset === null ? 'none' : 'transform 0.24s linear',
          willChange: 'transform',
        }}
      >
        {lyric.words.map((word, index) => {
          const isActive = index === lyric.activeWordIndex;
          const isPast = index < lyric.activeWordIndex;
          return (
            <span
              key={index}
              ref={isActive ? activeRef : undefined}
              aria-current={isActive ? 'true' : undefined}
              style={{
                display: 'inline-block',
                marginLeft:
                  index > 0 && !ATTACHED_PUNCTUATION.test(word.trim())
                    ? '0.3em'
                    : 0,
                color: isActive ? c.accent : isPast ? c.textMuted : c.textSecondary,
                fontWeight: isActive ? 600 : 400,
                transition: 'color 0.2s',
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function LyricsTicker({ lyric }: { lyric: MiniPlayerLyric }) {
  if (lyric.words.length > 0 && lyric.activeWordIndex >= 0) {
    return <SyncedLyricsTicker key={lyric.text} lyric={lyric} />;
  }
  return <LineLyricsTicker text={lyric.text} />;
}

interface MiniPlayerLinkButtonProps {
  label: string;
  tooltip: string;
  onClick: () => void;
  style: CSSProperties;
  hoverColor: string;
}

function MiniPlayerLinkButton({ label, tooltip, onClick, style, hoverColor }: MiniPlayerLinkButtonProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      title={tooltip}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        ...LINK_BUTTON_BASE,
        ...style,
        color: hovered ? hoverColor : style.color,
        textDecoration: hovered ? 'underline' : 'none',
      }}
    >
      {label}
    </button>
  );
}

export function MiniPlayerContent({ state }: { state: MiniPlayerState }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;
  const [speedFocused, setSpeedFocused] = useState(false);
  const duration = Math.max(0, state.duration || 0);
  const volume = Math.max(0, Math.min(1, state.volume));
  const lyric = state.lyric;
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
      display: 'flex',
      overflow: 'hidden',
      background: `linear-gradient(180deg, ${c.bgOverlay} 0%, ${c.bg} 100%)`,
      borderTop: `1px solid ${c.border}`,
      color: c.textPrimary,
      fontFamily: theme.fonts.family,
      boxSizing: 'border-box',
      WebkitAppRegion: 'drag',
    }}>
      <style>{LYRIC_MARQUEE_CSS}</style>

      <div style={{
        width: 28,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        ...noDrag,
      }}>
        <div style={{ position: 'relative', width: 22, height: 98, flexShrink: 0 }}>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            aria-label={t('player.volume')}
            aria-orientation="vertical"
            title={`${t('player.volume')}: ${Math.round(volume * 100)}%`}
            onChange={(event) => {
              const nextVolume = Number(event.target.value);
              if (Number.isFinite(nextVolume)) {
                sendMiniPlayerCommand({ type: 'set-volume', volume: nextVolume });
              }
            }}
            style={{
              ...noDrag,
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 98,
              height: 18,
              margin: 0,
              transform: 'translate(-50%, -50%) rotate(-90deg)',
              accentColor: c.accent,
              cursor: 'pointer',
            }}
          />
        </div>
        <svg
          viewBox="0 0 16 16"
          width="14"
          height="14"
          aria-hidden="true"
          style={{ color: c.textMuted, flexShrink: 0 }}
        >
          <path d="M2 6h2.4L7.4 3v10L4.4 10H2z" fill="currentColor" />
          <path d="M9.3 5.7a3.4 3.4 0 010 4.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M11.2 4a6 6 0 010 8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </div>

      <div style={{
        flex: 1,
        minWidth: 0,
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        overflow: 'hidden',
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
            {lyric && <LyricsTicker lyric={lyric} />}
            <MiniPlayerLinkButton
              label={state.title}
              tooltip={state.title}
              onClick={() => sendMiniPlayerCommand({ type: 'open-book' })}
              hoverColor={c.accent}
              style={{
                fontSize: theme.fonts.sizeSm,
                fontWeight: 700,
                color: c.textPrimary,
              }}
            />
            {state.author && (
              <MiniPlayerLinkButton
                label={state.author}
                tooltip={state.author}
                onClick={() => sendMiniPlayerCommand({ type: 'open-author' })}
                hoverColor={c.accent}
                style={{
                  marginTop: 2,
                  fontSize: theme.fonts.sizeXs,
                  fontWeight: 400,
                  color: c.textMuted,
                }}
              />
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
