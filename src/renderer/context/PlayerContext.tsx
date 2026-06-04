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
import type { LibraryItem, Chapter, PlaybackSession } from '../types/abs';

type PlaybackRate = 0.5 | 1 | 1.2 | 1.5 | 2;

const PLAYBACK_RATES: PlaybackRate[] = [0.5, 1, 1.2, 1.5, 2];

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
}

interface PlayerContextType extends PlayerState {
  playBook: (book: LibraryItem, resumeTime?: number) => Promise<void>;
  togglePlay: () => void;
  pause: () => void;
  seek: (time: number) => void;
  seekToChapter: (chapter: Chapter) => void;
  nextChapter: () => void;
  prevChapter: () => void;
  cyclePlaybackRate: () => void;
  setVolume: (volume: number) => void;
  toggleProgressMode: () => void;
  bookmark: () => Promise<void>;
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

  const engineRef = useRef<AudioEngine>(new AudioEngine());
  const trackerRef = useRef<ProgressTracker | null>(null);
  const sessionRef = useRef<PlaybackSession | null>(null);
  const chaptersRef = useRef<Chapter[]>([]);
  const isPlayingRef = useRef(false);

  const findChapter = useCallback((time: number): Chapter | null => {
    const chapters = chaptersRef.current;
    return chapters.find((ch) => time >= ch.start && time < ch.end) ?? null;
  }, []);

  // Setup engine on mount
  useEffect(() => {
    const engine = engineRef.current;
    engine.setVolume(0.8);

    engine.onTimeUpdate((time) => {
      setCurrentTime(time);
      setCurrentChapter(findChapter(time));

      // Keep duration in sync
      const d = engine.getDuration();
      if (d > 0 && isFinite(d)) {
        setDuration(d);
      }

      // Update tracker with current time
      trackerRef.current?.updateCurrentTime(time);
    });

    engine.onEnded(() => {
      setIsPlaying(false);
      isPlayingRef.current = false;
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

  const playBook = useCallback(
    async (book: LibraryItem, resumeTime?: number) => {
      if (!client) {
        throw new Error('Not authenticated');
      }

      // Stop existing tracking
      if (trackerRef.current && sessionRef.current) {
        await trackerRef.current.stopTracking(
          engineRef.current.getCurrentTime(),
          engineRef.current.getDuration()
        );
      }

      // Start playback session with server
      const playResponse = await client.playItem(book.id);

      // Create progress tracker
      const tracker = new ProgressTracker(client);
      trackerRef.current = tracker;

      // Store session info
      sessionRef.current = playResponse as PlaybackSession;
      setSessionId(playResponse.id);

      // Store chapters for chapter calculation
      chaptersRef.current = book.media.chapters ?? [];

      // Load stream
      const engine = engineRef.current;
      engine.loadStream(playResponse.streamUrl);

      // Set duration from response
      setDuration(playResponse.duration);

      // Resume or start from beginning
      if (resumeTime !== undefined && resumeTime > 0) {
        engine.seek(resumeTime);
      } else if (playResponse.currentTime > 0) {
        engine.seek(playResponse.currentTime);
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
    [client, playbackRate, volume]
  );

  const pause = useCallback(() => {
    engineRef.current.pause();
    setIsPlaying(false);
    isPlayingRef.current = false;

    if (trackerRef.current) {
      trackerRef.current.stopTracking(
        engineRef.current.getCurrentTime(),
        engineRef.current.getDuration()
      );
      trackerRef.current = null;
    }
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      pause();
    } else {
      engineRef.current.play();
      setIsPlaying(true);
      isPlayingRef.current = true;
    }
  }, [pause]);

  const seek = useCallback((time: number) => {
    engineRef.current.seek(time);
    setCurrentTime(time);
    setCurrentChapter(null); // Will be updated by onTimeUpdate
  }, []);

  const seekToChapter = useCallback((chapter: Chapter) => {
    engineRef.current.seek(chapter.start);
    setCurrentTime(chapter.start);
    setCurrentChapter(chapter);
  }, []);

  const nextChapter = useCallback(() => {
    const chapters = chaptersRef.current;
    if (!currentChapter || chapters.length === 0) return;

    const idx = chapters.findIndex((ch) => ch.id === currentChapter.id);
    if (idx >= 0 && idx < chapters.length - 1) {
      const next = chapters[idx + 1];
      engineRef.current.seek(next.start);
      setCurrentTime(next.start);
      setCurrentChapter(next);
    }
  }, [currentChapter]);

  const prevChapter = useCallback(() => {
    const chapters = chaptersRef.current;
    if (!currentChapter || chapters.length === 0) return;

    const idx = chapters.findIndex((ch) => ch.id === currentChapter.id);
    if (idx > 0) {
      const prev = chapters[idx - 1];
      engineRef.current.seek(prev.start);
      setCurrentTime(prev.start);
      setCurrentChapter(prev);
    }
  }, [currentChapter]);

  const cyclePlaybackRate = useCallback(() => {
    const currentIdx = PLAYBACK_RATES.indexOf(playbackRate);
    const nextIdx = (currentIdx + 1) % PLAYBACK_RATES.length;
    const nextRate = PLAYBACK_RATES[nextIdx];
    setPlaybackRate(nextRate);
    engineRef.current.setPlaybackRate(nextRate);
  }, [playbackRate]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    engineRef.current.setVolume(clamped);
  }, []);

  const toggleProgressMode = useCallback(() => {
    setProgressMode((mode) => (mode === 'book' ? 'chapter' : 'book'));
  }, []);

  const bookmark = useCallback(async () => {
    if (!client || !currentBook) return;

    const time = engineRef.current.getCurrentTime();
    const chapter = findChapter(time);
    const title = chapter ? `Bookmark: ${chapter.title}` : `Bookmark at ${Math.floor(time)}s`;

    await client.createBookmark(currentBook.id, time, title);
  }, [client, currentBook, findChapter]);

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
    playBook,
    togglePlay,
    pause,
    seek,
    seekToChapter,
    nextChapter,
    prevChapter,
    cyclePlaybackRate,
    setVolume,
    toggleProgressMode,
    bookmark,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
