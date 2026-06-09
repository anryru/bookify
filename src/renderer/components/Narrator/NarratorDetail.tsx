import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../../context/PlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import { BookList } from '../Book/BookList';
import type { Narrator, LibraryItem } from '../../types/abs';

interface NarratorDetailProps {
  narrator: Narrator;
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

export function NarratorDetail({ narrator, onBack, onBookClick }: NarratorDetailProps) {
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

  const narratorBooks = useMemo(() => {
    const narratorNameLower = narrator.name.toLowerCase();
    return books
      .filter((b) => {
        const bookNarrator = (b.narrators?.[0] ?? b.media.metadata?.narratorName ?? '').toLowerCase();
        return bookNarrator === narratorNameLower;
      })
      .map((b) => {
        const progress = b.progress ?? progressMap.get(b.id);
        return progress ? { ...b, progress } : b;
      })
      .sort((a, b) => {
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
  }, [narrator.name, books, progressMap]);

  const narratorBookIds = useMemo(
    () => new Set(narratorBooks.map((b) => b.id)),
    [narratorBooks]
  );

  const isInNarrator =
    !!currentBook && queueActive && narratorBookIds.has(currentBook.id);

  const handlePlayAll = async () => {
    if (isInNarrator && isPlaying) {
      pause();
    } else if (isInNarrator) {
      await playQueue(narratorBooks, narratorBooks.findIndex((b) => b.id === currentBook.id));
    } else {
      await playQueue(narratorBooks, 0);
    }
  };

  const buttonLabel =
    isInNarrator && isPlaying
      ? t('narrators.pause', 'Pause')
      : t('narrators.playAll', 'Play All');

  return (
    <div style={ROOT_STYLE}>
      <button style={BACK_BUTTON_STYLE} onClick={onBack}>
        ← {t('narrators.back', 'Back to Narrators')}
      </button>

      <div style={HEADER_STYLE}>
        <div style={{
          width: 160,
          height: 160,
          borderRadius: '50%',
          backgroundColor: '#2a2a2a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 56,
          color: '#888',
          flexShrink: 0,
        }}>
          {narrator.name.charAt(0).toUpperCase()}
        </div>
        <div style={META_STYLE}>
          <h1 style={TITLE_STYLE}>{narrator.name}</h1>
          <p style={COUNT_STYLE}>
            {narratorBooks.length} {narratorBooks.length === 1 ? 'book' : 'books'}
          </p>
          <button style={PLAY_ALL_STYLE} onClick={handlePlayAll}>
            {isInNarrator && isPlaying ? `⏸ ${buttonLabel}` : `▶ ${buttonLabel}`}
          </button>
        </div>
      </div>

      <BookList books={narratorBooks} onBookClick={onBookClick} />
    </div>
  );
}
