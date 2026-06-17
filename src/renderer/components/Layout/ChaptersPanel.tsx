import { useEffect, useRef } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTranslation } from 'react-i18next';
import type { Chapter } from '../../types/abs';

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function ChaptersPanel() {
  const theme = useTheme();
  const { currentBook, viewedBook, currentChapter, currentTime, seekToChapter } = usePlayer();
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  const activeBook = viewedBook ?? currentBook;
  const chapters = activeBook?.media.chapters ?? [];
  const isPlayingThisBook = currentBook?.id === activeBook?.id;

  useEffect(() => {
    if (activeRef.current && listRef.current) {
      const container = listRef.current;
      const active = activeRef.current;
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      if (activeRect.top < containerRect.top || activeRect.bottom > containerRect.bottom) {
        active.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [currentChapter?.id]);

  if (!activeBook) {
    return (
      <div style={{ padding: 20, color: theme.colors.textMuted, textAlign: 'center', fontSize: theme.fonts.sizeSm }}>
        {t('player.noBookPlaying')}
      </div>
    );
  }

  if (chapters.length === 0) {
    return (
      <div style={{ padding: 20, color: theme.colors.textMuted, textAlign: 'center', fontSize: theme.fonts.sizeSm }}>
        {t('sidebar.noChapters')}
      </div>
    );
  }

  const handleClick = (chapter: Chapter) => {
    seekToChapter(chapter);
  };

  return (
    <div ref={listRef} style={{ overflowY: 'auto', flex: 1 }}>
      {chapters.map((chapter) => {
        const isActive = isPlayingThisBook && currentChapter?.id === chapter.id;
        const chapterProgress = isActive && currentTime >= chapter.start && currentTime < chapter.end
          ? ((currentTime - chapter.start) / (chapter.end - chapter.start)) * 100
          : 0;

        return (
          <div
            key={chapter.id}
            ref={isActive ? activeRef : undefined}
            onClick={() => handleClick(chapter)}
            style={{
              padding: '10px 16px',
              cursor: 'pointer',
              borderBottom: `1px solid ${theme.colors.border}`,
              backgroundColor: isActive
                ? (isGrimoire ? `${theme.colors.accent}25` : `${theme.colors.accent}15`)
                : 'transparent',
              transition: 'background-color 0.15s',
              position: 'relative',
            }}
            onMouseEnter={(e) => {
              if (!isActive) e.currentTarget.style.backgroundColor = `${theme.colors.bgSurface}`;
            }}
            onMouseLeave={(e) => {
              if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            {isActive && (
              <div style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
                backgroundColor: theme.colors.accent,
              }} />
            )}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}>
              <span style={{
                fontSize: theme.fonts.sizeSm,
                color: isActive ? theme.colors.accent : theme.colors.textSecondary,
                fontWeight: isActive ? 600 : 400,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
              }}>
                {chapter.title}
              </span>
              <span style={{
                fontSize: 11,
                color: theme.colors.textMuted,
                flexShrink: 0,
              }}>
                {formatTime(chapter.end - chapter.start)}
              </span>
            </div>
            {isActive && chapterProgress > 0 && (
              <div style={{
                height: 2,
                backgroundColor: `${theme.colors.border}`,
                borderRadius: 1,
                marginTop: 6,
                overflow: 'hidden',
              }}>
                <div style={{
                  height: '100%',
                  width: `${chapterProgress}%`,
                  backgroundColor: theme.colors.accent,
                  borderRadius: 1,
                  transition: 'width 0.3s linear',
                }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
