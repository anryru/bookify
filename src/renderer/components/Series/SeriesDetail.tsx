import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerPlayback } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { SeriesCover } from './SeriesCover';
import { BookList } from '../Book/BookList';
import type { Series, LibraryItem } from '../../types/abs';
import { buildMediaProgressMap, calculateCollectionProgress } from '../../utils/collectionProgress';

interface SeriesDetailProps {
  series: Series;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

export function SeriesDetail({ series, onBack, onBookClick }: SeriesDetailProps) {
  const { t } = useTranslation();
  const { playBook, playQueue, pause, currentBook, isPlaying } = usePlayerPlayback();
  const { user } = useAuth();
  const theme = useTheme();

  const progressMap = useMemo(
    () => buildMediaProgressMap(user?.mediaProgress),
    [user?.mediaProgress]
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

  const seriesProgress = useMemo(
    () => calculateCollectionProgress(sortedBooks, progressMap),
    [sortedBooks, progressMap]
  );

  const seriesBookIds = useMemo(() => new Set(sortedBooks.map((b) => b.id)), [sortedBooks]);

  const isInSeries = !!currentBook && seriesBookIds.has(currentBook.id);

  const hasProgress = useMemo(
    () => sortedBooks.some((b) => b.progress && !b.progress.isFinished && b.progress.currentTime > 0),
    [sortedBooks]
  );

  const showResume = isInSeries || hasProgress;

  const handlePlayAll = async () => {
    if (isInSeries && isPlaying) {
      pause();
    } else if (isInSeries) {
      await playBook(currentBook);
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

  const PROGRESS_WRAP_STYLE: CSSProperties = {
    width: 240,
    maxWidth: '100%',
  };

  const PROGRESS_TRACK_STYLE: CSSProperties = {
    height: 4,
    marginTop: 8,
    borderRadius: 2,
    backgroundColor: theme.colors.borderLight,
    overflow: 'hidden',
  };

  const PROGRESS_TEXT_STYLE: CSSProperties = {
    margin: '6px 0 0 0',
    fontSize: 11,
    color: theme.colors.textFaint,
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
          {seriesProgress.startedBooks > 0 && (
            <div style={PROGRESS_WRAP_STYLE}>
              <div
                style={PROGRESS_TRACK_STYLE}
                role="progressbar"
                aria-label={series.name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(seriesProgress.percent * 100)}
              >
                <div
                  style={{
                    width: `${seriesProgress.percent * 100}%`,
                    height: '100%',
                    backgroundColor: theme.colors.accent,
                  }}
                />
              </div>
              <p style={PROGRESS_TEXT_STYLE}>
                {seriesProgress.finishedBooks}/{seriesProgress.totalBooks} · {Math.round(seriesProgress.percent * 100)}%
              </p>
            </div>
          )}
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
