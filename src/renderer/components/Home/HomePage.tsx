import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { BookList } from '../Book/BookList';
import type { LibraryItem } from '../../types/abs';

interface HomePageProps {
  onBookClick: (book: LibraryItem) => void;
}

export function HomePage({ onBookClick }: HomePageProps) {
  const { t } = useTranslation();
  const { inProgress, recentlyAdded, loading } = useLibrary();

  if (loading) {
    return <p>{t('home.loading', 'Loading...')}</p>;
  }

  const hasContent = inProgress.length > 0 || recentlyAdded.length > 0;

  if (!hasContent) {
    return (
      <p>{t('home.empty', '\u{1F4DA} Your library is empty or still loading.')}</p>
    );
  }

  return (
    <div>
      {inProgress.length > 0 && (
        <section>
          <h2>{t('home.continueListening', 'Continue Listening')}</h2>
          <BookList books={inProgress} onBookClick={onBookClick} />
        </section>
      )}
      {recentlyAdded.length > 0 && (
        <section>
          <h2>{t('home.recentlyAdded', 'Recently Added')}</h2>
          <BookList books={recentlyAdded} onBookClick={onBookClick} />
        </section>
      )}
    </div>
  );
}
