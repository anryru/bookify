import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  client: null as any,
  engines: [] as any[],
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
    getDuration = vi.fn(() => 100);
    onTimeUpdate = vi.fn();
    onEnded = vi.fn();
    onError = vi.fn();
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
  useAuth: () => ({ client: state.client }),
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

import { ABSClient } from '../../src/renderer/services/absClient';
import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';

type Player = ReturnType<typeof usePlayer>;

let player!: Player;

function Harness() {
  player = usePlayer();
  return null;
}

const chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

function makeBook(): LibraryItem {
  return {
    id: 'book-1',
    name: 'Book 1',
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [chapter],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
    },
  };
}

function makePlayResponse() {
  return {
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
    currentTime: 0,
    timeListening: 0,
    startedAt: 0,
    updatedAt: 0,
    stream: '',
    streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
    audioTracks: [],
  };
}

function makeResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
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

function installFetch(progressResponse: ReturnType<typeof makeResponse>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/api/items/book-1/play')) {
      return makeResponse(makePlayResponse());
    }
    if (url.includes('/api/me/progress/book-1')) {
      return progressResponse;
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPlayer() {
  render(
    <PlayerProvider>
      <Harness />
    </PlayerProvider>
  );
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('playBook progress errors', () => {
  beforeEach(() => {
    state.client = new ABSClient('http://abs.test', 'test-token');
    state.engines.length = 0;
    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete (window as any).api;
  });

  it('rejects and does not start playback when the progress request fails with a server error', async () => {
    installFetch(makeResponse('server failure', 500));
    renderPlayer();
    await flushPromises();

    await act(async () => {
      await expect(player.playBook(makeBook())).rejects.toThrow(/HTTP 500/);
    });
    expect(state.engines[0].play).not.toHaveBeenCalled();
  });

  it('rejects with an authorization error when the progress request returns 401', async () => {
    installFetch(makeResponse('', 401));
    renderPlayer();
    await flushPromises();

    await act(async () => {
      await expect(player.playBook(makeBook())).rejects.toThrow('Unauthorized');
    });
    expect(state.engines[0].play).not.toHaveBeenCalled();
  });

  it('starts playback when the server reports that the book has no progress yet', async () => {
    installFetch(makeResponse('', 404));
    renderPlayer();
    await flushPromises();

    await act(async () => {
      await player.playBook(makeBook());
    });

    expect(player.currentBook?.id).toBe('book-1');
    expect(state.engines[0].play).toHaveBeenCalled();
  });
});
