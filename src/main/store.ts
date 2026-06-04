import Store from 'electron-store';

export interface AppSettings {
  serverUrl: string;
  token: string;
  userId: string;
  username: string;
  volume: number;
  playbackRate: number;
  defaultPlaybackRate: number;
  progressMode: 'book' | 'chapter';
  theme: 'dark' | 'light' | 'system';
  language: 'en' | 'ru';
  syncInterval: number;
  autoPauseOnMinimize: boolean;
  bookLyricsEnabled: boolean;
  bookLyricsPath: string;
}

const defaults: AppSettings = {
  serverUrl: '',
  token: '',
  userId: '',
  username: '',
  volume: 0.8,
  playbackRate: 1.0,
  defaultPlaybackRate: 1.0,
  progressMode: 'book',
  theme: 'dark',
  language: 'en',
  syncInterval: 10,
  autoPauseOnMinimize: false,
  bookLyricsEnabled: false,
  bookLyricsPath: '',
};

export const store = new Store<AppSettings>({ defaults });

export function getSettings(): AppSettings {
  return store.store;
}

export function setSettings(partial: Partial<AppSettings>): void {
  for (const [key, value] of Object.entries(partial)) {
    store.set(key as keyof AppSettings, value as any);
  }
}

export function clearSettings(): void {
  store.clear();
}
