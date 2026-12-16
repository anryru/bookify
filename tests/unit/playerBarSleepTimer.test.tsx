import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  player: {} as any,
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => state.player,
  PLAYBACK_RATES: [0.5, 1, 1.5, 2],
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: { getItemCoverUrl: vi.fn(() => '') } }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => ({ refreshBookmarks: vi.fn() }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { minutes?: number }) => {
      if (key === 'player.sleepMinutes') return `${options?.minutes} min`;
      return key;
    },
  }),
}));

import { PlayerBar } from '../../src/renderer/components/Player/PlayerBar';

function makeBook(): LibraryItem {
  return {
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
}

describe('player sleep timer control', () => {
  afterEach(() => {
    cleanup();
  });

  it('sets a timed sleep timer from the player bar menu', () => {
    state.player = {
      currentBook: makeBook(),
      isPlaying: false,
      currentTime: 0,
      duration: 100,
      currentChapter: null,
      playbackRate: 1,
      volume: 0.8,
      progressMode: 'book',
      sessionId: null,
      sleepTimer: null,
      setSleepTimer: vi.fn(),
      togglePlay: vi.fn(),
      seek: vi.fn(),
      nextChapter: vi.fn(),
      prevChapter: vi.fn(),
      setPlaybackRate: vi.fn(),
      setVolume: vi.fn(),
      toggleProgressMode: vi.fn(),
      bookmark: vi.fn(),
    };

    render(<PlayerBar />);

    fireEvent.click(screen.getByTitle('player.sleepTimer'));
    fireEvent.click(screen.getByRole('button', { name: '15 min' }));

    expect(state.player.setSleepTimer).toHaveBeenCalledWith(15);
  });

  it('sets an end-of-chapter sleep timer', () => {
    state.player = {
      currentBook: makeBook(),
      isPlaying: false,
      currentTime: 20,
      duration: 100,
      currentChapter: { id: 1, start: 0, end: 50, title: 'Chapter 1' },
      playbackRate: 1,
      volume: 0.8,
      progressMode: 'book',
      sessionId: null,
      sleepTimer: null,
      setSleepTimer: vi.fn(),
      togglePlay: vi.fn(),
      seek: vi.fn(),
      nextChapter: vi.fn(),
      prevChapter: vi.fn(),
      setPlaybackRate: vi.fn(),
      setVolume: vi.fn(),
      toggleProgressMode: vi.fn(),
      bookmark: vi.fn(),
    };

    render(<PlayerBar />);

    fireEvent.click(screen.getByTitle('player.sleepTimer'));
    fireEvent.click(screen.getByRole('button', { name: 'player.endOfChapter' }));

    expect(state.player.setSleepTimer).toHaveBeenCalledWith('chapter');
  });
});
