import Store from 'electron-store';
import { DEFAULT_SETTINGS, type AppSettings } from '../shared/settings';
import type { LyricsSyncerPersistedJob } from '../shared/lyricsSyncer';

export const store = new Store<AppSettings>({ defaults: DEFAULT_SETTINGS });

interface LyricsSyncerStoreShape {
  apiKey: string;
  jobs: LyricsSyncerPersistedJob[];
}

// The syncer API key and active jobs are kept separate from AppSettings so the
// key is never returned to the renderer through settings:get.
const lyricsSyncerStore = new Store<LyricsSyncerStoreShape>({
  name: 'lyrics-syncer',
  defaults: { apiKey: '', jobs: [] },
});

export function getLyricsSyncerApiKey(): string {
  return lyricsSyncerStore.get('apiKey') || '';
}

export function setLyricsSyncerApiKey(apiKey: string): void {
  lyricsSyncerStore.set('apiKey', apiKey.trim());
}

export function getPersistedLyricsSyncerJobs(): LyricsSyncerPersistedJob[] {
  return lyricsSyncerStore.get('jobs') || [];
}

export function setPersistedLyricsSyncerJobs(jobs: LyricsSyncerPersistedJob[]): void {
  lyricsSyncerStore.set('jobs', jobs);
}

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
