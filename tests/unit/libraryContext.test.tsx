import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import type { Library, LibraryItem, MediaProgress } from '../../src/renderer/types/abs';
import type { Mock } from 'vitest';

const state = vi.hoisted(() => ({
  client: null as any,
  isAuthenticated: true,
  user: {
    id: 'user-1',
    username: 'user',
    type: 'user',
    token: '',
    bookmarks: [],
    mediaProgress: [],
  } as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({
    client: state.client,
    user: state.user,
    isAuthenticated: state.isAuthenticated,
    isLoading: false,
  }),
}));

import { LibraryProvider, useLibrary } from '../../src/renderer/context/LibraryContext';

type LibraryApi = ReturnType<typeof useLibrary>;

const libraries: Library[] = [
  { id: 'lib-1', name: 'Library 1', mediaType: 'book', displayOrder: 0 },
  { id: 'lib-2', name: 'Library 2', mediaType: 'book', displayOrder: 1 },
];

function makeProgress(libraryItemId: string, currentTime: number): MediaProgress {
  return {
    id: `progress-${libraryItemId}`,
    libraryItemId,
    currentTime,
    duration: 100,
    progress: currentTime / 100,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate: 0,
    startedAt: 0,
  };
}

function makeBook(id: string): LibraryItem {
  return {
    id,
    name: `Book ${id}`,
    addedAt: 100,
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: `Book ${id}`,
      displayAuthor: 'Author',
    },
    progress: makeProgress(id, 0),
  };
}

function makeItemLoader(totals: Record<string, number>) {
  return vi.fn(async (libraryId: string, options?: { limit?: number; offset?: number }) => {
    const total = totals[libraryId] ?? 0;
    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 1000;
    const count = Math.max(0, Math.min(limit, total - offset));
    return {
      items: Array.from({ length: count }, (_, index) => makeBook(`${libraryId}-${offset + index}`)),
      total,
    };
  });
}

function makeClient(overrides: Record<string, unknown> = {}) {
  return {
    getLibraries: vi.fn().mockResolvedValue(libraries),
    getInProgressItems: vi.fn().mockResolvedValue([]),
    getLibraryItems: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getSeries: vi.fn().mockResolvedValue([]),
    getCollections: vi.fn().mockResolvedValue([]),
    getAuthors: vi.fn().mockResolvedValue([]),
    getNarrators: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

let library!: LibraryApi;

function Harness() {
  library = useLibrary();
  return null;
}

function renderLibrary() {
  return render(
    <LibraryProvider>
      <Harness />
    </LibraryProvider>
  );
}

function getLibrary(): LibraryApi {
  return library;
}

describe('LibraryContext loading and pagination', () => {
  beforeEach(() => {
    state.client = makeClient();
    state.isAuthenticated = true;
    state.user = {
      id: 'user-1',
      username: 'user',
      type: 'user',
      token: '',
      bookmarks: [],
      mediaProgress: [],
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('loads the remaining books only from libraries that still have books', async () => {
    const client = makeClient({
      getLibraryItems: makeItemLoader({ 'lib-1': 60, 'lib-2': 10 }),
    });
    state.client = client;

    renderLibrary();

    await waitFor(() => {
      expect(getLibrary().loading).toBe(false);
    });
    expect(getLibrary().books).toHaveLength(60);
    expect(getLibrary().hasMoreBooks).toBe(true);

    (client.getLibraryItems as Mock).mockClear();

    await act(async () => {
      await getLibrary().loadMoreBooks();
    });

    expect(client.getLibraryItems).toHaveBeenCalledTimes(1);
    expect(client.getLibraryItems).toHaveBeenCalledWith('lib-1', { limit: 50, offset: 50 });

    await waitFor(() => {
      expect(getLibrary().books).toHaveLength(70);
    });
    expect(getLibrary().hasMoreBooks).toBe(false);
  });

  it('sets an error when the libraries request fails and retries on refresh', async () => {
    const client = makeClient({
      getLibraries: vi
        .fn()
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValue(libraries),
      getLibraryItems: makeItemLoader({ 'lib-1': 1, 'lib-2': 0 }),
    });
    state.client = client;

    renderLibrary();

    await waitFor(() => {
      expect(getLibrary().error).not.toBeNull();
    });

    await act(async () => {
      await getLibrary().refresh();
    });

    await waitFor(() => {
      expect(getLibrary().books).toHaveLength(1);
    });
    expect(getLibrary().error).toBeNull();
    expect(client.getLibraries).toHaveBeenCalledTimes(2);
  });

  it('starts metadata loading in parallel with the first book batch', async () => {
    let resolveBooks!: (value: { items: LibraryItem[]; total: number }) => void;
    const booksPromise = new Promise<{ items: LibraryItem[]; total: number }>((resolve) => {
      resolveBooks = resolve;
    });
    const client = makeClient({
      getLibraryItems: vi.fn((libraryId: string) => (
        libraryId === 'lib-1'
          ? booksPromise
          : Promise.resolve({ items: [], total: 0 })
      )),
    });
    state.client = client;

    renderLibrary();

    await waitFor(() => {
      expect(client.getSeries).toHaveBeenCalled();
    });
    expect(client.getLibraryItems).toHaveBeenCalledWith(
      'lib-1',
      { limit: 50, offset: 0 },
      expect.anything()
    );

    resolveBooks({ items: [makeBook('book-1')], total: 1 });
    await waitFor(() => {
      expect(getLibrary().loading).toBe(false);
    });
    expect(getLibrary().books).toHaveLength(1);
  });

  it('ignores a response from a load started before logout', async () => {
    let resolveLibraries!: (value: Library[]) => void;
    const librariesPromise = new Promise<Library[]>((resolve) => {
      resolveLibraries = resolve;
    });
    const client = makeClient({
      getLibraries: vi.fn(() => librariesPromise),
    });
    state.client = client;
    const { rerender } = renderLibrary();

    await waitFor(() => {
      expect(client.getLibraries).toHaveBeenCalled();
    });

    state.isAuthenticated = false;
    rerender(
      <LibraryProvider>
        <Harness />
      </LibraryProvider>
    );
    resolveLibraries(libraries);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(getLibrary().loading).toBe(false);
    });
    expect(getLibrary().libraries).toHaveLength(0);
    expect(getLibrary().books).toHaveLength(0);
  });

  it('keeps loaded books and exposes an error when a secondary request fails', async () => {
    const client = makeClient({
      getLibraryItems: makeItemLoader({ 'lib-1': 1, 'lib-2': 0 }),
      getSeries: vi.fn().mockRejectedValue(new Error('series failed')),
    });
    state.client = client;

    renderLibrary();

    await waitFor(() => {
      expect(getLibrary().loading).toBe(false);
    });

    expect(getLibrary().books).toHaveLength(1);
    expect(getLibrary().error).not.toBeNull();
  });
});
