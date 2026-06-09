import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import { BookList } from '../Book/BookList';
import type { Author, LibraryItem } from '../../types/abs';

function AuthorAvatar({ author, size }: { author: Author; size: number }) {
  const { client } = useAuth();
  const [imgError, setImgError] = useState(false);
  const imageUrl = client?.getAuthorImageUrl(author.id);

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={author.name}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
          backgroundColor: '#2a2a2a',
        }}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div style={{
      width: size,
      height: size,
      borderRadius: '50%',
      backgroundColor: '#2a2a2a',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: Math.round(size * 0.35),
      color: '#888',
      flexShrink: 0,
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

const ROOT_STYLE: CSSProperties = {
  padding: '24px 32px',
};

const BACK_BUTTON_STYLE: CSSProperties = {
  backgroundColor: 'transparent',
  color: '#aaaaaa',
  border: 'none',
  fontSize: 14,
  cursor: 'pointer',
  padding: 0,
  marginBottom: 16,
  display: 'block',
};

const HEADER_STYLE: CSSProperties = {
  display: 'flex',
  gap: 24,
  marginBottom: 32,
};

const META_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  gap: 8,
};

const TITLE_STYLE: CSSProperties = {
  fontSize: 28,
  fontWeight: 700,
  margin: 0,
  color: '#e0e0e0',
};

const COUNT_STYLE: CSSProperties = {
  fontSize: 14,
  color: '#888',
  margin: 0,
};

const PLAY_ALL_STYLE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  backgroundColor: '#1db954',
  color: '#121212',
  border: 'none',
  borderRadius: 24,
  padding: '10px 24px',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  marginTop: 8,
  alignSelf: 'flex-start',
};

export function AuthorDetail({ author, onBack, onBookClick }: AuthorDetailProps) {
  const { t } = useTranslation();
  const { playQueue, pause, currentBook, isPlaying, queueActive } = usePlayer();
  const { books } = useLibrary();
  const { user } = useAuth();

  const progressMap = useMemo(() => {
    const m = new Map<string, LibraryItem['progress']>();
    if (user?.mediaProgress) {
      for (const mp of user.mediaProgress) {
        m.set(mp.libraryItemId, mp);
      }
    }
    return m;
  }, [user]);

  const authorBooks = useMemo(() => {
    const authorNameLower = author.name.toLowerCase();
    return books
      .filter((b) => {
        const bookAuthor = (b.author ?? b.media.metadata?.authorName ?? '').toLowerCase();
        return bookAuthor === authorNameLower;
      })
      .map((b) => {
        const progress = b.progress ?? progressMap.get(b.id);
        return progress ? { ...b, progress } : b;
      })
      .sort((a, b) => {
        // Sort by series sequence first, then by title
        const aSeq = a.series?.[0]?.sequence;
        const bSeq = b.series?.[0]?.sequence;
        if (aSeq !== undefined && bSeq !== undefined) {
          const aNum = parseFloat(aSeq);
          const bNum = parseFloat(bSeq);
          if (!isNaN(aNum) && !isNaN(bNum) && aNum !== bNum) return aNum - bNum;
        }
        const aName = a.media.displayTitle ?? a.media.metadata?.title ?? a.name ?? '';
        const bName = b.media.displayTitle ?? b.media.metadata?.title ?? b.name ?? '';
        return aName.localeCompare(bName);
      });
  }, [author.name, books, progressMap]);

  const authorBookIds = useMemo(
    () => new Set(authorBooks.map((b) => b.id)),
    [authorBooks]
  );

  const isInAuthor =
    !!currentBook && queueActive && authorBookIds.has(currentBook.id);

  const handlePlayAll = async () => {
    if (isInAuthor && isPlaying) {
      pause();
    } else if (isInAuthor) {
      await playQueue(authorBooks, authorBooks.findIndex((b) => b.id === currentBook.id));
    } else {
      await playQueue(authorBooks, 0);
    }
  };

  const buttonLabel =
    isInAuthor && isPlaying
      ? t('authors.pause', 'Pause')
      : t('authors.playAll', 'Play All');

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>
        ← {t('authors.back', 'Back to Authors')}
      </button>

      <div style={HEADER_STYLE}>
        <AuthorAvatar author={author} size={160} />
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{author.name}</h1>
          <p style={COUNT_STYLE}>
            {authorBooks.length} {authorBooks.length === 1 ? 'book' : 'books'}
          </p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInAuthor && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>

      <BookList
        books={authorBooks}
        onBookClick={onBookClick}
      />
    </div>
  );
}
