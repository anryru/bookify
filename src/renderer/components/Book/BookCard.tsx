import { useState } from 'react';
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
  const [expanded, setExpanded] = useState(false);

  const coverUrl = client?.getItemCoverUrl(book.id, 200);
  const duration = book.media.duration;
  const progress = book.progress;
  const title = book.media.metadata?.title ?? book.name;
  const author = book.media.metadata?.authorName ?? book.author ?? book.media.displayAuthor;
  const narrator = book.media.metadata?.narratorName ?? (book.narrators?.length ? book.narrators.join(', ') : undefined);
  const genres = book.media.metadata?.genres;
  const seriesInfo = book.series?.[0];
  const description = book.media.displayTitle && book.media.displayTitle !== book.name
    ? book.media.displayTitle
    : undefined;

  const resumeTime = progress && !progress.isFinished ? progress.currentTime : 0;

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    playBook(book, resumeTime);
  };

  const handleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    setExpanded(!expanded);
  };

  // Grimoire-specific decorative elements
  const borderColor = isGrimoire ? theme.colors.accent : theme.colors.border;
  const cardBg = isGrimoire ? theme.colors.bgSurface : theme.colors.bgCard;

  const cardStyle: CSSProperties = {
    backgroundColor: cardBg,
    borderRadius: isGrimoire ? theme.radius.sm : theme.radius.md,
    padding: isGrimoire ? 14 : 16,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    fontFamily: theme.fonts.family,
    boxShadow: isGrimoire ? '0 2px 8px rgba(0,0,0,0.3)' : undefined,
    border: isGrimoire ? `1px solid ${theme.colors.border}` : undefined,
  };

  const coverContainerStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    paddingBottom: '100%',
    borderRadius: isGrimoire ? theme.radius.sm : theme.radius.sm,
    overflow: 'hidden',
    marginBottom: 10,
    boxShadow: isGrimoire ? '0 4px 12px rgba(0,0,0,0.4)' : undefined,
    border: isGrimoire ? `1px solid ${theme.colors.border}` : undefined,
  };

  const coverImageStyle: CSSProperties = {
    position: 'absolute', top: 0, left: 0,
    width: '100%', height: '100%', objectFit: 'cover',
  };

  const coverFallbackStyle: CSSProperties = {
    position: 'absolute', top: 0, left: 0,
    width: '100%', height: '100%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: isGrimoire
      ? `linear-gradient(135deg, ${theme.colors.bgHover}, ${theme.colors.bgSurface})`
      : theme.colors.borderLight,
    fontSize: 36,
    color: isGrimoire ? theme.colors.accent : theme.colors.textMuted,
  };

  const playButtonStyle: CSSProperties = {
    position: 'absolute', bottom: 6, right: 6,
    width: 32, height: 32, borderRadius: '50%',
    backgroundColor: theme.colors.accent,
    border: isGrimoire ? `1px solid ${theme.colors.accent}` : 'none',
    color: theme.colors.accentText,
    fontSize: 14,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
    lineHeight: 1,
  };

  const metaChipStyle = (highlight = false): CSSProperties => ({
    display: 'inline-block',
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: isGrimoire ? theme.radius.sm : 10,
    backgroundColor: highlight ? `${theme.colors.accent}22` : theme.colors.bgInput,
    color: highlight ? theme.colors.accent : theme.colors.textMuted,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: 120,
  });

  return (
    <div
      style={cardStyle}
      onClick={onClick}
      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.colors.bgHover; }}
      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = cardBg; }}
    >
      {/* Cover */}
      <div style={coverContainerStyle}>
        {coverUrl ? (
          <img src={coverUrl} alt={book.name} style={coverImageStyle} />
        ) : (
          <div style={coverFallbackStyle}>📚</div>
        )}
        {bookNumber !== undefined && (
          <div style={{
            position: 'absolute', top: 5, left: 5,
            backgroundColor: 'rgba(0,0,0,0.75)',
            color: theme.colors.accent,
            borderRadius: theme.radius.sm,
            padding: '1px 5px',
            fontSize: 10,
            fontWeight: 700,
            lineHeight: 1.3,
          }}>
            #{bookNumber}
          </div>
        )}
        <button style={playButtonStyle} onClick={handlePlay} aria-label={t('common.play')}>▶</button>
      </div>

      {/* Title */}
      <h3 style={{
        margin: 0, fontSize: isGrimoire ? theme.fonts.sizeMd : theme.fonts.sizeSm,
        fontWeight: 600, color: theme.colors.textSecondary,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }} title={title}>
        {title}
      </h3>

      {/* Series badge */}
      {seriesInfo && (
        <div style={{
          margin: '3px 0 0 0',
          fontSize: 10,
          color: theme.colors.accent,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: isGrimoire ? 1 : 0.5,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }} title={seriesInfo.name}>
          ✦ {seriesInfo.name}{seriesInfo.sequence ? ` #${seriesInfo.sequence}` : ''}
        </div>
      )}

      {/* Author */}
      {author && (
        <p style={{
          margin: '3px 0 0 0', fontSize: 11,
          color: isGrimoire ? theme.colors.textSecondary : theme.colors.textMuted,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          fontStyle: isGrimoire ? 'italic' : 'normal',
        }} title={author}>
          {author}
        </p>
      )}

      {/* Narrator */}
      {narrator && (
        <p style={{
          margin: '2px 0 0 0', fontSize: 10,
          color: theme.colors.textFaint,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }} title={`${t('book.by')} ${narrator}`}>
          🎧 {narrator}
        </p>
      )}

      {/* Duration */}
      {duration > 0 && (
        <p style={{
          margin: '3px 0 0 0', fontSize: 10, color: theme.colors.textFaint,
        }}>
          {formatDuration(duration)}
        </p>
      )}

      {/* Genres */}
      {genres && genres.length > 0 && (
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5,
          overflow: 'hidden', maxHeight: 36,
        }}>
          {genres.slice(0, 3).map((genre) => (
            <span key={genre} style={metaChipStyle(true)} title={genre}>
              {genre}
            </span>
          ))}
        </div>
      )}

      {/* Tags (if no genres) */}
      {(!genres || genres.length === 0) && book.tags && book.tags.length > 0 && (
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5,
          overflow: 'hidden', maxHeight: 36,
        }}>
          {book.tags.slice(0, 2).map((tag) => (
            <span key={tag} style={metaChipStyle()} title={tag}>
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Description toggle */}
      {description && description !== book.name && (
        <>
          <button
            onClick={handleExpand}
            style={{
              marginTop: 5, background: 'none', border: 'none',
              color: theme.colors.accent, fontSize: 10,
              cursor: 'pointer', padding: 0, fontFamily: theme.fonts.family,
              textAlign: 'left',
            }}
          >
            {expanded ? t('book.showLess') : t('book.showMore')}
          </button>
          {expanded && (
            <div style={{
              marginTop: 4, fontSize: 10, color: theme.colors.textMuted,
              lineHeight: 1.5,
              overflow: 'hidden', display: '-webkit-box',
              WebkitBoxOrient: 'vertical', WebkitLineClamp: 4,
              wordBreak: 'break-word',
            }}>
              {description}
            </div>
          )}
        </>
      )}

      {/* Progress bar */}
      {progress && (
        <div style={{
          width: '100%', height: isGrimoire ? 2 : 3,
          backgroundColor: theme.colors.borderLight,
          borderRadius: 2, marginTop: 8, overflow: 'hidden',
        }}>
          <div style={{
            width: `${Math.min(progress.progress * 100, 100)}%`,
            height: '100%',
            backgroundColor: theme.colors.accent,
            borderRadius: 2,
            transition: 'width 0.3s linear',
          }} />
        </div>
      )}
    </div>
  );
}
