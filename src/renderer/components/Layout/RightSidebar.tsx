import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 400, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: 400,
            backgroundColor: isGrimoire ? theme.colors.bg : theme.colors.bgSurface,
            borderLeft: `1px solid ${isGrimoire ? theme.colors.accent : theme.colors.border}`,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            fontFamily: theme.fonts.family,
            zIndex: 50,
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
        </motion.div>
      )}
    </AnimatePresence>
  );
}
