import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { usePlayer } from '../../context/PlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { formatTime, formatDuration, formatSize } from '../../utils/formatTime';
import type { LibraryItem, AudioBookmark, Chapter } from '../../types/abs';
import { EpubReader } from '../Reader/EpubReader';

interface BookDetailProps {
  book: LibraryItem;
  onBack?: () => void;
  onAuthorClick?: (author: { id: string; name: string }) => void;
  onNarratorClick?: (narrator: { id: string; name: string }) => void;
  onSeriesClick?: (series: { id: string; name: string; sequence?: string }) => void;
}

type ActiveTab = 'chapters' | 'bookmarks';

export function BookDetail({ book, onBack, onAuthorClick, onNarratorClick, onSeriesClick }: BookDetailProps) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const { playBook, seek, seekToChapter, currentBook, currentTime, isPlaying, togglePlay, setViewedBook } = usePlayer();
  const { bookmarks: allBookmarks, refreshBookmarks } = useLibrary();
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  const [activeTab, setActiveTab] = useState<ActiveTab>('chapters');
  const [expanded, setExpanded] = useState(false);
  const [fullBook, setFullBook] = useState<LibraryItem>(book);
  const [showReader, setShowReader] = useState(false);

  const isEbook = !!fullBook.media?.ebookFile;
  const ebookFormat = fullBook.media?.ebookFile?.format?.toUpperCase();

  const bookmarks = allBookmarks[book.id] ?? [];

  useEffect(() => {
    if (activeTab !== 'bookmarks') return;
    const id = setInterval(refreshBookmarks, 2000);
    return () => clearInterval(id);
  }, [activeTab, refreshBookmarks]);

  useEffect(() => {
    if (!client) {
      setFullBook(book);
      setViewedBook(book);
      return;
    }
    let cancelled = false;
    client.getItem(book.id).then((item) => {
      if (!cancelled) {
        setFullBook(item);
        setViewedBook(item);
      }
    }).catch(() => {
      if (!cancelled) {
        setFullBook(book);
        setViewedBook(book);
      }
    });
    return () => {
      cancelled = true;
      setViewedBook(null);
    };
  }, [client, book.id]);

  const handlePlay = useCallback(async () => {
    const progress = fullBook.progress;
    const resumeTime = progress && progress.currentTime > 0 ? progress.currentTime : undefined;
    await playBook(fullBook, resumeTime);
  }, [fullBook, playBook]);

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

  const handleDownload = useCallback(async () => {
    if (!client) return;
    try {
      const item = await client.getItem(book.id);
      const ebookFile = item.media?.ebookFile;
      if (!ebookFile) return;

      const serverUrl = client.serverUrl;
      const token = client.authToken;

      // Try /api/items/{id}/ebook first, then fallback to file path
      let response = await fetch(`${serverUrl}/api/items/${book.id}/ebook`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        response = await fetch(`${serverUrl}${ebookFile.path}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      if (!response.ok) {
        console.error('Download failed:', response.status);
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const bookTitle = fullBook.media?.metadata?.title || fullBook.media?.displayTitle || fullBook.name;
      const ext = ebookFile.extension || '.epub';
      a.download = bookTitle ? `${bookTitle}${ext}` : (ebookFile.filename || 'book.epub');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download error:', err);
    }
  }, [client, book.id]);

  const handleDeleteBookmark = useCallback(
    async (time: number) => {
      if (!client) return;
      try {
        await client.deleteBookmark(book.id, time);
        refreshBookmarks();
      } catch {
        // Silently ignore delete errors
      }
    },
    [client, book.id, refreshBookmarks]
  );

  const coverUrl = client?.getItemCoverUrl(book.id, 400);
  const displayTitle = fullBook.media.displayTitle ?? fullBook.media.metadata?.title ?? fullBook.name;
  const displayAuthor = fullBook.media.displayAuthor
    ?? fullBook.author
    ?? fullBook.media.metadata?.authorName
    ?? (fullBook.media.metadata?.authors?.[0]?.name);
  const seriesInfo = fullBook.series?.[0]
    ?? fullBook.media.metadata?.series?.[0]
    ?? (fullBook.media.metadata?.seriesName ? { id: '', name: fullBook.media.metadata.seriesName } : undefined);
  const isCurrentBook = currentBook?.id === book.id;
  const resumeTime = fullBook.progress?.currentTime;
  const chapters = fullBook.media.chapters ?? [];

  if (showReader) {
    return createPortal(
      <div style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: theme.colors.bg, display: 'flex', flexDirection: 'column',
      }}>
        <button
          onClick={() => setShowReader(false)}
          style={{
            position: 'fixed', top: 38, right: 52, zIndex: 10000,
            background: theme.colors.bgSurface, color: theme.colors.textSecondary,
            border: `1px solid ${theme.colors.border}`, borderRadius: theme.radius.md,
            padding: '4px 12px', cursor: 'pointer', fontSize: theme.fonts.sizeSm,
            lineHeight: 1.2,
          }}
        >
          ✕
        </button>
        <div style={{ flex: 1, minHeight: 0, position: 'relative', padding: '32px 36px' }}>
          <EpubReader itemId={book.id} onClose={() => setShowReader(false)} />
        </div>
      </div>,
      document.body,
    );
  }

  return (
    <div style={{
      backgroundColor: theme.colors.bg,
      color: theme.colors.textPrimary,
      padding: '24px 32px',
      minHeight: 845,
      fontFamily: theme.fonts.family,
    }}>
      {onBack && (
        <button style={{
          backgroundColor: 'transparent',
          color: theme.colors.textMuted,
          border: 'none',
          fontSize: theme.fonts.sizeMd,
          cursor: 'pointer',
          padding: 0,
          marginBottom: 16,
          display: 'block',
        }} onClick={onBack}>
          {t('common.back')}
        </button>
      )}

      <div style={{ display: 'flex', gap: 24, marginBottom: 24 }}>
        {coverUrl && (
          <img src={coverUrl} alt={displayTitle} style={{
            width: 200, height: 200, borderRadius: theme.radius.md, objectFit: 'cover', flexShrink: 0,
            boxShadow: isGrimoire ? '0 8px 24px rgba(0,0,0,0.5)' : undefined,
          }} />
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center', minWidth: 0 }}>
          {seriesInfo && (
            <div
              style={{
                color: theme.colors.accent,
                fontSize: theme.fonts.sizeSm,
                fontWeight: 500,
                textTransform: 'uppercase',
                letterSpacing: 1,
                cursor: onSeriesClick ? 'pointer' : 'default',
              }}
              onClick={() => onSeriesClick?.(seriesInfo)}
              onMouseEnter={(e) => { if (onSeriesClick) e.currentTarget.style.textDecoration = 'underline'; }}
              onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
            >
              {seriesInfo.name}
              {seriesInfo.sequence && ` #${seriesInfo.sequence}`}
            </div>
          )}
          <h1 style={{ fontSize: theme.fonts.size3xl, fontWeight: 700, margin: 0, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayTitle}</h1>
          {displayAuthor && (
            <div
              style={{
                fontSize: theme.fonts.sizeLg,
                color: theme.colors.accent,
                cursor: onAuthorClick ? 'pointer' : 'default',
              }}
              onClick={() => {
                const authorId = fullBook.media.metadata?.authors?.[0]?.id ?? '';
                onAuthorClick?.({ id: authorId, name: displayAuthor });
              }}
              onMouseEnter={(e) => { if (onAuthorClick) e.currentTarget.style.textDecoration = 'underline'; }}
              onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
            >
              {displayAuthor}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isCurrentBook && isPlaying ? (
              <button style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                backgroundColor: theme.colors.textPrimary, color: theme.colors.accentText,
                border: 'none', borderRadius: 24, padding: '10px 24px',
                fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 4,
              }} onClick={togglePlay}>
                {t('common.pause')}
              </button>
            ) : (
              <button style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                backgroundColor: theme.colors.accent, color: theme.colors.accentText,
                border: 'none', borderRadius: 24, padding: '10px 24px',
                fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 4,
              }} onClick={handlePlay}>
                {resumeTime && resumeTime > 0
                  ? `${t('book.resumeFrom')} ${formatTime(resumeTime)}`
                  : `${t('book.listen')}`}
              </button>
            )}
            {isEbook && (
              <>
                <button style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  backgroundColor: theme.colors.bgSurface, color: theme.colors.textSecondary,
                  border: `1px solid ${theme.colors.border}`, borderRadius: 24, padding: '10px 24px',
                  fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 4,
                }} onClick={() => setShowReader(true)}>
                  📖 {t('book.read')}
                </button>
                <button style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  backgroundColor: 'transparent', color: theme.colors.textSecondary,
                  border: `1px solid ${theme.colors.border}`, borderRadius: 24, padding: '10px 24px',
                  fontSize: theme.fonts.sizeMd, fontWeight: 600, cursor: 'pointer', marginTop: 4,
                }} onClick={handleDownload}>
                  ⬇ {t('book.download')}{ebookFormat ? ` ${ebookFormat}` : ''}
                </button>
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginTop: 4 }}>
            {(() => {
              const narratorList = fullBook.narrators
                ?? (fullBook.media.metadata?.narrators?.length ? fullBook.media.metadata.narrators : undefined);
              const narratorStr = fullBook.media.metadata?.narratorName;
              const allNarrators = narratorList ?? (narratorStr ? [narratorStr] : []);
              if (allNarrators.length > 0) {
                return (
                  <span style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.textMuted }}>
                    🎧{' '}
                    {allNarrators.map((n, i) => (
                      <React.Fragment key={n}>
                        {i > 0 && ', '}
                        <span
                          style={{ color: theme.colors.accent, cursor: onNarratorClick ? 'pointer' : 'default' }}
                          onClick={() => onNarratorClick?.({ id: '', name: n })}
                          onMouseEnter={(e) => { if (onNarratorClick) e.currentTarget.style.textDecoration = 'underline'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
                        >
                          {n}
                        </span>
                      </React.Fragment>
                    ))}
                  </span>
                );
              }
              return null;
            })()}
            {fullBook.media.duration > 0 && (
              <span style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.textMuted }}>
                {formatDuration(fullBook.media.duration)}
              </span>
            )}
            {fullBook.media.size > 0 && (
              <span style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.textMuted }}>
                {formatSize(fullBook.media.size)}
              </span>
            )}
            {isEbook && ebookFormat && (
              <span style={{
                fontSize: theme.fonts.sizeSm, color: theme.colors.accent,
                fontWeight: 600, textTransform: 'uppercase',
              }}>
                {ebookFormat}
              </span>
            )}
          </div>

          {/* Genres */}
          {fullBook.media.metadata?.genres && fullBook.media.metadata.genres.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {fullBook.media.metadata.genres.map((genre) => (
                <span key={genre} style={{
                  display: 'inline-block',
                  backgroundColor: isGrimoire ? `${theme.colors.accent}18` : theme.colors.bgHover,
                  color: isGrimoire ? theme.colors.accent : theme.colors.textSecondary,
                  borderRadius: isGrimoire ? theme.radius.sm : 12,
                  padding: '3px 10px',
                  fontSize: 12,
                  fontWeight: isGrimoire ? 600 : 400,
                  letterSpacing: isGrimoire ? 0.5 : 0,
                }}>
                  {genre}
                </span>
              ))}
            </div>
          )}

          {/* Tags */}
          {fullBook.tags && fullBook.tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {fullBook.tags.map((tag) => (
                <span key={tag} style={{
                  display: 'inline-block',
                  backgroundColor: theme.colors.bgHover,
                  color: theme.colors.textSecondary,
                  borderRadius: 12,
                  padding: '2px 8px',
                  fontSize: 11,
                }}>
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Description section */}
      {(fullBook.media.metadata?.description || (fullBook.media.displayTitle && fullBook.media.displayTitle !== fullBook.name)) && (
        <div style={{
          marginBottom: 24,
          padding: isGrimoire ? '12px 16px' : 0,
          backgroundColor: isGrimoire ? theme.colors.bgSurface : 'transparent',
          borderRadius: isGrimoire ? theme.radius.sm : 0,
          border: isGrimoire ? `1px solid ${theme.colors.border}` : 'none',
        }}>
          <div style={{
            color: theme.colors.textMuted, fontSize: theme.fonts.sizeXs,
            textTransform: 'uppercase', letterSpacing: 1,
            marginBottom: 6, fontWeight: 600,
          }}>
            {t('book.description')}
          </div>
          <div style={{
            color: theme.colors.textSecondary, fontSize: theme.fonts.sizeMd, lineHeight: 1.7,
            overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical',
            WebkitLineClamp: expanded ? undefined : 4, wordBreak: 'break-word',
          }}>
            {fullBook.media.metadata?.description ?? fullBook.name}
          </div>
          <button style={{
            backgroundColor: 'transparent', color: theme.colors.accent, border: 'none',
            fontSize: theme.fonts.sizeSm, cursor: 'pointer', padding: '4px 0', marginTop: 6,
          }} onClick={() => setExpanded(!expanded)}>
            {expanded ? t('book.showLess') : t('book.showMore')}
          </button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 24, borderBottom: `1px solid ${theme.colors.border}`, marginBottom: 0 }}>
        <button style={{
          backgroundColor: 'transparent', border: 'none', fontSize: theme.fonts.sizeMd, fontWeight: 600,
          cursor: 'pointer', padding: '10px 0', transition: 'color 0.2s',
          color: activeTab === 'chapters' ? theme.colors.accent : theme.colors.textMuted,
          borderBottom: activeTab === 'chapters' ? `2px solid ${theme.colors.accent}` : '2px solid transparent',
        }} onClick={() => setActiveTab('chapters')}>
          {t('book.chapters')}
        </button>
        <button style={{
          backgroundColor: 'transparent', border: 'none', fontSize: theme.fonts.sizeMd, fontWeight: 600,
          cursor: 'pointer', padding: '10px 0', transition: 'color 0.2s',
          color: activeTab === 'bookmarks' ? theme.colors.accent : theme.colors.textMuted,
          borderBottom: activeTab === 'bookmarks' ? `2px solid ${theme.colors.accent}` : '2px solid transparent',
        }} onClick={() => setActiveTab('bookmarks')}>
          {t('book.bookmarks')}
        </button>
      </div>

      <div style={{ paddingTop: 8 }}>
        {activeTab === 'chapters' && (
          <div>
            {chapters.map((chapter) => {
              const chapterDuration = chapter.end - chapter.start;
              const isCurrentChapter = isCurrentBook && currentTime >= chapter.start && currentTime < chapter.end;
              return (
                <div key={chapter.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 12px', borderRadius: theme.radius.sm, cursor: 'pointer',
                  transition: 'background-color 0.15s',
                  backgroundColor: isCurrentChapter ? theme.colors.bgHover : 'transparent',
                }} onClick={() => handleChapterClick(chapter)}>
                  <div style={{
                    fontSize: theme.fonts.sizeMd, color: theme.colors.textPrimary,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    <span style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeSm, marginRight: 8 }}>
                      {chapter.id}
                    </span>
                    {chapter.title}
                  </div>
                  <span style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.textMuted, flexShrink: 0, marginLeft: 12 }}>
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
              <div style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd, padding: '24px 0', textAlign: 'center' }}>
                {t('book.noBookmarks')}
              </div>
            )}
            {bookmarks.sort((a, b) => a.time - b.time).map((bm) => (
              <div key={`${bm.time}-${bm.createdAt}`} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 12px', borderRadius: theme.radius.sm,
              }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', flex: 1, minWidth: 0,
                }} onClick={() => handleBookmarkClick(bm.time)}>
                  <span style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.accent, flexShrink: 0 }}>
                    {'\u{1F570}'} {formatTime(bm.time)}
                  </span>
                  <span style={{
                    fontSize: theme.fonts.sizeMd, color: theme.colors.textPrimary,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>{bm.title}</span>
                </div>
                <button style={{
                  backgroundColor: 'transparent', border: 'none', fontSize: 18, cursor: 'pointer',
                  padding: '4px 8px', flexShrink: 0, opacity: 0.4, color: theme.colors.textMuted,
                  transition: 'opacity 0.15s, color 0.15s',
                }} onClick={() => handleDeleteBookmark(bm.time)} title={t('book.deleteBookmark')}
                  onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = theme.colors.danger; }}
                  onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.4'; e.currentTarget.style.color = theme.colors.textMuted; }}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
