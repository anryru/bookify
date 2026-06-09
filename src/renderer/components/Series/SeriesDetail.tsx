import { useMemo, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { SeriesCover } from './SeriesCover';
import { BookList } from '../Book/BookList';
import type { Series, LibraryItem } from '../../types/abs';
import { debug } from '../../utils/debug';

interface SeriesDetailProps {
  series: Series;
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

export function SeriesDetail({ series, onBack, onBookClick }: SeriesDetailProps) {
  const { t } = useTranslation();
  const { playBook, playQueue, pause, currentBook, isPlaying, queueActive, queueBookIds } = usePlayer();
  const { books: libraryBooks } = useLibrary();
  const { user } = useAuth();

  // Build a progress map from user.mediaProgress (library items are minified — no progress)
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

  const getBookSequence = (book: LibraryItem): number => {
    const seq = book.series?.[0]?.sequence;
    if (seq !== undefined && seq !== '') {
      const n = parseFloat(seq);
      if (!isNaN(n)) return n;
    }
    const seriesName = book.media.metadata?.seriesName ?? '';
    const match = seriesName.match(/#(\d+(?:\.\d+)?)/);
    if (match) {
      const n = parseFloat(match[1]);
      if (!isNaN(n)) return n;
    }
    return Infinity;
  };

  const sortedBooks = useMemo(
    () =>
      [...(series.books ?? [])]
        .map((b) => {
          // Enrich with progress from full library items
          const progress = b.progress ?? progressMap.get(b.id);
          return progress ? { ...b, progress } : b;
        })
        .sort((a, b) => {
          const aSeq = getBookSequence(a);
          const bSeq = getBookSequence(b);
          if (aSeq !== bSeq) return aSeq - bSeq;
          const aName = a.media.metadata?.title ?? a.name;
          const bName = b.media.metadata?.title ?? b.name;
          return aName.localeCompare(bName);
        }),
    [series.books, progressMap]
  );

  const seriesBookIds = useMemo(
    () => new Set(sortedBooks.map((b) => b.id)),
    [sortedBooks]
  );

  const isInSeries =
    !!currentBook && queueActive && seriesBookIds.has(currentBook.id);

  const hasProgress = useMemo(
    () => sortedBooks.some(
      (b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0
    ),
    [sortedBooks]
  );

  const showResume = isInSeries || hasProgress;

  useEffect(() => {
    const booksWithProgress = sortedBooks
      .filter((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0)
      .map((b) => ({ id: b.id, name: b.name, currentTime: b.progress!.currentTime, isFinished: b.progress!.isFinished }));
    debug('SeriesDetail:', {
      seriesName: series.name,
      sortedCount: sortedBooks.length,
      hasProgress,
      isInSeries,
      isPlaying,
      queueActive,
      currentBookId: currentBook?.id,
      showResume,
      progressMapSize: progressMap.size,
      libraryBooksCount: libraryBooks.length,
      booksWithProgress,
    });
  }, [showResume, hasProgress, isInSeries, isPlaying, queueActive, currentBook, sortedBooks, series.name, progressMap.size, libraryBooks.length]);

  const handlePlayAll = async () => {
    if (isInSeries && isPlaying) {
      pause();
    } else if (isInSeries) {
      // Queue active for this series, paused — resume current book
      const resumeTime = currentBook.progress?.currentTime;
      await playBook(currentBook, resumeTime);
    } else {
      // Start from first unfinished book (or beginning)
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
    isInSeries && isPlaying
      ? t('series.pauseSeries', 'Pause Series')
      : showResume
        ? t('series.resumeSeries', 'Resume Series')
        : t('series.playAll', 'Play All');

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>
        ← {t('series.back', 'Back to Series')}
      </button>

      <div style={HEADER_STYLE}>
        <SeriesCover books={sortedBooks} size={200} />
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{series.name}</h1>
          <p style={COUNT_STYLE}>
            {sortedBooks.length} {sortedBooks.length === 1 ? 'book' : 'books'}
          </p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInSeries && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>

      <BookList
        books={sortedBooks}
        onBookClick={onBookClick}
        getBookNumber={(book) => {
          const seq = book.series?.[0]?.sequence;
          if (seq !== undefined && seq !== '') return seq;
          const seriesName = book.media.metadata?.seriesName ?? '';
          const match = seriesName.match(/#(\d+(?:\.\d+)?)/);
          if (match) return match[1];
          return undefined;
        }}
      />
    </div>
  );
}
