import type {
  BookLyricsChapter,
  BookLyricsData,
  BookLyricsWord,
} from '../../shared/bookLyrics';

export type { BookLyricsChapter, BookLyricsData, BookLyricsWord };

export interface LyricsLine {
  start: number;
  end: number;
  text: string;
}

export interface LyricsData {
  title: string;
  language: string;
  lines: LyricsLine[];
}

export type LyricsContent = LyricsData | BookLyricsData;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isBookLyricsWord(value: unknown): value is BookLyricsWord {
  if (!value || typeof value !== 'object') return false;
  const word = value as Partial<BookLyricsWord>;
  return (
    typeof word.w === 'string' &&
    word.w.length > 0 &&
    isFiniteNumber(word.s) &&
    isFiniteNumber(word.e)
  );
}

function isBookLyricsChapter(value: unknown): value is BookLyricsChapter {
  if (!value || typeof value !== 'object') return false;
  const chapter = value as Partial<BookLyricsChapter>;
  return Array.isArray(chapter.words) && chapter.words.every(isBookLyricsWord);
}

export function isBookLyricsData(value: unknown): value is BookLyricsData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<BookLyricsData>;
  return (
    Array.isArray(data.chapters) &&
    data.chapters.length > 0 &&
    data.chapters.every(isBookLyricsChapter)
  );
}

export function parseBookLyrics(data: unknown): BookLyricsData | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Partial<BookLyricsData>;
  if (!Array.isArray(raw.chapters) || raw.chapters.length === 0) return null;
  if (!raw.chapters.every(isBookLyricsChapter)) return null;

  return {
    version: typeof raw.version === 'string' ? raw.version : '1.0',
    libraryItemId: typeof raw.libraryItemId === 'string' ? raw.libraryItemId : '',
    language: typeof raw.language === 'string' ? raw.language : 'und',
    generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt : '',
    chapters: raw.chapters,
  };
}

export async function loadLyrics(lyricsPath: string): Promise<LyricsContent | null> {
  if (!lyricsPath) return null;

  try {
    const result = await window.api.lyrics.read(lyricsPath);
    if (result.success && result.data) {
      const parsed = JSON.parse(result.data);

      if (parsed && Array.isArray(parsed.chapters)) {
        return parseBookLyrics(parsed);
      }

      if (parsed.lines && Array.isArray(parsed.lines)) {
        return {
          title: parsed.title || '',
          language: parsed.language || 'en',
          lines: parsed.lines,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Loads syncer-generated lyrics for a book first, then falls back to the
 * legacy manually imported JSON file.
 */
export async function loadBookLyrics(
  dir: string,
  bookId: string
): Promise<LyricsContent | null> {
  if (!dir || !bookId) return null;

  const normalizedDir = dir.replace(/[\\/]+$/, '');
  const generated = await loadLyrics(`${normalizedDir}/${bookId}.booklyrics.json`);
  if (generated) {
    return generated;
  }

  return loadLyrics(`${normalizedDir}/${bookId}.json`);
}

export async function saveLyrics(dir: string, filename: string, data: LyricsData): Promise<boolean> {
  try {
    const content = JSON.stringify({ title: data.title, language: data.language, lines: data.lines }, null, 2);
    const result = await window.api.lyrics.write(dir, filename, content);
    return result.success;
  } catch (err) {
    console.error('[saveLyrics] error:', err);
    return false;
  }
}

export function getCurrentLyricIndex(lines: LyricsLine[], currentTime: number): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (currentTime >= lines[i].start) {
      return i;
    }
  }
  return -1;
}
