import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

function makeBook(index: number): LibraryItem {
  return {
    id: `book-${index}`,
    name: `Book ${index}`,
    addedAt: index,
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: `Book ${index}`,
      displayAuthor: 'Author',
    },
  };
}

function makeClient() {
  return {
    getLibraries: vi.fn().mockResolvedValue(libraries),
    getInProgressItems: vi.fn().mockResolvedValue([]),
    getLibraryItems: vi.fn(async (_libraryId: string, options: { offset: number }) => ({
      items: Array.from({ length: 50 }, (_, index) => makeBook(options.offset + index + 1)),
      total: 100,
    })),
    getSeries: vi.fn().mockResolvedValue([]),
    getCollections: vi.fn().mockResolvedValue([]),
    getAuthors: vi.fn().mockResolvedValue([]),
    getNarrators: vi.fn().mockResolvedValue([]),
    getListeningStats: vi.fn().mockResolvedValue(stats),
    getItemCoverUrl: vi.fn(() => 'http://abs.test/cover'),
    getAuthorImageUrl: vi.fn(() => 'http://abs.test/author'),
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

const observers: Array<{
  callback: IntersectionObserverCallback;
  disconnect: ReturnType<typeof vi.fn>;
}> = [];

class MockIntersectionObserver {
  callback: IntersectionObserverCallback;
  observe = vi.fn();
  unobserve = vi.fn();
  takeRecords = vi.fn(() => []);
  disconnect: ReturnType<typeof vi.fn> = vi.fn();

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    observers.push(this);
  }
}

describe('library infinite scroll', () => {
  beforeEach(() => {
    state.client = makeClient();
    observers.length = 0;
    localStorage.clear();
    installWindowApi();
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    cleanup();
    observers.length = 0;
    localStorage.clear();
    vi.unstubAllGlobals();
    delete (window as any).api;
  });

  it('loads the next page when the library scroll sentinel becomes visible', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('Book 1').length).toBeGreaterThan(0);
    });

    observers.length = 0;
    fireEvent.click(screen.getByRole('button', { name: /sidebar.library/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'sidebar.library' })).toBeTruthy();
    });

    expect(observers.length).toBeGreaterThan(0);

    await act(async () => {
      for (const observer of observers) {
        observer.callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          observer as unknown as IntersectionObserver
        );
      }
    });

    await waitFor(() => {
      expect(state.client.getLibraryItems).toHaveBeenCalledWith('lib-1', {
        limit: 50,
        offset: 50,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Book 51')).toBeTruthy();
    });
  });
});
