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
  mediaKeyHandler: null as null | ((command: string) => void),
}));

vi.mock('../../src/renderer/services/audioEngine', () => {
  class FakeAudioEngine {
    onTimeUpdateCallback: ((time: number) => void) | null = null;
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

function installBridges() {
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
      onMediaKey: vi.fn((callback: (command: string) => void) => {
        state.mediaKeyHandler = callback;
        return vi.fn();
      }),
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

describe('renderer media key commands', () => {
  beforeEach(() => {
    state.engines.length = 0;
    state.mediaKeyHandler = null;
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      playItem: vi.fn().mockResolvedValue(makePlayResponse()),
      getItem: vi.fn().mockResolvedValue(makeBook()),
      getProgress: vi.fn().mockResolvedValue(null),
      syncSession: vi.fn().mockResolvedValue(undefined),
      closeSession: vi.fn().mockResolvedValue(undefined),
    };
    installBridges();
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
    delete (window as any).electron;
  });

  it('pauses when the global play/pause media key is pressed', async () => {
    const { getPlayer } = renderPlayer();
    await act(async () => {
      await getPlayer().playBook(makeBook());
    });
    const engine = state.engines[0];
    engine.pause.mockClear();

    expect(state.mediaKeyHandler).toBeTruthy();
    await act(async () => {
      state.mediaKeyHandler?.('play-pause');
    });

    expect(engine.pause).toHaveBeenCalled();
  });
});
