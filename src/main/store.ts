import Store from 'electron-store';
import { safeStorage } from 'electron';
import { DEFAULT_SETTINGS, isValidSettingsPatch, type AppSettings } from '../shared/settings';
import type { LyricsSyncerPersistedJob } from '../shared/lyricsSyncer';
import { parseStoredJson } from './configJson';

interface LyricsSyncerStoreShape {
  apiKey: string;
  apiKeyEncrypted: string;
  jobs: LyricsSyncerPersistedJob[];
}

function encryptSecret(value: string): string | null {
  try {
    if (!value || !safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.encryptString(value).toString('base64');
  } catch {
    return null;
  }
}

function decryptSecret(value: string): string | null {
  try {
    if (!value || !safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.decryptString(Buffer.from(value, 'base64'));
  } catch {
    return null;
  }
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
      defaults: { apiKey: '', apiKeyEncrypted: '', jobs: [] },
      deserialize: (value) => parseStoredJson<LyricsSyncerStoreShape>(value),
    });
  }
  return lyricsSyncerStore;
}

export function getLyricsSyncerApiKey(): string {
  const store = getLyricsSyncerStore();
  const encrypted = store.get('apiKeyEncrypted') || '';
  if (encrypted) {
    return decryptSecret(encrypted) || '';
  }

  // Migrate a legacy plaintext key to safeStorage when possible.
  const legacy = store.get('apiKey') || '';
  if (legacy) {
    const nextEncrypted = encryptSecret(legacy);
    if (nextEncrypted) {
      store.set('apiKeyEncrypted', nextEncrypted);
      store.set('apiKey', '');
    }
  }
  return legacy;
}

export function setLyricsSyncerApiKey(apiKey: string): void {
  const store = getLyricsSyncerStore();
  const trimmed = apiKey.trim();
  if (!trimmed) {
    store.set('apiKey', '');
    store.set('apiKeyEncrypted', '');
    return;
  }

  const encrypted = encryptSecret(trimmed);
  if (encrypted) {
    store.set('apiKeyEncrypted', encrypted);
    store.set('apiKey', '');
  } else {
    store.set('apiKey', trimmed);
    store.set('apiKeyEncrypted', '');
  }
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
  if (!isValidSettingsPatch(partial)) {
    throw new Error('Invalid settings');
  }
  const store = getSettingsStore();
  for (const [key, value] of Object.entries(partial)) {
    store.set(key as keyof AppSettings, value);
  }
}

export function clearSettings(): void {
  getSettingsStore().clear();
}
