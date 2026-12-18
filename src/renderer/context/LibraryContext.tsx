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
import { bookmarkMapsEqual, groupBookmarksByItem } from '../utils/bookmarks';
import type { ABSClient } from '../services/absClient';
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
  loadingBooks: boolean;
  loadingMetadata: boolean;
  loadingMore: boolean;
  hasMoreBooks: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  refreshBookmarks: (signal?: AbortSignal) => Promise<void>;
  applyBookmarks: (bookmarks: AudioBookmark[]) => void;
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
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [loadingMetadata, setLoadingMetadata] = useState(false);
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
  const loadAbortRef = useRef<AbortController | null>(null);
  const loadGenerationRef = useRef(0);

  const buildRecentlyAdded = useCallback((allBooks: LibraryItem[]) => {
    const sorted = [...allBooks].sort((a, b) => {
      if (typeof a.addedAt === 'number' && typeof b.addedAt === 'number') {
        return b.addedAt - a.addedAt;
      }
      return b.media.duration - a.media.duration;
    });
    setRecentlyAdded(sorted);
  }, []);

  const applyBookmarks = useCallback((bookmarks: AudioBookmark[]) => {
    const next = groupBookmarksByItem(bookmarks);
    setBookmarks((prev) => (bookmarkMapsEqual(prev, next) ? prev : next));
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

    // Replace an older in-flight load instead of blocking the new session.
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;
    const generation = ++loadGenerationRef.current;
    const { signal } = controller;
    const isCurrent = () => generation === loadGenerationRef.current && !signal.aborted;

    setLoading(true);
    setLoadingBooks(true);
    setLoadingMetadata(true);
    setError(null);
    setBooks([]);
    setHasMoreBooks(true);
    bookOffsetsRef.current = new Map();
    libraryTotalsRef.current = new Map();

    let loadError: string | null = null;

    try {
      // Fetch libraries and in-progress items in parallel — each can fail independently
      const [libsResult, progressResult] = await Promise.allSettled([
        client.getLibraries(signal),
        client.getInProgressItems(25, signal),
      ]);
      if (!isCurrent()) return;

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

      // Start the metadata requests at the same time as the first book batch.
      const metadataPromise = Promise.allSettled([
        Promise.allSettled(bookLibraries.map((lib) => client.getSeries(lib.id, signal))),
        Promise.allSettled(bookLibraries.map((lib) => client.getCollections(lib.id, signal))),
        Promise.allSettled(bookLibraries.map((lib) => client.getAuthors(lib.id, signal))),
        Promise.allSettled(bookLibraries.map((lib) => client.getNarrators(lib.id, signal))),
      ]);

      const firstBatchResults = await Promise.allSettled(
        bookLibraries.map((lib) =>
          client.getLibraryItems(lib.id, { limit: INITIAL_LIMIT, offset: 0 }, signal)
        )
      );
      if (!isCurrent()) return;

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
      setLoadingBooks(false);

      const [seriesSettled, collectionsSettled, authorsSettled, narratorsSettled] = await metadataPromise;
      if (!isCurrent()) return;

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
      setLoadingMetadata(false);

      if (seriesData.failed || collectionsData.failed || authorsData.failed || narratorsData.failed) {
        loadError = loadError ?? 'Some library data could not be loaded';
      }

      // Build bookmarks map
      const currentUser = userRef.current;
      if (currentUser?.bookmarks) {
        applyBookmarks(currentUser.bookmarks);
      }

      if (loadError) {
        setError(loadError);
      }
    } catch (err) {
      if (isCurrent()) {
        const message = err instanceof Error ? err.message : 'Failed to load library data';
        console.error('[LibraryContext] loadInitial error:', err);
        setError(message);
      }
    } finally {
      if (generation === loadGenerationRef.current) {
        loadAbortRef.current = null;
        setLoadingBooks(false);
        setLoadingMetadata(false);
        setLoading(false);
      }
    }
  }, [client, buildRecentlyAdded, applyBookmarks]);

  const loadMoreBooks = useCallback(async () => {
    if (!client || loadingMoreRef.current || !hasMoreBooks) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    const generation = loadGenerationRef.current;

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
      if (generation !== loadGenerationRef.current) return;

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

  const refreshBookmarks = useCallback(async (signal?: AbortSignal) => {
    if (!client) return;
    try {
      const getBookmarks = (client as ABSClient & {
        getBookmarks?: (signal?: AbortSignal) => Promise<AudioBookmark[]>;
      }).getBookmarks;
      const bookmarks = typeof getBookmarks === 'function'
        ? await getBookmarks.call(client, signal)
        : (await client.getMe(signal)).bookmarks;
      applyBookmarks(bookmarks);
    } catch {
      // Silently ignore; the next sync/poll will retry.
    }
  }, [client, applyBookmarks]);

  const loadInitialRef = useRef(loadInitial);
  useEffect(() => { loadInitialRef.current = loadInitial; }, [loadInitial]);

  useEffect(() => {
    if (isAuthenticated) {
      loadInitialRef.current();
    } else {
      loadAbortRef.current?.abort();
      loadAbortRef.current = null;
      loadGenerationRef.current += 1;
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
      setLoading(false);
      setLoadingBooks(false);
      setLoadingMetadata(false);
    }

    return () => {
      loadAbortRef.current?.abort();
      loadAbortRef.current = null;
      loadGenerationRef.current += 1;
    };
  }, [isAuthenticated, client]);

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
    loadingBooks,
    loadingMetadata,
    loadingMore,
    hasMoreBooks,
    error,
    refresh,
    refreshBookmarks,
    applyBookmarks,
    loadMoreBooks,
  };

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}
