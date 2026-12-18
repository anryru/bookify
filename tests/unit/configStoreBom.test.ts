import { describe, expect, it, vi } from 'vitest';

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

import { getLyricsSyncerApiKey, getSettings } from '../../src/main/store';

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
});
