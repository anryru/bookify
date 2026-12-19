import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme/ThemeContext';
import { useLoadingAnimation } from '../context/LoadingAnimationContext';
import type { LoadingAnimation } from '../../shared/settings';

interface BookLoaderProps {
  variant?: LoadingAnimation;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  centered?: boolean;
}

const BOOK_PALETTE = [
  { color: '#2f5d50', accent: '#d7eadf' },
  { color: '#8f3d3d', accent: '#f1d7d2' },
  { color: '#344e7a', accent: '#d7e3f5' },
  { color: '#8a6a2f', accent: '#f1e5c8' },
  { color: '#5b437a', accent: '#e7dcf4' },
];

const SCENE_WIDTH = 180;
const SCENE_HEIGHT = 78;

const LOADER_CSS = `
@keyframes book-loader-shuffle {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  50% { transform: translate3d(var(--book-x, 0px), var(--book-y, 0px), 0) rotate(var(--book-rotate, 0deg)); }
}
@keyframes book-loader-shelf {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  50% { transform: translate3d(var(--book-shift-x, 0px), -3px, 0) rotate(var(--book-tilt, 0deg)); }
}
@keyframes book-loader-stack {
  0% { opacity: 0; transform: translate3d(0, -52px, 0) rotate(0deg); }
  28%, 78% { opacity: 1; transform: translate3d(0, 0, 0) rotate(var(--book-tilt, 0deg)); }
  100% { opacity: 0; transform: translate3d(0, -52px, 0) rotate(0deg); }
}
.book-loader-book { will-change: transform; }
.book-loader-shuffle .book-loader-book {
  animation: book-loader-shuffle 2.8s ease-in-out infinite both;
}
.book-loader-shelf .book-loader-book {
  animation: book-loader-shelf 2.8s ease-in-out infinite both;
  transform-origin: bottom center;
}
.book-loader-stack .book-loader-book {
  animation: book-loader-stack 2.8s ease-out infinite both;
  transform-origin: left bottom;
}
@media (prefers-reduced-motion: reduce) {
  .book-loader-book { animation: none !important; }
}
`;

function BookDecor({
  color,
  accent,
  width,
  height,
  vertical = false,
}: {
  color: string;
  accent: string;
  width: number;
  height: number;
  vertical?: boolean;
}) {
  return (
    <div style={{
      width,
      height,
      position: 'relative',
      overflow: 'hidden',
      borderRadius: 3,
      backgroundColor: color,
      border: '1px solid rgba(255,255,255,0.16)',
      boxShadow: '0 4px 10px rgba(0,0,0,0.28)',
    }}>
      <div style={{
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 4,
        backgroundColor: 'rgba(0,0,0,0.2)',
      }} />
      {vertical ? (
        <>
          <div style={{ position: 'absolute', left: 10, right: 5, top: 9, height: 2, backgroundColor: accent, opacity: 0.85 }} />
          <div style={{ position: 'absolute', left: 10, right: 9, top: 15, height: 2, backgroundColor: accent, opacity: 0.55 }} />
          <div style={{ position: 'absolute', left: 10, right: 7, top: 21, height: 2, backgroundColor: accent, opacity: 0.45 }} />
        </>
      ) : (
        <>
          <div style={{ position: 'absolute', left: 10, top: 5, right: 6, height: 2, backgroundColor: accent, opacity: 0.85 }} />
          <div style={{ position: 'absolute', left: 10, top: 10, right: 10, height: 2, backgroundColor: accent, opacity: 0.55 }} />
        </>
      )}
    </div>
  );
}

function ShuffleScene() {
  const positions = [9, 53, 97, 141];

  return (
    <div className="book-loader-shuffle" style={{ position: 'relative', width: SCENE_WIDTH, height: SCENE_HEIGHT }}>
      {positions.map((left, index) => {
        const target = index % 2 === 0 ? positions[index + 1] : positions[index - 1];
        const lift = index % 2 === 0 ? -15 : 7;
        return (
          <div
            key={index}
            className="book-loader-book"
            style={{
              position: 'absolute',
              top: 16,
              left,
              zIndex: index % 2 === 0 ? 2 : 1,
              animationDelay: `${index % 2 === 0 ? 0.05 : 0.16}s`,
              '--book-x': `${target - left}px`,
              '--book-y': `${lift}px`,
              '--book-rotate': `${index % 2 === 0 ? -4 : 4}deg`,
            } as CSSProperties}
          >
            <BookDecor
              color={BOOK_PALETTE[index % BOOK_PALETTE.length].color}
              accent={BOOK_PALETTE[index % BOOK_PALETTE.length].accent}
              width={30}
              height={44}
            />
          </div>
        );
      })}
    </div>
  );
}

function ShelfScene({ shelfColor }: { shelfColor: string }) {
  const books = [
    { x: 20, width: 24, height: 42, tilt: -3, shift: 0 },
    { x: 48, width: 28, height: 48, tilt: 2, shift: 3 },
    { x: 80, width: 22, height: 40, tilt: -2, shift: 0 },
    { x: 106, width: 27, height: 46, tilt: 3, shift: -3 },
    { x: 137, width: 24, height: 43, tilt: -3, shift: 2 },
  ];

  return (
    <div className="book-loader-shelf" style={{ position: 'relative', width: SCENE_WIDTH, height: SCENE_HEIGHT }}>
      {books.map((book, index) => (
        <div
          key={index}
          className="book-loader-book"
          style={{
            position: 'absolute',
            left: book.x,
            bottom: 14,
            animationDelay: `${index * 0.12}s`,
            '--book-tilt': `${book.tilt}deg`,
            '--book-shift-x': `${book.shift}px`,
          } as CSSProperties}
        >
          <BookDecor
            color={BOOK_PALETTE[index % BOOK_PALETTE.length].color}
            accent={BOOK_PALETTE[index % BOOK_PALETTE.length].accent}
            width={book.width}
            height={book.height}
          />
        </div>
      ))}
      <div style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 8,
        height: 4,
        borderRadius: 2,
        backgroundColor: shelfColor,
        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
      }} />
    </div>
  );
}

function StackScene() {
  const books = [
    { left: 51, bottom: 8, width: 78, height: 14 },
    { left: 47, bottom: 24, width: 74, height: 14 },
    { left: 53, bottom: 40, width: 80, height: 14 },
    { left: 49, bottom: 56, width: 72, height: 14 },
  ];

  return (
    <div className="book-loader-stack" style={{ position: 'relative', width: SCENE_WIDTH, height: SCENE_HEIGHT }}>
      {books.map((book, index) => (
        <div
          key={index}
          className="book-loader-book"
          style={{
            position: 'absolute',
            left: book.left,
            bottom: book.bottom,
            animationDelay: `${index * 0.22}s`,
            '--book-tilt': `${index % 2 === 0 ? -1 : 1}deg`,
          } as CSSProperties}
        >
          <BookDecor
            color={BOOK_PALETTE[index % BOOK_PALETTE.length].color}
            accent={BOOK_PALETTE[index % BOOK_PALETTE.length].accent}
            width={book.width}
            height={book.height}
          />
        </div>
      ))}
    </div>
  );
}

export function BookLoader({ variant, size = 'md', label, centered = false }: BookLoaderProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const configuredVariant = useLoadingAnimation();
  const activeVariant = variant ?? configuredVariant;
  const activeLabel = label ?? t('common.loading');
  const scale = size === 'sm' ? 0.5 : size === 'lg' ? 1.2 : 0.85;

  const visuallyHidden: CSSProperties = {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0,
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={activeLabel}
      data-variant={activeVariant}
      style={{
        display: centered ? 'flex' : 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...(centered ? { width: '100%', height: '100%', minHeight: 240 } : {}),
        color: theme.colors.textMuted,
        padding: size === 'sm' ? 4 : 12,
      }}
    >
      <style>{LOADER_CSS}</style>
      <div style={{ position: 'relative', width: SCENE_WIDTH * scale, height: SCENE_HEIGHT * scale }}>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: SCENE_WIDTH,
            height: SCENE_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {activeVariant === 'shelf' && <ShelfScene shelfColor={theme.colors.border} />}
          {activeVariant === 'stack' && <StackScene />}
          {activeVariant === 'shuffle' && <ShuffleScene />}
        </div>
      </div>
      <span style={visuallyHidden}>{activeLabel}</span>
    </div>
  );
}
