import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';
import { buildMiniPlayerState } from '../../src/renderer/utils/miniPlayerState';
import type { MiniPlayerState } from '../../src/shared/miniPlayer';

const theme = {
  colors: {
    bg: '#111111',
    bgOverlay: '#222222',
    bgCard: '#333333',
    border: '#444444',
    textPrimary: '#ffffff',
    textSecondary: '#dddddd',
    textMuted: '#999999',
    textFaint: '#777777',
    accent: '#1ed760',
    accentText: '#000000',
  },
  radius: { sm: 4, md: 6, lg: 8 },
  fonts: { family: 'sans-serif', sizeSm: 14, sizeXs: 11 },
};

const api = {
  command: vi.fn(),
  getState: vi.fn(),
  updateState: vi.fn(),
  onState: vi.fn(),
  onSeek: vi.fn(),
  open: vi.fn(),
};

vi.mock('../../src/renderer/theme/ThemeContext', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTheme: () => theme,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../src/renderer/i18n', () => ({
  default: { changeLanguage: vi.fn().mockResolvedValue(undefined) },
}));

import { MiniPlayerContent, MiniPlayerWindow } from '../../src/renderer/components/MiniPlayer/MiniPlayerWindow';

function makeBook(): LibraryItem {
  return {
    id: 'book-1',
    name: 'Test Book',
    media: {
      duration: 100,
      displayTitle: 'Test Book',
      displayAuthor: 'Test Author',
      metadata: {
        title: 'Test Book',
        authorName: 'Test Author',
      },
    },
  } as LibraryItem;
}

function makeState(overrides: Partial<MiniPlayerState> = {}): MiniPlayerState {
  return {
    bookId: 'book-1',
    title: 'Test Book',
    author: 'Test Author',
    chapterTitle: 'Chapter 1',
    coverUrl: 'http://abs.test/cover.jpg',
    isPlaying: true,
    currentTime: 10,
    duration: 100,
    chapterStart: 0,
    chapterEnd: 100,
    playbackRate: 1,
    progressMode: 'book',
    language: 'en',
    design: 'obsidian',
    theme: 'dark',
    ...overrides,
  };
}

describe('mini-player helpers and window', () => {
  let stateListener: ((state: MiniPlayerState | null) => void) | null = null;

  beforeEach(() => {
    stateListener = null;
    api.command.mockReset();
    api.getState.mockReset().mockResolvedValue(makeState());
    api.updateState.mockReset();
    api.onState.mockReset().mockImplementation((callback: (state: MiniPlayerState | null) => void) => {
      stateListener = callback;
      return vi.fn();
    });
    api.onSeek.mockReset();
    api.open.mockReset();

    Object.defineProperty(window, 'api', {
      configurable: true,
      value: { miniPlayer: api },
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as unknown as Record<string, unknown>).api;
  });

  it('builds the mini-player payload from the active book and settings', () => {
    expect(buildMiniPlayerState({
      book: makeBook(),
      chapter: { id: 1, start: 20, end: 80, title: 'Chapter 1' },
      currentTime: 32,
      duration: 100,
      isPlaying: true,
      playbackRate: 1.25,
      coverUrl: 'http://abs.test/cover.jpg',
      settings: { language: 'ru', design: 'grimoire', theme: 'light', progressMode: 'chapter' },
    })).toEqual(makeState({
      title: 'Test Book',
      author: 'Test Author',
      chapterTitle: 'Chapter 1',
      coverUrl: 'http://abs.test/cover.jpg',
      currentTime: 32,
      chapterStart: 20,
      chapterEnd: 80,
      playbackRate: 1.25,
      progressMode: 'chapter',
      language: 'ru',
      design: 'grimoire',
      theme: 'light',
    }));

    expect(buildMiniPlayerState({
      book: null,
      chapter: null,
      currentTime: 0,
      duration: 0,
      isPlaying: false,
      playbackRate: 1,
      coverUrl: '',
      settings: { language: 'en', design: 'obsidian', theme: 'dark', progressMode: 'book' },
    })).toBeNull();
  });

  it('renders metadata and sends controls through the mini-player bridge', () => {
    render(<MiniPlayerContent state={makeState()} />);

    expect(screen.getByText('Test Book')).toBeTruthy();
    expect(screen.getByText('Test Author')).toBeTruthy();
    expect(screen.getByText('Chapter 1')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'player.playPause' }));
    fireEvent.click(screen.getByRole('button', { name: 'player.prevChapter' }));
    fireEvent.click(screen.getByRole('button', { name: 'player.nextChapter' }));
    fireEvent.click(screen.getByRole('button', { name: 'player.showMainWindow' }));
    fireEvent.click(screen.getByRole('button', { name: 'common.close' }));

    expect(api.command).toHaveBeenCalledWith({ type: 'play-pause' });
    expect(api.command).toHaveBeenCalledWith({ type: 'previous' });
    expect(api.command).toHaveBeenCalledWith({ type: 'next' });
    expect(api.command).toHaveBeenCalledWith({ type: 'show-main' });
    expect(api.command).toHaveBeenCalledWith({ type: 'close' });

    fireEvent.change(screen.getByRole('slider'), { target: { value: '42' } });
    expect(api.command).toHaveBeenCalledWith({ type: 'seek', time: 42 });

    const speedSelect = screen.getByRole('combobox', { name: 'player.speed' }) as HTMLSelectElement;
    expect(speedSelect.style.outline).toBe('none');
    act(() => {
      speedSelect.focus();
    });
    expect(document.activeElement).toBe(speedSelect);
    fireEvent.change(speedSelect, { target: { value: '1.5' } });
    expect(api.command).toHaveBeenCalledWith({ type: 'set-rate', rate: 1.5 });
    expect(document.activeElement).not.toBe(speedSelect);
  });

  it('uses the selected chapter progress mode for the mini-player slider', () => {
    render(<MiniPlayerContent state={makeState({
      currentTime: 30,
      duration: 100,
      chapterStart: 20,
      chapterEnd: 70,
      progressMode: 'chapter',
    })} />);

    const slider = screen.getByRole('slider') as HTMLInputElement;
    expect(slider.value).toBe('10');
    expect(slider.max).toBe('50');
    expect(screen.getByText('0:10')).toBeTruthy();
    expect(screen.getByText('0:50')).toBeTruthy();

    fireEvent.change(slider, { target: { value: '25' } });
    expect(api.command).toHaveBeenCalledWith({ type: 'seek', time: 45 });
  });

  it('loads the current state and follows subsequent updates', async () => {
    render(<MiniPlayerWindow />);

    expect(await screen.findByText('Test Book')).toBeTruthy();
    expect(api.getState).toHaveBeenCalledTimes(1);
    expect(api.onState).toHaveBeenCalledTimes(1);

    act(() => {
      stateListener?.(makeState({ title: 'Another Book', isPlaying: false }));
    });

    await waitFor(() => {
      expect(screen.getByText('Another Book')).toBeTruthy();
    });
  });
});
