import type { AppSettings } from './settings';
import type { PlaybackRate } from './playback';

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
  progressMode: AppSettings['progressMode'];
  language: AppSettings['language'];
  design: AppSettings['design'];
  theme: AppSettings['theme'];
}

export type MiniPlayerCommand =
  | { type: 'play-pause' | 'next' | 'previous' | 'show-main' | 'close' }
  | { type: 'seek'; time: number }
  | { type: 'set-rate'; rate: PlaybackRate };
