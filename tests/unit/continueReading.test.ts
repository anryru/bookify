import { describe, expect, it } from 'vitest';
import type { LibraryItem, MediaProgress } from '../../src/renderer/types/abs';
import { getContinueReadingBooks } from '../../src/renderer/utils/continueReading';

function makeBook(id: string, hasEbook = true): LibraryItem {
  return {
    id,
    name: id,
    media: {
      duration: 100,
      size: 0,
      displayTitle: id,
      tracks: [],
      chapters: [],
      ...(hasEbook ? {
        ebookFile: {
          ino: `ino-${id}`,
          filename: `${id}.epub`,
          path: `/ebooks/${id}.epub`,
          relPath: `${id}.epub`,
          extension: '.epub',
          format: 'epub',
          addedAt: 0,
          updatedAt: 0,
          size: 0,
        },
      } : {}),
    },
  };
}

function makeProgress(
  libraryItemId: string,
  overrides: Partial<MediaProgress> = {}
): MediaProgress {
  return {
    id: `progress-${libraryItemId}`,
    libraryItemId,
    currentTime: 0,
    duration: 100,
    progress: 0,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate: 0,
    startedAt: 0,
    ...overrides,
  };
}

describe('Continue Reading selection', () => {
  const map = new Map<string, MediaProgress>([
    ['started', makeProgress('started', { ebookProgress: 0.4, lastUpdate: 10 })],
    ['location-only', makeProgress('location-only', { ebookLocation: 'epubcfi(/6/2)', lastUpdate: 30 })],
    ['finished', makeProgress('finished', { ebookProgress: 1, lastUpdate: 50 })],
    ['audio-only', makeProgress('audio-only', { currentTime: 40, progress: 0.4, lastUpdate: 60 })],
  ]);

  it('includes ebooks with reading progress or a saved location', () => {
    const books = getContinueReadingBooks(
      [makeBook('started'), makeBook('location-only')],
      map
    );

    expect(books.map((book) => book.id)).toEqual(['location-only', 'started']);
    expect(books[0]?.progress?.ebookLocation).toBe('epubcfi(/6/2)');
  });

  it('excludes finished reading, audio-only progress, and books without an ebook', () => {
    const books = getContinueReadingBooks(
      [
        makeBook('finished'),
        makeBook('audio-only'),
        makeBook('no-ebook', false),
        makeBook('unstarted'),
      ],
      map
    );

    expect(books).toEqual([]);
  });
});
