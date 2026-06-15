import { useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTranslation } from 'react-i18next';
import { ChaptersPanel } from './ChaptersPanel';
import { LyricsPanel } from './LyricsPanel';

interface RightSidebarProps {
  isOpen: boolean;
}

export function RightSidebar({ isOpen }: RightSidebarProps) {
  const theme = useTheme();
  const { lyrics } = usePlayer();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'chapters' | 'lyrics'>('chapters');

  const hasLyrics = lyrics !== null && lyrics.lines.length > 0;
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
          {/* Tab bar */}
          <div style={{
            display: 'flex',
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
            {hasLyrics && (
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
            )}
          </div>

          {/* Panel content */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            {activeTab === 'chapters' && <ChaptersPanel />}
            {activeTab === 'lyrics' && <LyricsPanel />}
          </div>
    </div>
  );
}
