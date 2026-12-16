import type { MediaProgress } from '../types/abs';

type LibraryProgressListener = (bookId: string, progress: MediaProgress) => void;

let listener: LibraryProgressListener | null = null;

export function registerLibraryProgressListener(next: LibraryProgressListener | null): void {
  listener = next;
}

export function notifyLibraryProgress(bookId: string, progress: MediaProgress): void {
  listener?.(bookId, progress);
}
