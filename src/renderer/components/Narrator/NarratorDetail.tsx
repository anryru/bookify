import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerPlayback } from '../../context/PlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { BookList } from '../Book/BookList';
import { BookLoader } from '../BookLoader';
import { prepareGroupBooks } from '../../utils/groupBooks';
import type { Narrator, LibraryItem } from '../../types/abs';

interface NarratorDetailProps {
  narrator: Narrator;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

export function NarratorDetail({ narrator, onBack, onBookClick }: NarratorDetailProps) {
  const { t } = useTranslation();
  const { playQueue, pause, currentBook, isPlaying } = usePlayerPlayback();
  const { books, libraries } = useLibrary();
  const { client, user } = useAuth();
  const theme = useTheme();

  const progressMap = useMemo(() => {
    const m = new Map<string, LibraryItem['progress']>();
    if (user?.mediaProgress) { for (const mp of user.mediaProgress) { m.set(mp.libraryItemId, mp); } }
    return m;
  }, [user]);

  const [remoteBooks, setRemoteBooks] = useState<LibraryItem[] | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(true);

  useEffect(() => {
    if (!client) {
      setRemoteBooks(null);
      setLoadingRemote(false);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    setRemoteBooks(null);

    const bookLibraries = libraries.filter((lib) => (
      lib.mediaType === 'book' && (!narrator.libraryId || lib.id === narrator.libraryId)
    ));

    if (bookLibraries.length === 0) {
      setRemoteBooks(null);
      setLoadingRemote(false);
      return;
    }

    Promise.allSettled(
      bookLibraries.map((lib) =>
        client.getLibraryItems(lib.id, {
          limit: 1000,
          filter: `narrators.${narrator.id}`,
        })
      )
    )
      .then((results) => {
        if (cancelled) return;

        const seen = new Set<string>();
        const items: LibraryItem[] = [];
        for (const result of results) {
          if (result.status !== 'fulfilled') continue;
          for (const book of result.value.items) {
            if (!seen.has(book.id)) {
              seen.add(book.id);
              items.push(book);
            }
          }
        }
        setRemoteBooks(items);
      })
      .catch(() => {
        if (!cancelled) setRemoteBooks(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [narrator.id, narrator.libraryId, client, libraries]);

  const localNarratorBooks = useMemo(() => {
    const narratorNameLower = narrator.name.toLowerCase();
    const matches = books.filter((book) => {
      const names = [
        ...(book.narrators ?? []),
        ...(book.media.metadata?.narrators ?? []),
        book.media.metadata?.narratorName,
      ];
      return names.some((name) => name?.toLowerCase() === narratorNameLower);
    });
    return prepareGroupBooks(matches, progressMap);
  }, [narrator.name, books, progressMap]);

  const narratorBooks = useMemo(() => (
    remoteBooks ? prepareGroupBooks(remoteBooks, progressMap) : localNarratorBooks
  ), [remoteBooks, localNarratorBooks, progressMap]);

  const narratorBookCount = remoteBooks
    ? narratorBooks.length
    : (typeof narrator.numBooks === 'number' ? narrator.numBooks : narratorBooks.length);
  const isLoadingBooks = loadingRemote && narratorBooks.length === 0;

  const narratorBookIds = useMemo(() => new Set(narratorBooks.map((b) => b.id)), [narratorBooks]);
  const isInNarrator = !!currentBook && narratorBookIds.has(currentBook.id);

  const handlePlayAll = async () => {
    if (isInNarrator && isPlaying) { pause(); }
    else if (isInNarrator) { await playQueue(narratorBooks, narratorBooks.findIndex((b) => b.id === currentBook.id)); }
    else { await playQueue(narratorBooks, 0); }
  };

  const buttonLabel = isInNarrator && isPlaying ? t('narrators.pause') : t('narrators.playAll');

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const BACK_BUTTON_STYLE: CSSProperties = { backgroundColor: 'transparent', color: theme.colors.textMuted, border: 'none', fontSize: theme.fonts.sizeMd, cursor: 'pointer', padding: 0, marginBottom: 16, display: 'block' };
  const HEADER_STYLE: CSSProperties = { display: 'flex', gap: 24, marginBottom: 32 };
  const META_STYLE: CSSProperties = { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 };
  const TITLE_STYLE: CSSProperties = { fontSize: theme.fonts.size3xl, fontWeight: 700, margin: 0, color: theme.colors.textSecondary };
  const COUNT_STYLE: CSSProperties = { fontSize: theme.fonts.sizeMd, color: theme.colors.textMuted, margin: 0 };
  const PLAY_ALL_STYLE: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, backgroundColor: theme.colors.accent, color: theme.colors.accentText, border: 'none', borderRadius: 24, padding: '10px 24px', fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 8, alignSelf: 'flex-start' };

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>← {t('narrators.back')}</button>
      <div style={HEADER_STYLE}>
        <div style={{
          width: 160, height: 160, borderRadius: '50%', backgroundColor: theme.colors.bgHover,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56,
          color: theme.colors.textMuted, flexShrink: 0,
        }}>
          {narrator.name.charAt(0).toUpperCase()}
        </div>
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{narrator.name}</h1>
          <p style={COUNT_STYLE}>{t('booksCount', { count: narratorBookCount })}</p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInNarrator && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>
      {isLoadingBooks ? (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <BookLoader size="md" />
        </div>
      ) : (
        <BookList books={narratorBooks} onBookClick={onBookClick} />
      )}
    </div>
  );
}
