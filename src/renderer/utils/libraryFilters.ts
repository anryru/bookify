import type { LibraryItem, MediaProgress } from '../types/abs';
import { getBookAuthor, getBookTitle } from './bookInfo';

export type LibraryFilter = 'all' | 'in-progress' | 'finished' | 'not-started';
export type LibrarySort = 'title' | 'author' | 'series' | 'added' | 'progress';
export type SortDirection = 'asc' | 'desc';

export interface LibraryFilterSortOptions {
  filter?: LibraryFilter;
  sort?: LibrarySort;
  direction?: SortDirection;
  progressMap?: Map<string, MediaProgress>;
}

function getSeriesName(book: LibraryItem): string {
  return (
    book.series?.[0]?.name ||
    book.media?.metadata?.series?.[0]?.name ||
    book.media?.metadata?.seriesName ||
    ''
  );
}

function getSeriesSequence(book: LibraryItem): number {
  const raw =
    book.series?.[0]?.sequence ??
    book.media?.metadata?.series?.[0]?.sequence ??
    book.media?.metadata?.seriesName?.match(/#(\d+(?:\.\d+)?)/)?.[1];
  if (raw === undefined || raw === '') return Number.POSITIVE_INFINITY;
  const sequence = Number.parseFloat(raw);
  return Number.isFinite(sequence) ? sequence : Number.POSITIVE_INFINITY;
}

export function resolveBookProgress(
  book: LibraryItem,
  progressMap?: Map<string, MediaProgress>
): MediaProgress | undefined {
  const local = book.progress;
  const external = progressMap?.get(book.id);
  if (local && external) {
    return (external.lastUpdate ?? 0) >= (local.lastUpdate ?? 0) ? external : local;
  }
  return local ?? external;
}

function getProgressValue(book: LibraryItem, progressMap?: Map<string, MediaProgress>): number {
  const progress = resolveBookProgress(book, progressMap);
  if (progress?.isFinished) return 1;
  if (!progress) return 0;
  return Math.min(1, Math.max(0, progress.progress || 0));
}

function matchesFilter(
  book: LibraryItem,
  filter: LibraryFilter,
  progressMap?: Map<string, MediaProgress>
): boolean {
  const progress = resolveBookProgress(book, progressMap);
  const finished = progress?.isFinished === true;
  const inProgress = !finished && !!progress && (progress.currentTime > 0 || progress.progress > 0);

  switch (filter) {
    case 'in-progress':
      return inProgress;
    case 'finished':
      return finished;
    case 'not-started':
      return !finished && !inProgress;
    case 'all':
    default:
      return true;
  }
}

export function filterAndSortBooks(
  books: LibraryItem[],
  options: LibraryFilterSortOptions = {}
): LibraryItem[] {
  const filter = options.filter ?? 'all';
  const sort = options.sort ?? 'title';
  const direction = options.direction ?? 'asc';
  const progressMap = options.progressMap;
  const factor = direction === 'desc' ? -1 : 1;

  const compare = (a: LibraryItem, b: LibraryItem): number => {
    switch (sort) {
      case 'author':
        return (
          getBookAuthor(a).localeCompare(getBookAuthor(b)) * factor ||
          getBookTitle(a).localeCompare(getBookTitle(b))
        );
      case 'series': {
        const nameComparison =
          getSeriesName(a).localeCompare(getSeriesName(b)) * factor;
        if (nameComparison !== 0) return nameComparison;
        const sequenceComparison =
          (getSeriesSequence(a) - getSeriesSequence(b)) * factor;
        return sequenceComparison || getBookTitle(a).localeCompare(getBookTitle(b));
      }
      case 'added': {
        const dateComparison = ((a.addedAt ?? 0) - (b.addedAt ?? 0)) * factor;
        return dateComparison || getBookTitle(a).localeCompare(getBookTitle(b));
      }
      case 'progress': {
        const progressComparison =
          (getProgressValue(a, progressMap) - getProgressValue(b, progressMap)) * factor;
        return progressComparison || getBookTitle(a).localeCompare(getBookTitle(b));
      }
      case 'title':
      default:
        return (
          getBookTitle(a).localeCompare(getBookTitle(b)) * factor ||
          getBookAuthor(a).localeCompare(getBookAuthor(b))
        );
    }
  };

  return books.filter((book) => matchesFilter(book, filter, progressMap)).sort(compare);
}
