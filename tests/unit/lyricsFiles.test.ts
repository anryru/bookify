import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isAllowedLyricsDirectory,
  isSafeLibraryItemId,
  isSafeLyricsFilename,
  resolveAllowedLyricsPath,
} from '../../src/main/lyricsFiles';

describe('lyrics filesystem boundaries', () => {
  it('allows reading lyrics files inside the configured directory', () => {
    const base = path.join('C:', 'lyrics');
    expect(resolveAllowedLyricsPath(base, path.join(base, 'book-1.json'))).toBe(
      path.resolve(base, 'book-1.json')
    );
  });

  it('blocks traversal, outside paths and unsupported extensions', () => {
    const base = path.join('C:', 'lyrics');
    expect(resolveAllowedLyricsPath(base, path.join(base, '..', 'secret.json'))).toBeNull();
    expect(resolveAllowedLyricsPath(base, path.join('C:', 'other', 'book-1.json'))).toBeNull();
    expect(resolveAllowedLyricsPath(base, path.join(base, 'book-1.exe'))).toBeNull();
  });

  it('allows writes only into the configured directory with a safe filename', () => {
    const base = path.join('C:', 'lyrics');
    expect(isAllowedLyricsDirectory(base, base)).toBe(true);
    expect(isAllowedLyricsDirectory(base, path.join(base, 'subdir'))).toBe(false);
    expect(isSafeLyricsFilename('book-1.booklyrics.json')).toBe(true);
    expect(isSafeLyricsFilename('../book-1.json')).toBe(false);
    expect(isSafeLyricsFilename('nested/book-1.json')).toBe(false);
    expect(isSafeLyricsFilename('book-1.exe')).toBe(false);
  });

  it('allows only simple Audiobookshelf item ids', () => {
    expect(isSafeLibraryItemId('li_abc123')).toBe(true);
    expect(isSafeLibraryItemId('../book')).toBe(false);
    expect(isSafeLibraryItemId('book/1')).toBe(false);
    expect(isSafeLibraryItemId('')).toBe(false);
  });
});
