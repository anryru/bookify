import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useTheme } from '../../theme/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import { BookCard } from './BookCard';

const CARDS_PER_ROW = 6;
const VISIBLE_ROWS = 5;
const PAGE_SIZE = CARDS_PER_ROW * VISIBLE_ROWS;
const VIRTUALIZE_THRESHOLD = 100;
const COMPACT_MIN_CARD_WIDTH = 160;
const GRID_GAP = 20;

interface BookListProps {
  books: LibraryItem[];
  title?: string;
  onBookClick?: (book: LibraryItem) => void;
  getBookNumber?: (book: LibraryItem, index: number) => number | string | undefined;
  paginate?: boolean;
  infiniteScroll?: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  progressMode?: 'audio' | 'ebook';
}

export function BookList({
  books,
  title,
  onBookClick,
  getBookNumber,
  paginate,
  infiniteScroll,
  hasMore,
  loadingMore,
  onLoadMore,
  progressMode,
}: BookListProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings } = useSettings();
  const [page, setPage] = useState(0);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const virtualContainerRef = useRef<HTMLDivElement>(null);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [scrollMargin, setScrollMargin] = useState(0);

  useEffect(() => {
    const nearestScrollContainer = listRef.current?.closest('[data-book-scroll]');
    setScrollElement(
      nearestScrollContainer instanceof HTMLElement
        ? nearestScrollContainer
        : document.documentElement
    );
  }, []);

  useEffect(() => {
    if (!scrollElement) return;

    const updateWidth = () => setViewportWidth(scrollElement.clientWidth);
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(scrollElement);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [scrollElement]);

  // Infinite scroll: observe sentinel element
  const handleIntersect = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const entry = entries[0];
      if (entry.isIntersecting && hasMore && !loadingMore && onLoadMore) {
        onLoadMore();
      }
    },
    [hasMore, loadingMore, onLoadMore]
  );

  useEffect(() => {
    if (!infiniteScroll || !sentinelRef.current) return;

    const observer = new IntersectionObserver(handleIntersect, {
      root: null,
      rootMargin: '200px', // start loading 200px before reaching the bottom
      threshold: 0,
    });

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [infiniteScroll, handleIntersect, books.length]);

  const titleStyle: CSSProperties = {
    margin: '0 0 16px 0',
    fontSize: theme.fonts.sizeXl,
    fontWeight: 600,
    color: theme.colors.textSecondary,
  };

  const isComfortable = settings.gridDensity === 'comfortable';
  const shouldVirtualize = !paginate && books.length > VIRTUALIZE_THRESHOLD;
  const effectiveWidth = viewportWidth || 1200;
  const columns = paginate || isComfortable
    ? CARDS_PER_ROW
    : Math.max(
        2,
        Math.min(
          12,
          Math.floor((effectiveWidth + GRID_GAP) / (COMPACT_MIN_CARD_WIDTH + GRID_GAP))
        )
      );
  const rowCount = Math.ceil(books.length / columns);
  const rowVirtualizer = useVirtualizer({
    count: shouldVirtualize ? rowCount : 0,
    getScrollElement: () => scrollElement,
    estimateSize: () => 320,
    overscan: 3,
    scrollMargin,
  });
  const virtualRows = rowVirtualizer.getVirtualItems();

  useEffect(() => {
    if (!scrollElement || !shouldVirtualize) return;
    const container = virtualContainerRef.current;
    if (!container) return;

    const nextMargin = Math.max(
      0,
      container.getBoundingClientRect().top -
        scrollElement.getBoundingClientRect().top +
        scrollElement.scrollTop
    );
    setScrollMargin((previous) => (Math.abs(previous - nextMargin) < 1 ? previous : nextMargin));
  }, [scrollElement, shouldVirtualize, books.length, viewportWidth]);

  useEffect(() => {
    if (shouldVirtualize) rowVirtualizer.measure();
  }, [columns, shouldVirtualize, rowVirtualizer]);

  let gridStyle: CSSProperties;
  if (paginate) {
    gridStyle = {
      display: 'grid',
      gridTemplateColumns: `repeat(${CARDS_PER_ROW}, minmax(0, 1fr))`,
      gap: GRID_GAP,
    };
  } else if (isComfortable) {
    gridStyle = {
      display: 'grid',
      gridTemplateColumns: `repeat(${CARDS_PER_ROW}, minmax(0, 1fr))`,
      gap: GRID_GAP,
    };
  } else {
    gridStyle = {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
      gap: GRID_GAP,
    };
  }

  const totalPages = paginate ? Math.ceil(books.length / PAGE_SIZE) : 1;
  const visibleBooks = paginate ? books.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) : books;

  if (books.length === 0) {
    return (
      <div ref={listRef}>
        <div style={{ padding: '40px 0', color: theme.colors.textFaint, textAlign: 'center', fontSize: theme.fonts.sizeMd }}>
          {loadingMore ? '' : t('common.noItems')}
        </div>
        {infiniteScroll && (
          <div ref={sentinelRef} style={{ display: 'flex', justifyContent: 'center', padding: '24px 0' }}>
            {loadingMore && (
              <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeSm }}>
                {t('common.loading')}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={listRef}>
      {title && <h2 style={titleStyle}>{title}</h2>}
      {shouldVirtualize ? (
        <div
          ref={virtualContainerRef}
          style={{ height: rowVirtualizer.getTotalSize(), position: 'relative' }}
        >
          {virtualRows.map((virtualRow) => {
            const rowStart = virtualRow.index * columns;
            const rowBooks = books.slice(rowStart, rowStart + columns);

            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={rowVirtualizer.measureElement}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualRow.start - scrollMargin}px)`,
                  paddingBottom: GRID_GAP,
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    gap: GRID_GAP,
                  }}
                >
                  {rowBooks.map((book, columnIndex) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      onClick={onBookClick ? () => onBookClick(book) : undefined}
                      bookNumber={getBookNumber?.(book, rowStart + columnIndex)}
                      progressMode={progressMode}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={gridStyle}>
          {visibleBooks.map((book, i) => (
            <BookCard
              key={book.id}
              book={book}
              onClick={onBookClick ? () => onBookClick(book) : undefined}
              bookNumber={getBookNumber?.(book, paginate ? page * PAGE_SIZE + i : i)}
              progressMode={progressMode}
            />
          ))}
        </div>
      )}

      {/* Pagination controls (only when paginate=true, e.g. SearchPage) */}
      {totalPages > 1 && paginate && (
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

      {/* Infinite scroll sentinel + loading indicator */}
      {infiniteScroll && (
        <div ref={sentinelRef} style={{ display: 'flex', justifyContent: 'center', padding: '24px 0' }}>
          {loadingMore && (
            <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeSm }}>
              {t('common.loading')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
