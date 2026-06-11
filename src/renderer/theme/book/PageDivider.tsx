import { useTheme } from '../ThemeContext';

interface PageDividerProps {
  label?: string;
}

export function PageDivider({ label }: PageDividerProps) {
  const theme = useTheme();

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      margin: '24px 0',
      padding: '0 20px',
    }}>
      {/* Left line with ornament */}
      <svg width="100%" height="20" viewBox="0 0 300 20" preserveAspectRatio="none" style={{ flex: 1 }}>
        <line x1="0" y1="10" x2="260" y2="10" stroke={theme.colors.accent} strokeWidth="0.5" opacity="0.3" />
        <circle cx="270" cy="10" r="3" fill="none" stroke={theme.colors.accent} strokeWidth="0.5" opacity="0.4" />
        <circle cx="280" cy="10" r="1.5" fill={theme.colors.accent} opacity="0.3" />
      </svg>

      {/* Center label */}
      {label && (
        <span style={{
          color: theme.colors.accent,
          fontSize: theme.fonts.sizeSm,
          fontFamily: theme.fonts.family,
          fontWeight: 600,
          letterSpacing: 2,
          textTransform: 'uppercase' as const,
          whiteSpace: 'nowrap' as const,
          opacity: 0.6,
        }}>
          {label}
        </span>
      )}

      {/* If no label, show a quill ornament */}
      {!label && (
        <svg width="40" height="20" viewBox="0 0 40 20">
          <path d="M5,15 Q10,5 20,10 Q30,15 35,5" fill="none" stroke={theme.colors.accent} strokeWidth="0.8" opacity="0.4" />
          <circle cx="20" cy="10" r="1.5" fill={theme.colors.accent} opacity="0.3" />
        </svg>
      )}

      {/* Right line with ornament */}
      <svg width="100%" height="20" viewBox="0 0 300 20" preserveAspectRatio="none" style={{ flex: 1 }}>
        <line x1="40" y1="10" x2="300" y2="10" stroke={theme.colors.accent} strokeWidth="0.5" opacity="0.3" />
        <circle cx="30" cy="10" r="3" fill="none" stroke={theme.colors.accent} strokeWidth="0.5" opacity="0.4" />
        <circle cx="20" cy="10" r="1.5" fill={theme.colors.accent} opacity="0.3" />
      </svg>
    </div>
  );
}
