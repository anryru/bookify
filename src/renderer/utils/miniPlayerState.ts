import type { MiniPlayerState } from '../../shared/miniPlayer';
import type { PlaybackRate } from '../../shared/playback';
import type { AppSettings } from '../../shared/settings';
import type { Chapter, LibraryItem } from '../types/abs';
import { getBookAuthor, getBookTitle } from './bookInfo';

export interface MiniPlayerStateInput {
  book: LibraryItem | null;
  chapter: Chapter | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  playbackRate: PlaybackRate;
  coverUrl: string;
  settings: Pick<AppSettings, 'language' | 'design' | 'theme' | 'progressMode'>;
}

export function buildMiniPlayerState(input: MiniPlayerStateInput): MiniPlayerState | null {
  if (!input.book) return null;

  return {
    bookId: input.book.id,
    title: getBookTitle(input.book),
    author: getBookAuthor(input.book),
    chapterTitle: input.chapter?.title ?? '',
    coverUrl: input.coverUrl,
    isPlaying: input.isPlaying,
    currentTime: input.currentTime,
    duration: input.duration,
    chapterStart: input.chapter?.start ?? 0,
    chapterEnd: input.chapter?.end ?? input.duration,
    playbackRate: input.playbackRate,
    progressMode: input.settings.progressMode,
    language: input.settings.language,
    design: input.settings.design,
    theme: input.settings.theme,
  };
}
