import {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { AudioEngine } from '../services/audioEngine';
import { ProgressTracker } from '../services/progressTracker';
import { useAuth } from './AuthContext';
import { ABSClient } from '../services/absClient';
import type { LibraryItem, Chapter, AudioTrack, PlaybackSession, MediaProgress } from '../types/abs';
import { loadBookLyrics, saveLyrics, type LyricsContent, type LyricsData } from '../services/lyricsLoader';
import { clearPendingProgress, loadPendingProgress, savePendingProgress } from '../services/pendingProgress';
import { notifyLibraryProgress } from '../services/libraryProgressBridge';
import { registerSessionFlushHandler } from '../services/sessionFlush';
import { useSettings } from './SettingsContext';
import { applySmartRewind } from '../utils/smartRewind';
import { PLAYBACK_RATES, type PlaybackRate } from '../../shared/playback';

export { PLAYBACK_RATES, type PlaybackRate } from '../../shared/playback';

export type SleepTimer =
  | { mode: 'duration'; minutes: number; endsAt: number }
  | { mode: 'chapter'; targetTime: number }
  | null;

interface FlushSessionOptions {
  savePendingOnFailure?: boolean;
  timeoutMs?: number;
}

interface FlushSessionResult {
  ok: boolean;
  error?: string;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

interface PlayerState {
  currentBook: LibraryItem | null;
  viewedBook: LibraryItem | null;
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
  lyrics: LyricsContent | null;
  sleepTimer: SleepTimer;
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
  loadLyrics: (bookId: string, options?: { force?: boolean }) => Promise<void>;
  setCustomLyrics: (data: LyricsData | null, bookId?: string) => void;
  setViewedBook: (book: LibraryItem | null) => void;
  setSleepTimer: (timer: number | 'chapter' | null) => void;
}

/**
 * Low-frequency playback state and actions. This context deliberately excludes
 * `currentTime` so components such as book cards are not re-rendered on every
 * audio timeupdate.
 */
export type PlayerPlaybackContextType = Omit<
  PlayerContextType,
  'currentTime' | 'currentChapter' | 'nextChapter' | 'prevChapter' | 'setSleepTimer'
>;

const PlayerContext = createContext<PlayerContextType | null>(null);
const PlayerPlaybackContext = createContext<PlayerPlaybackContextType | null>(null);

export function usePlayer(): PlayerContextType {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within PlayerProvider');
  }
  return ctx;
}

export function usePlayerPlayback(): PlayerPlaybackContextType {
  const ctx = useContext(PlayerPlaybackContext);
  if (!ctx) {
    throw new Error('usePlayerPlayback must be used within PlayerProvider');
  }
  return ctx;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { client } = useAuth();

  const [currentBook, setCurrentBook] = useState<LibraryItem | null>(null);
  const [viewedBook, setViewedBook] = useState<LibraryItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [queueActive, setQueueActive] = useState(false);
  const [queueBookIds, setQueueBookIds] = useState<string[]>([]);
  const [lyrics, setLyrics] = useState<LyricsContent | null>(null);
  const [sleepTimer, setSleepTimerState] = useState<SleepTimer>(null);
  const customLyricsRef = useRef<string | null>(null); // bookId that has custom lyrics
  const lyricsBookIdRef = useRef<string | 'dropped' | null>(null); // which book the current lyrics belong to, 'dropped' = drag-drop without book
  const hasDroppedLyricsRef = useRef(false); // true when lyrics were set via drag-and-drop
  const droppedLyricsDataRef = useRef<LyricsData | null>(null); // lyrics data from drag-drop before book assignment

  // Keep lyrics ref in sync
  useEffect(() => {
    if (lyrics !== null && customLyricsRef.current === null) {
      hasDroppedLyricsRef.current = true;
    } else if (lyrics === null) {
      hasDroppedLyricsRef.current = false;
      droppedLyricsDataRef.current = null;
    }
  }, [lyrics]);
  const { settings, updateSettings } = useSettings();
  const volume = settings.volume;
  const progressMode = settings.progressMode;

  const engineRef = useRef<AudioEngine | null>(null);
  const trackerRef = useRef<ProgressTracker | null>(null);
  const sessionRef = useRef<PlaybackSession | null>(null);
  const chaptersRef = useRef<Chapter[]>([]);
  const isPlayingRef = useRef(false);
  const tracksRef = useRef<AudioTrack[]>([]);
  const currentTrackIndexRef = useRef(0);
  const currentTrackStartOffsetRef = useRef(0);
  const loadedTrackIndexRef = useRef(-1); // track index that was last loaded into engine
  const loadingTrackRef = useRef(false); // guard against concurrent loadTrackAtTime calls
  const pendingSeekRef = useRef<{ bookTime: number; autoPlay: boolean } | null>(null);
  const playbackRateRef = useRef<PlaybackRate>(1);
  const volumeRef = useRef(0.8);
  const clientRef = useRef<ABSClient | null>(null);
  const queueRef = useRef<LibraryItem[]>([]);
  const queueIndexRef = useRef(-1);
  const queueActiveRef = useRef(false); // true when a queue session is active
  const currentBookRef = useRef<LibraryItem | null>(null);
  const quittingRef = useRef(false);
  const lastKnownServerProgressRef = useRef<{
    bookId: string;
    currentTime: number;
    lastUpdate: number;
  } | null>(null);
  // Kept up to date so the long-lived audio event handlers do not capture
  // stale playback callbacks (the engine effect must not tear down the engine
  // whenever a callback identity changes).
  const playQueueNextRef = useRef<() => Promise<void>>(async () => {});
  const clearQueueRef = useRef<() => void>(() => {});

  const getEngine = useCallback((): AudioEngine => {
    if (!engineRef.current) {
      engineRef.current = new AudioEngine();
    }
    return engineRef.current;
  }, []);

  const refreshServerProgress = useCallback(async (bookId?: string | null): Promise<void> => {
    const c = clientRef.current;
    if (!c || !bookId) return;

    try {
      const progress = await c.getProgress(bookId);
      if (progress) {
        lastKnownServerProgressRef.current = {
          bookId,
          currentTime: progress.currentTime,
          lastUpdate: progress.lastUpdate,
        };
        notifyLibraryProgress(bookId, progress);
      }
    } catch {
      // Keep the existing cached progress if the server cannot be reached.
    }
  }, []);

  const getFreshServerProgress = useCallback(
    async (bookId: string): Promise<MediaProgress | null> => {
      const c = clientRef.current;
      if (!c) return null;

      try {
        const progress = await c.getProgress(bookId);
        if (!progress) return null;

        const known = lastKnownServerProgressRef.current;
        const isNewer = !known
          || known.bookId !== bookId
          || (
            progress.lastUpdate > known.lastUpdate
            && progress.currentTime !== known.currentTime
          );

        lastKnownServerProgressRef.current = {
          bookId,
          currentTime: progress.currentTime,
          lastUpdate: progress.lastUpdate,
        };
        notifyLibraryProgress(bookId, progress);

        return isNewer ? progress : null;
      } catch {
        return null;
      }
    },
    []
  );

  const flushProgressAndRefresh = useCallback(() => {
    const tracker = trackerRef.current;
    const bookId = currentBookRef.current?.id;
    const flush = tracker?.flushProgress?.();

    if (flush) {
      void flush
        .catch(() => {
          // The cache refresh still runs; the next sync will retry.
        })
        .finally(() => {
          void refreshServerProgress(bookId);
        });
    } else {
      void refreshServerProgress(bookId);
    }
  }, [refreshServerProgress]);

  // Keep refs in sync with state
  useEffect(() => { playbackRateRef.current = playbackRate; }, [playbackRate]);
  useEffect(() => {
    volumeRef.current = volume;
    if (engineRef.current) {
      engineRef.current.setVolume(volume);
    }
  }, [volume]);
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

  const flushSession = useCallback(
    async (options: FlushSessionOptions = {}): Promise<FlushSessionResult> => {
      const tracker = trackerRef.current;
      const session = sessionRef.current;
      if (!tracker || !session) {
        return { ok: true };
      }

      const engine = getEngine();
      const book = currentBookRef.current;
      const absTime = getBookTime(engine.getCurrentTime());
      const absDuration = session.duration || engine.getDuration() || book?.media.duration || 0;

      // Detach immediately so a replay or a concurrent close cannot reuse this session.
      trackerRef.current = null;
      sessionRef.current = null;
      setSessionId(null);

      if (options.savePendingOnFailure && book) {
        savePendingProgress({
          libraryItemId: book.id,
          currentTime: absTime,
          duration: absDuration,
          updatedAt: Date.now(),
        });
      }

      try {
        await withTimeout(
          tracker.stopTracking(absTime, absDuration),
          options.timeoutMs ?? 3000
        );
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }

      if (options.savePendingOnFailure) {
        clearPendingProgress();
      }

      return { ok: true };
    },
    [getBookTime, getEngine]
  );

  const flushPlayback = useCallback(
    async (savePendingOnFailure: boolean): Promise<FlushSessionResult> => {
      const engine = getEngine();
      engine.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
      trackerRef.current?.setPlaying?.(false);

      return flushSession({ savePendingOnFailure });
    },
    [flushSession, getEngine]
  );

  const handleBeforeQuit = useCallback(async () => {
    if (quittingRef.current) return;
    quittingRef.current = true;

    let result: FlushSessionResult;
    try {
      result = await flushPlayback(true);
    } catch (error) {
      result = {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }

    window.electron?.confirmQuit?.(
      result.ok
        ? { ok: true }
        : { ok: false, error: result.error || 'Failed to save playback progress' }
    );
    quittingRef.current = false;
  }, [flushPlayback]);

  const finishCurrentBook = useCallback(() => {
    void flushSession({ savePendingOnFailure: false }).then(() => {
      const bookId = currentBookRef.current?.id;
      if (bookId) {
        void refreshServerProgress(bookId);
      }
    });
  }, [flushSession, refreshServerProgress]);

  // Load persisted default playback rate on mount
  useEffect(() => {
    window.api.settings.get().then((s) => {
      const stored = s as Partial<{ defaultPlaybackRate: number }>;
      if (stored.defaultPlaybackRate !== undefined) {
        const r = stored.defaultPlaybackRate as PlaybackRate;
        if (PLAYBACK_RATES.includes(r)) {
          setPlaybackRate(r);
          playbackRateRef.current = r;
        }
      }
    }).catch(() => {});
  }, []);

  // Setup engine on mount
  useEffect(() => {
    const engine = getEngine();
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
          void playQueueNextRef.current();
          return;
        }
        clearQueueRef.current();
        setIsPlaying(false);
        isPlayingRef.current = false;
        finishCurrentBook();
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
          void playQueueNextRef.current();
          return;
        }
        clearQueueRef.current();
        setIsPlaying(false);
        isPlayingRef.current = false;
        finishCurrentBook();
        return;
      }

      // Auto-advance to next track
      currentTrackIndexRef.current = nextIdx;
      loadedTrackIndexRef.current = nextIdx;
      const nextTrack = tracks[nextIdx];
      currentTrackStartOffsetRef.current = nextTrack.startOffset;
      const c = clientRef.current;
      if (!c) {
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
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
  }, [findChapter, finishCurrentBook, flushSession, getEngine]);

  // Register the flush handler used by SettingsContext before disconnecting.
  useEffect(() => {
    registerSessionFlushHandler(() => flushPlayback(false));
    return () => {
      registerSessionFlushHandler(null);
    };
  }, [flushPlayback]);

  // The main process asks the renderer to save and close the active session before quitting.
  useEffect(() => {
    const unsubscribe = window.electron?.onBeforeQuit?.(() => handleBeforeQuit());
    return () => {
      unsubscribe?.();
    };
  }, [handleBeforeQuit]);

  // Pick up progress changed on another device as soon as the window regains focus.
  useEffect(() => {
    const refreshWhilePaused = () => {
      const book = currentBookRef.current;
      if (!book || isPlayingRef.current) return;

      void getFreshServerProgress(book.id)
        .then((freshProgress) => {
          if (!freshProgress) return;
          if (currentBookRef.current?.id !== book.id || isPlayingRef.current) return;

          const target = freshProgress.currentTime;
          trackerRef.current?.updateCurrentTime?.(target);
          setCurrentTime(target);
          setCurrentChapter(null);

          const tracks = tracksRef.current;
          if (tracks.length > 1) {
            void loadTrackAtTime(target, false);
          } else {
            getEngine().seek(target);
          }
        })
        .catch(() => {
          // Resume can still be corrected when the user presses play.
        });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshWhilePaused();
    };

    window.addEventListener('focus', refreshWhilePaused);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('focus', refreshWhilePaused);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [getEngine, getFreshServerProgress]);

  // Reconcile progress that could not be sent before the previous shutdown.
  useEffect(() => {
    if (!client) return;

    const pending = loadPendingProgress();
    if (!pending) return;

    let cancelled = false;

    const reconcile = async () => {
      try {
        const serverProgress = await client.getProgress(pending.libraryItemId);
        if (cancelled) return;

        if (pending.currentTime > (serverProgress?.currentTime ?? -Infinity)) {
          await client.updateProgress(pending.libraryItemId, {
            currentTime: pending.currentTime,
            duration: pending.duration,
          });
        }

        if (!cancelled) {
          clearPendingProgress();
        }
      } catch {
        // Keep the pending progress and retry on the next launch.
      }
    };

    void reconcile();

    return () => {
      cancelled = true;
    };
  }, [client]);

  const loadLyricsCallback = useCallback(async (bookId: string, options?: { force?: boolean }) => {
    if (!options?.force) {
      if (customLyricsRef.current === bookId) {
        return;
      }
      if (hasDroppedLyricsRef.current && lyricsBookIdRef.current === 'dropped') {
        lyricsBookIdRef.current = bookId;
        if (settings.bookLyricsPath && droppedLyricsDataRef.current) {
          saveLyrics(settings.bookLyricsPath, `${bookId}.json`, droppedLyricsDataRef.current);
          droppedLyricsDataRef.current = null;
        }
        return;
      }
    }
    hasDroppedLyricsRef.current = false;
    customLyricsRef.current = null;
    lyricsBookIdRef.current = null;
    if (!settings.bookLyricsPath) {
      setLyrics(null);
      return;
    }
    const data = await loadBookLyrics(settings.bookLyricsPath, bookId);
    setLyrics(data);
    if (data) {
      lyricsBookIdRef.current = bookId;
      customLyricsRef.current = bookId;
    }
  }, [settings.bookLyricsPath]);

  const playBook = useCallback(
    async (book: LibraryItem, resumeTime?: number) => {
      // Clear custom lyrics flag when switching books
      if (customLyricsRef.current !== book.id) {
        customLyricsRef.current = null;
      }
      const c = clientRef.current;
      if (!c) {
        throw new Error('Not authenticated');
      }
      if (currentBook?.id !== book.id) {
        setSleepTimerState(null);
      }
      const engine = getEngine();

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

      // If this book is already loaded, resume it. When no explicit target was
      // requested, pick up progress that another device may have saved.
      if (currentBook?.id === book.id && sessionId) {
        let targetTime = resumeTime;
        let lastListenedAt = 0;
        if (targetTime === undefined) {
          const freshProgress = await getFreshServerProgress(book.id);
          if (freshProgress) {
            targetTime = freshProgress.currentTime;
            lastListenedAt = freshProgress.lastUpdate;
          }
        }
        if (targetTime !== undefined && (!resumeTime || resumeTime <= 0)) {
          targetTime = applySmartRewind(
            targetTime,
            lastListenedAt,
            Boolean(settings.smartRewind)
          );
        }

        if (targetTime !== undefined) {
          trackerRef.current?.updateCurrentTime?.(targetTime);
          setCurrentTime(targetTime);
          setCurrentChapter(null);

          const tracks = tracksRef.current;
          if (tracks.length > 1) {
            // Multi-track: need to find correct track and seek to local position
            await loadTrackAtTime(targetTime, true);
          } else {
            engine.seek(targetTime);
            await engine.play();
            setIsPlaying(true);
            isPlayingRef.current = true;
            trackerRef.current?.setPlaying?.(true);
          }
        } else {
          await engine.play();
          setIsPlaying(true);
          isPlayingRef.current = true;
          trackerRef.current?.setPlaying?.(true);
        }
        return;
      }

      // Stop the previous session (if any) before starting a new one.
      await flushSession({ savePendingOnFailure: false });

      // Start playback session — try HLS first, fallback to direct play
      let playResponse = await c.playItem(book.id);

      // If no streamUrl, retry with forceDirectPlay for direct play fallback
      if (!playResponse.streamUrl && !playResponse.audioTracks?.length) {
        playResponse = await c.playItem(book.id, { forceDirectPlay: true });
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
      if (serverProgress) {
        lastKnownServerProgressRef.current = {
          bookId: book.id,
          currentTime: serverProgress.currentTime,
          lastUpdate: serverProgress.lastUpdate,
        };
        notifyLibraryProgress(book.id, serverProgress);
      }

      // Priority: explicit resume target > fresh server progress > play response > cached progress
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

      if (timeToResume && timeToResume > 0 && (!resumeTime || resumeTime <= 0)) {
        const lastListenedAt = Math.max(
          serverProgress?.lastUpdate ?? 0,
          fullBook.progress?.lastUpdate ?? 0
        );
        timeToResume = applySmartRewind(
          timeToResume,
          lastListenedAt,
          Boolean(settings.smartRewind)
        );
      }

      const totalDuration = playResponse.duration || fullBook.media.duration || 0;
      setDuration(totalDuration);

      const handleStartFailure = async (error: unknown): Promise<never> => {
        setIsPlaying(false);
        isPlayingRef.current = false;
        trackerRef.current = null;
        sessionRef.current = null;
        setSessionId(null);
        try {
          await c.closeSession(playResponse.id, {
            currentTime: timeToResume && timeToResume > 0 ? timeToResume : 0,
            timeListened: 0,
          });
        } catch {
          // The session may already be gone on the server.
        }
        throw error;
      };

      if (streamUrl) {
        // HLS streaming — whole book in one stream
        loadedTrackIndexRef.current = 0;
        engine.loadStream(
          streamUrl.startsWith('http') ? streamUrl : `${c.serverUrl}${streamUrl}`,
          c.authToken
        );
      } else if (audioTracks.length > 0) {
        // Direct play — resolve resume time to find the right track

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
        engine.loadStream(trackUrl);

        // Seek within the track
        if (localSeekTime && localSeekTime > 0) {
          engine.seek(localSeekTime);
        }

        // Play and done
        engine.setPlaybackRate(playbackRate);
        engine.setVolume(volume);
        try {
          await engine.play();
        } catch (error) {
          return handleStartFailure(error);
        }
        setIsPlaying(true);
        isPlayingRef.current = true;
        currentBookRef.current = fullBook;
        setCurrentBook(fullBook);
        tracker.startTracking(playResponse.id, totalDuration);
        return;
      } else if (playResponse.stream) {
        engine.loadStream(
          `${c.serverUrl}/stream/${playResponse.stream}/stream.m3u8`,
          c.authToken
        );
      }

      // Resume or start from beginning (for HLS — single stream covers whole book)
      if (timeToResume && timeToResume > 0) {
        engine.seek(timeToResume);
      }

      // Apply current settings
      engine.setPlaybackRate(playbackRate);
      engine.setVolume(volume);

      // Start playback
      try {
        await engine.play();
      } catch (error) {
        return handleStartFailure(error);
      }
      setIsPlaying(true);
      isPlayingRef.current = true;
      currentBookRef.current = fullBook;
      setCurrentBook(fullBook);

      // Start progress tracking
      tracker.startTracking(playResponse.id, totalDuration);
    },
    [playbackRate, volume, currentBook, sessionId, loadLyricsCallback, flushSession, getEngine, getFreshServerProgress, settings.smartRewind]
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

      try {
        await playBook(book);
      } catch (err) {
        console.error('playQueue failed:', err);
        clearQueue();
        throw err;
      }
    },
    [playBook, updateQueueState, clearQueue]
  );

  useEffect(() => {
    playQueueNextRef.current = playQueueNext;
  }, [playQueueNext]);

  useEffect(() => {
    clearQueueRef.current = clearQueue;
  }, [clearQueue]);

  const pause = useCallback(() => {
    getEngine().pause();
    setIsPlaying(false);
    isPlayingRef.current = false;
    trackerRef.current?.setPlaying?.(false);
    flushProgressAndRefresh();
  }, [getEngine, flushProgressAndRefresh]);

  const togglePlay = useCallback(() => {
    const engine = getEngine();

    if (isPlayingRef.current) {
      engine.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
      trackerRef.current?.setPlaying?.(false);
      flushProgressAndRefresh();
      return;
    }

    const book = currentBookRef.current;

    void engine.play()
      .then(() => {
        setIsPlaying(true);
        isPlayingRef.current = true;
        trackerRef.current?.setPlaying?.(true);
      })
      .catch((error) => {
        console.error('Failed to resume playback:', error);
        setIsPlaying(false);
        isPlayingRef.current = false;
        trackerRef.current?.setPlaying?.(false);
      });

    if (book) {
      void getFreshServerProgress(book.id)
        .then((freshProgress) => {
          if (!freshProgress) return;
          if (currentBookRef.current?.id !== book.id) return;
          if (!isPlayingRef.current) return;

          const target = freshProgress.currentTime;
          trackerRef.current?.updateCurrentTime?.(target);
          setCurrentTime(target);
          setCurrentChapter(null);

          const tracks = tracksRef.current;
          if (tracks.length > 1) {
            void loadTrackAtTime(target, true);
          } else {
            engine.seek(target);
          }
        })
        .catch(() => {
          // Starting local playback is still valid when the server is unreachable.
        });
    }
  }, [getEngine, flushProgressAndRefresh, getFreshServerProgress]);

  // Helper: load a specific track by absolute book time, seek to local position, and optionally resume playback
  const loadTrackAtTime = useCallback(
    async (bookTime: number, autoPlay: boolean) => {
      // If a seek is already in progress, keep only the latest requested position.
      if (loadingTrackRef.current) {
        pendingSeekRef.current = { bookTime, autoPlay };
        return;
      }

      loadingTrackRef.current = true;
      let next: { bookTime: number; autoPlay: boolean } | null = { bookTime, autoPlay };

      try {
        while (next) {
          pendingSeekRef.current = null;

          const targetTime = next.bookTime;
          const shouldAutoPlay = next.autoPlay;
          const tracks = tracksRef.current;
          const engine = getEngine();
          const c = clientRef.current;

          if (c && tracks.length > 0) {
            // Find which track contains this book time
            let trackIdx = 0;
            for (let i = tracks.length - 1; i >= 0; i--) {
              if (targetTime >= tracks[i].startOffset) {
                trackIdx = i;
                break;
              }
            }

            const localTime = targetTime - tracks[trackIdx].startOffset;
            const needsTrackChange = trackIdx !== currentTrackIndexRef.current;

            currentTrackIndexRef.current = trackIdx;
            currentTrackStartOffsetRef.current = tracks[trackIdx].startOffset;
            loadedTrackIndexRef.current = trackIdx;

            if (needsTrackChange) {
              const trackUrl = tracks[trackIdx].contentUrl.startsWith('http')
                ? tracks[trackIdx].contentUrl
                : `${c.serverUrl}${tracks[trackIdx].contentUrl}?token=${encodeURIComponent(c.authToken)}`;

              engine.loadStream(trackUrl);
              engine.setPlaybackRate(playbackRateRef.current);
              engine.setVolume(volumeRef.current);
              engine.seek(localTime);
              setCurrentTime(targetTime);
              setCurrentChapter(null);

              if (shouldAutoPlay) {
                await engine.play();
                setIsPlaying(true);
                isPlayingRef.current = true;
                trackerRef.current?.setPlaying?.(true);
              }
            } else {
              engine.seek(localTime);
              setCurrentTime(targetTime);
              setCurrentChapter(null);
            }
          }

          next = pendingSeekRef.current;
        }
      } finally {
        loadingTrackRef.current = false;
      }
    },
    [getEngine]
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
      getEngine().seek(time);
      setCurrentTime(time);
      setCurrentChapter(null);
    },
    [loadTrackAtTime, getEngine]
  );

  const seekToChapter = useCallback(
    (chapter: Chapter) => {
      const tracks = tracksRef.current;
      if (tracks.length > 1) {
        loadTrackAtTime(chapter.start, isPlayingRef.current);
        setCurrentChapter(chapter);
        return;
      }
      getEngine().seek(chapter.start);
      setCurrentTime(chapter.start);
      setCurrentChapter(chapter);
    },
    [loadTrackAtTime, getEngine]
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

  useEffect(() => {
    const unsubscribe = window.electron?.onMediaKey?.((command) => {
      if (command === 'play-pause') {
        togglePlay();
      } else if (command === 'next') {
        nextChapter();
      } else if (command === 'previous') {
        prevChapter();
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, [togglePlay, nextChapter, prevChapter]);

  const setSleepTimer = useCallback(
    (timer: number | 'chapter' | null) => {
      if (timer === null) {
        setSleepTimerState(null);
        return;
      }

      if (timer === 'chapter') {
        const chapter = currentChapter ?? findChapter(currentTime);
        const targetTime = chapter?.end ?? duration;
        if (targetTime > 0) {
          setSleepTimerState({ mode: 'chapter', targetTime });
        }
        return;
      }

      if (!Number.isFinite(timer) || timer <= 0) {
        setSleepTimerState(null);
        return;
      }

      setSleepTimerState({
        mode: 'duration',
        minutes: timer,
        endsAt: Date.now() + timer * 60_000,
      });
    },
    [currentChapter, currentTime, duration, findChapter]
  );

  useEffect(() => {
    if (sleepTimer?.mode !== 'duration') return;

    const remaining = Math.max(0, sleepTimer.endsAt - Date.now());
    const timer = setTimeout(() => {
      setSleepTimerState(null);
      if (isPlayingRef.current) {
        pause();
      }
    }, remaining);

    return () => clearTimeout(timer);
  }, [sleepTimer, pause]);

  useEffect(() => {
    if (sleepTimer?.mode !== 'chapter') return;
    if (currentTime < sleepTimer.targetTime) return;

    setSleepTimerState(null);
    if (isPlayingRef.current) {
      pause();
    }
  }, [currentTime, sleepTimer, pause]);

  const applyPlaybackRate = useCallback((rate: PlaybackRate) => {
    setPlaybackRate(rate);
    getEngine().setPlaybackRate(rate);
    window.api.settings.set({ defaultPlaybackRate: rate }).catch(() => {});
  }, [getEngine]);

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
    volumeRef.current = clamped;
    getEngine().setVolume(clamped);
    if (updateSettings) {
      updateSettings({ volume: clamped });
    } else {
      window.api.settings.set({ volume: clamped }).catch(() => {});
    }
  }, [getEngine, updateSettings]);

  const toggleProgressMode = useCallback(() => {
    const next = progressMode === 'book' ? 'chapter' : 'book';
    if (updateSettings) {
      updateSettings({ progressMode: next });
    } else {
      window.api.settings.set({ progressMode: next }).catch(() => {});
    }
  }, [progressMode, updateSettings]);

  const bookmark = useCallback(async (onCreated?: () => void) => {
    const c = clientRef.current;
    if (!c || !currentBook) return;

    // Use absolute book time (engine returns local time, add track offset)
    const bookTime = getBookTime(getEngine().getCurrentTime());
    const chapter = findChapter(bookTime);
    const title = chapter ? `Bookmark: ${chapter.title}` : `Bookmark at ${Math.floor(bookTime)}s`;

    await c.createBookmark(currentBook.id, bookTime, title);
    onCreated?.();
  }, [currentBook, findChapter, getBookTime, getEngine]);

  const setCustomLyrics = useCallback((data: LyricsData | null, bookId?: string) => {
    const id = bookId ?? currentBookRef.current?.id;
    setLyrics(data);
    lyricsBookIdRef.current = data ? (id ?? 'dropped') : null;
    if (data) {
      hasDroppedLyricsRef.current = true;
      if (id) {
        customLyricsRef.current = id;
      } else {
        droppedLyricsDataRef.current = data;
      }
    }
  }, []);

  const playbackValue = useMemo<PlayerPlaybackContextType>(() => ({
    currentBook,
    viewedBook,
    isPlaying,
    duration,
    playbackRate,
    volume,
    progressMode,
    sessionId,
    queueActive,
    queueBookIds,
    lyrics,
    sleepTimer,
    playBook,
    playQueue,
    togglePlay,
    pause,
    seek,
    seekToChapter,
    cyclePlaybackRate,
    setPlaybackRate: setPlaybackRateDirect,
    setVolume,
    toggleProgressMode,
    bookmark,
    loadLyrics: loadLyricsCallback,
    setViewedBook,
    setCustomLyrics,
  }), [
    currentBook,
    viewedBook,
    isPlaying,
    duration,
    playbackRate,
    volume,
    progressMode,
    sessionId,
    queueActive,
    queueBookIds,
    lyrics,
    sleepTimer,
    playBook,
    playQueue,
    togglePlay,
    pause,
    seek,
    seekToChapter,
    cyclePlaybackRate,
    setPlaybackRateDirect,
    setVolume,
    toggleProgressMode,
    bookmark,
    loadLyricsCallback,
    setViewedBook,
    setCustomLyrics,
  ]);

  const value = useMemo<PlayerContextType>(() => ({
    ...playbackValue,
    currentTime,
    currentChapter,
    nextChapter,
    prevChapter,
    setSleepTimer,
  }), [playbackValue, currentTime, currentChapter, nextChapter, prevChapter, setSleepTimer]);

  return (
    <PlayerPlaybackContext.Provider value={playbackValue}>
      <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
    </PlayerPlaybackContext.Provider>
  );
}
