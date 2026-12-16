import Store from 'electron-store';
import { DEFAULT_SETTINGS, type AppSettings } from '../shared/settings';

export const store = new Store<AppSettings>({ defaults: DEFAULT_SETTINGS });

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
