import { useTranslation } from 'react-i18next';
import { useTheme } from '../../theme/ThemeContext';
import type { DesignId } from '../../theme/ThemeContext';
import type { CSSProperties } from 'react';

interface DesignPreviewProps {
  design: DesignId;
  selected: boolean;
  onSelect: (design: DesignId) => void;
}

export function DesignPreview({ design, selected, onSelect }: DesignPreviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const isObsidian = design === 'obsidian';

  const colors = isObsidian
    ? { bg: '#121212', surface: '#1a1a1a', accent: '#1db954', text: '#ffffff', muted: '#aaaaaa', border: '#282828' }
    : { bg: '#1a1208', surface: '#2a1f10', accent: '#d4a030', text: '#f0e6d0', muted: '#a08860', border: '#4a3520' };

  const CARD_STYLE: CSSProperties = {
    width: 160,
    borderRadius: theme.radius.lg,
    overflow: 'hidden',
    cursor: 'pointer',
    border: selected ? `2px solid ${theme.colors.accent}` : `2px solid ${colors.border}`,
    transition: 'border-color 0.15s, transform 0.15s',
    transform: selected ? 'scale(1.02)' : 'scale(1)',
    flexShrink: 0,
  };

  const PREVIEW_HEADER: CSSProperties = {
    height: 24,
    backgroundColor: '#000000',
    display: 'flex',
    alignItems: 'center',
    padding: '0 6px',
    gap: 3,
  };

  const DOT_STYLE = (color: string): CSSProperties => ({
    width: 6, height: 6, borderRadius: '50%', backgroundColor: color,
  });

  const PREVIEW_BODY: CSSProperties = {
    display: 'flex',
    height: 90,
  };

  const PREVIEW_SIDEBAR: CSSProperties = {
    width: 40,
    backgroundColor: isObsidian ? '#000000' : '#1a1008',
    padding: '6px 4px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  };

  const PREVIEW_MAIN: CSSProperties = {
    flex: 1,
    backgroundColor: colors.bg,
    padding: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  };

  const LABEL_STYLE: CSSProperties = {
    textAlign: 'center' as const,
    marginTop: 8,
    fontSize: theme.fonts.sizeSm,
    color: selected ? theme.colors.textPrimary : theme.colors.textMuted,
    fontWeight: selected ? 600 : 400,
  };

  return (
    <div>
      <div style={CARD_STYLE} onClick={() => onSelect(design)}
        onMouseEnter={(e) => { if (!selected) e.currentTarget.style.borderColor = colors.accent; }}
        onMouseLeave={(e) => { if (!selected) e.currentTarget.style.borderColor = colors.border; }}>
        {/* Title bar */}
        <div style={PREVIEW_HEADER}>
          <div style={DOT_STYLE('#ff5f57')} />
          <div style={DOT_STYLE('#febc2e')} />
          <div style={DOT_STYLE('#28c840')} />
        </div>
        {/* Body */}
        <div style={PREVIEW_BODY}>
          {/* Sidebar */}
          <div style={PREVIEW_SIDEBAR}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} style={{
                height: 4, borderRadius: 2,
                backgroundColor: i === 0 ? colors.accent : colors.muted,
                opacity: i === 0 ? 1 : 0.3,
              }} />
            ))}
          </div>
          {/* Main content */}
          <div style={PREVIEW_MAIN}>
            <div style={{ height: 8, borderRadius: 2, backgroundColor: colors.text, opacity: 0.6, width: '60%' }} />
            <div style={{ height: 6, borderRadius: 2, backgroundColor: colors.muted, opacity: 0.4, width: '80%' }} />
            <div style={{
              height: 20, borderRadius: 4, backgroundColor: colors.surface,
              border: `1px solid ${colors.border}`, marginTop: 4,
            }} />
            <div style={{
              height: 20, borderRadius: 4, backgroundColor: colors.surface,
              border: `1px solid ${colors.border}`,
            }} />
          </div>
        </div>
      </div>
      <div style={LABEL_STYLE}>
        {isObsidian ? t('settings.designObsidian') : t('settings.designGrimoire')}
      </div>
    </div>
  );
}
