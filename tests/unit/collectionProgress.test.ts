import { describe, expect, it } from 'vitest';
import type { LibraryItem, MediaProgress } from '../../src/renderer/types/abs';
import {
  buildMediaProgressMap,
  calculateCollectionProgress,
} from '../../src/renderer/utils/collectionProgress';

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

function makeBook(id: string, duration: number): LibraryItem {
  return {
    id,
    name: id,
    media: {
      duration,
      size: 0,
      displayTitle: id,
      tracks: [],
      chapters: [],
    },
  };
}

describe('series and author progress', () => {
  it('weights progress by book duration and counts finished books', () => {
    const map = buildMediaProgressMap([
      makeProgress('finished', { currentTime: 100, progress: 1, isFinished: true }),
      makeProgress('started', { currentTime: 150, progress: 0.75 }),
    ]);

    const progress = calculateCollectionProgress(
      [makeBook('finished', 100), makeBook('started', 200), makeBook('unstarted', 100)],
      map
    );

    expect(progress).toMatchObject({
      totalBooks: 3,
      finishedBooks: 1,
      startedBooks: 2,
      totalSeconds: 400,
      listenedSeconds: 250,
    });
    expect(progress.percent).toBeCloseTo(0.625);
  });

  it('falls back to finished book count when durations are missing', () => {
    const map = buildMediaProgressMap([
      makeProgress('finished', { isFinished: true, duration: 0 }),
    ]);
    const progress = calculateCollectionProgress(
      [makeBook('finished', 0), makeBook('other', 0)],
      map
    );

    expect(progress.percent).toBe(0.5);
  });

  it('returns an empty summary for an empty collection', () => {
    expect(calculateCollectionProgress([], new Map())).toMatchObject({
      totalBooks: 0,
      finishedBooks: 0,
      startedBooks: 0,
      percent: 0,
    });
  });
});
