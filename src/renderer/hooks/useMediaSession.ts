import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { getBookAuthor, getBookTitle } from '../utils/bookInfo';

const MEDIA_SESSION_ACTIONS: MediaSessionAction[] = [
  'play',
  'pause',
  'previoustrack',
  'nexttrack',
  'seekto',
  'seekbackward',
  'seekforward',
];

const SEEK_STEP_SECONDS = 30;

/**
 * Publishes Bookify playback to the operating system media controls.
 * Chromium bridges MediaSession to GSMTC on Windows, Now Playing on macOS,
 * and MPRIS on Linux.
 */
export function useMediaSession(): void {
  const { client } = useAuth();
  const player = usePlayer();
  const playerRef = useRef(player);
  playerRef.current = player;

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession) return;

    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Some actions are not supported by every platform/Electron build.
      }
    };

    setHandler('play', () => {
      const current = playerRef.current;
      if (current.currentBook && !current.isPlaying) current.togglePlay();
    });
    setHandler('pause', () => {
      const current = playerRef.current;
      if (current.currentBook && current.isPlaying) current.pause();
    });
    setHandler('previoustrack', () => playerRef.current.prevChapter());
    setHandler('nexttrack', () => playerRef.current.nextChapter());
    setHandler('seekto', (details) => {
      if (typeof details.seekTime !== 'number') return;
      const current = playerRef.current;
      const max = current.duration > 0 ? current.duration : Number.MAX_SAFE_INTEGER;
      current.seek(Math.min(Math.max(0, details.seekTime), max));
    });
    setHandler('seekbackward', (details) => {
      const current = playerRef.current;
      const offset = details.seekOffset ?? SEEK_STEP_SECONDS;
      current.seek(Math.max(0, current.currentTime - offset));
    });
    setHandler('seekforward', (details) => {
      const current = playerRef.current;
      const offset = details.seekOffset ?? SEEK_STEP_SECONDS;
      const max = current.duration > 0 ? current.duration : Number.MAX_SAFE_INTEGER;
      current.seek(Math.min(max, current.currentTime + offset));
    });

    return () => {
      for (const action of MEDIA_SESSION_ACTIONS) {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore unsupported actions during teardown.
        }
      }
    };
  }, []);

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession) return;

    if (!player.currentBook) {
      mediaSession.metadata = null;
      return;
    }

    const title = getBookTitle(player.currentBook);
    const author = getBookAuthor(player.currentBook);
    const chapterTitle = player.currentChapter?.title?.trim() ?? '';
    const seriesName = player.currentBook.series?.[0]?.name
      ?? player.currentBook.media?.metadata?.series?.[0]?.name
      ?? '';
    const artworkUrl = client?.getItemCoverUrl(player.currentBook.id, 512);
    const artwork: MediaImage[] = artworkUrl
      ? [{ src: artworkUrl, sizes: '512x512' }]
      : [];

    if (typeof MediaMetadata !== 'undefined') {
      mediaSession.metadata = new MediaMetadata({
        title,
        artist: author,
        album: chapterTitle || seriesName,
        artwork,
      });
    }
  }, [client, player.currentBook, player.currentChapter]);

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession) return;

    mediaSession.playbackState = player.currentBook
      ? player.isPlaying
        ? 'playing'
        : 'paused'
      : 'none';
  }, [player.currentBook, player.isPlaying]);

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession) return;

    if (!player.currentBook || !Number.isFinite(player.duration) || player.duration <= 0) {
      try {
        mediaSession.setPositionState();
      } catch {
        // Clearing position state may be unsupported.
      }
      return;
    }

    const position = Math.min(Math.max(0, player.currentTime), player.duration);
    try {
      mediaSession.setPositionState({
        duration: player.duration,
        playbackRate: player.playbackRate,
        position,
      });
    } catch {
      // An invalid/unsupported position state must not break playback.
    }
  }, [player.currentBook, player.currentTime, player.duration, player.playbackRate]);
}
