import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { BookList } from '../Book/BookList';
import type { Narrator, LibraryItem } from '../../types/abs';

interface NarratorDetailProps {
  narrator: Narrator;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

export function NarratorDetail({ narrator, onBack, onBookClick }: NarratorDetailProps) {
  const { t } = useTranslation();
  const { playQueue, pause, currentBook, isPlaying, queueActive } = usePlayer();
  const { books } = useLibrary();
  const { user } = useAuth();
  const theme = useTheme();

  const progressMap = useMemo(() => {
    const m = new Map<string, LibraryItem['progress']>();
    if (user?.mediaProgress) { for (const mp of user.mediaProgress) { m.set(mp.libraryItemId, mp); } }
    return m;
  }, [user]);

  const narratorBooks = useMemo(() => {
    const narratorNameLower = narrator.name.toLowerCase();
    return books
      .filter((b) => (b.narrators?.[0] ?? b.media.metadata?.narratorName ?? '').toLowerCase() === narratorNameLower)
      .map((b) => { const p = b.progress ?? progressMap.get(b.id); return p ? { ...b, progress: p } : b; })
      .sort((a, b) => {
        const aSeq = a.series?.[0]?.sequence; const bSeq = b.series?.[0]?.sequence;
        if (aSeq !== undefined && bSeq !== undefined) { const an = parseFloat(aSeq); const bn = parseFloat(bSeq); if (!isNaN(an) && !isNaN(bn) && an !== bn) return an - bn; }
        const aName = a.media.displayTitle ?? a.media.metadata?.title ?? a.name ?? '';
        const bName = b.media.displayTitle ?? b.media.metadata?.title ?? b.name ?? '';
        return aName.localeCompare(bName);
      });
  }, [narrator.name, books, progressMap]);

  const narratorBookIds = useMemo(() => new Set(narratorBooks.map((b) => b.id)), [narratorBooks]);
  const isInNarrator = !!currentBook && queueActive && narratorBookIds.has(currentBook.id);

  const handlePlayAll = async () => {
    if (isInNarrator && isPlaying) { pause(); }
    else if (isInNarrator) { await playQueue(narratorBooks, narratorBooks.findIndex((b) => b.id === currentBook.id)); }
    else { await playQueue(narratorBooks, 0); }
  };

  const buttonLabel = isInNarrator && isPlaying ? t('narrators.pause') : t('narrators.playAll');

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const BACK_BUTTON_STYLE: CSSProperties = { backgroundColor: 'transparent', color: theme.colors.textMuted, border: 'none', fontSize: theme.fonts.sizeMd, cursor: 'pointer', padding: 0, marginBottom: 16, display: 'block' };
  const HEADER_STYLE: CSSProperties = { display: 'flex', gap: 24, marginBottom: 32 };
  const META_STYLE: CSSProperties = { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 };
  const TITLE_STYLE: CSSProperties = { fontSize: theme.fonts.size3xl, fontWeight: 700, margin: 0, color: theme.colors.textSecondary };
  const COUNT_STYLE: CSSProperties = { fontSize: theme.fonts.sizeMd, color: theme.colors.textMuted, margin: 0 };
  const PLAY_ALL_STYLE: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, backgroundColor: theme.colors.accent, color: theme.colors.accentText, border: 'none', borderRadius: 24, padding: '10px 24px', fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 8, alignSelf: 'flex-start' };

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>← {t('narrators.back')}</button>
      <div style={HEADER_STYLE}>
        <div style={{
          width: 160, height: 160, borderRadius: '50%', backgroundColor: theme.colors.bgHover,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56,
          color: theme.colors.textMuted, flexShrink: 0,
        }}>
          {narrator.name.charAt(0).toUpperCase()}
        </div>
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{narrator.name}</h1>
          <p style={COUNT_STYLE}>{t('booksCount', { count: narratorBooks.length })}</p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInNarrator && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>
      <BookList books={narratorBooks} onBookClick={onBookClick} />
    </div>
  );
}
