import Store from 'electron-store';
import { DEFAULT_SETTINGS, type AppSettings } from '../shared/settings';
import type { LyricsSyncerPersistedJob } from '../shared/lyricsSyncer';
import { parseStoredJson } from './configJson';

interface LyricsSyncerStoreShape {
  apiKey: string;
  jobs: LyricsSyncerPersistedJob[];
}

let settingsStore: Store<AppSettings> | null = null;
let lyricsSyncerStore: Store<LyricsSyncerStoreShape> | null = null;

// Construct stores lazily so they pick up the userData path configured by
// the main process (including BOOKIFY_E2E_USER_DATA) after app startup.
function getSettingsStore(): Store<AppSettings> {
  if (!settingsStore) {
    settingsStore = new Store<AppSettings>({
      defaults: DEFAULT_SETTINGS,
      deserialize: (value) => parseStoredJson<AppSettings>(value),
    });
  }
  return settingsStore;
}

// The syncer API key and active jobs are kept separate from AppSettings so the
// key is never returned to the renderer through settings:get.
function getLyricsSyncerStore(): Store<LyricsSyncerStoreShape> {
  if (!lyricsSyncerStore) {
    lyricsSyncerStore = new Store<LyricsSyncerStoreShape>({
      name: 'lyrics-syncer',
      defaults: { apiKey: '', jobs: [] },
      deserialize: (value) => parseStoredJson<LyricsSyncerStoreShape>(value),
    });
  }
  return lyricsSyncerStore;
}

export function getLyricsSyncerApiKey(): string {
  return getLyricsSyncerStore().get('apiKey') || '';
}

export function setLyricsSyncerApiKey(apiKey: string): void {
  getLyricsSyncerStore().set('apiKey', apiKey.trim());
}

export function getPersistedLyricsSyncerJobs(): LyricsSyncerPersistedJob[] {
  return getLyricsSyncerStore().get('jobs') || [];
}

export function setPersistedLyricsSyncerJobs(jobs: LyricsSyncerPersistedJob[]): void {
  getLyricsSyncerStore().set('jobs', jobs);
}

export function getSettings(): AppSettings {
  return getSettingsStore().store;
}

export function setSettings(partial: Partial<AppSettings>): void {
  const store = getSettingsStore();
  for (const [key, value] of Object.entries(partial)) {
    store.set(key as keyof AppSettings, value as any);
  }
}

export function clearSettings(): void {
  getSettingsStore().clear();
}
