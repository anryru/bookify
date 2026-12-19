import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { BookList } from '../Book/BookList';
import {
  filterAndSortBooks,
  resolveBookProgress,
  type LibraryFilter,
  type LibrarySort,
  type SortDirection,
} from '../../utils/libraryFilters';
import { buildMediaProgressMap } from '../../utils/collectionProgress';
import type { LibraryItem } from '../../types/abs';

interface LibraryPageProps {
  onBookClick: (book: LibraryItem) => void;
}

const FILTERS: LibraryFilter[] = ['all', 'in-progress', 'finished', 'not-started'];
const SORTS: LibrarySort[] = ['title', 'author', 'series', 'added', 'progress'];

export function LibraryPage({ onBookClick }: LibraryPageProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { user } = useAuth();
  const { books, inProgress, loadingBooks, hasMoreBooks, loadingMore, loadMoreBooks, error } = useLibrary();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sort, setSort] = useState<LibrarySort>('title');
  const [direction, setDirection] = useState<SortDirection>('asc');

  useEffect(() => {
    const isDefaultView = filter === 'all' && sort === 'title' && direction === 'asc';
    if (isDefaultView || !hasMoreBooks || loadingMore || error) return;
    void loadMoreBooks();
  }, [filter, sort, direction, hasMoreBooks, loadingMore, loadMoreBooks, error]);

  const progressMap = useMemo(() => {
    const map = buildMediaProgressMap(user?.mediaProgress);
    for (const book of inProgress) {
      if (book.progress) map.set(book.id, book.progress);
    }
    return map;
  }, [user?.mediaProgress, inProgress]);

  const visibleBooks = useMemo(() => {
    const filtered = filterAndSortBooks(books, {
      filter,
      sort,
      direction,
      progressMap,
    });
    return filtered.map((book) => {
      const progress = resolveBookProgress(book, progressMap);
      return progress && progress !== book.progress ? { ...book, progress } : book;
    });
  }, [books, filter, sort, direction, progressMap]);

  const handleSortChange = (nextSort: LibrarySort) => {
    setSort(nextSort);
    setDirection(nextSort === 'added' || nextSort === 'progress' ? 'desc' : 'asc');
  };

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const TITLE_STYLE: CSSProperties = {
    margin: '0 0 20px 0',
    fontSize: theme.fonts.size2xl,
    fontWeight: 700,
    color: theme.colors.textSecondary,
  };
  const CONTROLS_STYLE: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  };
  const LABEL_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    color: theme.colors.textMuted,
  };
  const SELECT_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textPrimary,
    border: 'none',
    borderRadius: theme.radius.md,
    padding: '7px 10px',
    fontSize: theme.fonts.sizeSm,
    outline: 'none',
    cursor: 'pointer',
  };
  const DIRECTION_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textSecondary,
    border: 'none',
    borderRadius: theme.radius.md,
    padding: '7px 12px',
    fontSize: theme.fonts.sizeSm,
    cursor: 'pointer',
  };

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('sidebar.library')}</h1>

      <div style={CONTROLS_STYLE}>
        <span style={LABEL_STYLE}>{t('library.filterBy')}</span>
        <select
          aria-label={t('library.filterBy')}
          value={filter}
          onChange={(event) => setFilter(event.target.value as LibraryFilter)}
          style={SELECT_STYLE}
        >
          {FILTERS.map((value) => (
            <option key={value} value={value}>
              {t(`library.filter_${value}`)}
            </option>
          ))}
        </select>

        <span style={LABEL_STYLE}>{t('library.sortBy')}</span>
        <select
          aria-label={t('library.sortBy')}
          value={sort}
          onChange={(event) => handleSortChange(event.target.value as LibrarySort)}
          style={SELECT_STYLE}
        >
          {SORTS.map((value) => (
            <option key={value} value={value}>
              {t(`library.sort_${value}`)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setDirection((current) => (current === 'asc' ? 'desc' : 'asc'))}
          style={DIRECTION_STYLE}
          title={direction === 'asc' ? t('library.sortAscending') : t('library.sortDescending')}
          aria-label={direction === 'asc' ? t('library.sortAscending') : t('library.sortDescending')}
        >
          {direction === 'asc' ? '↑' : '↓'}
        </button>
      </div>

      {loadingBooks && books.length === 0 ? (
        <p style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd }}>
          {t('common.loading')}
        </p>
      ) : (
        <BookList
          books={visibleBooks}
          onBookClick={onBookClick}
          infiniteScroll
          hasMore={hasMoreBooks}
          loadingMore={loadingMore}
          onLoadMore={loadMoreBooks}
        />
      )}
    </div>
  );
}
