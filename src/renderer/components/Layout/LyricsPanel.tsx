import { useEffect, useRef } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTranslation } from 'react-i18next';
import { getCurrentLyricIndex } from '../../services/lyricsLoader';

export function LyricsPanel() {
  const theme = useTheme();
  const { lyrics, currentTime, seek } = usePlayer();
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  const lines = lyrics?.lines ?? [];
  const currentIndex = getCurrentLyricIndex(lines, currentTime);

  useEffect(() => {
    if (activeRef.current && listRef.current) {
      const container = listRef.current;
      const active = activeRef.current;
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      if (activeRect.top < containerRect.top || activeRect.bottom > containerRect.bottom) {
        active.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentIndex]);

  if (!lyrics) {
    return (
      <div style={{ padding: 20, color: theme.colors.textMuted, textAlign: 'center', fontSize: theme.fonts.sizeSm }}>
        {t('sidebar.noLyrics')}
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div style={{ padding: 20, color: theme.colors.textMuted, textAlign: 'center', fontSize: theme.fonts.sizeSm }}>
        {t('sidebar.noLyrics')}
      </div>
    );
  }

  return (
    <div ref={listRef} style={{ overflowY: 'auto', flex: 1, padding: '16px 0', fontFamily: isGrimoire ? theme.fonts.family : undefined }}>
      {lines.map((line, i) => {
        const isActive = i === currentIndex;
        const isPast = i < currentIndex;

        return (
          <div
            key={i}
            ref={isActive ? activeRef : undefined}
            onClick={() => seek(line.start)}
            style={{
              padding: '8px 16px',
              cursor: 'pointer',
              fontSize: isActive ? theme.fonts.sizeLg : theme.fonts.sizeMd,
              color: isActive
                ? theme.colors.accent
                : isPast
                  ? theme.colors.textMuted
                  : theme.colors.textSecondary,
              fontWeight: isActive ? 600 : 400,
              lineHeight: 1.6,
              transition: 'color 0.2s, font-size 0.2s',
              textAlign: 'center' as const,
            }}
          >
            {line.text}
          </div>
        );
      })}
    </div>
  );
}
