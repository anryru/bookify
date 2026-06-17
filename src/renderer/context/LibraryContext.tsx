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
import type {
  Library,
  LibraryItem,
  Series,
  Collection,
  Author,
  Narrator,
  AudioBookmark,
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

  const bookOffsetsRef = useRef<Map<string, number>>(new Map());
  const totalBooksRef = useRef(0);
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

  const loadInitial = useCallback(async () => {
    if (!client) {
      console.log('[LibraryContext] loadInitial early return — no client');
      return;
    }

    // Prevent concurrent calls (React StrictMode, rapid auth changes, etc.)
    if (loadingInitialRef.current) {
      console.log('[LibraryContext] loadInitial already in progress, skipping');
      return;
    }
    loadingInitialRef.current = true;

    console.log('[LibraryContext] loadInitial start');
    setLoading(true);
    setError(null);
    setBooks([]);
    setHasMoreBooks(true);
    bookOffsetsRef.current = new Map();
    totalBooksRef.current = 0;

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
      }
      if (progressResult.status === 'rejected') {
        console.warn('[LibraryContext] getInProgressItems failed (non-fatal):', progressResult.reason);
      }

      console.log('[LibraryContext] libs:', libs.length, 'in-progress:', progressItems.length);
      setLibraries(libs);
      setInProgress(progressItems);

      // Fetch first batch of books (limit=50 per library)
      const bookLibraries = libs.filter((lib) => lib.mediaType === 'book');
      console.log('[LibraryContext] bookLibraries:', bookLibraries.length);

      if (bookLibraries.length === 0) {
        console.warn('[LibraryContext] no book libraries found — nothing to load');
        setLoading(false);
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
        if (result.status === 'fulfilled') {
          firstBatch.push(...result.value.items);
          bookOffsetsRef.current.set(bookLibraries[i].id, result.value.items.length);
          totalBooksRef.current += result.value.total;
          console.log('[LibraryContext] lib:', bookLibraries[i].id, 'items:', result.value.items.length, 'total:', result.value.total);
        } else {
          console.error('[LibraryContext] getLibraryItems failed for', bookLibraries[i].id, ':', result.reason);
          bookOffsetsRef.current.set(bookLibraries[i].id, 0);
        }
      }

      console.log('[LibraryContext] firstBatch total:', firstBatch.length, 'totalBooks:', totalBooksRef.current);
      setBooks(firstBatch);
      buildRecentlyAdded(firstBatch);
      setHasMoreBooks(firstBatch.length < totalBooksRef.current);

      // Fetch series, collections, authors, narrators in parallel — each can fail independently
      const [seriesSettled, collectionsSettled, authorsSettled, narratorsSettled] = await Promise.allSettled([
        Promise.allSettled(bookLibraries.map((lib) => client.getSeries(lib.id))),
        Promise.allSettled(bookLibraries.map((lib) => client.getCollections(lib.id))),
        Promise.allSettled(bookLibraries.map((lib) => client.getAuthors(lib.id))),
        Promise.allSettled(bookLibraries.map((lib) => client.getNarrators(lib.id))),
      ]);

      const extractFulfilled = <T,>(settled: PromiseSettledResult<PromiseSettledResult<T>[]>): T[] => {
        if (settled.status === 'rejected') return [];
        return settled.value
          .filter((r): r is PromiseFulfilledResult<T> => r.status === 'fulfilled')
          .flatMap((r) => r.value);
      };

      setSeries(extractFulfilled(seriesSettled));
      setCollections(extractFulfilled(collectionsSettled));
      setAuthors(extractFulfilled(authorsSettled));
      setNarrators(extractFulfilled(narratorsSettled));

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
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load library data';
      console.error('[LibraryContext] loadInitial error:', err);
      setError(message);
    } finally {
      loadingInitialRef.current = false;
      console.log('[LibraryContext] loadInitial done, setting loading=false');
      setLoading(false);
    }
  }, [client, buildRecentlyAdded]);

  const loadMoreBooks = useCallback(async () => {
    if (!client || loadingMoreRef.current || !hasMoreBooks) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    try {
      const bookLibraries = libraries.filter((lib) => lib.mediaType === 'book');
      const batchResults = await Promise.all(
        bookLibraries.map((lib) => {
          const offset = bookOffsetsRef.current.get(lib.id) ?? 0;
          const libTotal = totalBooksRef.current; // approximate
          if (offset >= libTotal) return Promise.resolve({ items: [], total: 0 });
          return client.getLibraryItems(lib.id, { limit: BATCH_SIZE, offset });
        })
      );

      const newBooks: LibraryItem[] = [];
      for (let i = 0; i < bookLibraries.length; i++) {
        const lib = bookLibraries[i];
        const result = batchResults[i];
        if (result.items.length > 0) {
          newBooks.push(...result.items);
          bookOffsetsRef.current.set(lib.id, (bookOffsetsRef.current.get(lib.id) ?? 0) + result.items.length);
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
        setHasMoreBooks(
          Array.from(bookOffsetsRef.current.values()).some((offset, i) => {
            const lib = bookLibraries[i];
            return offset < (totalBooksRef.current ?? Infinity);
          })
        );
      } else {
        setHasMoreBooks(false);
      }
    } catch {
      // Silently fail — user still has the books already loaded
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
    console.log('[LibraryContext] auth effect — isAuthenticated:', isAuthenticated, 'client:', !!client, 'user:', !!user);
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
