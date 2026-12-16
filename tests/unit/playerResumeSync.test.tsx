import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import type {
  Chapter,
  LibraryItem,
  MediaProgress,
  PlayResponse,
} from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  engines: [] as any[],
  client: null as any,
  settings: {
    volume: 0.8,
    defaultPlaybackRate: 1,
    progressMode: 'book' as 'book' | 'chapter',
    bookLyricsPath: '',
  },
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
    getCurrentTime = vi.fn(() => 10);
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
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';

type Player = ReturnType<typeof usePlayer>;

const chapter: Chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

function makeProgress(currentTime: number, lastUpdate: number): MediaProgress {
  return {
    id: 'progress-1',
    libraryItemId: 'book-1',
    currentTime,
    duration: 100,
    progress: currentTime / 100,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate,
    startedAt: 0,
  };
}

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

function makePlayResponse(): PlayResponse {
  return {
    id: 'session-1',
    userId: 'user-1',
    libraryId: 'library-1',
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

function installWindowApi() {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      settings: {
        get: vi.fn().mockResolvedValue({
          ...state.settings,
          theme: 'dark',
          design: 'obsidian',
          language: 'en',
          gridDensity: 'comfortable',
        }),
        set: vi.fn().mockResolvedValue(undefined),
        clear: vi.fn().mockResolvedValue(undefined),
      },
      lyrics: {
        read: vi.fn().mockResolvedValue({ success: false }),
        write: vi.fn().mockResolvedValue({ success: false }),
        browse: vi.fn().mockResolvedValue(null),
      },
    },
  });
}

function renderPlayer() {
  let player!: Player;
  function Harness() {
    player = usePlayer();
    return null;
  }
  render(
    <PlayerProvider>
      <Harness />
    </PlayerProvider>
  );
  return { getPlayer: () => player };
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('resuming after another device changed server progress', () => {
  let serverProgress: MediaProgress;

  beforeEach(() => {
    state.engines.length = 0;
    serverProgress = makeProgress(10, 1000);
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      playItem: vi.fn().mockResolvedValue(makePlayResponse()),
      getItem: vi.fn().mockResolvedValue(makeBook()),
      getProgress: vi.fn().mockImplementation(async () => serverProgress),
      syncSession: vi.fn().mockResolvedValue(undefined),
      closeSession: vi.fn().mockResolvedValue(undefined),
    };
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
  });

  it('seeks to newer server progress when resuming with playBook', async () => {
    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });
    await act(async () => {
      getPlayer().pause();
    });

    expect(state.client.getProgress).toHaveBeenCalledTimes(2);
    serverProgress = makeProgress(40, 2000);
    const engine = state.engines[0];
    engine.seek.mockClear();

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });

    expect(engine.seek).toHaveBeenCalledWith(40);
  });

  it('seeks to newer server progress when resuming with togglePlay', async () => {
    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });
    await act(async () => {
      getPlayer().pause();
    });

    expect(state.client.getProgress).toHaveBeenCalledTimes(2);
    serverProgress = makeProgress(40, 2000);
    const engine = state.engines[0];
    engine.seek.mockClear();

    await act(async () => {
      getPlayer().togglePlay();
      await flushPromises();
    });

    expect(engine.seek).toHaveBeenCalledWith(40);
  });

  it('does not jump back to server progress that is not newer', async () => {
    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });
    await act(async () => {
      getPlayer().pause();
    });

    expect(state.client.getProgress).toHaveBeenCalledTimes(2);
    serverProgress = makeProgress(5, 1000);
    const engine = state.engines[0];
    engine.seek.mockClear();

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });

    expect(engine.seek).not.toHaveBeenCalled();
  });
});
