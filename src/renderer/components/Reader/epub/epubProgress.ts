import type { EpubReadingProgress } from './epubTypes';

const EPUB_PROGRESS_STORAGE_PREFIX = 'bookify_epub_progress_';

export function loadReadingProgress(itemId: string): EpubReadingProgress | null {
  try {
    const raw = localStorage.getItem(`${EPUB_PROGRESS_STORAGE_PREFIX}${itemId}`);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.section !== 'number' || typeof parsed.scrollTop !== 'number') {
      return null;
    }

    return {
      section: parsed.section,
      scrollTop: parsed.scrollTop,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function saveReadingProgress(itemId: string, progress: EpubReadingProgress): void {
  try {
    localStorage.setItem(
      `${EPUB_PROGRESS_STORAGE_PREFIX}${itemId}`,
      JSON.stringify(progress)
    );
  } catch {
    // Reading can continue if local persistence is unavailable.
  }
}
