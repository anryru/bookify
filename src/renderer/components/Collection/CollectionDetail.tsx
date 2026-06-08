import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { SeriesCover } from '../Series/SeriesCover';
import { BookList } from '../Book/BookList';
import type { Collection, LibraryItem } from '../../types/abs';
import { debug } from '../../utils/debug';

interface CollectionDetailProps {
  collection: Collection;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

const ROOT_STYLE: CSSProperties = {
  padding: '24px 32px',
};

const BACK_BUTTON_STYLE: CSSProperties = {
  backgroundColor: 'transparent',
  color: '#aaaaaa',
  border: 'none',
  fontSize: 14,
  cursor: 'pointer',
  padding: 0,
  marginBottom: 16,
  display: 'block',
};

const HEADER_STYLE: CSSProperties = {
  display: 'flex',
  gap: 24,
  marginBottom: 32,
};

const META_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  gap: 8,
};

const TITLE_STYLE: CSSProperties = {
  fontSize: 28,
  fontWeight: 700,
  margin: 0,
  color: '#e0e0e0',
};

const COUNT_STYLE: CSSProperties = {
  fontSize: 14,
  color: '#888',
  margin: 0,
};

const PLAY_ALL_STYLE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  backgroundColor: '#1db954',
  color: '#121212',
  border: 'none',
  borderRadius: 24,
  padding: '10px 24px',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  marginTop: 8,
  alignSelf: 'flex-start',
};

export function CollectionDetail({ collection, onBack, onBookClick }: CollectionDetailProps) {
  const { t } = useTranslation();
  const { playBook, playQueue, pause, currentBook, isPlaying, queueActive } = usePlayer();
  const { user } = useAuth();
  const { books: libraryBooks } = useLibrary();

  const progressMap = useMemo(
    () => {
      const m = new Map<string, LibraryItem['progress']>();
      if (user?.mediaProgress) {
        for (const mp of user.mediaProgress) {
          m.set(mp.libraryItemId, mp);
        }
      }
      return m;
    },
    [user]
  );

  const sortedBooks = useMemo(
    () =>
      [...(collection.books ?? [])]
        .map((b) => {
          const progress = b.progress ?? progressMap.get(b.id);
          return progress ? { ...b, progress } : b;
        })
        .sort((a, b) => {
          const aName = a.media.metadata?.title ?? a.name;
          const bName = b.media.metadata?.title ?? b.name;
          return aName.localeCompare(bName);
        }),
    [collection.books, progressMap]
  );

  const collectionBookIds = useMemo(
    () => new Set(sortedBooks.map((b) => b.id)),
    [sortedBooks]
  );

  const isInCollection =
    !!currentBook && queueActive && collectionBookIds.has(currentBook.id);

  const hasProgress = useMemo(
    () => sortedBooks.some(
      (b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0
    ),
    [sortedBooks]
  );

  const showResume = isInCollection || hasProgress;

  useMemo(() => {
    const booksWithProgress = sortedBooks
      .filter((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0)
      .map((b) => ({ id: b.id, name: b.name, currentTime: b.progress!.currentTime }));
    debug('CollectionDetail:', {
      collectionName: collection.name,
      sortedCount: sortedBooks.length,
      hasProgress,
      isInCollection,
      isPlaying,
      queueActive,
      currentBookId: currentBook?.id,
      showResume,
      progressMapSize: progressMap.size,
      booksWithProgress,
    });
  }, [showResume, hasProgress, isInCollection, isPlaying, queueActive, currentBook, sortedBooks, collection.name, progressMap.size]);

  const handlePlayAll = async () => {
    if (isInCollection && isPlaying) {
      pause();
    } else if (isInCollection) {
      const resumeTime = currentBook.progress?.currentTime;
      await playBook(currentBook, resumeTime);
    } else {
      const firstUnfinished = sortedBooks.find(
        (b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0
      );
      const startIndex = firstUnfinished
        ? sortedBooks.indexOf(firstUnfinished)
        : 0;
      await playQueue(sortedBooks, startIndex);
    }
  };

  const buttonLabel =
    isInCollection && isPlaying
      ? t('collections.pauseCollection', 'Pause Collection')
      : showResume
        ? t('collections.resumeCollection', 'Resume Collection')
        : t('collections.playAll', 'Play All');

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>
        ← {t('collections.back', 'Back to Collections')}
      </button>

      <div style={HEADER_STYLE}>
        <SeriesCover books={sortedBooks} size={200} />
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{collection.name}</h1>
          {collection.description && (
            <p style={{ color: '#aaa', fontSize: 14, margin: 0 }}>{collection.description}</p>
          )}
          <p style={COUNT_STYLE}>
            {sortedBooks.length} {sortedBooks.length === 1 ? 'book' : 'books'}
          </p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInCollection && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>

      <BookList
        books={sortedBooks}
        onBookClick={onBookClick}
      />
    </div>
  );
}
