import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  player: null as any,
  settings: null as any,
  start: vi.fn(),
  cancel: vi.fn(),
  getStatus: vi.fn().mockResolvedValue(null),
  testConnection: vi.fn().mockResolvedValue({ ok: true, version: '0.1.0' }),
  setApiKey: vi.fn().mockResolvedValue(undefined),
  onUpdate: vi.fn(() => vi.fn()),
  lyricsRead: vi.fn().mockResolvedValue({ success: false }),
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => state.player,
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { LyricsPanel } from '../../src/renderer/components/Layout/LyricsPanel';

const book: LibraryItem = {
  id: 'book-1',
  name: 'Book 1',
  media: {
    duration: 60,
    size: 0,
    tracks: [],
    chapters: [],
    displayTitle: 'Book 1',
    displayAuthor: 'Author',
    ebookFile: {
      ino: 'ino-1',
      filename: 'book.epub',
      path: '/api/items/book-1/file/ino-1',
      relPath: 'book.epub',
      extension: '.epub',
      format: 'epub',
      addedAt: 0,
      updatedAt: 0,
      size: 100,
    },
  },
};

const wordLyrics = {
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
      words: [
        { w: 'Он', s: 0.5, e: 0.8 },
        { w: 'пришёл', s: 0.8, e: 1.2 },
        { w: 'из', s: 1.2, e: 1.4 },
      ],
    },
  ],
};

function makePlayer(overrides: Record<string, unknown> = {}) {
  return {
    lyrics: wordLyrics,
    currentTime: 1.0,
    isPlaying: true,
    seek: vi.fn(),
    setCustomLyrics: vi.fn(),
    currentBook: book,
    viewedBook: null,
    ...overrides,
  };
}

function installWindowApi() {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      lyrics: {
        read: state.lyricsRead,
        write: vi.fn().mockResolvedValue({ success: true }),
        browse: vi.fn().mockResolvedValue(null),
      },
      lyricsSyncer: {
        start: state.start,
        cancel: state.cancel,
        getStatus: state.getStatus,
        testConnection: state.testConnection,
        setApiKey: state.setApiKey,
        onUpdate: state.onUpdate,
      },
    },
  });
}

describe('LyricsPanel word-level lyrics', () => {
  beforeEach(() => {
    state.player = makePlayer();
    state.settings = {
      ...DEFAULT_SETTINGS,
      bookLyricsPath: '/lyrics',
      lyricsSyncerUrl: 'http://127.0.0.1:8787',
    };
    state.start.mockReset().mockResolvedValue({
      jobId: 'job-1',
      libraryItemId: 'book-1',
      status: 'queued',
      deduplicated: false,
    });
    state.cancel.mockReset().mockResolvedValue(undefined);
    state.getStatus.mockReset().mockResolvedValue(null);
    state.testConnection.mockReset().mockResolvedValue({ ok: true, version: '0.1.0' });
    state.setApiKey.mockReset().mockResolvedValue(undefined);
    state.onUpdate.mockReset().mockReturnValue(vi.fn());
    state.lyricsRead.mockReset().mockResolvedValue({ success: false });
    installWindowApi();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
  });

  it('renders words, highlights the current word, and seeks when a word is clicked', () => {
    render(<LyricsPanel />);

    const active = screen.getByText('пришёл');
    expect(active.getAttribute('aria-current')).toBe('true');
    expect(screen.getByText('Он').getAttribute('aria-current')).toBeNull();

    fireEvent.click(active);
    expect(state.player.seek).toHaveBeenCalledWith(0.8);
  });

  it('renders only the active chapter as word buttons and still seeks from a plain-text chapter', () => {
    const multiChapterLyrics = {
      ...wordLyrics,
      chapters: [
        {
          ...wordLyrics.chapters[0],
          chapterId: 0,
          words: [
            { w: 'Первое', s: 0.5, e: 0.8 },
            { w: 'слово', s: 0.8, e: 1.0 },
          ],
        },
        {
          ...wordLyrics.chapters[0],
          chapterId: 1,
          chapterTitle: 'Глава 2',
          start: 10,
          end: 20,
          words: [
            { w: 'Другая', s: 10.5, e: 10.8 },
            { w: 'глава', s: 10.8, e: 11.0 },
          ],
        },
      ],
    };
    state.player = makePlayer({
      lyrics: multiChapterLyrics,
      currentTime: 11.0,
    });

    render(<LyricsPanel />);

    const plainChapter = screen.getByText('Первое слово');
    expect(plainChapter.querySelector('[role="button"]')).toBeNull();

    const textNode = plainChapter.firstChild;
    expect(textNode?.nodeType).toBe(Node.TEXT_NODE);

    Object.defineProperty(document, 'caretRangeFromPoint', {
      configurable: true,
      value: vi.fn(() => ({ startContainer: textNode, startOffset: 7 })),
    });

    try {
      fireEvent.click(plainChapter, { clientX: 5, clientY: 5 });
    } finally {
      delete (document as any).caretRangeFromPoint;
    }

    expect(state.player.seek).toHaveBeenCalledWith(0.8);
  });

  it('moves the highlighted word when playback time changes', () => {
    const { rerender } = render(<LyricsPanel />);

    expect(screen.getByText('пришёл').getAttribute('aria-current')).toBe('true');

    act(() => {
      state.player = makePlayer({ currentTime: 1.3 });
    });
    rerender(<LyricsPanel />);

    expect(screen.getByText('из').getAttribute('aria-current')).toBe('true');
    expect(screen.getByText('пришёл').getAttribute('aria-current')).toBeNull();
  });

  it('loads generated word-level lyrics for the viewed book from disk', async () => {
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: book,
      currentBook: null,
    });
    state.lyricsRead.mockImplementation(async (filePath: string) => {
      if (filePath.endsWith('book-1.booklyrics.json')) {
        return { success: true, data: JSON.stringify(wordLyrics) };
      }
      return { success: false };
    });

    render(<LyricsPanel />);

    await waitFor(() => {
      expect(screen.getByText('пришёл')).toBeTruthy();
    });
    expect(state.lyricsRead.mock.calls.map((call) => call[0])).toContain(
      '/lyrics/book-1.booklyrics.json'
    );
  });

  it('starts syncer generation for the viewed book with EPUB', async () => {
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: book,
      currentBook: null,
    });

    render(<LyricsPanel />);

    const button = await screen.findByRole('button', { name: /generate/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(state.start).toHaveBeenCalled();
    });
    expect(state.start.mock.calls[0][0]).toBe('book-1');
  });

  it('reloads generated lyrics when the active job reports done', async () => {
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: book,
      currentBook: null,
    });
    let resultAvailable = false;
    state.lyricsRead.mockImplementation(async (filePath: string) => {
      if (resultAvailable && filePath.endsWith('book-1.booklyrics.json')) {
        return { success: true, data: JSON.stringify(wordLyrics) };
      }
      return { success: false };
    });

    render(<LyricsPanel />);

    const button = await screen.findByRole('button', { name: /generate/i });
    fireEvent.click(button);
    await waitFor(() => {
      expect(state.start).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(state.onUpdate).toHaveBeenCalled();
    });

    const updateCallback = state.onUpdate.mock.calls.at(-1)![0];
    resultAvailable = true;
    await act(async () => {
      updateCallback({
        libraryItemId: 'book-1',
        jobId: 'job-1',
        status: 'done',
        progress: 1,
        error: null,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('пришёл')).toBeTruthy();
    });
  });

  it('starts generation automatically when enabled and no local lyrics exist', async () => {
    state.settings = {
      ...state.settings,
      lyricsSyncerAutoGenerate: true,
    };
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: book,
      currentBook: null,
    });

    render(<LyricsPanel />);

    await waitFor(() => {
      expect(state.start).toHaveBeenCalled();
    });
    expect(state.start.mock.calls[0][0]).toBe('book-1');
  });

  it('does not start auto-generation when local lyrics already exist', async () => {
    state.settings = {
      ...state.settings,
      lyricsSyncerAutoGenerate: true,
    };
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: book,
      currentBook: null,
    });
    state.lyricsRead.mockImplementation(async (filePath: string) => {
      if (filePath.endsWith('book-1.booklyrics.json')) {
        return { success: true, data: JSON.stringify(wordLyrics) };
      }
      return { success: false };
    });

    render(<LyricsPanel />);

    await waitFor(() => {
      expect(screen.getByText('пришёл')).toBeTruthy();
    });
    expect(state.start).not.toHaveBeenCalled();
  });

  it('recognizes EPUB metadata from newer ABS item responses', async () => {
    const absBook = {
      ...book,
      media: {
        ...book.media,
        ebookFile: {
          ino: 'ino-1',
          ebookFormat: 'epub',
          metadata: { filename: 'book.epub', ext: '.epub' },
          addedAt: 0,
          updatedAt: 0,
          size: 100,
        },
      },
    } as LibraryItem;
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: absBook,
      currentBook: null,
    });

    render(<LyricsPanel />);

    const button = await screen.findByRole('button', { name: /generate/i });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);

    await waitFor(() => {
      expect(state.start).toHaveBeenCalled();
    });
    expect(state.start.mock.calls[0][0]).toBe('book-1');
  });

  it('disables generation when no syncer URL is configured', async () => {
    state.settings = {
      ...state.settings,
      lyricsSyncerUrl: '',
    };
    state.player = makePlayer({
      lyrics: null,
      isPlaying: false,
      currentTime: 0,
      viewedBook: book,
      currentBook: null,
    });

    render(<LyricsPanel />);

    const button = await screen.findByRole('button', { name: /generate/i });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
