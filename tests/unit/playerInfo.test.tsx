import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { Author, LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  player: {} as any,
  client: { getItemCoverUrl: vi.fn(() => 'http://abs.test/cover') },
  refreshBookmarks: vi.fn(),
  authors: [] as Author[],
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => state.player,
  usePlayerPlayback: () => state.player,
  PLAYBACK_RATES: [0.5, 0.75, 1, 1.2, 1.25, 1.5, 1.75, 2],
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => ({
    refreshBookmarks: state.refreshBookmarks,
    authors: state.authors,
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { BookCard } from '../../src/renderer/components/Book/BookCard';
import { PlayerBar } from '../../src/renderer/components/Player/PlayerBar';
import { BookFooter } from '../../src/renderer/theme/book/BookFooter';

function makeBook(overrides: Partial<LibraryItem> = {}): LibraryItem {
  return {
    id: 'book-1',
    name: '',
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: '',
      displayAuthor: '',
      metadata: {
        title: 'Кровь и железо',
        authorName: 'Джо Аберкромби',
      },
    },
    ...overrides,
  };
}

function makePlayer(overrides: Record<string, unknown> = {}) {
  return {
    currentBook: null,
    isPlaying: false,
    currentTime: 0,
    duration: 100,
    currentChapter: null,
    playbackRate: 1,
    volume: 0.8,
    progressMode: 'book',
    sessionId: null,
    playBook: vi.fn(),
    togglePlay: vi.fn(),
    seek: vi.fn(),
    nextChapter: vi.fn(),
    prevChapter: vi.fn(),
    setPlaybackRate: vi.fn(),
    setVolume: vi.fn(),
    toggleProgressMode: vi.fn(),
    bookmark: vi.fn(),
    ...overrides,
  };
}

describe('book playback controls and current book info', () => {
  beforeEach(() => {
    state.authors = [];
    state.refreshBookmarks.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows a pause icon and pauses when the card belongs to the playing book', () => {
    const book = makeBook();
    state.player = makePlayer({
      currentBook: book,
      isPlaying: true,
      sessionId: 'session-1',
    });

    render(<BookCard book={book} />);

    const button = screen.getByRole('button', { name: /pause/i });
    fireEvent.click(button);

    expect(state.player.togglePlay).toHaveBeenCalledTimes(1);
    expect(state.player.playBook).not.toHaveBeenCalled();
  });

  it('shows a play icon and calls togglePlay to resume a paused current book', () => {
    const book = makeBook();
    state.player = makePlayer({
      currentBook: book,
      isPlaying: false,
      sessionId: 'session-1',
    });

    render(<BookCard book={book} />);

    const button = screen.getByRole('button', { name: /play/i });
    fireEvent.click(button);

    expect(state.player.togglePlay).toHaveBeenCalledTimes(1);
    expect(state.player.playBook).not.toHaveBeenCalled();
  });

  it('starts playback when a different book card is clicked', () => {
    const book = makeBook();
    state.player = makePlayer({
      currentBook: makeBook({ id: 'other-book' }),
      isPlaying: true,
      sessionId: 'session-1',
    });

    render(<BookCard book={book} />);

    const button = screen.getByRole('button', { name: /play/i });
    fireEvent.click(button);

    expect(state.player.playBook).toHaveBeenCalledWith(book);
    expect(state.player.togglePlay).not.toHaveBeenCalled();
  });

  it('lazy-loads cover images for book cards', () => {
    const book = makeBook();
    state.player = makePlayer();

    const { container } = render(<BookCard book={book} />);
    const image = container.querySelector('img');

    expect(image?.getAttribute('loading')).toBe('lazy');
    expect(image?.getAttribute('decoding')).toBe('async');
  });

  it('shows the title and author in the player bar when library item name fields are empty', () => {
    const book = makeBook();
    state.player = makePlayer({ currentBook: book });

    render(<PlayerBar />);

    expect(screen.getByText('Кровь и железо')).toBeTruthy();
    expect(screen.getByText('Джо Аберкромби')).toBeTruthy();
  });

  it('shows the title and author in the Grimoire footer when library item name fields are empty', () => {
    const book = makeBook();
    state.player = makePlayer({ currentBook: book });

    render(<BookFooter />);

    expect(screen.getByText('Кровь и железо')).toBeTruthy();
    expect(screen.getByText('Джо Аберкромби')).toBeTruthy();
  });

  it('opens the book and author from the player bar', () => {
    const book = makeBook();
    const author: Author = { id: 'author-1', name: 'Джо Аберкромби' };
    state.authors = [author];
    state.player = makePlayer({ currentBook: book });
    const onOpenBook = vi.fn();
    const onOpenAuthor = vi.fn();

    render(<PlayerBar onOpenBook={onOpenBook} onOpenAuthor={onOpenAuthor} />);

    fireEvent.click(screen.getByRole('button', { name: 'Кровь и железо' }));
    fireEvent.click(screen.getByRole('button', { name: 'Джо Аберкромби' }));

    expect(onOpenBook).toHaveBeenCalledWith(book);
    expect(onOpenAuthor).toHaveBeenCalledWith(author);
  });

  it('opens the book and author from the Grimoire footer', () => {
    const book = makeBook();
    const author: Author = { id: 'author-1', name: 'Джо Аберкромби' };
    state.authors = [author];
    state.player = makePlayer({ currentBook: book });
    const onOpenBook = vi.fn();
    const onOpenAuthor = vi.fn();

    render(<BookFooter onOpenBook={onOpenBook} onOpenAuthor={onOpenAuthor} />);

    fireEvent.click(screen.getByRole('button', { name: 'Кровь и железо' }));
    fireEvent.click(screen.getByRole('button', { name: 'Джо Аберкромби' }));

    expect(onOpenBook).toHaveBeenCalledWith(book);
    expect(onOpenAuthor).toHaveBeenCalledWith(author);
  });
});
