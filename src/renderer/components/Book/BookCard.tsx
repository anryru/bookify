import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useAuth } from '../../context/AuthContext';
import { usePlayer } from '../../context/PlayerContext';
import { formatDuration } from '../../utils/formatTime';

interface BookCardProps {
  book: LibraryItem;
  onClick?: () => void;
  bookNumber?: number | string;
}

const cardStyle: CSSProperties = {
  backgroundColor: '#1e1e1e',
  borderRadius: 8,
  padding: 16,
  cursor: 'pointer',
  transition: 'background-color 0.15s ease',
};

const coverContainerStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
  paddingBottom: '150%',
  borderRadius: 4,
  overflow: 'hidden',
  marginBottom: 12,
};

const coverImageStyle: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

const coverFallbackStyle: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#333',
  fontSize: 48,
};

const playButtonStyle: CSSProperties = {
  position: 'absolute',
  bottom: 8,
  right: 8,
  width: 36,
  height: 36,
  borderRadius: '50%',
  backgroundColor: '#1db954',
  border: 'none',
  color: '#fff',
  fontSize: 18,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
  lineHeight: 1,
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 14,
  fontWeight: 600,
  color: '#e0e0e0',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const authorStyle: CSSProperties = {
  margin: '4px 0 0 0',
  fontSize: 12,
  color: '#999',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const durationStyle: CSSProperties = {
  margin: '6px 0 0 0',
  fontSize: 11,
  color: '#777',
};

const progressTrackStyle: CSSProperties = {
  width: '100%',
  height: 3,
  backgroundColor: '#333',
  borderRadius: 2,
  marginTop: 8,
  overflow: 'hidden',
};

export function BookCard({ book, onClick, bookNumber }: BookCardProps) {
  const { client } = useAuth();
  const { playBook } = usePlayer();

  const coverUrl = client?.getItemCoverUrl(book.id, 200);
  const duration = book.media?.duration ?? 0;
  const progress = book.progress;
  const title = book.name ?? (book.media as any)?.metadata?.title ?? 'Unknown';

  const resumeTime =
    progress && !progress.isFinished ? progress.currentTime : 0;

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    playBook(book, resumeTime);
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.backgroundColor = '#2a2a2a';
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.backgroundColor = '#1e1e1e';
  };

  return (
    <div
      style={cardStyle}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div style={coverContainerStyle}>
        {coverUrl ? (
          <img src={coverUrl} alt={book.name} style={coverImageStyle} />
        ) : (
          <div style={coverFallbackStyle}>
            <span role="img" aria-label="book">
              📚
            </span>
          </div>
        )}
        {bookNumber !== undefined && (
          <div
            style={{
              position: 'absolute',
              top: 6,
              left: 6,
              backgroundColor: 'rgba(0,0,0,0.7)',
              color: '#1db954',
              borderRadius: 4,
              padding: '2px 6px',
              fontSize: 11,
              fontWeight: 700,
              lineHeight: 1.2,
            }}
          >
            #{bookNumber}
          </div>
        )}
        <button style={playButtonStyle} onClick={handlePlay} aria-label="Play">
          ▶
        </button>
      </div>
      <h3 style={titleStyle} title={title}>
        {title}
      </h3>
      <p style={authorStyle} title={book.author ?? (book.media as any)?.metadata?.authorName ?? ''}>
        {book.author ?? (book.media as any)?.metadata?.authorName ?? ''}
      </p>
      <p style={durationStyle}>{formatDuration(duration)}</p>
      {progress && (
        <div style={progressTrackStyle}>
          <div
            style={{
              width: `${Math.min(progress.progress * 100, 100)}%`,
              height: '100%',
              backgroundColor: '#1db954',
              borderRadius: 2,
            }}
          />
        </div>
      )}
    </div>
  );
}
