import { useMemo, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { SeriesCover } from '../Series/SeriesCover';
import { BookList } from '../Book/BookList';
import type { Collection, LibraryItem } from '../../types/abs';
import { debug } from '../../utils/debug';

interface CollectionDetailProps {
  collection: Collection;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

export function CollectionDetail({ collection, onBack, onBookClick }: CollectionDetailProps) {
  const { t } = useTranslation();
  const { playBook, playQueue, pause, currentBook, isPlaying, queueActive } = usePlayer();
  const { user } = useAuth();
  const { books: libraryBooks } = useLibrary();
  const theme = useTheme();

  const progressMap = useMemo(() => {
    const m = new Map<string, LibraryItem['progress']>();
    if (user?.mediaProgress) {
      for (const mp of user.mediaProgress) { m.set(mp.libraryItemId, mp); }
    }
    return m;
  }, [user]);

  const sortedBooks = useMemo(
    () => [...(collection.books ?? [])].map((b) => {
      const progress = b.progress ?? progressMap.get(b.id);
      return progress ? { ...b, progress } : b;
    }),
    [collection.books, progressMap]
  );

  const collectionBookIds = useMemo(() => new Set(sortedBooks.map((b) => b.id)), [sortedBooks]);
  const isInCollection = !!currentBook && queueActive && collectionBookIds.has(currentBook.id);
  const hasProgress = useMemo(() => sortedBooks.some((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0), [sortedBooks]);
  const showResume = isInCollection || hasProgress;

  useEffect(() => {
    const booksWithProgress = sortedBooks.filter((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0).map((b) => ({ id: b.id, name: b.name, currentTime: b.progress!.currentTime }));
    debug('CollectionDetail:', { collectionName: collection.name, sortedCount: sortedBooks.length, hasProgress, isInCollection, isPlaying, queueActive, currentBookId: currentBook?.id, showResume, progressMapSize: progressMap.size, booksWithProgress });
  }, [showResume, hasProgress, isInCollection, isPlaying, queueActive, currentBook, sortedBooks, collection.name, progressMap.size]);

  const handlePlayAll = async () => {
    if (isInCollection && isPlaying) { pause(); }
    else if (isInCollection) { const rt = currentBook.progress?.currentTime; await playBook(currentBook, rt); }
    else {
      const first = sortedBooks.find((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0);
      const idx = first ? sortedBooks.indexOf(first) : 0;
      await playQueue(sortedBooks, idx);
    }
  };

  const buttonLabel = isInCollection && isPlaying ? t('collections.pauseCollection')
    : showResume ? t('collections.resumeCollection')
    : t('collections.playAll');

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const BACK_BUTTON_STYLE: CSSProperties = { backgroundColor: 'transparent', color: theme.colors.textMuted, border: 'none', fontSize: theme.fonts.sizeMd, cursor: 'pointer', padding: 0, marginBottom: 16, display: 'block' };
  const HEADER_STYLE: CSSProperties = { display: 'flex', gap: 24, marginBottom: 32 };
  const META_STYLE: CSSProperties = { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 };
  const TITLE_STYLE: CSSProperties = { fontSize: theme.fonts.size3xl, fontWeight: 700, margin: 0, color: theme.colors.textSecondary };
  const COUNT_STYLE: CSSProperties = { fontSize: theme.fonts.sizeMd, color: theme.colors.textMuted, margin: 0 };
  const PLAY_ALL_STYLE: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, backgroundColor: theme.colors.accent, color: theme.colors.accentText, border: 'none', borderRadius: 24, padding: '10px 24px', fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 8, alignSelf: 'flex-start' };

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>← {t('collections.back')}</button>
      <div style={HEADER_STYLE}>
        <SeriesCover books={sortedBooks} size={200} />
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{collection.name}</h1>
          {collection.description && <p style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd, margin: 0 }}>{collection.description}</p>}
          <p style={COUNT_STYLE}>{t('booksCount', { count: sortedBooks.length })}</p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInCollection && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>
      <BookList books={sortedBooks} onBookClick={onBookClick} getBookNumber={(_book, index) => index + 1} />
    </div>
  );
}
