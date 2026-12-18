import { type ReactNode } from 'react';
import { useTheme } from '../ThemeContext';

interface BookFrameProps {
  children: ReactNode;
  hasPlayer?: boolean;
}

export function BookFrame({ children, hasPlayer }: BookFrameProps) {
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Crimson Text');
  if (!isGrimoire) return <>{children}</>;

  const c = theme.colors;

  return (
    <div style={{ position: 'relative', width: '100%', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {/* Background — solid color */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0, background: c.bgSurface }} />

      {/* Scrollable content — middle layer (zIndex 1) */}
      <div data-book-scroll="true" style={{ position: 'relative', zIndex: 1, flex: 1, minHeight: 0, overflowY: 'auto', padding: hasPlayer ? '44px 32px 19px' : '44px 32px 19px', boxSizing: 'border-box' }}>
        {children}
      </div>

      {/* Ornament layer — above content (zIndex 2), pointer-events none */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}>
        {/* Top ornament backing */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 44, background: c.bgSurface }} />
        {/* Top border */}
        <svg style={{ position: 'absolute', top: 0, left: 0, right: 0, width: '100%', height: 40, overflow: 'hidden' }} viewBox="0 0 1200 40" preserveAspectRatio="none">
          <line x1="40" y1="20" x2="1160" y2="20" stroke={c.accent} strokeWidth="1" opacity="0.7" />
          <path d="M40,20 Q60,8 80,20 Q60,32 40,20Z" fill="none" stroke={c.accent} strokeWidth="0.8" opacity="0.8" />
          <line x1="40" y1="20" x2="200" y2="20" stroke={c.accent} strokeWidth="0.5" opacity="0.5" />
          <path d="M1160,20 Q1140,8 1120,20 Q1140,32 1160,20Z" fill="none" stroke={c.accent} strokeWidth="0.8" opacity="0.8" />
          <line x1="1160" y1="20" x2="1000" y2="20" stroke={c.accent} strokeWidth="0.5" opacity="0.5" />
          <circle cx="600" cy="20" r="6" fill="none" stroke={c.accent} strokeWidth="0.8" opacity="0.8" />
          <circle cx="600" cy="20" r="2" fill={c.accent} opacity="0.7" />
          {[100, 200, 300, 400, 500, 700, 800, 900, 1000, 1100].map((x) => (
            <circle key={x} cx={x} cy="20" r="1" fill={c.accent} opacity="0.4" />
          ))}
        </svg>
        {/* Bottom ornament backing */}
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 44, background: c.bgSurface }} />
        {/* Bottom border */}
        <svg style={{ position: 'absolute', bottom: 0, left: 0, right: 0, width: '100%', height: 40, overflow: 'hidden' }} viewBox="0 0 1200 40" preserveAspectRatio="none">
          <line x1="40" y1="20" x2="1160" y2="20" stroke={c.accent} strokeWidth="1" opacity="0.7" />
          <path d="M40,20 Q60,8 80,20 Q60,32 40,20Z" fill="none" stroke={c.accent} strokeWidth="0.8" opacity="0.8" />
          <line x1="40" y1="20" x2="200" y2="20" stroke={c.accent} strokeWidth="0.5" opacity="0.5" />
          <path d="M1160,20 Q1140,8 1120,20 Q1140,32 1160,20Z" fill="none" stroke={c.accent} strokeWidth="0.8" opacity="0.8" />
          <line x1="1160" y1="20" x2="1000" y2="20" stroke={c.accent} strokeWidth="0.5" opacity="0.5" />
          <circle cx="600" cy="20" r="6" fill="none" stroke={c.accent} strokeWidth="0.8" opacity="0.8" />
          <circle cx="600" cy="20" r="2" fill={c.accent} opacity="0.7" />
          {[100, 200, 300, 400, 500, 700, 800, 900, 1000, 1100].map((x) => (
            <circle key={x} cx={x} cy="20" r="1" fill={c.accent} opacity="0.4" />
          ))}
        </svg>
        {/* Left border */}
        <svg style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: 30, height: '100%', overflow: 'hidden' }} viewBox="0 0 30 800" preserveAspectRatio="none">
          <line x1="15" y1="40" x2="15" y2="760" stroke={c.accent} strokeWidth="0.8" opacity="0.5" />
          {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((y) => (
            <circle key={y} cx="15" cy={y} r="1" fill={c.accent} opacity="0.3" />
          ))}
        </svg>
        {/* Right border */}
        <svg style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 30, height: '100%', overflow: 'hidden' }} viewBox="0 0 30 800" preserveAspectRatio="none">
          <line x1="15" y1="40" x2="15" y2="760" stroke={c.accent} strokeWidth="0.8" opacity="0.5" />
          {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((y) => (
            <circle key={y} cx="15" cy={y} r="1" fill={c.accent} opacity="0.3" />
          ))}
        </svg>
        {/* Corner ornaments */}
        <svg style={{ position: 'absolute', top: 8, left: 8, width: 50, height: 50 }}>
          <path d="M0,0 C20,2 35,5 40,20 C38,10 25,2 0,0Z" fill={c.accent} opacity="0.5" />
          <path d="M2,0 Q20,4 10,18" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.6" />
        </svg>
        <svg style={{ position: 'absolute', top: 8, right: 8, width: 50, height: 50 }}>
          <path d="M50,0 C30,2 15,5 10,20 C12,10 25,2 50,0Z" fill={c.accent} opacity="0.5" />
          <path d="M48,0 Q30,4 40,18" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.6" />
        </svg>
        <svg style={{ position: 'absolute', bottom: 8, left: 8, width: 50, height: 50 }}>
          <path d="M0,50 C20,48 35,45 40,30 C38,40 25,48 0,50Z" fill={c.accent} opacity="0.5" />
        </svg>
        <svg style={{ position: 'absolute', bottom: 8, right: 8, width: 50, height: 50 }}>
          <path d="M50,50 C30,48 15,45 10,30 C12,40 25,48 50,50Z" fill={c.accent} opacity="0.5" />
        </svg>
      </div>
    </div>
  );
}
