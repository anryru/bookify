import type { LibraryItem, MediaProgress } from '../types/abs';

export interface CollectionProgress {
  totalBooks: number;
  finishedBooks: number;
  startedBooks: number;
  totalSeconds: number;
  listenedSeconds: number;
  percent: number;
}

export function buildMediaProgressMap(
  progressList: MediaProgress[] | undefined
): Map<string, MediaProgress> {
  const map = new Map<string, MediaProgress>();
  if (!progressList) return map;
  for (const progress of progressList) {
    map.set(progress.libraryItemId, progress);
  }
  return map;
}

export function calculateCollectionProgress(
  books: LibraryItem[],
  progressMap: Map<string, MediaProgress> = new Map()
): CollectionProgress {
  let finishedBooks = 0;
  let startedBooks = 0;
  let totalSeconds = 0;
  let listenedSeconds = 0;

  for (const book of books) {
    const progress = book.progress ?? progressMap.get(book.id);
    const duration = Math.max(
      0,
      book.media?.duration || progress?.duration || 0
    );
    totalSeconds += duration;

    if (progress?.isFinished) {
      finishedBooks += 1;
      startedBooks += 1;
      listenedSeconds += duration;
      continue;
    }

    const listened = Math.min(Math.max(0, progress?.currentTime ?? 0), duration);
    if (listened > 0) {
      startedBooks += 1;
      listenedSeconds += listened;
    }
  }

  let percent = 0;
  if (totalSeconds > 0) {
    percent = Math.min(1, listenedSeconds / totalSeconds);
  } else if (books.length > 0) {
    percent = finishedBooks / books.length;
  }

  return {
    totalBooks: books.length,
    finishedBooks,
    startedBooks,
    totalSeconds,
    listenedSeconds,
    percent,
  };
}
