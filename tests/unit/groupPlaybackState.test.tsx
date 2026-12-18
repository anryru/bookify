import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { Collection, LibraryItem, Series } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  player: {} as any,
  user: { bookmarks: [], mediaProgress: [] } as any,
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => state.player,
  usePlayerPlayback: () => state.player,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ user: state.user }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../src/renderer/components/Book/BookList', () => ({
  BookList: () => null,
}));

vi.mock('../../src/renderer/components/Series/SeriesCover', () => ({
  SeriesCover: () => null,
}));

import { SeriesDetail } from '../../src/renderer/components/Series/SeriesDetail';
import { CollectionDetail } from '../../src/renderer/components/Collection/CollectionDetail';

function makeBook(): LibraryItem {
  return {
    id: 'book-1',
    name: 'Book 1',
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
    },
    progress: {
      id: 'progress-1',
      libraryItemId: 'book-1',
      currentTime: 50,
      duration: 100,
      progress: 0.5,
      isFinished: false,
      hideFromContinueListening: false,
      lastUpdate: 0,
      startedAt: 0,
    },
  };
}

function makePlayer(overrides: Record<string, unknown> = {}) {
  return {
    currentBook: null,
    isPlaying: false,
    queueActive: false,
    queueBookIds: [],
    playBook: vi.fn(),
    playQueue: vi.fn(),
    pause: vi.fn(),
    ...overrides,
  };
}

describe('group playback buttons', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows Pause Series and pauses when the current book belongs to the series without an active queue', () => {
    const book = makeBook();
    const series: Series = {
      id: 'series-1',
      name: 'Первый закон',
      libraryId: 'lib-1',
      books: [book],
    };
    state.player = makePlayer({
      currentBook: book,
      isPlaying: true,
      queueActive: false,
    });

    render(
      <SeriesDetail
        series={series}
        onBack={vi.fn()}
        onBookClick={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /pauseSeries/i }));
    expect(state.player.pause).toHaveBeenCalledTimes(1);
  });

  it('shows Pause Collection and pauses when the current book belongs to the collection without an active queue', () => {
    const book = makeBook();
    const collection: Collection = {
      id: 'collection-1',
      name: 'Collection 1',
      books: [book],
    };
    state.player = makePlayer({
      currentBook: book,
      isPlaying: true,
      queueActive: false,
    });

    render(
      <CollectionDetail
        collection={collection}
        onBack={vi.fn()}
        onBookClick={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /pauseCollection/i }));
    expect(state.player.pause).toHaveBeenCalledTimes(1);
  });
});
