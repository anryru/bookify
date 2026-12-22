import type {
  BookLyricsChapter,
  BookLyricsData,
  BookLyricsWord,
} from '../../shared/bookLyrics';
import type { MiniPlayerLyric } from '../../shared/miniPlayer';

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

const SENTENCE_END = /[.!?…]["'»”’)\]]*$/u;
const ATTACHED_PUNCTUATION = /^[,.;:!?…)»”’\]]/u;
const MAX_LYRIC_LINE_WORDS = 36;
const MAX_LYRIC_LINE_CHARS = 220;

function joinLyricWords(words: BookLyricsWord[]): string {
  let text = '';
  for (const word of words) {
    const value = word.w.trim();
    if (!value) continue;
    if (!text) {
      text = value;
    } else if (ATTACHED_PUNCTUATION.test(value)) {
      text += value;
    } else {
      text += ` ${value}`;
    }
  }
  return text.trim();
}

function findLyricsChapterAt(
  data: BookLyricsData,
  currentTime: number
): BookLyricsChapter | null {
  let low = 0;
  let high = data.chapters.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (data.chapters[mid].start <= currentTime) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (found < 0) return null;

  const chapter = data.chapters[found];
  if (chapter.end > chapter.start && currentTime >= chapter.end) return null;
  return chapter;
}

function getBookLyricFragment(
  data: BookLyricsData,
  currentTime: number
): MiniPlayerLyric | null {
  const chapter = findLyricsChapterAt(data, currentTime);
  if (!chapter || chapter.words.length === 0) return null;

  // The active word is the last word whose start time has been reached.
  let low = 0;
  let high = chapter.words.length - 1;
  let active = -1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (chapter.words[mid].s <= currentTime) {
      active = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (active < 0) return null;

  const words = chapter.words;
  let start = active;
  let end = active;
  let length = words[active].w.length;

  // Keep the whole current sentence when it fits the ticker limits.
  while (start > 0 && active - start < MAX_LYRIC_LINE_WORDS) {
    const previous = words[start - 1];
    if (SENTENCE_END.test(previous.w.trim())) break;
    const nextLength = length + previous.w.length + 1;
    if (nextLength > MAX_LYRIC_LINE_CHARS) break;
    start -= 1;
    length = nextLength;
  }

  while (end < words.length - 1 && end - start + 1 < MAX_LYRIC_LINE_WORDS) {
    if (SENTENCE_END.test(words[end].w.trim())) break;
    const next = words[end + 1];
    const nextLength = length + next.w.length + 1;
    if (nextLength > MAX_LYRIC_LINE_CHARS) break;
    end += 1;
    length = nextLength;
  }

  const fragment = words.slice(start, end + 1);
  return {
    text: joinLyricWords(fragment),
    words: fragment.map((word) => word.w),
    activeWordIndex: active - start,
  };
}

/**
 * Returns the lyric fragment that should be shown as the mini-player ticker.
 * Legacy lyrics use whole timed lines; synced lyrics use the current sentence
 * plus the active word index for word-level highlighting.
 */
export function getCurrentLyricFragment(
  content: LyricsContent | null | undefined,
  currentTime: number
): MiniPlayerLyric | null {
  if (!content || !Number.isFinite(currentTime)) return null;

  if (isBookLyricsData(content)) {
    return getBookLyricFragment(content, currentTime);
  }

  if (!Array.isArray(content.lines) || content.lines.length === 0) return null;
  const index = getCurrentLyricIndex(content.lines, currentTime);
  if (index < 0) return null;

  const text = content.lines[index].text.trim();
  if (!text) return null;
  return { text, words: [], activeWordIndex: -1 };
}

export function getCurrentLyricLine(
  content: LyricsContent | null | undefined,
  currentTime: number
): string {
  return getCurrentLyricFragment(content, currentTime)?.text ?? '';
}
