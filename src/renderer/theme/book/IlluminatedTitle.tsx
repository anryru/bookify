import { type ReactNode } from 'react';
import { useTheme } from '../ThemeContext';

interface IlluminatedTitleProps {
  children: ReactNode;
  level?: 1 | 2 | 3;
}

export function IlluminatedTitle({ children, level = 1 }: IlluminatedTitleProps) {
  const theme = useTheme();
  const text = String(children);

  const sizes: Record<number, { first: number; rest: number; ornamentSize: number }> = {
    1: { first: 42, rest: theme.fonts.size3xl, ornamentSize: 80 },
    2: { first: 32, rest: theme.fonts.sizeXl, ornamentSize: 60 },
    3: { first: 24, rest: theme.fonts.sizeLg, ornamentSize: 40 },
  };

  const s = sizes[level];
  const firstLetter = text.charAt(0);
  const restOfText = text.slice(1);

  return (
    <div style={{ position: 'relative', marginBottom: level === 1 ? 28 : 20, marginTop: level === 1 ? 8 : 4 }}>
      {/* Background ornament behind first letter */}
      <svg
        style={{
          position: 'absolute',
          top: -8,
          left: -12,
          width: s.ornamentSize,
          height: s.ornamentSize,
          pointerEvents: 'none',
          opacity: 0.15,
        }}
        viewBox="0 0 100 100"
      >
        <circle cx="50" cy="50" r="48" fill="none" stroke="#c49830" strokeWidth="0.5" />
        <circle cx="50" cy="50" r="40" fill="none" stroke="#c49830" strokeWidth="0.3" />
        {/* Cross ornament */}
        <line x1="50" y1="2" x2="50" y2="20" stroke="#c49830" strokeWidth="0.4" />
        <line x1="50" y1="80" x2="50" y2="98" stroke="#c49830" strokeWidth="0.4" />
        <line x1="2" y1="50" x2="20" y2="50" stroke="#c49830" strokeWidth="0.4" />
        <line x1="80" y1="50" x2="98" y2="50" stroke="#c49830" strokeWidth="0.4" />
      </svg>

      <h1 style={{
        margin: 0,
        display: 'flex',
        alignItems: 'baseline',
        gap: 2,
      }}>
        {/* Illuminated first letter */}
        <span style={{
          fontSize: s.first,
          lineHeight: 0.8,
          color: theme.colors.accent,
          fontFamily: "'UnifrakturMaguntia', 'MedievalSharp', 'Georgia', serif",
          textShadow: `0 0 20px rgba(196,152,48,0.3), 0 0 40px rgba(196,152,48,0.1)`,
          fontStyle: 'normal',
        }}>
          {firstLetter}
        </span>

        {/* Rest of title */}
        <span style={{
          fontSize: s.rest,
          fontWeight: 700,
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.family,
          letterSpacing: level === 1 ? 1 : 0.5,
        }}>
          {restOfText}
        </span>
      </h1>

      {/* Decorative line under title */}
      <svg
        style={{ marginTop: 4, display: 'block' }}
        width="100%"
        height="8"
        viewBox="0 0 600 8"
        preserveAspectRatio="none"
      >
        <line x1="0" y1="4" x2="600" y2="4" stroke={theme.colors.accent} strokeWidth="0.5" opacity="0.3" />
        {/* Small diamond at center */}
        <rect x="296" y="0" width="8" height="8" fill={theme.colors.accent} opacity="0.25" transform="rotate(45, 300, 4)" />
      </svg>
    </div>
  );
}
