import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useTheme } from '../ThemeContext';

interface RibbonNavProps {
  activeView: string;
  onNavigate: (view: string) => void;
}

interface NavItem {
  key: string;
  labelKey: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', labelKey: 'sidebar.home' },
  { key: 'search', labelKey: 'sidebar.search' },
  { key: 'continue', labelKey: 'sidebar.continueListening' },
  { key: 'continue-reading', labelKey: 'sidebar.continueReading' },
  { key: 'library', labelKey: 'sidebar.library' },
  { key: 'series', labelKey: 'sidebar.series' },
  { key: 'collections', labelKey: 'sidebar.collections' },
  { key: 'authors', labelKey: 'sidebar.authors' },
  { key: 'narrators', labelKey: 'sidebar.narrators' },
  { key: 'stats', labelKey: 'sidebar.stats' },
  { key: 'settings', labelKey: 'sidebar.settings' },
];

export function RibbonNav({ activeView, onNavigate }: RibbonNavProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;

  return (
    <nav style={{
      display: 'flex',
      justifyContent: 'center',
      gap: 2,
      padding: '0 40px',
      height: 60,
      alignItems: 'flex-end',
      position: 'relative',
      zIndex: 10,
    }}>
      {NAV_ITEMS.map((item) => {
        const isActive = activeView === item.key;
        return (
          <motion.button
            key={item.key}
            onClick={() => onNavigate(item.key)}
            animate={{
              height: isActive ? 52 : 36,
              y: isActive ? -4 : 0,
            }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            style={{
              position: 'relative',
              padding: '0 18px',
              border: 'none',
              cursor: 'pointer',
              background: isActive
                ? `linear-gradient(180deg, ${c.bgHover} 0%, ${c.bgCard} 50%, ${c.bgSurface} 100%)`
                : `linear-gradient(180deg, ${c.border} 0%, ${c.bgSurface} 100%)`,
              color: isActive ? c.accent : c.textMuted,
              fontSize: isActive ? theme.fonts.sizeMd : theme.fonts.sizeSm,
              fontWeight: isActive ? 700 : 400,
              fontFamily: theme.fonts.family,
              borderTop: `1px solid ${isActive ? c.accent : c.border}`,
              borderLeft: `1px solid ${isActive ? c.accent : c.border}`,
              borderRight: `1px solid ${isActive ? c.accent : c.border}`,
              borderBottom: 'none',
              borderRadius: `${theme.radius.sm}px ${theme.radius.sm}px 0 0`,
              boxShadow: isActive
                ? `0 -4px 12px ${c.accent}26, inset 0 1px 0 ${c.accent}33`
                : 'none',
              whiteSpace: 'nowrap' as const,
              overflow: 'hidden' as const,
            }}
            whileHover={{
              height: isActive ? 54 : 42,
              color: c.accentHover,
            }}
          >
            {/* Torn edge effect — bottom */}
            <svg
              style={{
                position: 'absolute',
                bottom: -1,
                left: 0,
                right: 0,
                width: '100%',
                height: 6,
                pointerEvents: 'none',
              }}
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
            >
              <path
                d={`M0,0 Q2,5 5,1 Q8,6 12,2 Q16,5 20,1 Q24,6 28,2 Q32,5 36,0 Q40,6 44,2 Q48,5 52,1 Q56,6 60,2 Q64,5 68,0 Q72,6 76,2 Q80,5 84,1 Q88,6 92,2 Q96,5 100,0 L100,6 L0,6 Z`}
                fill={isActive ? c.bgSurface : c.bg}
              />
            </svg>
            {/* Gold highlight on active ribbon */}
            {isActive && (
              <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background: `linear-gradient(90deg, transparent 0%, ${c.accent} 30%, ${c.accent} 70%, transparent 100%)`,
                opacity: 0.6,
              }} />
            )}
            <span style={{ position: 'relative', zIndex: 1 }}>
              {t(item.labelKey)}
            </span>
          </motion.button>
        );
      })}
    </nav>
  );
}
