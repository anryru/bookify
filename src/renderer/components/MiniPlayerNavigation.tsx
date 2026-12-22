import { useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { getBookAuthor } from '../utils/bookInfo';
import type { Author, LibraryItem } from '../types/abs';

interface MiniPlayerNavigationProps {
  onOpenBook: (book: LibraryItem) => void;
  onOpenAuthor: (author: Author) => void;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function resolveMiniPlayerAuthor(
  book: LibraryItem,
  authors: Author[]
): Author | null {
  const metadataAuthor = book.media?.metadata?.authors?.[0];
  const name = metadataAuthor?.name?.trim() || getBookAuthor(book).trim();
  if (!name) return null;

  if (metadataAuthor?.id) {
    const byId = authors.find((author) => author.id === metadataAuthor.id);
    if (byId) return byId;
  }

  const normalized = normalizeName(name);
  const byName = authors.find((author) => normalizeName(author.name) === normalized);
  if (byName) return byName;

  return { id: metadataAuthor?.id ?? '', name };
}

/**
 * Listens for navigation requests coming from the mini-player window and
 * forwards them to the main application router.
 */
export function MiniPlayerNavigation({ onOpenBook, onOpenAuthor }: MiniPlayerNavigationProps) {
  const { currentBook } = usePlayer();
  const { authors } = useLibrary();
  const onOpenBookRef = useRef(onOpenBook);
  const onOpenAuthorRef = useRef(onOpenAuthor);
  onOpenBookRef.current = onOpenBook;
  onOpenAuthorRef.current = onOpenAuthor;

  useEffect(() => {
    const api = window.api?.miniPlayer;
    if (!api?.onNavigate) return;

    return api.onNavigate((target) => {
      if (!currentBook) return;

      if (target === 'book') {
        onOpenBookRef.current(currentBook);
        return;
      }

      const author = resolveMiniPlayerAuthor(currentBook, authors);
      if (author) onOpenAuthorRef.current(author);
    });
  }, [currentBook, authors]);

  return null;
}
