import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { usePlayer } from '../../context/PlayerContext';
import { formatTime, formatDuration, formatSize } from '../../utils/formatTime';
import type { LibraryItem, AudioBookmark, Chapter } from '../../types/abs';

interface BookDetailProps {
  book: LibraryItem;
  onBack?: () => void;
}

type ActiveTab = 'chapters' | 'bookmarks';

export function BookDetail({ book, onBack }: BookDetailProps) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const { playBook, seek, seekToChapter, currentBook, currentTime } = usePlayer();

  const [activeTab, setActiveTab] = useState<ActiveTab>('chapters');
  const [bookmarks, setBookmarks] = useState<AudioBookmark[]>([]);
  const [expanded, setExpanded] = useState(false);

  // Fetch bookmarks on mount
  useEffect(() => {
    if (!client) return;
    client
      .getMe()
      .then((user) => {
        const filtered = user.bookmarks.filter(
          (bm) => bm.libraryItemId === book.id
        );
        setBookmarks(filtered);
      })
      .catch(() => {
        // Silently ignore bookmark fetch errors
      });
  }, [client, book.id]);

  const handlePlay = useCallback(async () => {
    const progress = book.progress;
    const resumeTime = progress && progress.currentTime > 0 ? progress.currentTime : undefined;
    await playBook(book, resumeTime);
  }, [book, playBook]);

  const handleChapterClick = useCallback(
    (chapter: Chapter) => {
      if (currentBook?.id === book.id) {
        seekToChapter(chapter);
      } else {
        playBook(book, chapter.start);
      }
    },
    [book, currentBook, seekToChapter, playBook]
  );

  const handleBookmarkClick = useCallback(
    (time: number) => {
      if (currentBook?.id === book.id) {
        seek(time);
      } else {
        playBook(book, time);
      }
    },
    [book, currentBook, seek, playBook]
  );

  const handleDeleteBookmark = useCallback(
    async (time: number) => {
      if (!client) return;
      try {
        await client.deleteBookmark(book.id, time);
        setBookmarks((prev) => prev.filter((bm) => bm.time !== time));
      } catch {
        // Silently ignore delete errors
      }
    },
    [client, book.id]
  );

  const coverUrl = client?.getItemCoverUrl(book.id, 400);
  const displayTitle = book.media.displayTitle ?? book.name;
  const displayAuthor = book.media.displayAuthor ?? book.author;
  const seriesInfo = book.series?.[0];
  const isCurrentBook = currentBook?.id === book.id;
  const resumeTime = book.progress?.currentTime;

  return (
    <div style={ROOT_STYLE}>
      {/* Back button */}
      {onBack && (
        <button style={BACK_BUTTON_STYLE} onClick={onBack}>
          {t('book.back')}
        </button>
      )}

      {/* Header: Cover + Metadata */}
      <div style={HEADER_STYLE}>
        {/* Cover image */}
        {coverUrl && (
          <img
            src={coverUrl}
            alt={displayTitle}
            style={COVER_STYLE}
          />
        )}

        {/* Metadata column */}
        <div style={META_STYLE}>
          {seriesInfo && (
            <div style={SERIES_STYLE}>
              {seriesInfo.name}
              {seriesInfo.sequence && ` #${seriesInfo.sequence}`}
            </div>
          )}
          <h1 style={TITLE_STYLE}>{displayTitle}</h1>
          {displayAuthor && (
            <div style={AUTHOR_STYLE}>{displayAuthor}</div>
          )}

          {/* Play / Resume button */}
          <button style={PLAY_BUTTON_STYLE} onClick={handlePlay}>
            {resumeTime && resumeTime > 0
              ? `${t('book.resumeFrom')} ${formatTime(resumeTime)}`
              : `${t('book.listen')}`}
          </button>

          {/* Metadata row */}
          <div style={META_ROW_STYLE}>
            {book.narrators && book.narrators.length > 0 && (
              <span style={META_ITEM_STYLE}>
                {t('book.narratedBy')} {book.narrators.join(', ')}
              </span>
            )}
            {book.media.duration > 0 && (
              <span style={META_ITEM_STYLE}>
                {formatDuration(book.media.duration)}
              </span>
            )}
            {book.media.size > 0 && (
              <span style={META_ITEM_STYLE}>
                {formatSize(book.media.size)}
              </span>
            )}
            {book.tags && book.tags.length > 0 && (
              <span style={META_ITEM_STYLE}>
                {book.tags.map((tag) => (
                  <span key={tag} style={TAG_STYLE}>
                    {tag}
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Description with expand toggle */}
      {book.media.displayTitle && book.media.displayTitle !== book.name && (
        <div style={DESCRIPTION_CONTAINER_STYLE}>
          <div
            style={{
              ...DESCRIPTION_STYLE,
              WebkitLineClamp: expanded ? undefined : 3,
            }}
          >
            {book.name}
          </div>
          <button style={EXPAND_BUTTON_STYLE} onClick={() => setExpanded(!expanded)}>
            {expanded ? t('book.showLess') : t('book.showMore')}
          </button>
        </div>
      )}

      {/* Tabs */}
      <div style={TABS_CONTAINER_STYLE}>
        <button
          style={{
            ...TAB_STYLE,
            color: activeTab === 'chapters' ? '#1db954' : '#aaaaaa',
            borderBottom: activeTab === 'chapters' ? '2px solid #1db954' : '2px solid transparent',
          }}
          onClick={() => setActiveTab('chapters')}
        >
          {t('book.chapters')}
        </button>
        <button
          style={{
            ...TAB_STYLE,
            color: activeTab === 'bookmarks' ? '#1db954' : '#aaaaaa',
            borderBottom: activeTab === 'bookmarks' ? '2px solid #1db954' : '2px solid transparent',
          }}
          onClick={() => setActiveTab('bookmarks')}
        >
          {t('book.bookmarks')}
        </button>
      </div>

      {/* Tab content */}
      <div style={TAB_CONTENT_STYLE}>
        {activeTab === 'chapters' && (
          <div>
            {book.media.chapters.map((chapter) => {
              const chapterDuration = chapter.end - chapter.start;
              const isCurrentChapter =
                isCurrentBook &&
                currentTime >= chapter.start &&
                currentTime < chapter.end;

              return (
                <div
                  key={chapter.id}
                  style={{
                    ...CHAPTER_ROW_STYLE,
                    backgroundColor: isCurrentChapter ? '#2a2a2a' : 'transparent',
                  }}
                  onClick={() => handleChapterClick(chapter)}
                >
                  <div style={CHAPTER_TITLE_STYLE}>
                    <span style={{ color: '#aaaaaa', fontSize: 13, marginRight: 8 }}>
                      {chapter.id}
                    </span>
                    {chapter.title}
                  </div>
                  <span style={CHAPTER_DURATION_STYLE}>
                    {formatTime(chapterDuration)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'bookmarks' && (
          <div>
            {bookmarks.length === 0 && (
              <div style={EMPTY_STATE_STYLE}>
                {t('book.noBookmarks')}
              </div>
            )}
            {bookmarks
              .sort((a, b) => a.time - b.time)
              .map((bm) => (
                <div
                  key={`${bm.time}-${bm.createdAt}`}
                  style={BOOKMARK_ROW_STYLE}
                >
                  <div
                    style={BOOKMARK_INFO_STYLE}
                    onClick={() => handleBookmarkClick(bm.time)}
                  >
                    <span style={BOOKMARK_TIME_STYLE}>
                      {'\u{1F570}'} {formatTime(bm.time)}
                    </span>
                    <span style={BOOKMARK_TITLE_STYLE}>{bm.title}</span>
                  </div>
                  <button
                    style={DELETE_BUTTON_STYLE}
                    onClick={() => handleDeleteBookmark(bm.time)}
                    title={t('book.deleteBookmark')}
                  >
                    {'\u{1F5D1}'}
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

// --- Styles ---

const ROOT_STYLE: React.CSSProperties = {
  backgroundColor: '#121212',
  color: '#ffffff',
  minHeight: '100vh',
  padding: '24px 32px',
  overflowY: 'auto',
};

const BACK_BUTTON_STYLE: React.CSSProperties = {
  backgroundColor: 'transparent',
  color: '#aaaaaa',
  border: 'none',
  fontSize: 14,
  cursor: 'pointer',
  padding: 0,
  marginBottom: 16,
  display: 'block',
};

const HEADER_STYLE: React.CSSProperties = {
  display: 'flex',
  gap: 24,
  marginBottom: 24,
};

const COVER_STYLE: React.CSSProperties = {
  width: 200,
  height: 200,
  borderRadius: 8,
  objectFit: 'cover',
  flexShrink: 0,
};

const META_STYLE: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  justifyContent: 'center',
  minWidth: 0,
};

const SERIES_STYLE: React.CSSProperties = {
  color: '#1db954',
  fontSize: 13,
  fontWeight: 500,
  textTransform: 'uppercase',
  letterSpacing: 1,
};

const TITLE_STYLE: React.CSSProperties = {
  fontSize: 28,
  fontWeight: 700,
  margin: 0,
  lineHeight: 1.2,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const AUTHOR_STYLE: React.CSSProperties = {
  fontSize: 16,
  color: '#aaaaaa',
};

const PLAY_BUTTON_STYLE: React.CSSProperties = {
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
  marginTop: 4,
  alignSelf: 'flex-start',
};

const META_ROW_STYLE: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 12,
  alignItems: 'center',
  marginTop: 4,
};

const META_ITEM_STYLE: React.CSSProperties = {
  fontSize: 13,
  color: '#aaaaaa',
};

const TAG_STYLE: React.CSSProperties = {
  display: 'inline-block',
  backgroundColor: '#2a2a2a',
  color: '#cccccc',
  borderRadius: 12,
  padding: '2px 8px',
  fontSize: 12,
  marginRight: 4,
};

const DESCRIPTION_CONTAINER_STYLE: React.CSSProperties = {
  marginBottom: 24,
};

const DESCRIPTION_STYLE: React.CSSProperties = {
  color: '#cccccc',
  fontSize: 14,
  lineHeight: 1.6,
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  wordBreak: 'break-word',
};

const EXPAND_BUTTON_STYLE: React.CSSProperties = {
  backgroundColor: 'transparent',
  color: '#1db954',
  border: 'none',
  fontSize: 13,
  cursor: 'pointer',
  padding: '4px 0',
  marginTop: 4,
};

const TABS_CONTAINER_STYLE: React.CSSProperties = {
  display: 'flex',
  gap: 24,
  borderBottom: '1px solid #282828',
  marginBottom: 0,
};

const TAB_STYLE: React.CSSProperties = {
  backgroundColor: 'transparent',
  border: 'none',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  padding: '10px 0',
  transition: 'color 0.2s',
};

const TAB_CONTENT_STYLE: React.CSSProperties = {
  paddingTop: 8,
};

const CHAPTER_ROW_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 12px',
  borderRadius: 6,
  cursor: 'pointer',
  transition: 'background-color 0.15s',
};

const CHAPTER_TITLE_STYLE: React.CSSProperties = {
  fontSize: 14,
  color: '#ffffff',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const CHAPTER_DURATION_STYLE: React.CSSProperties = {
  fontSize: 13,
  color: '#aaaaaa',
  flexShrink: 0,
  marginLeft: 12,
};

const EMPTY_STATE_STYLE: React.CSSProperties = {
  color: '#aaaaaa',
  fontSize: 14,
  padding: '24px 0',
  textAlign: 'center',
};

const BOOKMARK_ROW_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 12px',
  borderRadius: 6,
};

const BOOKMARK_INFO_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  cursor: 'pointer',
  flex: 1,
  minWidth: 0,
};

const BOOKMARK_TIME_STYLE: React.CSSProperties = {
  fontSize: 13,
  color: '#1db954',
  flexShrink: 0,
};

const BOOKMARK_TITLE_STYLE: React.CSSProperties = {
  fontSize: 14,
  color: '#ffffff',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const DELETE_BUTTON_STYLE: React.CSSProperties = {
  backgroundColor: 'transparent',
  border: 'none',
  fontSize: 16,
  cursor: 'pointer',
  padding: '4px 8px',
  flexShrink: 0,
  opacity: 0.6,
};
