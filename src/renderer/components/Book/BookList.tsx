import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useTheme } from '../../theme/ThemeContext';
import { BookCard } from './BookCard';

interface BookListProps {
  books: LibraryItem[];
  title?: string;
  onBookClick?: (book: LibraryItem) => void;
  getBookNumber?: (book: LibraryItem, index: number) => number | string | undefined;
}

export function BookList({ books, title, onBookClick, getBookNumber }: BookListProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const titleStyle: CSSProperties = {
    margin: '0 0 16px 0',
    fontSize: theme.fonts.sizeXl,
    fontWeight: 600,
    color: theme.colors.textSecondary,
  };

  const gridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: 20,
  };

  if (books.length === 0) {
    return (
      <div style={{ padding: '40px 0', color: theme.colors.textFaint, textAlign: 'center', fontSize: theme.fonts.sizeMd }}>
        {t('common.noItems')}
      </div>
    );
  }

  return (
    <div>
      {title && <h2 style={titleStyle}>{title}</h2>}
      <div style={gridStyle}>
        {books.map((book, i) => (
          <BookCard
            key={book.id}
            book={book}
            onClick={onBookClick ? () => onBookClick(book) : undefined}
            bookNumber={getBookNumber?.(book, i)}
          />
        ))}
      </div>
    </div>
  );
}
