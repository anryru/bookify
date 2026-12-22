import { useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { resolveBookAuthor } from '../utils/bookInfo';
import type { Author, LibraryItem } from '../types/abs';

export { resolveBookAuthor as resolveMiniPlayerAuthor };

interface MiniPlayerNavigationProps {
  onOpenBook: (book: LibraryItem) => void;
  onOpenAuthor: (author: Author) => void;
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

      const author = resolveBookAuthor(currentBook, authors);
      if (author) onOpenAuthorRef.current(author);
    });
  }, [currentBook, authors]);

  return null;
}
