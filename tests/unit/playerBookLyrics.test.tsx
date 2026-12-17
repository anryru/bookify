import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';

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
    getDuration = vi.fn(() => 0);
    onTimeUpdate = vi.fn();
    onEnded = vi.fn();
    onError = vi.fn();
  }

  return { AudioEngine: FakeAudioEngine };
});

vi.mock('../../src/renderer/services/progressTracker', () => {
  class FakeProgressTracker {
    startTracking = vi.fn();
    stopTracking = vi.fn().mockResolvedValue(undefined);
    updateCurrentTime = vi.fn();
  }

  return { ProgressTracker: FakeProgressTracker };
});

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: null }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: {
      ...DEFAULT_SETTINGS,
      bookLyricsPath: '/lyrics',
    },
  }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';

const generated = {
  version: '1.0',
  libraryItemId: 'book-1',
  language: 'ru',
  generatedAt: '2026-12-17T02:00:00Z',
  chapters: [
    {
      chapterId: 0,
      chapterTitle: 'Глава 1',
      start: 0,
      end: 10,
      words: [{ w: 'Он', s: 0.5, e: 0.8 }],
    },
  ],
};

let player!: ReturnType<typeof usePlayer>;

function Harness() {
  player = usePlayer();
  return null;
}

describe('PlayerContext lyrics loading', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'api', {
      configurable: true,
      value: {
        settings: {
          get: vi.fn().mockResolvedValue({ ...DEFAULT_SETTINGS }),
          set: vi.fn().mockResolvedValue(undefined),
          clear: vi.fn().mockResolvedValue(undefined),
        },
        lyrics: {
          read: vi.fn().mockImplementation(async (filePath: string) => {
            if (filePath === '/lyrics/book-1.booklyrics.json') {
              return { success: true, data: JSON.stringify(generated) };
            }
            return { success: false };
          }),
          write: vi.fn().mockResolvedValue({ success: true }),
          browse: vi.fn().mockResolvedValue(null),
        },
      },
    });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete (window as any).api;
  });

  it('loads generated word-level lyrics for a book when playback asks for its lyrics', async () => {
    render(
      <PlayerProvider>
        <Harness />
      </PlayerProvider>
    );

    await waitFor(() => {
      expect(player).toBeTruthy();
    });

    await act(async () => {
      await player.loadLyrics('book-1');
    });

    await waitFor(() => {
      expect((player.lyrics as any)?.chapters).toEqual(generated.chapters);
    });
  });

  it('reloads generated lyrics when a refresh is forced for the already loaded book', async () => {
    const updated = {
      ...generated,
      chapters: [
        {
          ...generated.chapters[0],
          words: [{ w: 'Снова', s: 0.2, e: 0.4 }],
        },
      ],
    };
    let current = generated;
    (window.api.lyrics.read as any).mockImplementation(async (filePath: string) => {
      if (filePath === '/lyrics/book-1.booklyrics.json') {
        return { success: true, data: JSON.stringify(current) };
      }
      return { success: false };
    });

    render(
      <PlayerProvider>
        <Harness />
      </PlayerProvider>
    );

    await waitFor(() => {
      expect(player).toBeTruthy();
    });

    await act(async () => {
      await player.loadLyrics('book-1');
    });
    await waitFor(() => {
      expect((player.lyrics as any)?.chapters).toEqual(generated.chapters);
    });

    current = updated;
    await act(async () => {
      await player.loadLyrics('book-1', { force: true });
    });

    await waitFor(() => {
      expect((player.lyrics as any)?.chapters).toEqual(updated.chapters);
    });
  });
});
