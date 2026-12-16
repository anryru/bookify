import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import type {
  AudioTrack,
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

function sumTimeListened() {
  return state.client.syncSession.mock.calls.reduce((sum: number, call: unknown[]) => {
    const payload = call[1] as { timeListened?: number } | undefined;
    return sum + (payload?.timeListened ?? 0);
  }, 0);
}

describe('playback progress while paused', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.engines.length = 0;
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      playItem: vi.fn().mockResolvedValue(makeHlsPlayResponse()),
      getItem: vi.fn().mockResolvedValue(makeBook()),
      getProgress: vi.fn().mockResolvedValue(makeProgress(30)),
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

  it('does not add listening time while playback is paused', async () => {
    const { getPlayer } = renderPlayer();
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    await act(async () => {
      getPlayer().pause();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });

    expect(sumTimeListened()).toBeCloseTo(10, 5);
  });

  it('sends the book duration with each progress sync', async () => {
    const { getPlayer } = renderPlayer();
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await getPlayer().playBook(makeBook());
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(state.client.syncSession).toHaveBeenCalled();
    expect(state.client.syncSession.mock.calls[0][1].duration).toBe(100);
  });
});
