import { useTranslation } from 'react-i18next';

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
  { key: 'continue', icon: '📖', labelKey: 'sidebar.continueListening' },
  { key: 'library', icon: '📚', labelKey: 'sidebar.library' },
  { key: 'series', icon: '📦', labelKey: 'sidebar.series' },
  { key: 'collections', icon: '📚', labelKey: 'sidebar.collections' },
  { key: 'authors', icon: '👤', labelKey: 'sidebar.authors' },
  { key: 'narrators', icon: '🎙️', labelKey: 'sidebar.narrators' },
  { key: 'stats', icon: '📊', labelKey: 'sidebar.stats' },
];

export function LeftSidebar({ activeView, onNavigate }: LeftSidebarProps) {
  const { t } = useTranslation();

  return (
    <nav style={{
      width: 240,
      backgroundColor: '#000000',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      overflowY: 'auto',
      overflowX: 'hidden',
    }}>
      <ul style={{
        listStyle: 'none',
        margin: 0,
        padding: '24px 0 0 0',
        flex: 1,
      }}>
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.key;
          return (
            <li key={item.key}>
              <button
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 24px',
                  fontSize: 14,
                  cursor: 'pointer',
                  border: 'none',
                  borderLeft: isActive ? '3px solid #1db954' : '3px solid transparent',
                  textAlign: 'left',
                  width: '100%',
                  background: isActive ? '#1a1a1a' : 'transparent',
                  color: isActive ? '#ffffff' : '#aaaaaa',
                  transition: 'color 0.15s, border-color 0.15s',
                }}
                onClick={() => onNavigate(item.key)}
              >
                <span>{item.icon}</span>
                <span>{t(item.labelKey)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 24px',
        fontSize: 14,
        cursor: 'pointer',
        border: 'none',
        borderLeft: '3px solid transparent',
        textAlign: 'left',
        width: '100%',
        background: 'none',
        color: '#aaaaaa',
        marginBottom: 16,
      }}>
        <span>⚙️</span>
        <span>{t('sidebar.settings')}</span>
      </button>
    </nav>
  );
}
