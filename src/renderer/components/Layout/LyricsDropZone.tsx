import { useTheme } from '../../theme/ThemeContext';
import { useTranslation } from 'react-i18next';

interface LyricsDropZoneProps {
  isDragging: boolean;
}

export function LyricsDropZone({ isDragging }: LyricsDropZoneProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  if (!isDragging) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isGrimoire
          ? 'rgba(26, 14, 6, 0.85)'
          : 'rgba(0, 0, 0, 0.7)',
        border: `2px dashed ${theme.colors.accent}`,
        borderRadius: 8,
        margin: 8,
        gap: 12,
      }}
    >
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={theme.colors.accent} strokeWidth="1.5">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="12" y1="18" x2="12" y2="12" />
        <line x1="9" y1="15" x2="12" y2="12" />
        <line x1="15" y1="15" x2="12" y2="12" />
      </svg>
      <div style={{
        color: theme.colors.accent,
        fontSize: theme.fonts.sizeMd,
        fontWeight: 600,
        textAlign: 'center',
        padding: '0 16px',
      }}>
        {t('lyrics.dropZone')}
      </div>
      <div style={{
        color: theme.colors.textMuted,
        fontSize: theme.fonts.sizeSm,
        textAlign: 'center',
      }}>
        .lrc, .json, .txt
      </div>
    </div>
  );
}
