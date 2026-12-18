// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  app: {
    isPackaged: true,
    getVersion: vi.fn(() => '0.1.4'),
    quit: vi.fn(),
  },
  windows: [
    {
      isDestroyed: vi.fn(() => false),
      webContents: { send: vi.fn() },
    },
  ],
  handlers: new Map<string, Function>(),
  updater: {
    autoDownload: false,
    autoInstallOnAppQuit: false,
    checkForUpdates: vi.fn().mockResolvedValue(undefined),
    downloadUpdate: vi.fn().mockResolvedValue(undefined),
    on: vi.fn((event: string, handler: Function) => {
      state.handlers.set(event, handler);
    }),
  },
}));

vi.mock('electron', () => ({
  app: state.app,
  BrowserWindow: {
    getAllWindows: () => state.windows,
  },
}));

vi.mock('electron-updater', () => ({
  // Packaged builds expose the CommonJS module through the default export.
  default: { autoUpdater: state.updater },
}));

async function loadUpdater() {
  return import('../../src/main/updater');
}

describe('auto-updater runtime', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    state.app.isPackaged = true;
    state.app.quit.mockClear();
    state.handlers.clear();
    state.windows[0].webContents.send.mockClear();
    state.updater.autoDownload = false;
    state.updater.autoInstallOnAppQuit = false;
    state.updater.checkForUpdates.mockReset().mockResolvedValue(undefined);
    state.updater.downloadUpdate.mockReset().mockResolvedValue(undefined);
    state.updater.on.mockClear();
  });

  it('finds autoUpdater through the CommonJS default export', async () => {
    const { checkForUpdates, getUpdateState } = await loadUpdater();

    await checkForUpdates();

    expect(state.updater.checkForUpdates).toHaveBeenCalledTimes(1);
    expect(state.updater.autoDownload).toBe(false);
    expect(state.updater.autoInstallOnAppQuit).toBe(true);
    expect(state.updater.downloadUpdate).not.toHaveBeenCalled();
    expect(getUpdateState().currentVersion).toBe('0.1.4');
  });

  it('makes an available update wait for an explicit download', async () => {
    const { checkForUpdates, downloadUpdate, getUpdateState } = await loadUpdater();
    await checkForUpdates();

    state.handlers.get('update-available')?.({ version: '0.1.5' });
    expect(getUpdateState()).toMatchObject({ status: 'available', latestVersion: '0.1.5' });
    expect(state.updater.downloadUpdate).not.toHaveBeenCalled();

    await downloadUpdate();

    expect(state.updater.downloadUpdate).toHaveBeenCalledTimes(1);
    expect(getUpdateState()).toMatchObject({ status: 'downloading', progress: 0 });
  });

  it('publishes download progress and allows quitting only after an update is ready', async () => {
    const { checkForUpdates, getUpdateState, quitAndInstallUpdate } = await loadUpdater();
    await checkForUpdates();

    state.handlers.get('download-progress')?.({ percent: 42.6 });
    expect(getUpdateState()).toMatchObject({ status: 'downloading', progress: 43 });
    expect(state.windows[0].webContents.send).toHaveBeenCalledWith('updater:state', expect.objectContaining({ status: 'downloading' }));

    state.handlers.get('update-downloaded')?.({ version: '0.1.5' });
    expect(getUpdateState()).toMatchObject({
      status: 'downloaded',
      latestVersion: '0.1.5',
      progress: 100,
    });

    quitAndInstallUpdate();
    expect(state.app.quit).toHaveBeenCalledTimes(1);
  });

  it('does not quit when no update is ready', async () => {
    const { quitAndInstallUpdate } = await loadUpdater();

    quitAndInstallUpdate();

    expect(state.app.quit).not.toHaveBeenCalled();
  });
});
