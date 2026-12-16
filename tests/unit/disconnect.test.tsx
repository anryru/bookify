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
  order: [] as string[],
  settingsClear: vi.fn(),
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

vi.mock('../../src/renderer/i18n', () => ({
  default: { changeLanguage: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';
import { SettingsProvider, useSettings } from '../../src/renderer/context/SettingsContext';

type Player = ReturnType<typeof usePlayer>;
type Settings = ReturnType<typeof useSettings>;

const chapter: Chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

const track: AudioTrack = {
  index: 0,
  startOffset: 0,
  duration: 100,
  contentUrl: '/api/items/book-1/file/1',
  mimeType: 'audio/mpeg',
  codec: 'mp3',
};

const baseSettings = {
  volume: 0.8,
  defaultPlaybackRate: 1,
  progressMode: 'book' as const,
  theme: 'dark' as const,
  design: 'obsidian' as const,
  language: 'en' as const,
  gridDensity: 'comfortable' as const,
  bookLyricsPath: '',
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
  state.settingsClear = vi.fn().mockImplementation(async () => {
    state.order.push('clear');
  });

  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      settings: {
        get: vi.fn().mockResolvedValue({ ...baseSettings }),
        set: vi.fn().mockResolvedValue(undefined),
        clear: state.settingsClear,
      },
    },
  });
}

function renderApp() {
  let player!: Player;
  let settings!: Settings;
  function Harness() {
    player = usePlayer();
    settings = useSettings();
    return null;
  }
  render(
    <SettingsProvider>
      <PlayerProvider>
        <Harness />
      </PlayerProvider>
    </SettingsProvider>
  );
  return { getPlayer: () => player, getSettings: () => settings };
}

async function flushPromises(times = 10) {
  await act(async () => {
    for (let i = 0; i < times; i += 1) {
      await Promise.resolve();
    }
  });
}

async function startPlayback() {
  const app = renderApp();
  await flushPromises();

  await act(async () => {
    await app.getPlayer().playBook(makeBook());
  });

  expect(state.engines[0]).toBeDefined();
  return { ...app, engine: state.engines[0] };
}

describe('disconnecting from the server during playback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.engines.length = 0;
    state.order.length = 0;
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      playItem: vi.fn().mockResolvedValue(makeHlsPlayResponse()),
      getItem: vi.fn().mockResolvedValue(makeBook()),
      getProgress: vi.fn().mockResolvedValue(makeProgress(0)),
      syncSession: vi.fn().mockResolvedValue(undefined),
      closeSession: vi.fn().mockResolvedValue(undefined),
    };
    localStorage.clear();
    localStorage.setItem('bookify_auth', '{"token":"test-token"}');
    installWindowApi();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
    delete (window as any).api;
  });

  it('stops playback and waits for sync and close before clearing authorization', async () => {
    const { getPlayer, getSettings, engine } = await startPlayback();

    let resolveSync!: () => void;
    state.client.syncSession.mockImplementation(() => {
      state.order.push('sync');
      return new Promise<void>((resolve) => { resolveSync = resolve; });
    });
    state.client.closeSession.mockImplementation(async () => {
      state.order.push('close');
    });
    engine.pause.mockImplementation(() => {
      state.order.push('pause');
    });

    let disconnectResult: Promise<void> | void;
    await act(async () => {
      disconnectResult = getSettings().disconnect();
      await Promise.resolve();
    });

    expect(getPlayer().isPlaying).toBe(false);
    expect(engine.pause).toHaveBeenCalled();
    expect(state.client.syncSession).toHaveBeenCalled();
    expect(state.settingsClear).not.toHaveBeenCalled();

    await act(async () => {
      resolveSync();
      await Promise.resolve();
    });
    await flushPromises();
    await act(async () => {
      await disconnectResult;
    });

    expect(state.client.closeSession).toHaveBeenCalled();
    expect(state.settingsClear).toHaveBeenCalled();
    expect(localStorage.getItem('bookify_auth')).toBeNull();

    const pauseAt = state.order.indexOf('pause');
    const syncAt = state.order.indexOf('sync');
    const clearAt = state.order.indexOf('clear');
    expect(pauseAt).toBeGreaterThanOrEqual(0);
    expect(syncAt).toBeGreaterThan(pauseAt);
    expect(clearAt).toBeGreaterThan(syncAt);
  });

  it('disconnects even if the server rejects the final progress flush', async () => {
    const { getPlayer, getSettings } = await startPlayback();
    state.client.syncSession.mockRejectedValue(new Error('offline'));

    let disconnectResult: Promise<void> | void;
    await act(async () => {
      disconnectResult = getSettings().disconnect();
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    await flushPromises();
    await act(async () => {
      await disconnectResult;
    });

    expect(getPlayer().isPlaying).toBe(false);
    expect(state.client.syncSession).toHaveBeenCalled();
    expect(state.settingsClear).toHaveBeenCalled();
    expect(localStorage.getItem('bookify_auth')).toBeNull();
  });
});
