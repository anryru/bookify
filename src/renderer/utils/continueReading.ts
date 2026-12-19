import type { LibraryItem, MediaProgress } from '../types/abs';
import { resolveBookProgress } from './libraryFilters';

export function getContinueReadingBooks(
  books: LibraryItem[],
  progressMap: Map<string, MediaProgress>
): LibraryItem[] {
  const readingBooks: LibraryItem[] = [];

  for (const book of books) {
    if (!book.media?.ebookFile) continue;

    const progress = resolveBookProgress(book, progressMap);
    if (!progress) continue;

    const hasLocation = typeof progress.ebookLocation === 'string' && progress.ebookLocation.length > 0;
    const hasProgress = typeof progress.ebookProgress === 'number'
      && Number.isFinite(progress.ebookProgress)
      && progress.ebookProgress > 0;

    if (!hasLocation && !hasProgress) continue;
    if (typeof progress.ebookProgress === 'number' && progress.ebookProgress >= 0.999) continue;

    readingBooks.push({ ...book, progress });
  }

  return readingBooks.sort(
    (a, b) => (b.progress?.lastUpdate ?? 0) - (a.progress?.lastUpdate ?? 0)
  );
}
