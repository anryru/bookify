import {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import { AudioEngine } from '../services/audioEngine';
import { ProgressTracker } from '../services/progressTracker';
import { useAuth } from './AuthContext';
import { ABSClient } from '../services/absClient';
import type { LibraryItem, Chapter, AudioTrack, PlaybackSession } from '../types/abs';
import { debug } from '../utils/debug';
import { loadLyrics, type LyricsData } from '../services/lyricsLoader';
import { useSettings } from './SettingsContext';

export type PlaybackRate = 0.5 | 0.75 | 1 | 1.2 | 1.25 | 1.5 | 1.75 | 2;

export const PLAYBACK_RATES: PlaybackRate[] = [0.5, 0.75, 1, 1.2, 1.25, 1.5, 1.75, 2];

interface PlayerState {
  currentBook: LibraryItem | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  currentChapter: Chapter | null;
  playbackRate: PlaybackRate;
  volume: number;
  progressMode: 'book' | 'chapter';
  sessionId: string | null;
  queueActive: boolean;
  queueBookIds: string[];
  lyrics: LyricsData | null;
}

interface PlayerContextType extends PlayerState {
  playBook: (book: LibraryItem, resumeTime?: number) => Promise<void>;
  playQueue: (books: LibraryItem[], startIndex?: number) => Promise<void>;
  togglePlay: () => void;
  pause: () => void;
  seek: (time: number) => void;
  seekToChapter: (chapter: Chapter) => void;
  nextChapter: () => void;
  prevChapter: () => void;
  cyclePlaybackRate: () => void;
  setPlaybackRate: (rate: PlaybackRate) => void;
  setVolume: (volume: number) => void;
  toggleProgressMode: () => void;
  bookmark: (onCreated?: () => void) => Promise<void>;
  loadLyrics: (bookId: string) => Promise<void>;
  setCustomLyrics: (data: LyricsData | null, bookId?: string) => void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

export function usePlayer(): PlayerContextType {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within PlayerProvider');
  }
  return ctx;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { client } = useAuth();

  const [currentBook, setCurrentBook] = useState<LibraryItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1);
  const [volume, setVolumeState] = useState(0.8);
  const [progressMode, setProgressMode] = useState<'book' | 'chapter'>('book');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [queueActive, setQueueActive] = useState(false);
  const [queueBookIds, setQueueBookIds] = useState<string[]>([]);
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const customLyricsRef = useRef<string | null>(null); // bookId that has custom lyrics
  const lyricsBookIdRef = useRef<string | null>(null); // which book the current lyrics belong to
  const hasDroppedLyricsRef = useRef(false); // true when lyrics were set via drag-and-drop

  // Keep lyrics ref in sync
  useEffect(() => {
    if (lyrics !== null && customLyricsRef.current === null) {
      hasDroppedLyricsRef.current = true;
    } else if (lyrics === null) {
      hasDroppedLyricsRef.current = false;
    }
  }, [lyrics]);
  const { settings } = useSettings();

  const engineRef = useRef<AudioEngine>(new AudioEngine());
  const trackerRef = useRef<ProgressTracker | null>(null);
  const sessionRef = useRef<PlaybackSession | null>(null);
  const chaptersRef = useRef<Chapter[]>([]);
  const isPlayingRef = useRef(false);
  const tracksRef = useRef<AudioTrack[]>([]);
  const currentTrackIndexRef = useRef(0);
  const currentTrackStartOffsetRef = useRef(0);
  const loadedTrackIndexRef = useRef(-1); // track index that was last loaded into engine
  const loadingTrackRef = useRef(false); // guard against concurrent loadTrackAtTime calls
  const playbackRateRef = useRef<PlaybackRate>(1);
  const volumeRef = useRef(0.8);
  const clientRef = useRef<ABSClient | null>(null);
  const queueRef = useRef<LibraryItem[]>([]);
  const queueIndexRef = useRef(-1);
  const queueActiveRef = useRef(false); // true when a queue session is active
  const currentBookRef = useRef<LibraryItem | null>(null);

  // Keep refs in sync with state
  useEffect(() => { playbackRateRef.current = playbackRate; }, [playbackRate]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { clientRef.current = client; }, [client]);
  useEffect(() => { currentBookRef.current = currentBook; }, [currentBook]);

  // Helper to compute absolute book time from engine-local time
  const getBookTime = useCallback((localTime: number): number => {
    return localTime + currentTrackStartOffsetRef.current;
  }, []);

  const findChapter = useCallback((time: number): Chapter | null => {
    const chapters = chaptersRef.current;
    return chapters.find((ch) => time >= ch.start && time < ch.end) ?? null;
  }, []);

  // Load persisted settings on mount
  useEffect(() => {
    window.api.settings.get().then((s) => {
      const stored = s as Partial<{
        volume: number;
        defaultPlaybackRate: number;
        progressMode: 'book' | 'chapter';
      }>;
      if (stored.volume !== undefined) {
        const v = Math.max(0, Math.min(1, stored.volume));
        setVolumeState(v);
        volumeRef.current = v;
      }
      if (stored.defaultPlaybackRate !== undefined) {
        const r = stored.defaultPlaybackRate as PlaybackRate;
        if (PLAYBACK_RATES.includes(r)) {
          setPlaybackRate(r);
          playbackRateRef.current = r;
        }
      }
      if (stored.progressMode !== undefined) {
        setProgressMode(stored.progressMode);
      }
    }).catch(() => {});
  }, []);

  // Setup engine on mount
  useEffect(() => {
    const engine = engineRef.current;
    engine.setVolume(volumeRef.current);

    engine.onTimeUpdate((localTime) => {
      const bookTime = getBookTime(localTime);
      setCurrentTime(bookTime);
      setCurrentChapter(findChapter(bookTime));

      // For single-track / HLS, keep duration in sync with engine
      if (tracksRef.current.length <= 1) {
        const d = engine.getDuration();
        if (d > 0 && isFinite(d)) {
          setDuration(d);
        }
      }

      // Update tracker with absolute book time
      trackerRef.current?.updateCurrentTime(bookTime);
    });

    engine.onEnded(() => {
      const tracks = tracksRef.current;
      if (tracks.length <= 1) {
        // Single track or HLS — playback complete
        // Check if there's a next book in the queue
        if (queueRef.current.length > 0 && queueIndexRef.current < queueRef.current.length - 1) {
          playQueueNext();
          return;
        }
        clearQueue();
        setIsPlaying(false);
        isPlayingRef.current = false;
        return;
      }

      // Multi-track: check if this ended event is from the track currently loaded in engine
      // If user seeked to a different track, loadedTrackIndexRef will differ — ignore stale ended
      const loadedIdx = loadedTrackIndexRef.current;
      if (loadedIdx < 0 || loadedIdx >= tracks.length) return;

      const nextIdx = loadedIdx + 1;
      if (nextIdx >= tracks.length) {
        // Last track finished — check queue for next book
        if (queueRef.current.length > 0 && queueIndexRef.current < queueRef.current.length - 1) {
          playQueueNext();
          return;
        }
        clearQueue();
        setIsPlaying(false);
        isPlayingRef.current = false;
        return;
      }

      // Auto-advance to next track
      debug(`Track ${loadedIdx + 1}/${tracks.length} ended, advancing to track ${nextIdx + 1}/${tracks.length}`);
      currentTrackIndexRef.current = nextIdx;
      loadedTrackIndexRef.current = nextIdx;
      const nextTrack = tracks[nextIdx];
      currentTrackStartOffsetRef.current = nextTrack.startOffset;
      const c = clientRef.current;
      if (!c) {
        debug('onEnded: client is null, stopping playback');
        setIsPlaying(false);
        isPlayingRef.current = false;
        return;
      }

      const trackUrl = nextTrack.contentUrl.startsWith('http')
        ? nextTrack.contentUrl
        : `${c.serverUrl}${nextTrack.contentUrl}?token=${encodeURIComponent(c.authToken)}`;

      engine.loadStream(trackUrl);
      engine.setPlaybackRate(playbackRateRef.current);
      engine.setVolume(volumeRef.current);
      engine.play().catch((err) => {
        console.error('Failed to play next track:', err);
        setIsPlaying(false);
        isPlayingRef.current = false;
      });
    });

    engine.onError((error) => {
      console.error('AudioEngine error:', error);
      setIsPlaying(false);
      isPlayingRef.current = false;
    });

    return () => {
      engine.destroy();
    };
  }, [findChapter]);

  const loadLyricsCallback = useCallback(async (bookId: string) => {
    console.log('[lyrics] loadLyricsCallback for', bookId, 'custom=', customLyricsRef.current, 'bookId=', lyricsBookIdRef.current, 'dropped=', hasDroppedLyricsRef.current, 'enabled=', settings.bookLyricsEnabled);
    // If user has custom lyrics for this book, don't overwrite them
    if (customLyricsRef.current === bookId) {
      console.log('[lyrics] keeping custom lyrics for', bookId);
      return;
    }
    // If lyrics were dropped and this is the first play of the matching book — keep them
    if (hasDroppedLyricsRef.current && lyricsBookIdRef.current === bookId) {
      console.log('[lyrics] keeping dropped lyrics for first play');
      return;
    }
    // Different book or no dropped lyrics — clear and reload from disk
    hasDroppedLyricsRef.current = false;
    customLyricsRef.current = null;
    lyricsBookIdRef.current = null;
    if (!settings.bookLyricsEnabled || !settings.bookLyricsPath) {
      setLyrics(null);
      return;
    }
    const lyricsPath = `${settings.bookLyricsPath}/${bookId}.json`;
    const data = await loadLyrics(lyricsPath);
    setLyrics(data);
  }, [settings.bookLyricsEnabled, settings.bookLyricsPath]);

  const playBook = useCallback(
    async (book: LibraryItem, resumeTime?: number) => {
      console.log('[lyrics] playBook for', book.id, 'custom=', customLyricsRef.current, 'bookId=', lyricsBookIdRef.current, 'dropped=', hasDroppedLyricsRef.current);
      // Track which book is playing for lyrics
      lyricsBookIdRef.current = book.id;
      // Clear custom lyrics flag when switching books
      if (customLyricsRef.current !== book.id) {
        customLyricsRef.current = null;
      }
      const c = clientRef.current;
      if (!c) {
        throw new Error('Not authenticated');
      }

      // If queue is active and this book is NOT in the queue, clear the queue
      // (user started playing something unrelated)
      if (queueActiveRef.current) {
        const bookIndexInQueue = queueRef.current.findIndex((q) => q.id === book.id);
        if (bookIndexInQueue === -1) {
          clearQueue();
        } else {
          // Book is in the queue — just update the index and play it
          queueIndexRef.current = bookIndexInQueue;
          updateQueueState(queueRef.current);
        }
      }

      // If this book is already loaded, just resume
      if (currentBook?.id === book.id && sessionId) {
        if (resumeTime !== undefined && resumeTime > 0) {
          const tracks = tracksRef.current;
          if (tracks.length > 1) {
            // Multi-track: need to find correct track and seek to local position
            await loadTrackAtTime(resumeTime, true);
          } else {
            engineRef.current.seek(resumeTime);
            await engineRef.current.play();
            setIsPlaying(true);
            isPlayingRef.current = true;
          }
        } else {
          await engineRef.current.play();
          setIsPlaying(true);
          isPlayingRef.current = true;
        }
        return;
      }

      // Stop existing tracking — use absolute book time for multi-track
      if (trackerRef.current && sessionRef.current) {
        const absTime = getBookTime(engineRef.current.getCurrentTime());
        const absDuration = tracksRef.current.length > 1
          ? (sessionRef.current.duration || 0)
          : (engineRef.current.getDuration() || 0);
        await trackerRef.current.stopTracking(absTime, absDuration);
      }

      // Start playback session — try HLS first, fallback to direct play
      let playResponse = await c.playItem(book.id);
      debug('playItem (HLS attempt):', {
        playMethod: playResponse.playMethod,
        streamUrl: playResponse.streamUrl,
        stream: playResponse.stream,
        trackCount: playResponse.audioTracks?.length,
        id: playResponse.id,
      });

      // If no streamUrl, retry with forceDirectPlay for direct play fallback
      if (!playResponse.streamUrl && !playResponse.audioTracks?.length) {
        playResponse = await c.playItem(book.id, { forceDirectPlay: true });
        debug('playItem (direct play fallback):', {
          playMethod: playResponse.playMethod,
          streamUrl: playResponse.streamUrl,
          trackCount: playResponse.audioTracks?.length,
        });
      }

      // Fetch full item for chapters (minified items may lack them)
      let fullBook = book;
      if ((!book.media.chapters || book.media.chapters.length === 0) && playResponse.chapters) {
        fullBook = {
          ...book,
          media: { ...book.media, chapters: playResponse.chapters },
        };
      } else if (!book.media.chapters || book.media.chapters.length === 0) {
        fullBook = await c.getItem(book.id);
      }

      // Create progress tracker
      const tracker = new ProgressTracker(c);
      trackerRef.current = tracker;

      // Store session info
      sessionRef.current = playResponse as PlaybackSession;
      setSessionId(playResponse.id);

      // Store chapters for chapter calculation
      chaptersRef.current = fullBook.media.chapters ?? [];

      // Load lyrics for this book
      loadLyricsCallback(book.id);

      // Load audio
      const engine = engineRef.current;
      const streamUrl = playResponse.streamUrl;
      const audioTracks = playResponse.audioTracks ?? [];
      tracksRef.current = audioTracks;
      currentTrackIndexRef.current = 0;
      currentTrackStartOffsetRef.current = 0;

      // Helper to build track URL
      const buildTrackUrl = (track: AudioTrack): string => {
        if (track.contentUrl.startsWith('http')) return track.contentUrl;
        return `${c.serverUrl}${track.contentUrl}?token=${encodeURIComponent(c.authToken)}`;
      };

      // Helper to find track and local offset for a given book time
      const findTrackForTime = (bookTime: number): { trackIndex: number; localTime: number } | null => {
        for (let i = audioTracks.length - 1; i >= 0; i--) {
          if (bookTime >= audioTracks[i].startOffset) {
            const localTime = bookTime - audioTracks[i].startOffset;
            return { trackIndex: i, localTime };
          }
        }
        return null;
      };

      // Always fetch fresh progress from server for this book
      const serverProgress = await c.getProgress(book.id);
      debug('playBook:', { resumeTime, playResponseCurrentTime: playResponse.currentTime, serverProgressCurrentTime: serverProgress?.currentTime, bookProgress: book.progress?.currentTime });

      if (streamUrl) {
        // HLS streaming — whole book in one stream
        loadedTrackIndexRef.current = 0;
        engine.loadStream(streamUrl.startsWith('http') ? streamUrl : `${c.serverUrl}${streamUrl}`);
      } else if (audioTracks.length > 0) {
        // Direct play — resolve resume time to find the right track
        // Priority: explicit resumeTime > server progress > playResponse.currentTime > book progress
        let timeToResume = resumeTime;
        if (!timeToResume || timeToResume <= 0) {
          timeToResume = serverProgress?.currentTime ?? undefined;
        }
        if (!timeToResume || timeToResume <= 0) {
          timeToResume = playResponse.currentTime > 0 ? playResponse.currentTime : undefined;
        }
        if (!timeToResume || timeToResume <= 0) {
          timeToResume = fullBook.progress?.currentTime ?? undefined;
        }
        debug('Direct play timeToResume:', timeToResume);

        let trackIndex = 0;
        let localSeekTime: number | undefined;
        if (timeToResume && timeToResume > 0) {
          const found = findTrackForTime(timeToResume);
          if (found) {
            trackIndex = found.trackIndex;
            localSeekTime = found.localTime;
          }
        }

        currentTrackIndexRef.current = trackIndex;
        currentTrackStartOffsetRef.current = audioTracks[trackIndex].startOffset;
        loadedTrackIndexRef.current = trackIndex;
        const track = audioTracks[trackIndex];
        const trackUrl = buildTrackUrl(track);
        debug(`Direct play: track ${trackIndex}/${audioTracks.length}, localSeek=${localSeekTime?.toFixed(1)}, url=${trackUrl.slice(0, 60)}`);
        engine.loadStream(trackUrl);

        // Set duration from response
        const totalDuration = playResponse.duration || fullBook.media.duration || 0;
        debug('Direct play duration:', { playResponseDuration: playResponse.duration, bookMediaDuration: fullBook.media.duration, totalDuration, trackCount: audioTracks.length });
        setDuration(totalDuration);

        // Seek within the track
        if (localSeekTime && localSeekTime > 0) {
          engine.seek(localSeekTime);
        }

        // Play and done
        engine.setPlaybackRate(playbackRate);
        engine.setVolume(volume);
        await engine.play();
        setIsPlaying(true);
        isPlayingRef.current = true;
        setCurrentBook(book);
        tracker.startTracking(playResponse.id);
        return;
      } else if (playResponse.stream) {
        engine.loadStream(`${c.serverUrl}/stream/${playResponse.stream}/stream.m3u8`);
      }

      // Set duration from response (for HLS path)
      setDuration(playResponse.duration || fullBook.media.duration || 0);

      // Resume or start from beginning (for HLS — single stream covers whole book)
      if (resumeTime !== undefined && resumeTime > 0) {
        engine.seek(resumeTime);
      } else if (playResponse.currentTime > 0) {
        engine.seek(playResponse.currentTime);
      } else if (fullBook.progress?.currentTime && fullBook.progress.currentTime > 0) {
        engine.seek(fullBook.progress.currentTime);
      }

      // Apply current settings
      engine.setPlaybackRate(playbackRate);
      engine.setVolume(volume);

      // Start playback
      await engine.play();
      setIsPlaying(true);
      isPlayingRef.current = true;
      setCurrentBook(book);

      // Start progress tracking
      tracker.startTracking(playResponse.id);
    },
    [playbackRate, volume, currentBook, sessionId, loadLyricsCallback]
  );

  const updateQueueState = useCallback((books: LibraryItem[]) => {
    queueActiveRef.current = true;
    setQueueActive(true);
    setQueueBookIds(books.map((b) => b.id));
  }, []);

  const clearQueue = useCallback(() => {
    queueRef.current = [];
    queueIndexRef.current = -1;
    queueActiveRef.current = false;
    setQueueActive(false);
    setQueueBookIds([]);
    setLyrics(null);
  }, []);

  const playQueueNext = useCallback(async () => {
    const queue = queueRef.current;
    const nextIdx = queueIndexRef.current + 1;
    if (nextIdx >= queue.length) {
      clearQueue();
      setIsPlaying(false);
      isPlayingRef.current = false;
      return;
    }

    const book = queue[nextIdx];
    queueIndexRef.current = nextIdx;
    try {
      await playBook(book);
    } catch (err) {
      console.error('playQueueNext failed:', err);
      clearQueue();
      setIsPlaying(false);
      isPlayingRef.current = false;
    }
  }, [playBook, clearQueue]);

  const playQueue = useCallback(
    async (books: LibraryItem[], startIndex = 0) => {
      if (books.length === 0) return;
      queueRef.current = books;
      queueIndexRef.current = startIndex;
      updateQueueState(books);

      const book = books[startIndex];
      const resumeTime = book.progress && !book.progress.isFinished && book.progress.currentTime > 0
        ? book.progress.currentTime
        : undefined;

      try {
        await playBook(book, resumeTime);
      } catch (err) {
        console.error('playQueue failed:', err);
        clearQueue();
        throw err;
      }
    },
    [playBook, updateQueueState, clearQueue]
  );

  const pause = useCallback(() => {
    engineRef.current.pause();
    setIsPlaying(false);
    isPlayingRef.current = false;
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      engineRef.current.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
    } else {
      engineRef.current.play();
      setIsPlaying(true);
      isPlayingRef.current = true;
    }
  }, []);

  // Helper: load a specific track by absolute book time, seek to local position, and optionally resume playback
  const loadTrackAtTime = useCallback(
    async (bookTime: number, autoPlay: boolean) => {
      // Guard against concurrent calls (e.g. onEnded + seek firing simultaneously)
      if (loadingTrackRef.current) return;
      loadingTrackRef.current = true;

      try {
        const tracks = tracksRef.current;
        const engine = engineRef.current;
        const c = clientRef.current;
        if (!c) return;

        // Find which track contains this book time
        let trackIdx = 0;
        for (let i = tracks.length - 1; i >= 0; i--) {
          if (bookTime >= tracks[i].startOffset) {
            trackIdx = i;
            break;
          }
        }

        const localTime = bookTime - tracks[trackIdx].startOffset;
        const needsTrackChange = trackIdx !== currentTrackIndexRef.current;

        currentTrackIndexRef.current = trackIdx;
        currentTrackStartOffsetRef.current = tracks[trackIdx].startOffset;
        loadedTrackIndexRef.current = trackIdx;

        if (needsTrackChange) {
          const trackUrl = tracks[trackIdx].contentUrl.startsWith('http')
            ? tracks[trackIdx].contentUrl
            : `${c.serverUrl}${tracks[trackIdx].contentUrl}?token=${encodeURIComponent(c.authToken)}`;
          debug(`Switching to track ${trackIdx + 1}/${tracks.length}, localTime=${localTime.toFixed(1)}`);

          engine.loadStream(trackUrl);
          engine.setPlaybackRate(playbackRateRef.current);
          engine.setVolume(volumeRef.current);
          engine.seek(localTime);
          setCurrentTime(bookTime);
          setCurrentChapter(null);

          if (autoPlay) {
            await engine.play();
            setIsPlaying(true);
            isPlayingRef.current = true;
          }
        } else {
          engine.seek(localTime);
          setCurrentTime(bookTime);
          setCurrentChapter(null);
        }
      } finally {
        loadingTrackRef.current = false;
      }
    },
    []
  );

  const seek = useCallback(
    (time: number) => {
      const tracks = tracksRef.current;
      if (tracks.length > 1) {
        // Multi-track: may need to switch tracks
        loadTrackAtTime(time, isPlayingRef.current);
        return;
      }
      // Single track or HLS
      engineRef.current.seek(time);
      setCurrentTime(time);
      setCurrentChapter(null);
    },
    [loadTrackAtTime]
  );

  const seekToChapter = useCallback(
    (chapter: Chapter) => {
      const tracks = tracksRef.current;
      if (tracks.length > 1) {
        loadTrackAtTime(chapter.start, isPlayingRef.current);
        setCurrentChapter(chapter);
        return;
      }
      engineRef.current.seek(chapter.start);
      setCurrentTime(chapter.start);
      setCurrentChapter(chapter);
    },
    [loadTrackAtTime]
  );

  const nextChapter = useCallback(() => {
    const chapters = chaptersRef.current;
    if (!currentChapter || chapters.length === 0) return;

    const idx = chapters.findIndex((ch) => ch.id === currentChapter.id);
    if (idx >= 0 && idx < chapters.length - 1) {
      const next = chapters[idx + 1];
      seekToChapter(next);
    }
  }, [currentChapter, seekToChapter]);

  const prevChapter = useCallback(() => {
    const chapters = chaptersRef.current;
    if (!currentChapter || chapters.length === 0) return;

    const idx = chapters.findIndex((ch) => ch.id === currentChapter.id);
    if (idx > 0) {
      const prev = chapters[idx - 1];
      seekToChapter(prev);
    }
  }, [currentChapter, seekToChapter]);

  const applyPlaybackRate = useCallback((rate: PlaybackRate) => {
    setPlaybackRate(rate);
    engineRef.current.setPlaybackRate(rate);
    window.api.settings.set({ defaultPlaybackRate: rate }).catch(() => {});
  }, []);

  const cyclePlaybackRate = useCallback(() => {
    const currentIdx = PLAYBACK_RATES.indexOf(playbackRate);
    const nextIdx = (currentIdx + 1) % PLAYBACK_RATES.length;
    applyPlaybackRate(PLAYBACK_RATES[nextIdx]);
  }, [playbackRate, applyPlaybackRate]);

  const setPlaybackRateDirect = useCallback((rate: PlaybackRate) => {
    applyPlaybackRate(rate);
  }, [applyPlaybackRate]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    engineRef.current.setVolume(clamped);
    window.api.settings.set({ volume: clamped }).catch(() => {});
  }, []);

  const toggleProgressMode = useCallback(() => {
    setProgressMode((mode) => {
      const next = mode === 'book' ? 'chapter' : 'book';
      window.api.settings.set({ progressMode: next }).catch(() => {});
      return next;
    });
  }, []);

  const bookmark = useCallback(async (onCreated?: () => void) => {
    const c = clientRef.current;
    if (!c || !currentBook) return;

    // Use absolute book time (engine returns local time, add track offset)
    const bookTime = getBookTime(engineRef.current.getCurrentTime());
    const chapter = findChapter(bookTime);
    const title = chapter ? `Bookmark: ${chapter.title}` : `Bookmark at ${Math.floor(bookTime)}s`;

    await c.createBookmark(currentBook.id, bookTime, title);
    onCreated?.();
  }, [currentBook, findChapter, getBookTime]);

  const value: PlayerContextType = {
    currentBook,
    isPlaying,
    currentTime,
    duration,
    currentChapter,
    playbackRate,
    volume,
    progressMode,
    sessionId,
    queueActive,
    queueBookIds,
    lyrics,
    playBook,
    playQueue,
    togglePlay,
    pause,
    seek,
    seekToChapter,
    nextChapter,
    prevChapter,
    cyclePlaybackRate,
    setPlaybackRate: setPlaybackRateDirect,
    setVolume,
    toggleProgressMode,
    bookmark,
    loadLyrics: loadLyricsCallback,
    setCustomLyrics: (data: LyricsData | null, bookId?: string) => {
      setLyrics(data);
      const id = bookId ?? currentBookRef.current?.id ?? null;
      lyricsBookIdRef.current = data ? id : null;
      if (data) {
        hasDroppedLyricsRef.current = true;
        if (id) {
          customLyricsRef.current = id;
        }
        console.log('[lyrics] custom lyrics set for', id);
      }
    },
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
