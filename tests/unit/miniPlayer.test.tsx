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
    volume: 0.8,
    lyric: null,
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
      volume: 0.65,
      lyrics: {
        title: '',
        language: 'en',
        lines: [{ start: 20, end: 40, text: 'Current lyric line' }],
      },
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
      volume: 0.65,
      lyric: {
        text: 'Current lyric line',
        words: [],
        activeWordIndex: -1,
      },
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
      volume: 0.8,
      lyrics: null,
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

    const progressSlider = screen.getByRole('slider', { name: 'player.bookProgress' });
    fireEvent.change(progressSlider, { target: { value: '42' } });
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

    const slider = screen.getByRole('slider', { name: 'player.chapterProgress' }) as HTMLInputElement;
    expect(slider.value).toBe('10');
    expect(slider.max).toBe('50');
    expect(screen.getByText('0:10')).toBeTruthy();
    expect(screen.getByText('0:50')).toBeTruthy();

    fireEvent.change(slider, { target: { value: '25' } });
    expect(api.command).toHaveBeenCalledWith({ type: 'seek', time: 45 });
  });

  it('renders a vertical volume slider and sends volume commands', () => {
    render(<MiniPlayerContent state={makeState()} />);

    const volumeSlider = screen.getByRole('slider', { name: 'player.volume' }) as HTMLInputElement;
    expect(volumeSlider.value).toBe('0.8');
    expect(volumeSlider.getAttribute('aria-orientation')).toBe('vertical');

    fireEvent.change(volumeSlider, { target: { value: '0.35' } });
    expect(api.command).toHaveBeenCalledWith({ type: 'set-volume', volume: 0.35 });
  });

  it('opens the book and author pages when their names are clicked', () => {
    render(<MiniPlayerContent state={makeState()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Test Book' }));
    fireEvent.click(screen.getByRole('button', { name: 'Test Author' }));

    expect(api.command).toHaveBeenCalledWith({ type: 'open-book' });
    expect(api.command).toHaveBeenCalledWith({ type: 'open-author' });
  });

  it('shows the current lyric line only when lyrics are available', () => {
    const { unmount } = render(<MiniPlayerContent state={makeState()} />);
    expect(screen.queryByTestId('mini-player-lyrics')).toBeNull();
    unmount();

    render(<MiniPlayerContent state={makeState({
      lyric: { text: 'Current lyric line', words: [], activeWordIndex: -1 },
    })} />);
    expect(screen.getByTestId('mini-player-lyrics').textContent).toBe('Current lyric line');
  });

  it('highlights the active lyric word and keeps it centered', () => {
    const offsetLeftSpy = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(80);
    const offsetWidthSpy = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(20);
    const clientWidthSpy = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(100);

    try {
      render(<MiniPlayerContent state={makeState({
        lyric: {
          text: 'Он вошёл.',
          words: ['Он', 'вошёл', '.'],
          activeWordIndex: 1,
        },
      })} />);

      const activeWord = screen.getByText('вошёл');
      const pastWord = screen.getByText('Он');
      const futureWord = screen.getByText('.');

      expect(activeWord.getAttribute('aria-current')).toBe('true');
      expect(activeWord.style.fontWeight).toBe('600');
      expect(activeWord.style.color).not.toBe(pastWord.style.color);
      expect(futureWord.style.color).not.toBe(pastWord.style.color);
      expect(screen.getByTestId('mini-player-lyrics-track').style.transform).toBe('translateX(-40px)');
    } finally {
      offsetLeftSpy.mockRestore();
      offsetWidthSpy.mockRestore();
      clientWidthSpy.mockRestore();
    }
  });

  it('turns an overflowing lyric line into a repeating marquee', () => {
    const scrollWidthSpy = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(400);
    const clientWidthSpy = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(120);

    try {
      render(<MiniPlayerContent state={makeState({
        lyric: { text: 'A very long lyric line', words: [], activeWordIndex: -1 },
      })} />);

      const track = screen.getByTestId('mini-player-lyrics-track');
      expect(track.style.animationName).toBe('bookify-mini-lyrics-marquee');
      expect(track.style.animationIterationCount).toBe('infinite');
      expect(screen.getAllByText('A very long lyric line')).toHaveLength(2);
    } finally {
      scrollWidthSpy.mockRestore();
      clientWidthSpy.mockRestore();
    }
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
