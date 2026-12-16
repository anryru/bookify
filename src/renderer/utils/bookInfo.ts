import type { LibraryItem } from '../types/abs';

export function getBookTitle(book: LibraryItem | null | undefined): string {
  if (!book) return '';
  return book.media?.displayTitle || book.media?.metadata?.title || book.name || '';
}

export function getBookAuthor(book: LibraryItem | null | undefined): string {
  if (!book) return '';
  return (
    book.media?.displayAuthor ||
    book.author ||
    book.media?.metadata?.authorName ||
    book.media?.metadata?.authors?.[0]?.name ||
    ''
  );
}
