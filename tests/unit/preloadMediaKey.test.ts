// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  exposed: {} as Record<string, any>,
  ipcRenderer: {
    invoke: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    send: vi.fn(),
  },
}));

vi.mock('electron', () => ({
  contextBridge: {
    exposeInMainWorld: vi.fn((key: string, api: any) => {
      state.exposed[key] = api;
    }),
  },
  ipcRenderer: state.ipcRenderer,
}));

describe('preload media key bridge', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    state.exposed = {};
  });

  it('forwards media-key IPC events and returns an unsubscribe function', async () => {
    await import('../../src/preload/index');

    const electronApi = state.exposed.electron;
    expect(typeof electronApi.onMediaKey).toBe('function');

    const callback = vi.fn();
    const unsubscribe = electronApi.onMediaKey(callback);

    expect(state.ipcRenderer.on).toHaveBeenCalledWith('media-key', expect.any(Function));
    const listener = state.ipcRenderer.on.mock.calls.find((call) => call[0] === 'media-key')![1];
    listener({}, 'play-pause');
    expect(callback).toHaveBeenCalledWith('play-pause');

    unsubscribe();
    expect(state.ipcRenderer.removeListener).toHaveBeenCalledWith('media-key', listener);
  });
});
