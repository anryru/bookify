import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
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

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';
import { ChaptersPanel } from '../../src/renderer/components/Layout/ChaptersPanel';

type Player = ReturnType<typeof usePlayer>;

let player!: Player;

function Harness() {
  player = usePlayer();
  return null;
}

const chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

const summaryBook: LibraryItem = {
  id: 'book-1',
  name: 'Book 1',
  media: {
    duration: 100,
    size: 0,
    tracks: [],
    chapters: [],
    displayTitle: 'Book 1',
    displayAuthor: 'Author',
  },
};

function fullBook(): LibraryItem {
  return {
    ...summaryBook,
    media: {
      ...summaryBook.media,
      chapters: [chapter],
    },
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

describe('chapters panel for the active playback book', () => {
  beforeEach(() => {
    state.engines.length = 0;
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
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
        currentTime: 0,
        timeListening: 0,
        startedAt: 0,
        updatedAt: 0,
        stream: '',
        streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
        audioTracks: [],
      }),
      getItem: vi.fn().mockResolvedValue(fullBook()),
      getProgress: vi.fn().mockResolvedValue(null),
    };
    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete (window as any).api;
  });

  it('shows chapters from the currently playing book after playback starts from a summary item', async () => {
    render(
      <PlayerProvider>
        <Harness />
        <ChaptersPanel />
      </PlayerProvider>
    );

    await act(async () => {
      await player.playBook(summaryBook);
    });

    await waitFor(() => {
      expect(screen.getByText('Chapter 1')).toBeTruthy();
    });
  });
});
