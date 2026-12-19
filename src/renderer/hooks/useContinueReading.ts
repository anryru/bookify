import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { buildMediaProgressMap } from '../utils/collectionProgress';
import { getContinueReadingBooks } from '../utils/continueReading';
import type { LibraryItem } from '../types/abs';

export function useContinueReadingBooks(): LibraryItem[] {
  const { user } = useAuth();
  const { books, inProgress } = useLibrary();

  const progressMap = useMemo(() => {
    const map = buildMediaProgressMap(user?.mediaProgress);
    for (const book of inProgress) {
      if (book.progress) map.set(book.id, book.progress);
    }
    return map;
  }, [user?.mediaProgress, inProgress]);

  const candidates = useMemo(() => {
    const byId = new Map<string, LibraryItem>();
    for (const book of [...books, ...inProgress]) {
      if (!byId.has(book.id)) byId.set(book.id, book);
    }
    return [...byId.values()];
  }, [books, inProgress]);

  return useMemo(
    () => getContinueReadingBooks(candidates, progressMap),
    [candidates, progressMap]
  );
}
