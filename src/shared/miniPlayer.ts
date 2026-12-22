import type { AppSettings } from './settings';
import type { PlaybackRate } from './playback';

export interface MiniPlayerLyric {
  text: string;
  words: string[];
  activeWordIndex: number;
}

export interface MiniPlayerState {
  bookId: string;
  title: string;
  author: string;
  chapterTitle: string;
  coverUrl: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  chapterStart: number;
  chapterEnd: number;
  playbackRate: PlaybackRate;
  volume: number;
  lyric: MiniPlayerLyric | null;
  progressMode: AppSettings['progressMode'];
  language: AppSettings['language'];
  design: AppSettings['design'];
  theme: AppSettings['theme'];
}

export type MiniPlayerNavigationTarget = 'book' | 'author';

export type MiniPlayerCommand =
  | { type: 'play-pause' | 'next' | 'previous' | 'show-main' | 'close' | 'open-book' | 'open-author' }
  | { type: 'seek'; time: number }
  | { type: 'set-rate'; rate: PlaybackRate }
  | { type: 'set-volume'; volume: number };
