import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  seek: vi.fn(),
  setPlaybackRate: vi.fn(),
  setVolume: vi.fn(),
  getItemCoverUrl: vi.fn(() => 'http://abs.test/cover.jpg'),
  book: {
    id: 'book-1',
    name: 'Test Book',
    media: {
      duration: 100,
      displayTitle: 'Test Book',
      displayAuthor: 'Test Author',
      metadata: { title: 'Test Book', authorName: 'Test Author' },
    },
  } as LibraryItem,
  lyrics: {
    title: '',
    language: 'en',
    lines: [
      { start: 0, end: 5, text: 'Line one' },
      { start: 10, end: 20, text: 'Line two' },
    ],
  },
  miniPlayer: {
    updateState: vi.fn(),
    onSeek: vi.fn(),
    onSetPlaybackRate: vi.fn(),
    onSetVolume: vi.fn(),
  },
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: { getItemCoverUrl: state.getItemCoverUrl } }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: {
      volume: 0.8,
      defaultPlaybackRate: 1,
      progressMode: 'book',
      smartRewind: true,
      theme: 'dark',
      design: 'obsidian',
      language: 'ru',
      gridDensity: 'comfortable',
      bookLyricsPath: '',
      lyricsSyncerUrl: '',
      lyricsSyncerAutoGenerate: false,
    },
  }),
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => ({
    currentBook: state.book,
    currentChapter: { id: 1, start: 0, end: 100, title: 'Chapter 1' },
    currentTime: 12,
    duration: 100,
    isPlaying: true,
    playbackRate: 1,
    volume: 0.8,
    lyrics: state.lyrics,
    seek: state.seek,
    setPlaybackRate: state.setPlaybackRate,
    setVolume: state.setVolume,
  }),
}));

import { MiniPlayerBridge } from '../../src/renderer/components/MiniPlayerBridge';

describe('MiniPlayerBridge', () => {
  beforeEach(() => {
    state.seek.mockReset();
    state.setPlaybackRate.mockReset();
    state.setVolume.mockReset();
    state.getItemCoverUrl.mockClear();
    state.miniPlayer.updateState.mockReset();
    state.miniPlayer.onSeek.mockReset().mockReturnValue(vi.fn());
    state.miniPlayer.onSetPlaybackRate.mockReset().mockReturnValue(vi.fn());
    state.miniPlayer.onSetVolume.mockReset().mockReturnValue(vi.fn());
    Object.defineProperty(window, 'api', {
      configurable: true,
      value: { miniPlayer: state.miniPlayer },
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as unknown as Record<string, unknown>).api;
  });

  it('publishes the active book to the mini-player window', async () => {
    render(<MiniPlayerBridge />);

    await waitFor(() => {
      expect(state.miniPlayer.updateState).toHaveBeenCalledWith({
        bookId: 'book-1',
        title: 'Test Book',
        author: 'Test Author',
        chapterTitle: 'Chapter 1',
        coverUrl: 'http://abs.test/cover.jpg',
        isPlaying: true,
        currentTime: 12,
        duration: 100,
        chapterStart: 0,
        chapterEnd: 100,
        playbackRate: 1,
        volume: 0.8,
        lyric: { text: 'Line two', words: [], activeWordIndex: -1 },
        progressMode: 'book',
        language: 'ru',
        design: 'obsidian',
        theme: 'dark',
      });
    });
    expect(state.getItemCoverUrl).toHaveBeenCalledWith('book-1', 160);
  });

  it('forwards mini-player seek commands to the player', async () => {
    render(<MiniPlayerBridge />);

    const listener = state.miniPlayer.onSeek.mock.calls[0]?.[0] as ((time: number) => void) | undefined;
    expect(listener).toBeTruthy();

    act(() => {
      listener?.(42);
    });

    expect(state.seek).toHaveBeenCalledWith(42);
  });

  it('forwards mini-player speed commands to the player', async () => {
    render(<MiniPlayerBridge />);

    const listener = state.miniPlayer.onSetPlaybackRate.mock.calls[0]?.[0] as
      | ((rate: number) => void)
      | undefined;
    expect(listener).toBeTruthy();

    act(() => {
      listener?.(1.5);
    });

    expect(state.setPlaybackRate).toHaveBeenCalledWith(1.5);
  });

  it('forwards mini-player volume commands to the player', async () => {
    render(<MiniPlayerBridge />);

    const listener = state.miniPlayer.onSetVolume.mock.calls[0]?.[0] as
      | ((volume: number) => void)
      | undefined;
    expect(listener).toBeTruthy();

    act(() => {
      listener?.(0.35);
    });

    expect(state.setVolume).toHaveBeenCalledWith(0.35);
  });
});
