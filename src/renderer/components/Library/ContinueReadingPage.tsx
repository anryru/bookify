import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { BookList } from '../Book/BookList';
import { useContinueReadingBooks } from '../../hooks/useContinueReading';
import type { LibraryItem } from '../../types/abs';

interface ContinueReadingPageProps {
  onBookClick: (book: LibraryItem) => void;
}

export function ContinueReadingPage({ onBookClick }: ContinueReadingPageProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const {
    loadingBooks,
    hasMoreBooks,
    loadingMore,
    loadMoreBooks,
    error,
  } = useLibrary();
  const readingBooks = useContinueReadingBooks();

  useEffect(() => {
    if (!hasMoreBooks || loadingMore || error) return;
    void loadMoreBooks();
  }, [hasMoreBooks, loadingMore, error, loadMoreBooks]);

  const titleStyle: CSSProperties = {
    margin: '0 0 20px 0',
    fontSize: theme.fonts.size2xl,
    fontWeight: 700,
    color: theme.colors.textSecondary,
  };

  if (loadingBooks && readingBooks.length === 0) {
    return (
      <div style={{ padding: '24px 32px' }}>
        <h1 style={titleStyle}>{t('sidebar.continueReading')}</h1>
        <p style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd }}>{t('common.loading')}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px 32px' }}>
      <h1 style={titleStyle}>{t('sidebar.continueReading')}</h1>
      <BookList
        books={readingBooks}
        onBookClick={onBookClick}
        progressMode="ebook"
        infiniteScroll
        hasMore={hasMoreBooks}
        loadingMore={loadingMore}
        onLoadMore={loadMoreBooks}
      />
    </div>
  );
}
