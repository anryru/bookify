import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';
import type { ListeningStats as Stats } from '../../src/renderer/services/absClient';

const state = vi.hoisted(() => ({
  client: null as any,
}));

vi.mock('../../src/renderer/services/audioEngine', () => {
  class FakeAudioEngine {
    loadStream = vi.fn();
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    seek = vi.fn();
    setVolume = vi.fn();
    setPlaybackRate = vi.fn();
    destroy = vi.fn();
    getCurrentTime = vi.fn(() => 0);
    getDuration = vi.fn(() => 0);
    onTimeUpdate = vi.fn();
    onEnded = vi.fn();
    onError = vi.fn();
  }
  return { AudioEngine: FakeAudioEngine };
});

vi.mock('../../src/renderer/context/AuthContext', () => ({
  AuthProvider: ({ children }: any) => children,
  useAuth: () => ({
    isAuthenticated: true,
    isLoading: false,
    client: state.client,
    user: {
      id: 'user-1',
      username: 'user',
      type: 'user',
      token: '',
      bookmarks: [],
      mediaProgress: [],
    },
    serverConfig: {
      url: 'http://abs.test',
      token: 'test-token',
      userId: 'user-1',
      username: 'user',
    },
    error: null,
    login: vi.fn(),
    loginWithApiKey: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('../../src/renderer/i18n', () => ({
  default: { changeLanguage: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import App from '../../src/renderer/App';

const stats: Stats = {
  totalTime: 0,
  items: {},
  days: {},
  dayOfWeek: {},
  today: 0,
  recentSessions: [],
};

const libraries = [
  { id: 'lib-1', name: 'Library 1', mediaType: 'book', displayOrder: 0 },
];

function makeBook(): LibraryItem {
  return {
    id: 'book-1',
    name: 'Book 1',
    addedAt: 100,
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
    },
    progress: undefined,
  };
}

function makeClient(overrides: Record<string, unknown> = {}) {
  return {
    getLibraries: vi.fn().mockResolvedValue(libraries),
    getInProgressItems: vi.fn().mockResolvedValue([]),
    getLibraryItems: vi.fn().mockResolvedValue({ items: [makeBook()], total: 1 }),
    getSeries: vi.fn().mockResolvedValue([]),
    getCollections: vi.fn().mockResolvedValue([]),
    getAuthors: vi.fn().mockResolvedValue([]),
    getNarrators: vi.fn().mockResolvedValue([]),
    getListeningStats: vi.fn().mockResolvedValue(stats),
    getItemCoverUrl: vi.fn(() => 'http://abs.test/cover'),
    getAuthorImageUrl: vi.fn(() => 'http://abs.test/author'),
    ...overrides,
  };
}

function installWindowApi() {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      settings: {
        get: vi.fn().mockResolvedValue({
          volume: 0.8,
          defaultPlaybackRate: 1,
          progressMode: 'book',
          theme: 'dark',
          design: 'obsidian',
          language: 'en',
          gridDensity: 'comfortable',
          bookLyricsPath: '',
        }),
        set: vi.fn().mockResolvedValue(undefined),
        clear: vi.fn().mockResolvedValue(undefined),
      },
    },
  });
}

class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
}

describe('library loading error UI', () => {
  beforeEach(() => {
    state.client = makeClient();
    localStorage.clear();
    installWindowApi();
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
    delete (window as any).api;
  });

  it('shows an error and retry button when libraries fail to load, then recovers after retry', async () => {
    state.client = makeClient({
      getLibraries: vi
        .fn()
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValue(libraries),
    });

    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toBeTruthy();
      },
      { timeout: 3000 }
    );

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(state.client.getLibraries).toHaveBeenCalledTimes(2);
    });
    await waitFor(
      () => {
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.getAllByText('Book 1').length).toBeGreaterThan(0);
      },
      { timeout: 3000 }
    );
  });

  it('keeps partial data visible while showing the error for a failed secondary request', async () => {
    state.client = makeClient({
      getSeries: vi
        .fn()
        .mockRejectedValueOnce(new Error('series failed'))
        .mockResolvedValue([]),
    });

    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toBeTruthy();
      },
      { timeout: 3000 }
    );
    expect(screen.getAllByText('Book 1').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(
      () => {
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.getAllByText('Book 1').length).toBeGreaterThan(0);
      },
      { timeout: 3000 }
    );
  });
});
