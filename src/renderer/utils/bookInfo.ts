import type { Author, LibraryItem } from '../types/abs';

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

function normalizeAuthorName(name: string): string {
  return name.trim().toLowerCase();
}

export function resolveBookAuthor(
  book: LibraryItem,
  authors: Author[]
): Author | null {
  const metadataAuthor = book.media?.metadata?.authors?.[0];
  const name = metadataAuthor?.name?.trim() || getBookAuthor(book).trim();
  if (!name) return null;

  if (metadataAuthor?.id) {
    const byId = authors.find((author) => author.id === metadataAuthor.id);
    if (byId) return byId;
  }

  const normalized = normalizeAuthorName(name);
  const byName = authors.find(
    (author) => normalizeAuthorName(author.name) === normalized
  );
  if (byName) return byName;

  return { id: metadataAuthor?.id ?? '', name };
}
