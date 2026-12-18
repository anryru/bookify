import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  client: {} as any,
  library: {} as any,
  player: {} as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({
    client: state.client,
    user: { mediaProgress: [], bookmarks: [] },
  }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => state.library,
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => state.player,
  usePlayerPlayback: () => state.player,
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: { gridDensity: 'comfortable' } }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options && typeof options.count === 'number' ? `${key}:${options.count}` : key,
  }),
}));

import { AuthorsPage } from '../../src/renderer/components/Author/AuthorsPage';
import { NarratorsPage } from '../../src/renderer/components/Narrator/NarratorsPage';
import { AuthorDetail } from '../../src/renderer/components/Author/AuthorDetail';
import { NarratorDetail } from '../../src/renderer/components/Narrator/NarratorDetail';

function makeBook(index: number): LibraryItem {
  return {
    id: `book-${index}`,
    name: `Book ${index}`,
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: `Book ${index}`,
      displayAuthor: 'Author',
      metadata: {
        title: `Book ${index}`,
        authorName: 'Author',
        narratorName: 'Narrator',
      },
    },
  };
}

describe('author and narrator book counts', () => {
  beforeEach(() => {
    state.player = {
      currentBook: null,
      isPlaying: false,
      sessionId: null,
      playBook: vi.fn(),
      togglePlay: vi.fn(),
      playQueue: vi.fn(),
      pause: vi.fn(),
    };
    state.client = {
      getAuthorImageUrl: vi.fn(() => 'http://abs.test/author.jpg'),
      getItemCoverUrl: vi.fn((id: string) => `http://abs.test/cover/${id}`),
      getAuthor: vi.fn(),
      getLibraryItems: vi.fn(),
    };
    state.library = {
      authors: [],
      narrators: [],
      books: [],
      libraries: [],
      series: [],
      collections: [],
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('uses the server book count on author cards', () => {
    state.library.authors = [
      { id: 'author-1', name: 'Аберкромби Джо', numBooks: 14 },
    ];

    render(<AuthorsPage onAuthorClick={vi.fn()} />);

    expect(screen.getByText('booksCount:14')).toBeTruthy();
  });

  it('uses the server book count on narrator cards', () => {
    state.library.narrators = [
      { id: 'narrator-1', name: 'Кирилл Головин', numBooks: 123 },
    ];

    render(<NarratorsPage onNarratorClick={vi.fn()} />);

    expect(screen.getByText('booksCount:123')).toBeTruthy();
  });

  it('loads all books for an author from the server', async () => {
    const author = {
      id: 'author-1',
      name: 'Аберкромби Джо',
      numBooks: 3,
      libraryId: 'lib-1',
    };
    state.library.authors = [author];
    state.client.getAuthor.mockResolvedValue({
      ...author,
      libraryItems: [makeBook(1), makeBook(2), makeBook(3)],
    });

    render(<AuthorDetail author={author} onBack={vi.fn()} onBookClick={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Book 1')).toBeTruthy();
      expect(screen.getByText('booksCount:3')).toBeTruthy();
    });
    expect(state.client.getAuthor).toHaveBeenCalledWith('author-1', ['items']);
  });

  it('loads all books for a narrator through the library item filter', async () => {
    const narrator = {
      id: 'narrator-1',
      name: 'Кирилл Головин',
      numBooks: 2,
      libraryId: 'lib-1',
    };
    state.library.narrators = [narrator];
    state.library.libraries = [
      { id: 'lib-1', name: 'Library', mediaType: 'book', displayOrder: 0 },
    ];
    state.client.getLibraryItems.mockResolvedValue({
      items: [makeBook(1), makeBook(2)],
      total: 2,
    });

    render(<NarratorDetail narrator={narrator} onBack={vi.fn()} onBookClick={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Book 1')).toBeTruthy();
      expect(screen.getByText('booksCount:2')).toBeTruthy();
    });
    expect(state.client.getLibraryItems).toHaveBeenCalledWith('lib-1', {
      limit: 1000,
      filter: 'narrators.narrator-1',
    });
  });
});
