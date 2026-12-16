import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import type {
  AudioTrack,
  Chapter,
  LibraryItem,
  MediaProgress,
  PlayResponse,
} from '../../src/renderer/types/abs';

const PENDING_PROGRESS_KEY = 'bookify_pending_progress';

const state = vi.hoisted(() => ({
  engines: [] as any[],
  client: null as any,
  settings: {
    volume: 0.8,
    defaultPlaybackRate: 1,
    progressMode: 'book' as 'book' | 'chapter',
    bookLyricsPath: '',
  },
  beforeQuitHandler: null as null | (() => void | Promise<void>),
  onBeforeQuit: vi.fn(),
  confirmQuit: vi.fn(),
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

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';

type Player = ReturnType<typeof usePlayer>;

const chapter: Chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

const track: AudioTrack = {
  index: 0,
  startOffset: 0,
  duration: 100,
  contentUrl: '/api/items/book-1/file/1',
  mimeType: 'audio/mpeg',
  codec: 'mp3',
};

function makeProgress(currentTime: number): MediaProgress {
  return {
    id: 'progress-1',
    libraryItemId: 'book-1',
    currentTime,
    duration: 100,
    progress: currentTime / 100,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate: 0,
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
      tracks: [track],
      chapters: [chapter],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
    },
    progress: makeProgress(0),
  };
}

function makeHlsPlayResponse(): PlayResponse {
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

  Object.defineProperty(window, 'electron', {
    configurable: true,
    value: {
      minimize: vi.fn(),
      maximize: vi.fn(),
      close: vi.fn(),
      resize: vi.fn(),
      onBeforeQuit: state.onBeforeQuit,
      confirmQuit: state.confirmQuit,
    },
  });
}

function renderPlayer() {
  let player!: Player;
  function Harness() {
    player = usePlayer();
    return null;
  }
  const utils = render(
    <PlayerProvider>
      <Harness />
    </PlayerProvider>
  );
  return { ...utils, getPlayer: () => player };
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function startPlaybackAndSetPosition() {
  const renders = renderPlayer();
  await flushPromises();
  const book = makeBook();
  await act(async () => {
    await renders.getPlayer().playBook(book);
  });

  const engine = state.engines[0];
  engine.getCurrentTime.mockReturnValue(42);
  engine.getDuration.mockReturnValue(100);
  await act(async () => {
    engine.onTimeUpdateCallback?.(42);
  });

  expect(state.onBeforeQuit).toHaveBeenCalled();
  if (!state.beforeQuitHandler) {
    throw new Error('PlayerProvider has not subscribed to onBeforeQuit');
  }

  return { ...renders, book, engine };
}

describe('closing the application with an active playback session', () => {
  beforeEach(() => {
    state.engines.length = 0;
    state.settings = {
      volume: 0.8,
      defaultPlaybackRate: 1,
      progressMode: 'book',
      bookLyricsPath: '',
    };
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      playItem: vi.fn().mockResolvedValue(makeHlsPlayResponse()),
      getItem: vi.fn().mockResolvedValue(makeBook()),
      getProgress: vi.fn().mockResolvedValue(makeProgress(0)),
      syncSession: vi.fn().mockResolvedValue(undefined),
      closeSession: vi.fn().mockResolvedValue(undefined),
    };

    state.beforeQuitHandler = null;
    state.onBeforeQuit.mockReset().mockImplementation((handler: () => void | Promise<void>) => {
      state.beforeQuitHandler = handler;
      return vi.fn();
    });
    state.confirmQuit.mockReset();

    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
    delete (window as any).api;
    delete (window as any).electron;
  });

  it('flushes and closes the session before confirming quit, including while paused', async () => {
    const { getPlayer } = await startPlaybackAndSetPosition();

    await act(async () => {
      getPlayer().pause();
    });

    await act(async () => {
      await state.beforeQuitHandler?.();
    });

    await waitFor(() => {
      expect(state.confirmQuit).toHaveBeenCalledWith({ ok: true });
    });

    expect(state.client.syncSession).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ currentTime: 42 })
    );
    expect(state.client.closeSession).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ currentTime: 42 })
    );
    expect(localStorage.getItem(PENDING_PROGRESS_KEY)).toBeNull();
  });

  it('saves local progress and reports failure when the server is unavailable', async () => {
    state.client.syncSession.mockRejectedValue(new Error('offline'));

    await startPlaybackAndSetPosition();

    await act(async () => {
      await state.beforeQuitHandler?.();
    });

    await waitFor(() => {
      expect(state.confirmQuit).toHaveBeenCalled();
    });

    expect(state.confirmQuit).toHaveBeenCalledWith(
      expect.objectContaining({ ok: false, error: expect.any(String) })
    );

    const pending = JSON.parse(localStorage.getItem(PENDING_PROGRESS_KEY) ?? 'null');
    expect(pending).toEqual(
      expect.objectContaining({
        libraryItemId: 'book-1',
        currentTime: 42,
        duration: 100,
      })
    );
  });

  it('waits no longer than 3 seconds for an unanswered server and keeps local progress', async () => {
    vi.useFakeTimers();
    state.client.syncSession.mockImplementation(
      () => new Promise(() => {})
    );

    await startPlaybackAndSetPosition();

    await act(async () => {
      void state.beforeQuitHandler?.();
    });

    expect(state.confirmQuit).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    await act(async () => {
      for (let i = 0; i < 5; i += 1) {
        await Promise.resolve();
      }
    });

    expect(state.confirmQuit).toHaveBeenCalledWith(
      expect.objectContaining({ ok: false, error: expect.any(String) })
    );

    const pending = JSON.parse(localStorage.getItem(PENDING_PROGRESS_KEY) ?? 'null');
    expect(pending).toEqual(
      expect.objectContaining({
        libraryItemId: 'book-1',
        currentTime: 42,
        duration: 100,
      })
    );
  });

  it('confirms quit immediately when there is no active session', async () => {
    renderPlayer();
    await flushPromises();

    expect(state.onBeforeQuit).toHaveBeenCalled();
    await act(async () => {
      await state.beforeQuitHandler?.();
    });

    await waitFor(() => {
      expect(state.confirmQuit).toHaveBeenCalledWith({ ok: true });
    });
    expect(state.client.syncSession).not.toHaveBeenCalled();
    expect(localStorage.getItem(PENDING_PROGRESS_KEY)).toBeNull();
  });
});
