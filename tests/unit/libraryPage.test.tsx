import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { LibraryItem, MediaProgress } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  books: [] as LibraryItem[],
  inProgress: [] as LibraryItem[],
  user: { mediaProgress: [] },
  renderedIds: [] as string[],
  hasMoreBooks: false,
  loadMoreBooks: vi.fn(),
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

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ user: state.user }),
}));

vi.mock('../../src/renderer/components/Book/BookList', () => ({
  BookList: ({ books }: { books: LibraryItem[] }) => {
    state.renderedIds = books.map((book) => book.id);
    return <div>{books.map((book) => <span key={book.id}>{book.name}</span>)}</div>;
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { LibraryPage } from '../../src/renderer/components/Library/LibraryPage';

function makeProgress(currentTime: number, progress: number, isFinished = false): MediaProgress {
  return {
    id: 'progress',
    libraryItemId: 'book',
    currentTime,
    duration: 100,
    progress,
    isFinished,
    hideFromContinueListening: false,
    lastUpdate: 0,
    startedAt: 0,
  };
}

function makeBook(
  id: string,
  name: string,
  overrides: Partial<LibraryItem> = {}
): LibraryItem {
  return {
    id,
    name,
    media: {
      duration: 100,
      size: 0,
      displayTitle: name,
      tracks: [],
      chapters: [],
      metadata: { title: name },
    },
    ...overrides,
  };
}

describe('library filters and sorting UI', () => {
  beforeEach(() => {
    state.renderedIds = [];
    state.hasMoreBooks = false;
    state.loadMoreBooks.mockReset();
    state.inProgress = [];
    state.user = { mediaProgress: [] };
    state.books = [
      makeBook('alpha', 'Alpha', { progress: makeProgress(80, 0.8) }),
      makeBook('beta', 'Beta', { progress: makeProgress(20, 0.2) }),
      makeBook('gamma', 'Gamma', { progress: makeProgress(100, 1, true) }),
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it('applies the selected status filter', () => {
    render(<LibraryPage onBookClick={vi.fn()} />);
    expect(state.renderedIds).toEqual(['alpha', 'beta', 'gamma']);

    fireEvent.change(screen.getByRole('combobox', { name: 'library.filterBy' }), {
      target: { value: 'finished' },
    });
    expect(state.renderedIds).toEqual(['gamma']);

    fireEvent.change(screen.getByRole('combobox', { name: 'library.filterBy' }), {
      target: { value: 'in-progress' },
    });
    expect(state.renderedIds).toEqual(['alpha', 'beta']);
  });

  it('sorts by progress and toggles the sort direction', () => {
    render(<LibraryPage onBookClick={vi.fn()} />);

    fireEvent.change(screen.getByRole('combobox', { name: 'library.sortBy' }), {
      target: { value: 'progress' },
    });
    expect(state.renderedIds).toEqual(['gamma', 'alpha', 'beta']);
    expect(screen.getByRole('button', { name: 'library.sortDescending' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'library.sortDescending' }));
    expect(state.renderedIds).toEqual(['beta', 'alpha', 'gamma']);
    expect(screen.getByRole('button', { name: 'library.sortAscending' })).toBeTruthy();
  });

  it('finds in-progress books from Continue Listening even when library items omit progress', () => {
    const book = makeBook('mapped', 'Mapped');
    state.books = [book];
    state.inProgress = [{ ...book, progress: makeProgress(40, 0.4) }];

    render(<LibraryPage onBookClick={vi.fn()} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'library.filterBy' }), {
      target: { value: 'in-progress' },
    });

    expect(state.renderedIds).toEqual(['mapped']);
  });

  it('loads remaining pages when a non-default filter or sort is selected', () => {
    state.hasMoreBooks = true;
    render(<LibraryPage onBookClick={vi.fn()} />);
    expect(state.loadMoreBooks).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('combobox', { name: 'library.sortBy' }), {
      target: { value: 'author' },
    });
    expect(state.loadMoreBooks).toHaveBeenCalled();
  });
});
