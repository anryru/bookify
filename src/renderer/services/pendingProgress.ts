export const PENDING_PROGRESS_KEY = 'bookify_pending_progress';

export interface PendingProgress {
  libraryItemId: string;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export function loadPendingProgress(): PendingProgress | null {
  try {
    const raw = localStorage.getItem(PENDING_PROGRESS_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PendingProgress> | null;
    if (
      !parsed ||
      typeof parsed.libraryItemId !== 'string' ||
      typeof parsed.currentTime !== 'number' ||
      typeof parsed.duration !== 'number'
    ) {
      return null;
    }

    return {
      libraryItemId: parsed.libraryItemId,
      currentTime: parsed.currentTime,
      duration: parsed.duration,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function savePendingProgress(progress: PendingProgress): void {
  try {
    localStorage.setItem(PENDING_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Progress could not be stored; the quit flow still reports the network error.
  }
}

export function clearPendingProgress(): void {
  try {
    localStorage.removeItem(PENDING_PROGRESS_KEY);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
