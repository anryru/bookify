import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import type { LibraryItem, MediaProgress, Series } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  series: [] as Series[],
  client: {
    getItemCoverUrl: vi.fn((id: string) => `http://abs.test/cover/${id}`),
  },
  user: {
    mediaProgress: [] as MediaProgress[],
  },
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => ({ series: state.series }),
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client, user: state.user }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { SeriesPage } from '../../src/renderer/components/Series/SeriesPage';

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

function makeSeries(id: string, name: string, books: LibraryItem[]): Series {
  return { id, name, libraryId: 'library-1', books };
}

describe('series progress', () => {
  state.user.mediaProgress = [
    makeProgress('finished', { currentTime: 100, progress: 1, isFinished: true }),
    makeProgress('started', { currentTime: 100, progress: 0.5 }),
  ];
  state.series = [
    makeSeries('series-a', 'Series A', [makeBook('finished', 100), makeBook('started', 200)]),
    makeSeries('series-b', 'Series B', [makeBook('unstarted', 100)]),
  ];

  afterEach(() => {
    cleanup();
  });

  it('shows weighted progress for series with started books', () => {
    render(<SeriesPage onSeriesClick={vi.fn()} />);

    const progressbar = screen.getByRole('progressbar', { name: 'Series A' });
    expect(progressbar.getAttribute('aria-valuenow')).toBe('67');
    expect(screen.getByText('1/2 · 67%')).toBeTruthy();

    expect(screen.queryByRole('progressbar', { name: 'Series B' })).toBeNull();
  });
});
