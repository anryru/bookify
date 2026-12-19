import { useTranslation } from 'react-i18next';
import { useTheme } from '../../theme/ThemeContext';

interface LeftSidebarProps {
  activeView: string;
  onNavigate: (view: string) => void;
}

interface NavItem {
  key: string;
  icon: string;
  labelKey: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', icon: '🏠', labelKey: 'sidebar.home' },
  { key: 'search', icon: '🔍', labelKey: 'sidebar.search' },
  { key: 'continue', icon: '📖', labelKey: 'sidebar.continueListening' },
  { key: 'continue-reading', icon: '📘', labelKey: 'sidebar.continueReading' },
  { key: 'library', icon: '📚', labelKey: 'sidebar.library' },
  { key: 'series', icon: '📦', labelKey: 'sidebar.series' },
  { key: 'collections', icon: '📚', labelKey: 'sidebar.collections' },
  { key: 'authors', icon: '👤', labelKey: 'sidebar.authors' },
  { key: 'narrators', icon: '🎙️', labelKey: 'sidebar.narrators' },
  { key: 'stats', icon: '📊', labelKey: 'sidebar.stats' },
  { key: 'settings', icon: '⚙️', labelKey: 'sidebar.settings' },
];

export function LeftSidebar({ activeView, onNavigate }: LeftSidebarProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Georgia');

  return (
    <nav style={{
      width: 240,
      backgroundColor: theme.colors.bgSurface,
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      overflowY: 'auto',
      overflowX: 'hidden',
      borderRight: isGrimoire ? `1px solid ${theme.colors.border}` : 'none',
      fontFamily: theme.fonts.family,
    }}>
      {isGrimoire && (
        <div style={{
          padding: '20px 24px 0',
          fontSize: theme.fonts.sizeXs,
          color: theme.colors.textFaint,
          letterSpacing: 2,
          textTransform: 'uppercase',
          fontWeight: 600,
        }}>
          ✦ Bookify ✦
        </div>
      )}
      <ul style={{ listStyle: 'none', margin: 0, padding: isGrimoire ? '16px 0 0 0' : '24px 0 0 0', flex: 1 }}>
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.key;
          return (
            <li key={item.key}>
              <button style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 24px', fontSize: theme.fonts.sizeMd,
                cursor: 'pointer', border: 'none',
                borderLeft: isActive ? `3px solid ${theme.colors.accent}` : '3px solid transparent',
                textAlign: 'left', width: '100%',
                background: isActive ? theme.colors.bgSurface : 'transparent',
                color: isActive ? theme.colors.textPrimary : theme.colors.textMuted,
                transition: 'color 0.15s, border-color 0.15s',
                borderRadius: isGrimoire && isActive ? `0 ${theme.radius.md} ${theme.radius.md} 0` : undefined,
              }} onClick={() => onNavigate(item.key)}>
                {isGrimoire ? (
                  <span>{t(item.labelKey)}</span>
                ) : (
                  <>
                    <span>{item.icon}</span>
                    <span>{t(item.labelKey)}</span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div style={{ height: 16 }} />
    </nav>
  );
}
