import { useTheme } from '../../theme/ThemeContext';
import { useTranslation } from 'react-i18next';

interface SidebarTabProps {
  isOpen: boolean;
  onClick: () => void;
}

export function SidebarTab({ isOpen, onClick }: SidebarTabProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  return (
    <div
      onClick={onClick}
      title={t('sidebar.chapters')}
      style={{
        position: 'absolute',
        right: 0,
        top: '50%',
        transform: 'translateY(-50%)',
        width: 32,
        height: 48,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        backgroundColor: isOpen ? theme.colors.bgSurface : theme.colors.bg,
        border: `1px solid ${isGrimoire ? theme.colors.accent : theme.colors.border}`,
        borderRight: 'none',
        borderRadius: isGrimoire ? `${theme.radius.lg}px 0 0 ${theme.radius.lg}px` : `${theme.radius.md}px 0 0 ${theme.radius.md}px`,
        zIndex: 100,
        transition: 'background-color 0.15s',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={theme.colors.textMuted} strokeWidth="1.5">
        <line x1="3" y1="4" x2="13" y2="4" />
        <line x1="3" y1="8" x2="13" y2="8" />
        <line x1="3" y1="12" x2="13" y2="12" />
      </svg>
    </div>
  );
}
