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
import { buildMediaProgressMap, calculateCollectionProgress } from '../../utils/collectionProgress';
import type { Author, LibraryItem } from '../../types/abs';

function AuthorAvatar({ author, size }: { author: Author; size: number }) {
  const { client } = useAuth();
  const theme = useTheme();
  const [imgError, setImgError] = useState(false);
  const imageUrl = client?.getAuthorImageUrl(author.id);

  if (imageUrl && !imgError) {
    return (
      <img src={imageUrl} alt={author.name} loading="lazy" decoding="async" style={{
        width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, backgroundColor: theme.colors.bgHover,
      }} onError={() => setImgError(true)} />
    );
  }

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', backgroundColor: theme.colors.bgHover,
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.35),
      color: theme.colors.textMuted, flexShrink: 0,
    }}>
      {author.name.charAt(0).toUpperCase()}
    </div>
  );
}

interface AuthorDetailProps {
  author: Author;
  onBack: () => void;
  onBookClick: (book: LibraryItem) => void;
}

export function AuthorDetail({ author, onBack, onBookClick }: AuthorDetailProps) {
  const { t } = useTranslation();
  const { playQueue, pause, currentBook, isPlaying } = usePlayerPlayback();
  const { books } = useLibrary();
  const { client, user } = useAuth();
  const theme = useTheme();

  const progressMap = useMemo(
    () => buildMediaProgressMap(user?.mediaProgress),
    [user?.mediaProgress]
  );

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

    client.getAuthor(author.id, ['items'])
      .then((detail) => {
        if (!cancelled) setRemoteBooks(detail.libraryItems ?? []);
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
  }, [author.id, client]);

  const localAuthorBooks = useMemo(() => {
    const authorNameLower = author.name.toLowerCase();
    const matches = books.filter((book) => {
      const names = [
        book.author,
        book.media.metadata?.authorName,
        ...(book.media.metadata?.authors?.map((item) => item.name) ?? []),
      ];
      return names.some((name) => name?.toLowerCase() === authorNameLower);
    });
    return prepareGroupBooks(matches, progressMap);
  }, [author.name, books, progressMap]);

  const authorBooks = useMemo(() => (
    remoteBooks ? prepareGroupBooks(remoteBooks, progressMap) : localAuthorBooks
  ), [remoteBooks, localAuthorBooks, progressMap]);

  const authorBookCount = remoteBooks
    ? authorBooks.length
    : (typeof author.numBooks === 'number' ? author.numBooks : authorBooks.length);
  const isLoadingBooks = loadingRemote && authorBooks.length === 0;

  const authorBookIds = useMemo(() => new Set(authorBooks.map((b) => b.id)), [authorBooks]);
  const authorProgress = useMemo(
    () => calculateCollectionProgress(authorBooks, progressMap),
    [authorBooks, progressMap]
  );
  const isInAuthor = !!currentBook && authorBookIds.has(currentBook.id);

  const handlePlayAll = async () => {
    if (isInAuthor && isPlaying) { pause(); }
    else if (isInAuthor) { await playQueue(authorBooks, authorBooks.findIndex((b) => b.id === currentBook.id)); }
    else { await playQueue(authorBooks, 0); }
  };

  const buttonLabel = isInAuthor && isPlaying ? t('authors.pause') : t('authors.playAll');

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const BACK_BUTTON_STYLE: CSSProperties = { backgroundColor: 'transparent', color: theme.colors.textMuted, border: 'none', fontSize: theme.fonts.sizeMd, cursor: 'pointer', padding: 0, marginBottom: 16, display: 'block' };
  const HEADER_STYLE: CSSProperties = { display: 'flex', gap: 24, marginBottom: 32 };
  const META_STYLE: CSSProperties = { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 };
  const TITLE_STYLE: CSSProperties = { fontSize: theme.fonts.size3xl, fontWeight: 700, margin: 0, color: theme.colors.textSecondary };
  const COUNT_STYLE: CSSProperties = { fontSize: theme.fonts.sizeMd, color: theme.colors.textMuted, margin: 0 };
  const PROGRESS_WRAP_STYLE: CSSProperties = { width: 240, maxWidth: '100%' };
  const PROGRESS_TRACK_STYLE: CSSProperties = { height: 4, marginTop: 8, borderRadius: 2, backgroundColor: theme.colors.borderLight, overflow: 'hidden' };
  const PROGRESS_TEXT_STYLE: CSSProperties = { margin: '6px 0 0 0', fontSize: 11, color: theme.colors.textFaint };
  const PLAY_ALL_STYLE: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, backgroundColor: theme.colors.accent, color: theme.colors.accentText, border: 'none', borderRadius: 24, padding: '10px 24px', fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 8, alignSelf: 'flex-start' };

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>← {t('authors.back')}</button>
      <div style={HEADER_STYLE}>
        <AuthorAvatar author={author} size={160} />
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{author.name}</h1>
          <p style={COUNT_STYLE}>{t('booksCount', { count: authorBookCount })}</p>
          {authorProgress.startedBooks > 0 && (
            <div style={PROGRESS_WRAP_STYLE}>
              <div
                style={PROGRESS_TRACK_STYLE}
                role="progressbar"
                aria-label={author.name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(authorProgress.percent * 100)}
              >
                <div
                  style={{
                    width: `${authorProgress.percent * 100}%`,
                    height: '100%',
                    backgroundColor: theme.colors.accent,
                  }}
                />
              </div>
              <p style={PROGRESS_TEXT_STYLE}>
                {authorProgress.finishedBooks}/{authorProgress.totalBooks} · {Math.round(authorProgress.percent * 100)}%
              </p>
            </div>
          )}
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInAuthor && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>
      {isLoadingBooks ? (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <BookLoader size="md" />
        </div>
      ) : (
        <BookList books={authorBooks} onBookClick={onBookClick} />
      )}
    </div>
  );
}
