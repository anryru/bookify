import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import type { MediaProgress } from '../../src/renderer/types/abs';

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
    onTimeUpdate = vi.fn();
    onEnded = vi.fn();
    onError = vi.fn();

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

function seedPending(currentTime: number) {
  localStorage.setItem(
    PENDING_PROGRESS_KEY,
    JSON.stringify({
      libraryItemId: 'book-1',
      currentTime,
      duration: 100,
      updatedAt: 123,
    })
  );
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
    },
  });
}

function renderPlayer() {
  function Harness() {
    usePlayer();
    return null;
  }
  render(
    <PlayerProvider>
      <Harness />
    </PlayerProvider>
  );
}

describe('pending local progress reconciliation on startup', () => {
  beforeEach(() => {
    state.engines.length = 0;
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      getProgress: vi.fn(),
      updateProgress: vi.fn().mockResolvedValue(undefined),
    };
    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete (window as any).api;
  });

  it('sends local progress to the server when it is ahead of the server', async () => {
    seedPending(50);
    state.client.getProgress.mockResolvedValue(makeProgress(30));

    renderPlayer();

    await waitFor(() => {
      expect(state.client.getProgress).toHaveBeenCalledWith('book-1');
    });
    await waitFor(() => {
      expect(state.client.updateProgress).toHaveBeenCalledWith('book-1', {
        currentTime: 50,
        duration: 100,
      });
    });
    expect(localStorage.getItem(PENDING_PROGRESS_KEY)).toBeNull();
  });

  it('keeps the newer server progress when local progress is behind', async () => {
    seedPending(30);
    state.client.getProgress.mockResolvedValue(makeProgress(50));

    renderPlayer();

    await waitFor(() => {
      expect(state.client.getProgress).toHaveBeenCalledWith('book-1');
    });
    await waitFor(() => {
      expect(localStorage.getItem(PENDING_PROGRESS_KEY)).toBeNull();
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(state.client.updateProgress).not.toHaveBeenCalled();
  });

  it('sends local progress when the server has no progress for the book', async () => {
    seedPending(50);
    state.client.getProgress.mockResolvedValue(null);

    renderPlayer();

    await waitFor(() => {
      expect(state.client.updateProgress).toHaveBeenCalledWith('book-1', {
        currentTime: 50,
        duration: 100,
      });
    });
    expect(localStorage.getItem(PENDING_PROGRESS_KEY)).toBeNull();
  });
});
