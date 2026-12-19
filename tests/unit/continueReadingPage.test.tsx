import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem, MediaProgress } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  books: [] as LibraryItem[],
  inProgress: [] as LibraryItem[],
  user: { mediaProgress: [] as MediaProgress[] },
  hasMoreBooks: false,
  loadMoreBooks: vi.fn(),
  renderedIds: [] as string[],
  renderedProgressMode: '' as string,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ user: state.user }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => ({
    books: state.books,
    inProgress: state.inProgress,
    loadingBooks: false,
    hasMoreBooks: state.hasMoreBooks,
    loadingMore: false,
    loadMoreBooks: state.loadMoreBooks,
    error: null,
  }),
}));

vi.mock('../../src/renderer/components/Book/BookList', () => ({
  BookList: ({ books, progressMode }: { books: LibraryItem[]; progressMode?: string }) => {
    state.renderedIds = books.map((book) => book.id);
    state.renderedProgressMode = progressMode ?? '';
    return <div>{books.map((book) => <span key={book.id}>{book.name}</span>)}</div>;
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { ContinueReadingPage } from '../../src/renderer/components/Library/ContinueReadingPage';

function makeBook(id: string, hasEbook = true): LibraryItem {
  return {
    id,
    name: id,
    media: {
      duration: 100,
      size: 0,
      displayTitle: id,
      tracks: [],
      chapters: [],
      ...(hasEbook ? {
        ebookFile: {
          ino: `ino-${id}`,
          filename: `${id}.epub`,
          path: `/ebooks/${id}.epub`,
          relPath: `${id}.epub`,
          extension: '.epub',
          format: 'epub',
          addedAt: 0,
          updatedAt: 0,
          size: 0,
        },
      } : {}),
    },
  };
}

function makeProgress(
  libraryItemId: string,
  overrides: Partial<MediaProgress> = {}
): MediaProgress {
  return {
    id: `progress-${libraryItemId}`,
    libraryItemId,
    currentTime: 0,
    duration: 100,
    progress: 0,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate: 0,
    startedAt: 0,
    ...overrides,
  };
}

describe('Continue Reading page', () => {
  beforeEach(() => {
    state.books = [
      makeBook('first'),
      makeBook('second'),
      makeBook('unstarted'),
      makeBook('audio-only'),
    ];
    state.inProgress = [];
    state.hasMoreBooks = false;
    state.loadMoreBooks.mockReset();
    state.renderedIds = [];
    state.renderedProgressMode = '';
    state.user = {
      mediaProgress: [
        makeProgress('first', { ebookProgress: 0.4, lastUpdate: 10 }),
        makeProgress('second', { ebookProgress: 0.7, lastUpdate: 20 }),
        makeProgress('audio-only', { currentTime: 40, progress: 0.4, lastUpdate: 30 }),
      ],
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('shows ebooks in reading order with ebook progress mode', () => {
    render(<ContinueReadingPage onBookClick={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'sidebar.continueReading' })).toBeTruthy();
    expect(state.renderedIds).toEqual(['second', 'first']);
    expect(state.renderedProgressMode).toBe('ebook');
  });

  it('loads remaining library pages while the shelf is open', async () => {
    state.hasMoreBooks = true;
    render(<ContinueReadingPage onBookClick={vi.fn()} />);

    await waitFor(() => {
      expect(state.loadMoreBooks).toHaveBeenCalledTimes(1);
    });
  });
});
