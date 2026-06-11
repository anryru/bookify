import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useAuth } from '../../context/AuthContext';
import { usePlayer } from '../../context/PlayerContext';
import { useTheme } from '../../theme/ThemeContext';
import { formatDuration } from '../../utils/formatTime';

interface BookCardProps {
  book: LibraryItem;
  onClick?: () => void;
  bookNumber?: number | string;
}

export function BookCard({ book, onClick, bookNumber }: BookCardProps) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const { playBook } = usePlayer();
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Georgia');

  const coverUrl = client?.getItemCoverUrl(book.id, 200);
  const duration = book.media.duration;
  const progress = book.progress;
  const title = book.media.metadata?.title ?? book.name;

  const resumeTime = progress && !progress.isFinished ? progress.currentTime : 0;

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    playBook(book, resumeTime);
  };

  const cardStyle: CSSProperties = {
    backgroundColor: theme.colors.bgCard,
    borderRadius: theme.radius.md,
    padding: 16,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    fontFamily: theme.fonts.family,
    boxShadow: isGrimoire ? '0 2px 8px rgba(0,0,0,0.3)' : undefined,
  };

  const coverContainerStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    paddingBottom: '150%',
    borderRadius: isGrimoire ? theme.radius.sm : theme.radius.sm,
    overflow: 'hidden',
    marginBottom: 12,
    boxShadow: isGrimoire ? '0 4px 12px rgba(0,0,0,0.4)' : undefined,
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
    backgroundColor: theme.colors.borderLight,
    fontSize: 48,
  };

  const playButtonStyle: CSSProperties = {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: '50%',
    backgroundColor: theme.colors.accent,
    border: 'none',
    color: theme.colors.accentText,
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
    fontSize: theme.fonts.sizeMd,
    fontWeight: 600,
    color: theme.colors.textSecondary,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };

  const authorStyle: CSSProperties = {
    margin: '4px 0 0 0',
    fontSize: 12,
    color: theme.colors.textMuted,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };

  const durationStyle: CSSProperties = {
    margin: '6px 0 0 0',
    fontSize: theme.fonts.sizeXs,
    color: theme.colors.textFaint,
  };

  const progressTrackStyle: CSSProperties = {
    width: '100%',
    height: 3,
    backgroundColor: theme.colors.borderLight,
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  };

  return (
    <div
      style={cardStyle}
      onClick={onClick}
      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.colors.bgHover; }}
      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = theme.colors.bgCard; }}
    >
      <div style={coverContainerStyle}>
        {coverUrl ? (
          <img src={coverUrl} alt={book.name} style={coverImageStyle} />
        ) : (
          <div style={coverFallbackStyle}>
            <span role="img" aria-label={t('sidebar.library')}>📚</span>
          </div>
        )}
        {bookNumber !== undefined && (
          <div style={{
            position: 'absolute', top: 6, left: 6,
            backgroundColor: 'rgba(0,0,0,0.7)',
            color: theme.colors.accent,
            borderRadius: theme.radius.sm,
            padding: '2px 6px',
            fontSize: theme.fonts.sizeXs,
            fontWeight: 700,
            lineHeight: 1.2,
          }}>
            #{bookNumber}
          </div>
        )}
        <button style={playButtonStyle} onClick={handlePlay} aria-label={t('common.play')}>▶</button>
      </div>
      <h3 style={titleStyle} title={title}>{title}</h3>
      <p style={authorStyle} title={book.author ?? book.media.metadata?.authorName ?? ''}>
        {book.author ?? book.media.metadata?.authorName ?? ''}
      </p>
      <p style={durationStyle}>{formatDuration(duration)}</p>
      {progress && (
        <div style={progressTrackStyle}>
          <div style={{
            width: `${Math.min(progress.progress * 100, 100)}%`,
            height: '100%',
            backgroundColor: theme.colors.accent,
            borderRadius: 2,
          }} />
        </div>
      )}
    </div>
  );
}
