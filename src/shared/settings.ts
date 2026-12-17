export interface AppSettings {
  volume: number;
  defaultPlaybackRate: number;
  progressMode: 'book' | 'chapter';
  theme: 'dark' | 'light' | 'system';
  design: 'obsidian' | 'grimoire';
  language: 'en' | 'ru';
  gridDensity: 'compact' | 'comfortable';
  bookLyricsPath: string;
  lyricsSyncerUrl: string;
  lyricsSyncerAutoGenerate: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  volume: 0.8,
  defaultPlaybackRate: 1.0,
  progressMode: 'book',
  theme: 'dark',
  design: 'obsidian',
  language: 'en',
  gridDensity: 'comfortable',
  bookLyricsPath: '',
  lyricsSyncerUrl: '',
  lyricsSyncerAutoGenerate: false,
};
