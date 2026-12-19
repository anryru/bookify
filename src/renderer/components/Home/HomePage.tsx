import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { BookList } from '../Book/BookList';
import { useContinueReadingBooks } from '../../hooks/useContinueReading';
import { BookLoader } from '../BookLoader';
import type { LibraryItem } from '../../types/abs';

interface HomePageProps {
  onBookClick: (book: LibraryItem) => void;
}

export function HomePage({ onBookClick }: HomePageProps) {
  const { t } = useTranslation();
  const { inProgress, recentlyAdded, loadingBooks, hasMoreBooks, loadingMore, loadMoreBooks } = useLibrary();
  const continueReading = useContinueReadingBooks();

  if (loadingBooks) {
    return <BookLoader size="lg" centered />;
  }

  const hasContent = inProgress.length > 0 || continueReading.length > 0 || recentlyAdded.length > 0;

  if (!hasContent) {
    return (
      <p>{t('home.empty')}</p>
    );
  }

  return (
    <div style={{ padding: '24px 32px' }}>
      {inProgress.length > 0 && (
        <section>
          <h2>{t('home.continueListening')}</h2>
          <BookList books={inProgress} onBookClick={onBookClick} />
        </section>
      )}
      {continueReading.length > 0 && (
        <section>
          <h2>{t('home.continueReading')}</h2>
          <BookList books={continueReading} onBookClick={onBookClick} progressMode="ebook" />
        </section>
      )}
      {recentlyAdded.length > 0 && (
        <section>
          <h2>{t('home.recentlyAdded')}</h2>
          <BookList
            books={recentlyAdded}
            onBookClick={onBookClick}
            infiniteScroll
            hasMore={hasMoreBooks}
            loadingMore={loadingMore}
            onLoadMore={loadMoreBooks}
          />
        </section>
      )}
    </div>
  );
}
