import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useTheme } from '../../theme/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import { BookCard } from './BookCard';

const CARDS_PER_ROW = 6;
const VISIBLE_ROWS = 5;
const PAGE_SIZE = CARDS_PER_ROW * VISIBLE_ROWS;

interface BookListProps {
  books: LibraryItem[];
  title?: string;
  onBookClick?: (book: LibraryItem) => void;
  getBookNumber?: (book: LibraryItem, index: number) => number | string | undefined;
  paginate?: boolean;
}

export function BookList({ books, title, onBookClick, getBookNumber, paginate }: BookListProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings } = useSettings();
  const [page, setPage] = useState(0);

  const titleStyle: CSSProperties = {
    margin: '0 0 16px 0',
    fontSize: theme.fonts.sizeXl,
    fontWeight: 600,
    color: theme.colors.textSecondary,
  };

  const isComfortable = settings.gridDensity === 'comfortable';

  let gridStyle: CSSProperties;
  if (paginate) {
    gridStyle = { display: 'grid', gridTemplateColumns: `repeat(${CARDS_PER_ROW}, minmax(0, 1fr))`, gap: 20 };
  } else if (isComfortable) {
    gridStyle = { display: 'grid', gridTemplateColumns: `repeat(${CARDS_PER_ROW}, minmax(0, 1fr))`, gap: 20 };
  } else {
    gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 20 };
  }

  const totalPages = paginate ? Math.ceil(books.length / PAGE_SIZE) : 1;
  const visibleBooks = paginate ? books.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) : books;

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
        {visibleBooks.map((book, i) => (
          <BookCard
            key={book.id}
            book={book}
            onClick={onBookClick ? () => onBookClick(book) : undefined}
            bookNumber={getBookNumber?.(book, page * PAGE_SIZE + i)}
          />
        ))}
      </div>
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 16 }}>
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            style={{
              background: 'none', border: 'none', color: page === 0 ? theme.colors.textFaint : theme.colors.accent,
              cursor: page === 0 ? 'default' : 'pointer', fontSize: 18, padding: '4px 8px',
            }}
          >
            ‹
          </button>
          {Array.from({ length: totalPages }, (_, i) => (
            <button
              key={i}
              onClick={() => setPage(i)}
              style={{
                background: 'none', border: 'none',
                color: i === page ? theme.colors.accent : theme.colors.textMuted,
                cursor: 'pointer', fontSize: 13, padding: '4px 6px',
                fontWeight: i === page ? 700 : 400,
              }}
            >
              {i + 1}
            </button>
          ))}
          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page === totalPages - 1}
            style={{
              background: 'none', border: 'none',
              color: page === totalPages - 1 ? theme.colors.textFaint : theme.colors.accent,
              cursor: page === totalPages - 1 ? 'default' : 'pointer', fontSize: 18, padding: '4px 8px',
            }}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
