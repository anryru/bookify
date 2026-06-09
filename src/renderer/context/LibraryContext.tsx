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
  error: string | null;
  refresh: () => Promise<void>;
  refreshBookmarks: () => Promise<void>;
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
  const [error, setError] = useState<string | null>(null);

  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  const loadData = useCallback(async () => {
    if (!client) return;

    setLoading(true);
    setError(null);

    try {
      // Fetch libraries and in-progress items in parallel
      const [libs, progressItems] = await Promise.all([
        client.getLibraries(),
        client.getInProgressItems(),
      ]);

      setLibraries(libs);
      setInProgress(progressItems);

      // Fetch items from all book-type libraries in parallel
      const bookLibraries = libs.filter((lib) => lib.mediaType === 'book');
      const allItemsResults = await Promise.all(
        bookLibraries.map((lib) => client.getLibraryItems(lib.id))
      );
      const allBooks = allItemsResults.flat();
      setBooks(allBooks);

      // Build recentlyAdded: sort by addedAt if available, otherwise by duration
      const sorted = [...allBooks].sort((a, b) => {
        if (typeof a.addedAt === 'number' && typeof b.addedAt === 'number') {
          return b.addedAt - a.addedAt;
        }
        return b.media.duration - a.media.duration;
      });
      setRecentlyAdded(sorted);

      // Fetch series, collections, authors, narrators (per book library) in parallel
      const [seriesResults, collectionResults, authorResults, narratorResults] = await Promise.all([
        Promise.all(bookLibraries.map((lib) => client.getSeries(lib.id))),
        Promise.all(bookLibraries.map((lib) => client.getCollections(lib.id))),
        Promise.all(bookLibraries.map((lib) => client.getAuthors(lib.id))),
        Promise.all(bookLibraries.map((lib) => client.getNarrators(lib.id))),
      ]);
      setSeries(seriesResults.flat());
      setCollections(collectionResults.flat());
      setAuthors(authorResults.flat());
      setNarrators(narratorResults.flat());

      // Build bookmarks map from latest user data via ref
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
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [client]);

  const refresh = useCallback(async () => {
    await loadData();
  }, [loadData]);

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

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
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
    }
  }, [isAuthenticated, loadData]);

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
    error,
    refresh,
    refreshBookmarks,
  };

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}
