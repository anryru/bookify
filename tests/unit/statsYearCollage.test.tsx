import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { ListeningStats } from '../../src/renderer/services/absClient';

const state = vi.hoisted(() => ({
  stats: null as ListeningStats | null,
  client: null as any,
}));

vi.mock('../../src/renderer/context/StatsContext', () => ({
  useStats: () => ({
    stats: state.stats,
    loading: false,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: { dailyGoalMinutes: 30, yearlyGoalHours: 100 } }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { StatsPage } from '../../src/renderer/components/Stats/StatsPage';

function makeStats(): ListeningStats {
  const now = Date.now();
  const day = new Date().toISOString().slice(0, 10);
  const sessionBase = {
    displayAuthor: 'Author',
    coverPath: '',
    duration: 100,
    timeListening: 100,
    startTime: 0,
    currentTime: 50,
    startedAt: now,
    updatedAt: now,
    date: day,
    dayOfWeek: 'Monday',
    mediaPlayer: 'html5',
    deviceInfo: { browserName: 'Chrome', osName: 'Windows', deviceName: 'PC' },
  };

  return {
    totalTime: 200,
    items: {
      'book-a': {
        id: 'book-a',
        timeListening: 100,
        mediaMetadata: {
          title: 'Book A',
          authors: [{ id: 'author-a', name: 'Author A' }],
          narrators: ['Narrator'],
          series: [],
          genres: ['Fantasy'],
        },
      },
      'book-b': {
        id: 'book-b',
        timeListening: 100,
        mediaMetadata: {
          title: 'Book B',
          authors: [{ id: 'author-b', name: 'Author B' }],
          narrators: ['Narrator'],
          series: [],
          genres: ['Fantasy'],
        },
      },
    },
    days: { [day]: 200 },
    dayOfWeek: {},
    today: 200,
    recentSessions: [
      { ...sessionBase, id: 'session-a', libraryItemId: 'book-a', displayTitle: 'Book A' },
      { ...sessionBase, id: 'session-b', libraryItemId: 'book-b', displayTitle: 'Book B' },
    ],
  };
}

function coverSources() {
  return Array.from(document.querySelectorAll('img'))
    .map((img) => img.getAttribute('src'))
    .filter((src): src is string => !!src);
}

describe('Stats year collage', () => {
  let randomCounter = 0;

  beforeEach(() => {
    randomCounter = 0;
    state.stats = makeStats();
    state.client = {
      getItemCoverUrl: vi.fn((itemId: string) => `http://abs.test/cover/${itemId}`),
      getItem: vi.fn(),
    };
    vi.spyOn(Math, 'random').mockImplementation(() => {
      randomCounter += 1;
      return (randomCounter * 0.618033988749895) % 1;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps the covers in the same order when the page re-renders', () => {
    render(<StatsPage onBookClick={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'stats.year' }));
    const before = coverSources();
    expect(before.length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'stats.week' }));
    fireEvent.click(screen.getByRole('button', { name: 'stats.year' }));
    const after = coverSources();

    expect(after).toEqual(before);
  });
});
