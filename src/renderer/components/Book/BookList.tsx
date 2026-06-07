import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { BookCard } from './BookCard';

interface BookListProps {
  books: LibraryItem[];
  title?: string;
  onBookClick?: (book: LibraryItem) => void;
  getBookNumber?: (book: LibraryItem, index: number) => number | string | undefined;
}

const titleStyle: CSSProperties = {
  margin: '0 0 16px 0',
  fontSize: 20,
  fontWeight: 600,
  color: '#e0e0e0',
};

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
  gap: 20,
};

export function BookList({ books, title, onBookClick, getBookNumber }: BookListProps) {
  if (books.length === 0) {
    return (
      <div style={{ padding: '40px 0', color: '#666', textAlign: 'center', fontSize: 14 }}>
        No items yet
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
