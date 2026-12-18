import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: vi.fn(() => true),
    encryptString: vi.fn((value: string) => Buffer.from(`enc:${value}`)),
    decryptString: vi.fn((buffer: Buffer) => buffer.toString().slice(4)),
  },
}));

const captured = vi.hoisted(() => ({
  stores: [] as Array<{ options: Record<string, any>; data: Record<string, unknown> }>,
}));

vi.mock('electron-store', () => ({
  default: class FakeStore {
    options: Record<string, any>;
    data: Record<string, unknown>;

    constructor(options: Record<string, any>) {
      this.options = options;
      this.data = { ...(options.defaults ?? {}) };
      captured.stores.push(this);
    }

    get store() {
      return this.data;
    }

    get(key: string) {
      return this.data[key];
    }

    set(key: string, value: unknown) {
      this.data[key] = value;
    }

    clear() {
      this.data = {};
    }
  },
}));

import { getLyricsSyncerApiKey, getSettings, setLyricsSyncerApiKey, setSettings } from '../../src/main/store';

describe('config stores', () => {
  it('read both config files through a BOM-tolerant deserializer', () => {
    getSettings();
    getLyricsSyncerApiKey();

    expect(captured.stores).toHaveLength(2);
    for (const store of captured.stores) {
      expect(typeof store.options.deserialize).toBe('function');
      expect(store.options.deserialize('\uFEFF{"lyricsSyncerUrl":"http://127.0.0.1:8787"}')).toEqual({
        lyricsSyncerUrl: 'http://127.0.0.1:8787',
      });
    }
  });

  it('rejects invalid settings patches before writing to the store', () => {
    getSettings();

    expect(() => setSettings({ volume: 2 } as any)).toThrow('Invalid settings');
    expect(() => setSettings({ unknownKey: 'value' } as any)).toThrow('Invalid settings');
  });

  it('encrypts the syncer API key with safeStorage and keeps the plaintext out of the store', () => {
    getSettings();
    const syncerStore = captured.stores.find((store) => store.options.name === 'lyrics-syncer');
    expect(syncerStore).toBeTruthy();

    setLyricsSyncerApiKey('syncer-secret');

    expect(syncerStore?.data.apiKey).toBe('');
    expect(syncerStore?.data.apiKeyEncrypted).toBeTruthy();
    expect(syncerStore?.data.apiKeyEncrypted).not.toContain('syncer-secret');
    expect(getLyricsSyncerApiKey()).toBe('syncer-secret');
  });
});
