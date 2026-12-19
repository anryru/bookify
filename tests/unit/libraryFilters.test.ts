import { describe, expect, it } from 'vitest';
import type { LibraryItem, MediaProgress } from '../../src/renderer/types/abs';
import { filterAndSortBooks } from '../../src/renderer/utils/libraryFilters';

function makeProgress(overrides: Partial<MediaProgress> = {}): MediaProgress {
  return {
    id: 'progress-1',
    libraryItemId: 'book-1',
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

function makeBook(
  id: string,
  title: string,
  overrides: Partial<LibraryItem> = {}
): LibraryItem {
  return {
    id,
    name: title,
    addedAt: 0,
    media: {
      duration: 100,
      size: 0,
      displayTitle: title,
      metadata: { title },
      tracks: [],
      chapters: [],
    },
    ...overrides,
  };
}

describe('library filters and sorting', () => {
  const inProgress = makeBook('in-progress', 'In Progress', {
    progress: makeProgress({ currentTime: 40, progress: 0.4 }),
  });
  const finished = makeBook('finished', 'Finished', {
    progress: makeProgress({ currentTime: 100, progress: 1, isFinished: true }),
  });
  const unstarted = makeBook('unstarted', 'Unstarted');

  it('filters by progress status', () => {
    const titles = (filter: 'all' | 'in-progress' | 'finished' | 'not-started') =>
      filterAndSortBooks([inProgress, finished, unstarted], { filter }).map((book) => book.id);

    expect(titles('all')).toEqual(['finished', 'in-progress', 'unstarted']);
    expect(titles('in-progress')).toEqual(['in-progress']);
    expect(titles('finished')).toEqual(['finished']);
    expect(titles('not-started')).toEqual(['unstarted']);
  });

  it('uses supplied progress for library items that do not include progress', () => {
    const mapped = makeBook('mapped', 'Mapped');
    const progressMap = new Map([
      ['mapped', makeProgress({ libraryItemId: 'mapped', currentTime: 40, progress: 0.4 })],
    ]);

    expect(
      filterAndSortBooks([mapped], { filter: 'in-progress', progressMap }).map((book) => book.id)
    ).toEqual(['mapped']);
    expect(
      filterAndSortBooks([mapped], { sort: 'progress', progressMap })[0]?.id
    ).toBe('mapped');
  });

  it('sorts by title, author, series, added date, and progress', () => {
    const alpha = makeBook('alpha', 'Alpha', {
      addedAt: 10,
      author: 'Zulu',
      progress: makeProgress({ progress: 0.2 }),
      series: [{ id: 'series-b', name: 'Series B', sequence: '2' }],
    });
    const beta = makeBook('beta', 'Beta', {
      addedAt: 30,
      author: 'Alpha',
      progress: makeProgress({ progress: 0.8 }),
      series: [{ id: 'series-a', name: 'Series A', sequence: '1' }],
    });
    const gamma = makeBook('gamma', 'Gamma', {
      addedAt: 20,
      author: 'Mike',
      series: [{ id: 'series-a', name: 'Series A', sequence: '2' }],
    });

    expect(filterAndSortBooks([alpha, beta, gamma], { sort: 'title' }).map((book) => book.id))
      .toEqual(['alpha', 'beta', 'gamma']);
    expect(filterAndSortBooks([alpha, beta, gamma], { sort: 'author' }).map((book) => book.id))
      .toEqual(['beta', 'gamma', 'alpha']);
    expect(filterAndSortBooks([alpha, beta, gamma], { sort: 'series' }).map((book) => book.id))
      .toEqual(['beta', 'gamma', 'alpha']);
    expect(filterAndSortBooks([alpha, beta, gamma], {
      sort: 'added',
      direction: 'desc',
    }).map((book) => book.id)).toEqual(['beta', 'gamma', 'alpha']);
    expect(filterAndSortBooks([alpha, beta, gamma], {
      sort: 'progress',
      direction: 'desc',
    }).map((book) => book.id)).toEqual(['beta', 'alpha', 'gamma']);
  });

  it('supports descending title order without changing the input array', () => {
    const books = [makeBook('a', 'Alpha'), makeBook('b', 'Beta')];
    expect(filterAndSortBooks(books, { sort: 'title', direction: 'desc' }).map((book) => book.id))
      .toEqual(['b', 'a']);
    expect(books.map((book) => book.id)).toEqual(['a', 'b']);
  });
});
