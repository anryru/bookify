import type { LibraryItem } from '../types/abs';

function getBookSequence(book: LibraryItem): number {
  const seq = book.series?.[0]?.sequence;
  if (seq !== undefined && seq !== '') {
    const n = parseFloat(seq);
    if (!isNaN(n)) return n;
  }
  const seriesName = book.media.metadata?.seriesName ?? '';
  const match = seriesName.match(/#(\d+(?:\.\d+)?)/);
  if (match) {
    const n = parseFloat(match[1]);
    if (!isNaN(n)) return n;
  }
  return Infinity;
}

export function prepareGroupBooks(
  books: LibraryItem[],
  progressMap: Map<string, LibraryItem['progress']>
): LibraryItem[] {
  return books
    .map((book) => {
      const progress = book.progress ?? progressMap.get(book.id);
      return progress ? { ...book, progress } : book;
    })
    .sort((a, b) => {
      const aSeq = getBookSequence(a);
      const bSeq = getBookSequence(b);
      if (aSeq !== bSeq) return aSeq - bSeq;
      const aName = a.media.displayTitle ?? a.media.metadata?.title ?? a.name ?? '';
      const bName = b.media.displayTitle ?? b.media.metadata?.title ?? b.name ?? '';
      return aName.localeCompare(bName);
    });
}
