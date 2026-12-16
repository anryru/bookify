import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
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
    getDuration = vi.fn(() => 0);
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
  useAuth: () => ({ client: {} }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: {
      bookLyricsPath: '',
      volume: 0.8,
      defaultPlaybackRate: 1,
      progressMode: 'book',
    },
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';
import { LyricsPanel } from '../../src/renderer/components/Layout/LyricsPanel';

type Player = ReturnType<typeof usePlayer>;

let player!: Player;

function Harness() {
  player = usePlayer();
  return null;
}

const book: LibraryItem = {
  id: 'book-2',
  name: 'Book 2',
  media: {
    duration: 100,
    size: 0,
    tracks: [],
    chapters: [],
    displayTitle: 'Book 2',
    displayAuthor: 'Author',
  },
};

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
      lyrics: {
        read: vi.fn().mockResolvedValue({ success: false }),
        write: vi.fn().mockResolvedValue({ success: false }),
        browse: vi.fn().mockResolvedValue(null),
      },
    },
  });
}

function renderPanel() {
  render(
    <PlayerProvider>
      <Harness />
      <LyricsPanel />
    </PlayerProvider>
  );
}

async function dispatchFileDrop(fileName: string, content: string) {
  const file = {
    name: fileName,
    text: vi.fn().mockResolvedValue(content),
  };

  await act(async () => {
    window.dispatchEvent(
      new CustomEvent('file-drop', {
        detail: { dataTransfer: { files: [file] } },
      })
    );
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('LyricsPanel error recovery', () => {
  beforeEach(() => {
    state.engines.length = 0;
    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete (window as any).api;
  });

  it('recovers from a parse error when a valid lyrics file is dropped afterwards', async () => {
    renderPanel();

    await dispatchFileDrop('bad.json', '{not valid json');
    await waitFor(() => {
      expect(screen.getByText('lyrics.dropError')).toBeTruthy();
    });

    await dispatchFileDrop('good.lrc', '[00:01.00]Hello');

    await waitFor(() => {
      expect(screen.getByText('Hello')).toBeTruthy();
    });
    expect(screen.queryByText('lyrics.dropError')).toBeNull();
  });

  it('clears the error when the opened book changes', async () => {
    renderPanel();

    await dispatchFileDrop('bad.json', '{not valid json');
    await waitFor(() => {
      expect(screen.getByText('lyrics.dropError')).toBeTruthy();
    });

    await act(async () => {
      player.setViewedBook(book);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.queryByText('lyrics.dropError')).toBeNull();
    });
  });
});
