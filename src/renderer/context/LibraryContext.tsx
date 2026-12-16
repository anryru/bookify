import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import { registerLibraryProgressListener } from '../services/libraryProgressBridge';
import type {
  Library,
  LibraryItem,
  Series,
  Collection,
  Author,
  Narrator,
  AudioBookmark,
  MediaProgress,
} from '../types/abs';

const INITIAL_LIMIT = 50;
const BATCH_SIZE = 50;

interface LibraryContextType {
  libraries: Library[];
  books: LibraryItem[];
  series: Series[];
  collections: Collection[];
  authors: Author[];
  narrators: Narrator[];
  inProgress: LibraryItem[];
  recentlyAdded: LibraryItem[];
  bookmarks: Record<string, AudioBookmark[]>;
  loading: boolean;
  loadingMore: boolean;
  hasMoreBooks: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  refreshBookmarks: () => Promise<void>;
  loadMoreBooks: () => Promise<void>;
}

const LibraryContext = createContext<LibraryContextType | null>(null);

export function useLibrary(): LibraryContextType {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within LibraryProvider');
  }
  return ctx;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { client, isAuthenticated, user } = useAuth();

  const [libraries, setLibraries] = useState<Library[]>([]);
  const [books, setBooks] = useState<LibraryItem[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [narrators, setNarrators] = useState<Narrator[]>([]);
  const [inProgress, setInProgress] = useState<LibraryItem[]>([]);
  const [recentlyAdded, setRecentlyAdded] = useState<LibraryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<Record<string, AudioBookmark[]>>({});
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreBooks, setHasMoreBooks] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  const booksRef = useRef(books);
  useEffect(() => { booksRef.current = books; }, [books]);

  const bookOffsetsRef = useRef<Map<string, number>>(new Map());
  const libraryTotalsRef = useRef<Map<string, number>>(new Map());
  const loadingMoreRef = useRef(false);
  const loadingInitialRef = useRef(false);

  const buildRecentlyAdded = useCallback((allBooks: LibraryItem[]) => {
    const sorted = [...allBooks].sort((a, b) => {
      if (typeof a.addedAt === 'number' && typeof b.addedAt === 'number') {
        return b.addedAt - a.addedAt;
      }
      return b.media.duration - a.media.duration;
    });
    setRecentlyAdded(sorted);
  }, []);

  const applyBookProgress = useCallback((bookId: string, progress: MediaProgress) => {
    setBooks((prev) => prev.map((book) => (book.id === bookId ? { ...book, progress } : book)));
    setInProgress((prev) => {
      if (progress.isFinished) {
        return prev.filter((book) => book.id !== bookId);
      }
      if (progress.currentTime <= 0) {
        return prev;
      }
      if (prev.some((book) => book.id === bookId)) {
        return prev.map((book) => (book.id === bookId ? { ...book, progress } : book));
      }
      const book = booksRef.current.find((candidate) => candidate.id === bookId);
      return book ? [{ ...book, progress }, ...prev] : prev;
    });
    setRecentlyAdded((prev) =>
      prev.map((book) => (book.id === bookId ? { ...book, progress } : book))
    );
  }, []);

  useEffect(() => {
    registerLibraryProgressListener(applyBookProgress);
    return () => {
      registerLibraryProgressListener(null);
    };
  }, [applyBookProgress]);

  const loadInitial = useCallback(async () => {
    if (!client) {
      return;
    }

    // Prevent concurrent calls (React StrictMode, rapid auth changes, etc.)
    if (loadingInitialRef.current) {
      return;
    }
    loadingInitialRef.current = true;

    setLoading(true);
    setError(null);
    setBooks([]);
    setHasMoreBooks(true);
    bookOffsetsRef.current = new Map();
    libraryTotalsRef.current = new Map();

    let loadError: string | null = null;

    try {
      // Fetch libraries and in-progress items in parallel — each can fail independently
      const [libsResult, progressResult] = await Promise.allSettled([
        client.getLibraries(),
        client.getInProgressItems(),
      ]);

      const libs = libsResult.status === 'fulfilled' ? libsResult.value : [];
      const progressItems = progressResult.status === 'fulfilled' ? progressResult.value : [];

      if (libsResult.status === 'rejected') {
        console.error('[LibraryContext] getLibraries failed:', libsResult.reason);
        loadError = 'Failed to load libraries';
      }
      if (progressResult.status === 'rejected') {
        console.warn('[LibraryContext] getInProgressItems failed:', progressResult.reason);
        loadError = loadError ?? 'Failed to load in-progress books';
      }

      setLibraries(libs);
      setInProgress(progressItems);

      // Fetch first batch of books (limit=50 per library)
      const bookLibraries = libs.filter((lib) => lib.mediaType === 'book');

      if (bookLibraries.length === 0) {
        if (loadError) setError(loadError);
        return;
      }

      const firstBatchResults = await Promise.allSettled(
        bookLibraries.map((lib) =>
          client.getLibraryItems(lib.id, { limit: INITIAL_LIMIT, offset: 0 })
        )
      );

      const firstBatch: LibraryItem[] = [];
      for (let i = 0; i < bookLibraries.length; i++) {
        const result = firstBatchResults[i];
        const lib = bookLibraries[i];
        if (result.status === 'fulfilled') {
          firstBatch.push(...result.value.items);
          bookOffsetsRef.current.set(lib.id, result.value.items.length);
          libraryTotalsRef.current.set(lib.id, result.value.total);
        } else {
          console.error('[LibraryContext] getLibraryItems failed for', lib.id, ':', result.reason);
          bookOffsetsRef.current.set(lib.id, 0);
          libraryTotalsRef.current.set(lib.id, 0);
          loadError = loadError ?? 'Failed to load books for some libraries';
        }
      }

      setBooks(firstBatch);
      buildRecentlyAdded(firstBatch);
      setHasMoreBooks(
        bookLibraries.some(
          (lib) =>
            (bookOffsetsRef.current.get(lib.id) ?? 0) <
            (libraryTotalsRef.current.get(lib.id) ?? 0)
        )
      );

      // Fetch series, collections, authors, narrators in parallel — each can fail independently
      const [seriesSettled, collectionsSettled, authorsSettled, narratorsSettled] = await Promise.allSettled([
        Promise.allSettled(bookLibraries.map((lib) => client.getSeries(lib.id))),
        Promise.allSettled(bookLibraries.map((lib) => client.getCollections(lib.id))),
        Promise.allSettled(bookLibraries.map((lib) => client.getAuthors(lib.id))),
        Promise.allSettled(bookLibraries.map((lib) => client.getNarrators(lib.id))),
      ]);

      const collectSettled = <T,>(
        settled: PromiseSettledResult<PromiseSettledResult<T[]>[]>
      ): { items: T[]; failed: boolean } => {
        if (settled.status === 'rejected') return { items: [], failed: true };

        const items: T[] = [];
        let failed = false;
        for (const result of settled.value) {
          if (result.status === 'fulfilled') {
            items.push(...result.value);
          } else {
            failed = true;
          }
        }
        return { items, failed };
      };

      const seriesData = collectSettled(seriesSettled);
      const collectionsData = collectSettled(collectionsSettled);
      const authorsData = collectSettled(authorsSettled);
      const narratorsData = collectSettled(narratorsSettled);

      setSeries(seriesData.items);
      setCollections(collectionsData.items);
      setAuthors(authorsData.items);
      setNarrators(narratorsData.items);

      if (seriesData.failed || collectionsData.failed || authorsData.failed || narratorsData.failed) {
        loadError = loadError ?? 'Some library data could not be loaded';
      }

      // Build bookmarks map
      const currentUser = userRef.current;
      if (currentUser?.bookmarks) {
        const bmMap: Record<string, AudioBookmark[]> = {};
        for (const bm of currentUser.bookmarks) {
          if (!bmMap[bm.libraryItemId]) {
            bmMap[bm.libraryItemId] = [];
          }
          bmMap[bm.libraryItemId].push(bm);
        }
        setBookmarks(bmMap);
      }

      if (loadError) {
        setError(loadError);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load library data';
      console.error('[LibraryContext] loadInitial error:', err);
      setError(message);
    } finally {
      loadingInitialRef.current = false;
      setLoading(false);
    }
  }, [client, buildRecentlyAdded]);

  const loadMoreBooks = useCallback(async () => {
    if (!client || loadingMoreRef.current || !hasMoreBooks) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    try {
      const bookLibraries = libraries.filter((lib) => lib.mediaType === 'book');
      const targets = bookLibraries.filter((lib) => {
        const offset = bookOffsetsRef.current.get(lib.id) ?? 0;
        const total = libraryTotalsRef.current.get(lib.id) ?? 0;
        return offset < total;
      });

      const batchResults = await Promise.allSettled(
        targets.map((lib) => {
          const offset = bookOffsetsRef.current.get(lib.id) ?? 0;
          return client.getLibraryItems(lib.id, { limit: BATCH_SIZE, offset });
        })
      );

      const newBooks: LibraryItem[] = [];
      let failed = false;

      for (let i = 0; i < targets.length; i++) {
        const lib = targets[i];
        const result = batchResults[i];

        if (result.status === 'rejected') {
          failed = true;
          continue;
        }

        const offset = bookOffsetsRef.current.get(lib.id) ?? 0;
        const items = result.value.items;
        const total = result.value.total;

        if (items.length > 0) {
          newBooks.push(...items);
          bookOffsetsRef.current.set(lib.id, offset + items.length);
          libraryTotalsRef.current.set(lib.id, Math.max(total, offset + items.length));
        } else {
          // The server reported more items but returned none — stop pagination for this library.
          libraryTotalsRef.current.set(lib.id, offset);
        }
      }

      if (newBooks.length > 0) {
        setBooks((prev) => {
          const existingIds = new Set(prev.map((b) => b.id));
          const deduped = newBooks.filter((b) => !existingIds.has(b.id));
          if (deduped.length === 0) return prev;
          const merged = [...prev, ...deduped];
          buildRecentlyAdded(merged);
          return merged;
        });
      }

      setHasMoreBooks(
        bookLibraries.some(
          (lib) =>
            (bookOffsetsRef.current.get(lib.id) ?? 0) <
            (libraryTotalsRef.current.get(lib.id) ?? 0)
        )
      );

      if (failed) {
        setError('Failed to load more books');
      }
    } catch {
      // Keep already loaded books; the user can retry.
      setError('Failed to load more books');
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [client, libraries, hasMoreBooks, buildRecentlyAdded]);

  const refresh = useCallback(async () => {
    await loadInitial();
  }, [loadInitial]);

  const refreshBookmarks = useCallback(async () => {
    if (!client) return;
    try {
      const me = await client.getMe();
      const bmMap: Record<string, AudioBookmark[]> = {};
      for (const bm of me.bookmarks) {
        if (!bmMap[bm.libraryItemId]) {
          bmMap[bm.libraryItemId] = [];
        }
        bmMap[bm.libraryItemId].push(bm);
      }
      setBookmarks(bmMap);
    } catch {
      // Silently ignore
    }
  }, [client]);

  const loadInitialRef = useRef(loadInitial);
  useEffect(() => { loadInitialRef.current = loadInitial; }, [loadInitial]);

  useEffect(() => {
    if (isAuthenticated) {
      loadInitialRef.current();
    } else {
      setLibraries([]);
      setBooks([]);
      setSeries([]);
      setCollections([]);
      setAuthors([]);
      setNarrators([]);
      setInProgress([]);
      setRecentlyAdded([]);
      setBookmarks({});
      setError(null);
      setHasMoreBooks(true);
    }
  }, [isAuthenticated]);

  const value: LibraryContextType = {
    libraries,
    books,
    series,
    collections,
    authors,
    narrators,
    inProgress,
    recentlyAdded,
    bookmarks,
    loading,
    loadingMore,
    hasMoreBooks,
    error,
    refresh,
    refreshBookmarks,
    loadMoreBooks,
  };

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}
