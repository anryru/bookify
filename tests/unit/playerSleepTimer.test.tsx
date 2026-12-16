import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import type { Chapter, LibraryItem, PlayResponse } from '../../src/renderer/types/abs';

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
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';

type Player = ReturnType<typeof usePlayer>;

const chapter: Chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

function makeBook(): LibraryItem {
  return {
    id: 'book-1',
    name: 'Book 1',
    media: {
      duration: 200,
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
    duration: 200,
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

async function playCurrentBook(getPlayer: () => Player) {
  await act(async () => {
    await getPlayer().playBook(makeBook());
  });
}

describe('sleep timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.engines.length = 0;
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      playItem: vi.fn().mockResolvedValue(makePlayResponse()),
      getItem: vi.fn().mockResolvedValue(makeBook()),
      getProgress: vi.fn().mockResolvedValue(null),
      syncSession: vi.fn().mockResolvedValue(undefined),
      closeSession: vi.fn().mockResolvedValue(undefined),
    };
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    delete (window as any).api;
  });

  it('pauses playback after the requested number of minutes', async () => {
    const { getPlayer } = renderPlayer();
    await playCurrentBook(getPlayer);
    const engine = state.engines[0];
    engine.pause.mockClear();

    await act(async () => {
      getPlayer().setSleepTimer(1);
    });

    expect(getPlayer().sleepTimer).toMatchObject({ mode: 'duration', minutes: 1 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(59_999);
    });
    expect(engine.pause).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(engine.pause).toHaveBeenCalled();
    expect(getPlayer().sleepTimer).toBeNull();
  });

  it('can be cancelled before it expires', async () => {
    const { getPlayer } = renderPlayer();
    await playCurrentBook(getPlayer);
    const engine = state.engines[0];

    await act(async () => {
      getPlayer().setSleepTimer(1);
    });
    await act(async () => {
      getPlayer().setSleepTimer(null);
    });
    engine.pause.mockClear();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(engine.pause).not.toHaveBeenCalled();
    expect(getPlayer().sleepTimer).toBeNull();
  });

  it('pauses at the end of the current chapter', async () => {
    const { getPlayer } = renderPlayer();
    await playCurrentBook(getPlayer);
    const engine = state.engines[0];

    await act(async () => {
      engine.onTimeUpdateCallback?.(30);
    });
    await act(async () => {
      getPlayer().setSleepTimer('chapter');
    });

    expect(getPlayer().sleepTimer).toMatchObject({ mode: 'chapter', targetTime: 100 });
    engine.pause.mockClear();

    await act(async () => {
      engine.onTimeUpdateCallback?.(99);
    });
    expect(engine.pause).not.toHaveBeenCalled();

    await act(async () => {
      engine.onTimeUpdateCallback?.(100);
    });
    expect(engine.pause).toHaveBeenCalled();
    expect(getPlayer().sleepTimer).toBeNull();
  });
});
