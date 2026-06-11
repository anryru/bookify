import { type ReactNode } from 'react';
import { useTheme } from '../ThemeContext';

interface BookFrameProps {
  children: ReactNode;
}

export function BookFrame({ children }: BookFrameProps) {
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Crimson Text');
  if (!isGrimoire) return <>{children}</>;

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: '100%' }}>
      {/* Parchment background with noise texture */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: `
          radial-gradient(ellipse at 20% 50%, rgba(196,152,48,0.04) 0%, transparent 50%),
          radial-gradient(ellipse at 80% 20%, rgba(196,152,48,0.03) 0%, transparent 50%),
          linear-gradient(180deg, #2a1a0a 0%, #221608 100%)
        `,
      }} />

      {/* Aged paper noise overlay */}
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.03,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
      }} />

      {/* Top decorative border — ornamental line with center ornament */}
      <svg
        style={{ position: 'absolute', top: 0, left: 0, right: 0, width: '100%', height: 40, pointerEvents: 'none' }}
        viewBox="0 0 1200 40"
        preserveAspectRatio="none"
      >
        {/* Main border line */}
        <line x1="40" y1="20" x2="1160" y2="20" stroke="#c49830" strokeWidth="1" opacity="0.4" />
        {/* Left ornament */}
        <path d="M40,20 Q60,8 80,20 Q60,32 40,20Z" fill="none" stroke="#c49830" strokeWidth="0.8" opacity="0.5" />
        <line x1="40" y1="20" x2="200" y2="20" stroke="#c49830" strokeWidth="0.5" opacity="0.3" />
        {/* Right ornament — mirrored */}
        <path d="M1160,20 Q1140,8 1120,20 Q1140,32 1160,20Z" fill="none" stroke="#c49830" strokeWidth="0.8" opacity="0.5" />
        <line x1="1160" y1="20" x2="1000" y2="20" stroke="#c49830" strokeWidth="0.5" opacity="0.3" />
        {/* Center ornament */}
        <circle cx="600" cy="20" r="6" fill="none" stroke="#c49830" strokeWidth="0.8" opacity="0.5" />
        <circle cx="600" cy="20" r="2" fill="#c49830" opacity="0.4" />
        {/* Small dots along the line */}
        {[100, 200, 300, 400, 500, 700, 800, 900, 1000, 1100].map((x) => (
          <circle key={x} cx={x} cy="20" r="1" fill="#c49830" opacity="0.25" />
        ))}
      </svg>

      {/* Bottom decorative border */}
      <svg
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, width: '100%', height: 40, pointerEvents: 'none' }}
        viewBox="0 0 1200 40"
        preserveAspectRatio="none"
      >
        <line x1="40" y1="20" x2="1160" y2="20" stroke="#c49830" strokeWidth="1" opacity="0.4" />
        <path d="M40,20 Q60,8 80,20 Q60,32 40,20Z" fill="none" stroke="#c49830" strokeWidth="0.8" opacity="0.5" />
        <line x1="40" y1="20" x2="200" y2="20" stroke="#c49830" strokeWidth="0.5" opacity="0.3" />
        <path d="M1160,20 Q1140,8 1120,20 Q1140,32 1160,20Z" fill="none" stroke="#c49830" strokeWidth="0.8" opacity="0.5" />
        <line x1="1160" y1="20" x2="1000" y2="20" stroke="#c49830" strokeWidth="0.5" opacity="0.3" />
        <circle cx="600" cy="20" r="6" fill="none" stroke="#c49830" strokeWidth="0.8" opacity="0.5" />
        <circle cx="600" cy="20" r="2" fill="#c49830" opacity="0.4" />
        {[100, 200, 300, 400, 500, 700, 800, 900, 1000, 1100].map((x) => (
          <circle key={x} cx={x} cy="20" r="1" fill="#c49830" opacity="0.25" />
        ))}
      </svg>

      {/* Left border */}
      <svg
        style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: 30, height: '100%', pointerEvents: 'none' }}
        viewBox="0 0 30 800"
        preserveAspectRatio="none"
      >
        <line x1="15" y1="40" x2="15" y2="760" stroke="#c49830" strokeWidth="0.8" opacity="0.3" />
        {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((y) => (
          <circle key={y} cx="15" cy={y} r="1" fill="#c49830" opacity="0.2" />
        ))}
      </svg>

      {/* Right border */}
      <svg
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 30, height: '100%', pointerEvents: 'none' }}
        viewBox="0 0 30 800"
        preserveAspectRatio="none"
      >
        <line x1="15" y1="40" x2="15" y2="760" stroke="#c49830" strokeWidth="0.8" opacity="0.3" />
        {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((y) => (
          <circle key={y} cx="15" cy={y} r="1" fill="#c49830" opacity="0.2" />
        ))}
      </svg>

      {/* Corner ornaments */}
      {/* Top-left */}
      <svg style={{ position: 'absolute', top: 8, left: 8, width: 50, height: 50, pointerEvents: 'none' }}>
        <path d="M0,0 C20,2 35,5 40,20 C38,10 25,2 0,0Z" fill="#c49830" opacity="0.3" />
        <path d="M2,0 Q20,4 10,18" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.4" />
      </svg>
      {/* Top-right */}
      <svg style={{ position: 'absolute', top: 8, right: 8, width: 50, height: 50, pointerEvents: 'none' }}>
        <path d="M50,0 C30,2 15,5 10,20 C12,10 25,2 50,0Z" fill="#c49830" opacity="0.3" />
        <path d="M48,0 Q30,4 40,18" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.4" />
      </svg>
      {/* Bottom-left */}
      <svg style={{ position: 'absolute', bottom: 8, left: 8, width: 50, height: 50, pointerEvents: 'none' }}>
        <path d="M0,50 C20,48 35,45 40,30 C38,40 25,48 0,50Z" fill="#c49830" opacity="0.3" />
      </svg>
      {/* Bottom-right */}
      <svg style={{ position: 'absolute', bottom: 8, right: 8, width: 50, height: 50, pointerEvents: 'none' }}>
        <path d="M50,50 C30,48 15,45 10,30 C12,40 25,48 50,50Z" fill="#c49830" opacity="0.3" />
      </svg>

      {/* Inner shadow — page depth effect */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        boxShadow: 'inset 0 0 80px 20px rgba(10,4,0,0.5), inset 0 0 200px 40px rgba(10,4,0,0.2)',
      }} />

      {/* Content area */}
      <div style={{ position: 'relative', zIndex: 1, padding: '48px 48px 80px', minHeight: '100%' }}>
        {children}
      </div>
    </div>
  );
}
