import { useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { useTranslation } from 'react-i18next';
import { ChaptersPanel } from './ChaptersPanel';
import { LyricsPanel } from './LyricsPanel';

interface RightSidebarProps {
  isOpen: boolean;
  onClose?: () => void;
}

export function RightSidebar({ isOpen, onClose }: RightSidebarProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'chapters' | 'lyrics'>('chapters');
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  return (
    <div
      style={{
        flexShrink: 0,
        width: isOpen ? 400 : 0,
        backgroundColor: isGrimoire ? theme.colors.bg : theme.colors.bgSurface,
        borderLeft: isOpen ? `1px solid ${isGrimoire ? theme.colors.accent : theme.colors.border}` : 'none',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontFamily: theme.fonts.family,
        transition: 'width 0.2s ease-in-out',
      }}
    >
      {isOpen && (
        <>
          {/* Tab bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            borderBottom: `1px solid ${theme.colors.border}`,
            flexShrink: 0,
          }}>
            <button
              onClick={() => setActiveTab('chapters')}
              style={{
                flex: 1,
                padding: '12px 16px',
                border: 'none',
                background: 'transparent',
                color: activeTab === 'chapters' ? theme.colors.accent : theme.colors.textMuted,
                fontSize: theme.fonts.sizeSm,
                fontWeight: activeTab === 'chapters' ? 600 : 400,
                cursor: 'pointer',
                borderBottom: activeTab === 'chapters' ? `2px solid ${theme.colors.accent}` : '2px solid transparent',
                transition: 'color 0.15s',
              }}
            >
              {t('book.chapters')}
            </button>
            <button
              onClick={() => setActiveTab('lyrics')}
              style={{
                flex: 1,
                padding: '12px 16px',
                border: 'none',
                background: 'transparent',
                color: activeTab === 'lyrics' ? theme.colors.accent : theme.colors.textMuted,
                fontSize: theme.fonts.sizeSm,
                fontWeight: activeTab === 'lyrics' ? 600 : 400,
                cursor: 'pointer',
                borderBottom: activeTab === 'lyrics' ? `2px solid ${theme.colors.accent}` : '2px solid transparent',
                transition: 'color 0.15s',
              }}
            >
              {t('player.lyrics')}
            </button>
            {isOpen && onClose && (
              <button
                onClick={onClose}
                style={{
                  padding: '12px 12px',
                  border: 'none',
                  background: 'transparent',
                  color: theme.colors.textMuted,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'color 0.15s',
                }}
                title={t('common.close')}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <line x1="4" y1="4" x2="12" y2="12" />
                  <line x1="12" y1="4" x2="4" y2="12" />
                </svg>
              </button>
            )}
          </div>

          {/* Panel content */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            {activeTab === 'chapters' && <ChaptersPanel />}
            {activeTab === 'lyrics' && <LyricsPanel />}
          </div>
        </>
      )}
    </div>
  );
}
