import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import type { Author, LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  currentBook: null as LibraryItem | null,
  authors: [] as Author[],
  onNavigate: vi.fn(),
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => ({ currentBook: state.currentBook }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => ({ authors: state.authors }),
}));

import {
  MiniPlayerNavigation,
  resolveMiniPlayerAuthor,
} from '../../src/renderer/components/MiniPlayerNavigation';

let navigateListener: ((target: 'book' | 'author') => void) | null = null;

function makeBook(overrides: Partial<LibraryItem> = {}): LibraryItem {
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
        authors: [{ id: 'author-1', name: 'Test Author' }],
      },
    },
    ...overrides,
  } as LibraryItem;
}

describe('MiniPlayerNavigation', () => {
  beforeEach(() => {
    navigateListener = null;
    state.currentBook = makeBook();
    state.authors = [{ id: 'author-1', name: 'Test Author' }];
    state.onNavigate.mockReset().mockImplementation((callback: (target: 'book' | 'author') => void) => {
      navigateListener = callback;
      return vi.fn();
    });

    Object.defineProperty(window, 'api', {
      configurable: true,
      value: {
        miniPlayer: {
          onNavigate: state.onNavigate,
        },
      },
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as unknown as Record<string, unknown>).api;
  });

  it('opens the current book in the main application', () => {
    const onOpenBook = vi.fn();
    const onOpenAuthor = vi.fn();
    render(<MiniPlayerNavigation onOpenBook={onOpenBook} onOpenAuthor={onOpenAuthor} />);

    act(() => {
      navigateListener?.('book');
    });

    expect(onOpenBook).toHaveBeenCalledWith(state.currentBook);
    expect(onOpenAuthor).not.toHaveBeenCalled();
  });

  it('resolves an author from the library and opens the author page', () => {
    const onOpenBook = vi.fn();
    const onOpenAuthor = vi.fn();
    render(<MiniPlayerNavigation onOpenBook={onOpenBook} onOpenAuthor={onOpenAuthor} />);

    act(() => {
      navigateListener?.('author');
    });

    expect(onOpenAuthor).toHaveBeenCalledWith(state.authors[0]);
    expect(onOpenBook).not.toHaveBeenCalled();
  });

  it('falls back to the author name when no metadata author id is available', () => {
    const book = makeBook({
      media: {
        duration: 100,
        displayTitle: 'Test Book',
        displayAuthor: 'Fallback Author',
        metadata: { title: 'Test Book', authorName: 'Fallback Author' },
      },
    });
    const fallbackAuthor: Author = { id: 'author-2', name: 'Fallback Author' };

    expect(resolveMiniPlayerAuthor(book, [fallbackAuthor])).toEqual(fallbackAuthor);
    const untitledBook = {
      id: 'book-2',
      name: '',
      media: { duration: 100 },
    } as LibraryItem;
    expect(resolveMiniPlayerAuthor(untitledBook, [])).toBeNull();
  });

  it('ignores navigation requests without an active book', () => {
    state.currentBook = null;
    const onOpenBook = vi.fn();
    const onOpenAuthor = vi.fn();
    render(<MiniPlayerNavigation onOpenBook={onOpenBook} onOpenAuthor={onOpenAuthor} />);

    act(() => {
      navigateListener?.('book');
      navigateListener?.('author');
    });

    expect(onOpenBook).not.toHaveBeenCalled();
    expect(onOpenAuthor).not.toHaveBeenCalled();
  });
});
