import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem, MediaProgress } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  client: null as any,
  engines: [] as any[],
}));

vi.mock('../../src/renderer/services/audioEngine', () => {
  class FakeAudioEngine {
    onTimeUpdateCallback: ((time: number) => void) | null = null;
    onEndedCallback: (() => void) | null = null;
    onErrorCallback: ((error: string) => void) | null = null;
    loadStream = vi.fn();
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    seek = vi.fn();
    setVolume = vi.fn();
    setPlaybackRate = vi.fn();
    destroy = vi.fn();
    getCurrentTime = vi.fn(() => 0);
    getDuration = vi.fn(() => 100);
    onTimeUpdate = vi.fn((callback: (time: number) => void) => {
      this.onTimeUpdateCallback = callback;
    });
    onEnded = vi.fn((callback: () => void) => {
      this.onEndedCallback = callback;
    });
    onError = vi.fn((callback: (error: string) => void) => {
      this.onErrorCallback = callback;
    });
    constructor() {
      state.engines.push(this);
    }
  }
  return { AudioEngine: FakeAudioEngine };
});

vi.mock('../../src/renderer/services/progressTracker', () => {
  class FakeProgressTracker {
    startTracking = vi.fn();
    stopTracking = vi.fn().mockResolvedValue(undefined);
    updateCurrentTime = vi.fn();
    setPlaying = vi.fn();
  }
  return { ProgressTracker: FakeProgressTracker };
});

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({
    client: state.client,
    isAuthenticated: true,
    isLoading: false,
    user: {
      id: 'user-1',
      username: 'user',
      type: 'user',
      token: '',
      bookmarks: [],
      mediaProgress: [],
    },
  }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: {
      volume: 0.8,
      defaultPlaybackRate: 1,
      progressMode: 'book',
      bookLyricsPath: '',
    },
  }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';
import { LibraryProvider, useLibrary } from '../../src/renderer/context/LibraryContext';

type Player = ReturnType<typeof usePlayer>;
type LibraryApi = ReturnType<typeof useLibrary>;

let player!: Player;
let library!: LibraryApi;

function Harness() {
  player = usePlayer();
  library = useLibrary();
  return null;
}

const chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

function makeProgress(
  libraryItemId: string,
  currentTime: number,
  isFinished = false
): MediaProgress {
  return {
    id: `progress-${libraryItemId}`,
    libraryItemId,
    currentTime,
    duration: 100,
    progress: currentTime / 100,
    isFinished,
    hideFromContinueListening: false,
    lastUpdate: 0,
    startedAt: 0,
  };
}

function makeBook(currentTime = 10): LibraryItem {
  return {
    id: 'book-1',
    name: 'Book 1',
    addedAt: 100,
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [chapter],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
    },
    progress: makeProgress('book-1', currentTime),
  };
}

function makeClient() {
  const book = makeBook(10);
  return {
    getLibraries: vi.fn().mockResolvedValue([
      { id: 'lib-1', name: 'Library 1', mediaType: 'book', displayOrder: 0 },
    ]),
    getInProgressItems: vi.fn().mockResolvedValue([book]),
    getLibraryItems: vi.fn().mockResolvedValue({ items: [book], total: 1 }),
    getSeries: vi.fn().mockResolvedValue([]),
    getCollections: vi.fn().mockResolvedValue([]),
    getAuthors: vi.fn().mockResolvedValue([]),
    getNarrators: vi.fn().mockResolvedValue([]),
    getProgress: vi.fn().mockResolvedValue(makeProgress('book-1', 20)),
    playItem: vi.fn().mockResolvedValue({
      id: 'session-1',
      userId: 'user-1',
      libraryId: 'lib-1',
      libraryItemId: 'book-1',
      bookId: 'book-1',
      episodeId: null,
      mediaType: 'book',
      mediaMetadata: {},
      chapters: [chapter],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
      coverPath: '',
      duration: 100,
      playMethod: 0,
      mediaPlayer: 'html5',
      deviceInfo: {},
      serverVersion: '1',
      startTime: 0,
      currentTime: 20,
      timeListening: 0,
      startedAt: 0,
      updatedAt: 0,
      stream: '',
      streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
      audioTracks: [],
    }),
    syncSession: vi.fn().mockResolvedValue(undefined),
    closeSession: vi.fn().mockResolvedValue(undefined),
    updateProgress: vi.fn().mockResolvedValue(undefined),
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

function renderProviders() {
  render(
    <PlayerProvider>
      <LibraryProvider>
        <Harness />
      </LibraryProvider>
    </PlayerProvider>
  );
}

async function startBook() {
  renderProviders();

  await waitFor(() => {
    expect(library.books).toHaveLength(1);
  });

  await act(async () => {
    await player.playBook(library.books[0]);
  });
}

describe('library progress cache refreshed from the server', () => {
  beforeEach(() => {
    state.client = makeClient();
    state.engines.length = 0;
    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete (window as any).api;
  });

  it('updates the cached books and in-progress list when playback starts with newer server progress', async () => {
    state.client.getProgress.mockResolvedValue(makeProgress('book-1', 40));

    await startBook();

    await waitFor(() => {
      expect(library.books[0].progress?.currentTime).toBe(40);
    });
    expect(library.inProgress[0]?.progress?.currentTime).toBe(40);
    expect(state.client.getProgress).toHaveBeenCalledWith('book-1');
  });

  it('refreshes cached progress from the server after pausing', async () => {
    await startBook();
    await waitFor(() => {
      expect(library.books[0].progress?.currentTime).toBe(20);
    });

    state.client.getProgress.mockResolvedValue(makeProgress('book-1', 55));
    state.client.getProgress.mockClear();

    await act(async () => {
      player.pause();
    });

    await waitFor(() => {
      expect(library.books[0].progress?.currentTime).toBe(55);
    });
    expect(state.client.getProgress).toHaveBeenCalledWith('book-1');
  });

  it('refreshes cached progress from the server when the book finishes', async () => {
    await startBook();
    await waitFor(() => {
      expect(library.books[0].progress?.currentTime).toBe(20);
    });

    state.client.getProgress.mockResolvedValue(makeProgress('book-1', 100, true));
    state.client.getProgress.mockClear();

    await act(async () => {
      state.engines[0].onEndedCallback?.();
    });

    await waitFor(() => {
      expect(library.books[0].progress?.currentTime).toBe(100);
    });
    expect(library.books[0].progress?.isFinished).toBe(true);
    expect(state.client.getProgress).toHaveBeenCalledWith('book-1');
  });
});
