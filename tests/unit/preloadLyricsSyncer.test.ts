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

describe('preload lyrics syncer bridge', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    state.exposed = {};
  });

  it('exposes the syncer methods through the api bridge', async () => {
    await import('../../src/preload/index');
    const syncer = state.exposed.api.lyricsSyncer;

    expect(syncer).toBeTruthy();

    await syncer.start('book-1', { force: true });
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('lyrics-syncer:start', 'book-1', {
      force: true,
    });

    await syncer.cancel('book-1');
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('lyrics-syncer:cancel', 'book-1');

    await syncer.getStatus('book-1');
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('lyrics-syncer:status', 'book-1');

    await syncer.testConnection();
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('lyrics-syncer:test');

    await syncer.setApiKey('secret-key');
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('lyrics-syncer:set-api-key', 'secret-key');
  });

  it('forwards syncer updates and returns an unsubscribe function', async () => {
    await import('../../src/preload/index');
    const syncer = state.exposed.api.lyricsSyncer;
    const callback = vi.fn();

    const unsubscribe = syncer.onUpdate(callback);

    expect(state.ipcRenderer.on).toHaveBeenCalledWith('lyrics-syncer:update', expect.any(Function));
    const listener = state.ipcRenderer.on.mock.calls.find(
      (call) => call[0] === 'lyrics-syncer:update'
    )![1];
    const update = { libraryItemId: 'book-1', jobId: 'job-1', status: 'transcribing', progress: 0.5, error: null };
    listener({}, update);

    expect(callback).toHaveBeenCalledWith(update);

    unsubscribe();
    expect(state.ipcRenderer.removeListener).toHaveBeenCalledWith('lyrics-syncer:update', listener);
  });

  it('exposes the updater bridge and forwards update state events', async () => {
    await import('../../src/preload/index');
    const updater = state.exposed.api.updater;

    await updater.getState();
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('updater:state');

    await updater.check();
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('updater:check');

    await updater.download();
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('updater:download');

    await updater.install();
    expect(state.ipcRenderer.invoke).toHaveBeenCalledWith('updater:install');

    const callback = vi.fn();
    const unsubscribe = updater.onState(callback);

    expect(state.ipcRenderer.on).toHaveBeenCalledWith('updater:state', expect.any(Function));
    const listener = state.ipcRenderer.on.mock.calls.find(
      (call) => call[0] === 'updater:state'
    )![1];
    const update = {
      status: 'downloaded',
      currentVersion: '0.1.4',
      latestVersion: '0.1.5',
      progress: 100,
      error: null,
    };
    listener({}, update);
    expect(callback).toHaveBeenCalledWith(update);

    unsubscribe();
    expect(state.ipcRenderer.removeListener).toHaveBeenCalledWith('updater:state', listener);
  });
});
