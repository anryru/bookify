import { useMemo, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { SeriesCover } from './SeriesCover';
import { BookList } from '../Book/BookList';
import type { Series, LibraryItem } from '../../types/abs';
import { debug } from '../../utils/debug';

interface SeriesDetailProps {
  series: Series;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

export function SeriesDetail({ series, onBack, onBookClick }: SeriesDetailProps) {
  const { t } = useTranslation();
  const { playBook, playQueue, pause, currentBook, isPlaying, queueActive, queueBookIds } = usePlayer();
  const { books: libraryBooks } = useLibrary();
  const { user } = useAuth();
  const theme = useTheme();

  const progressMap = useMemo(() => {
    const m = new Map<string, LibraryItem['progress']>();
    if (user?.mediaProgress) {
      for (const mp of user.mediaProgress) {
        m.set(mp.libraryItemId, mp);
      }
    }
    return m;
  }, [user]);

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

  const seriesBookIds = useMemo(() => new Set(sortedBooks.map((b) => b.id)), [sortedBooks]);

  const isInSeries = !!currentBook && queueActive && seriesBookIds.has(currentBook.id);

  const hasProgress = useMemo(
    () => sortedBooks.some((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0),
    [sortedBooks]
  );

  const showResume = isInSeries || hasProgress;

  useEffect(() => {
    const booksWithProgress = sortedBooks
      .filter((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0)
      .map((b) => ({ id: b.id, name: b.name, currentTime: b.progress!.currentTime, isFinished: b.progress!.isFinished }));
    debug('SeriesDetail:', {
      seriesName: series.name, sortedCount: sortedBooks.length, hasProgress, isInSeries, isPlaying,
      queueActive, currentBookId: currentBook?.id, showResume, progressMapSize: progressMap.size,
      libraryBooksCount: libraryBooks.length, booksWithProgress,
    });
  }, [showResume, hasProgress, isInSeries, isPlaying, queueActive, currentBook, sortedBooks, series.name, progressMap.size, libraryBooks.length]);

  const handlePlayAll = async () => {
    if (isInSeries && isPlaying) {
      pause();
    } else if (isInSeries) {
      const resumeTime = currentBook.progress?.currentTime;
      await playBook(currentBook, resumeTime);
    } else {
      const firstUnfinished = sortedBooks.find((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0);
      const startIndex = firstUnfinished ? sortedBooks.indexOf(firstUnfinished) : 0;
      await playQueue(sortedBooks, startIndex);
    }
  };

  const buttonLabel =
    isInSeries && isPlaying ? t('series.pauseSeries')
    : showResume ? t('series.resumeSeries')
    : t('series.playAll');

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };

  const BACK_BUTTON_STYLE: CSSProperties = {
    backgroundColor: 'transparent', color: theme.colors.textMuted, border: 'none',
    fontSize: theme.fonts.sizeMd, cursor: 'pointer', padding: 0, marginBottom: 16, display: 'block',
  };

  const HEADER_STYLE: CSSProperties = { display: 'flex', gap: 24, marginBottom: 32 };

  const META_STYLE: CSSProperties = { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 };

  const TITLE_STYLE: CSSProperties = {
    fontSize: theme.fonts.size3xl, fontWeight: 700, margin: 0, color: theme.colors.textSecondary,
  };

  const COUNT_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeMd, color: theme.colors.textMuted, margin: 0,
  };

  const PLAY_ALL_STYLE: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 8,
    backgroundColor: theme.colors.accent, color: theme.colors.accentText,
    border: 'none', borderRadius: 24, padding: '10px 24px',
    fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 8, alignSelf: 'flex-start',
  };

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>
        ← {t('series.back')}
      </button>
      <div style={HEADER_STYLE}>
        <SeriesCover books={sortedBooks} size={200} />
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{series.name}</h1>
          <p style={COUNT_STYLE}>{t('booksCount', { count: sortedBooks.length })}</p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInSeries && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>
      <BookList books={sortedBooks} onBookClick={onBookClick}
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
