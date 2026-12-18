// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  windows: [] as any[],
  app: null as any,
  appHandlers: new Map<string, Function[]>(),
  isPackaged: true,
  updater: {
    autoDownload: false,
    autoInstallOnAppQuit: false,
    on: vi.fn(),
    checkForUpdates: vi.fn().mockResolvedValue(undefined),
    downloadUpdate: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('electron', () => {
  class MockBrowserWindow {
    static getAllWindows = vi.fn(() => state.windows);
    static getFocusedWindow = vi.fn(() => state.windows[0] ?? null);

    handlers = new Map<string, Function[]>();
    webContents = {
      send: vi.fn(),
      isDestroyed: vi.fn(() => false),
      on: vi.fn(),
      once: vi.fn(),
    };
    loadURL = vi.fn();
    loadFile = vi.fn();
    close = vi.fn();
    destroy = vi.fn();
    isDestroyed = vi.fn(() => false);
    on = vi.fn((event: string, handler: Function) => {
      const handlers = this.handlers.get(event) ?? [];
      handlers.push(handler);
      this.handlers.set(event, handlers);
      return this;
    });
    once = vi.fn((event: string, handler: Function) => this.on(event, handler));

    constructor() {
      state.windows.push(this);
    }
  }

  const app = {
    requestSingleInstanceLock: vi.fn(() => true),
    whenReady: vi.fn(() => Promise.resolve()),
    on: vi.fn((event: string, handler: Function) => {
      const handlers = state.appHandlers.get(event) ?? [];
      handlers.push(handler);
      state.appHandlers.set(event, handlers);
    }),
    quit: vi.fn(),
    get isPackaged() {
      return state.isPackaged;
    },
    getPath: vi.fn(() => '/tmp/bookify'),
    getVersion: vi.fn(() => '0.1.1'),
    getLocale: vi.fn(() => 'en-US'),
    setAppUserModelId: vi.fn(),
  };
  state.app = app;

  const ipcMain = {
    on: vi.fn(),
    once: vi.fn(),
    handle: vi.fn(),
    removeListener: vi.fn(),
  };

  const dialog = {
    showMessageBox: vi.fn(async () => ({ response: 0 })),
  };

  return {
    app,
    BrowserWindow: MockBrowserWindow,
    ipcMain,
    dialog,
  };
});

vi.mock('../../src/main/ipc-handlers', () => ({
  registerIpcHandlers: vi.fn(),
}));

vi.mock('electron-updater', () => ({
  autoUpdater: state.updater,
}));

async function loadMain() {
  await import('../../src/main/index');
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('auto-update startup', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    state.windows.length = 0;
    state.appHandlers.clear();
    state.updater.checkForUpdates.mockClear();
    state.updater.downloadUpdate.mockClear();
    state.updater.on.mockClear();
    state.isPackaged = true;
    vi.stubGlobal('__dirname', '/virtual/bookify/out/main');
    vi.stubGlobal('__filename', '/virtual/bookify/out/main/index.js');
  });

  it('checks for updates after startup in packaged builds', async () => {
    await loadMain();

    await vi.waitFor(() => {
      expect(state.updater.checkForUpdates).toHaveBeenCalledTimes(1);
    });
    expect(state.updater.autoDownload).toBe(false);
    expect(state.updater.autoInstallOnAppQuit).toBe(true);
    expect(state.updater.downloadUpdate).not.toHaveBeenCalled();
    expect(state.updater.on).toHaveBeenCalledWith('error', expect.any(Function));
    if (process.platform === 'win32') {
      expect(state.app.setAppUserModelId).toHaveBeenCalledWith('com.bookify.app');
    } else {
      expect(state.app.setAppUserModelId).not.toHaveBeenCalled();
    }
  });

  it('does not touch the updater in development', async () => {
    state.isPackaged = false;
    await loadMain();

    await Promise.resolve();
    await Promise.resolve();

    expect(state.updater.checkForUpdates).not.toHaveBeenCalled();
    expect(state.updater.downloadUpdate).not.toHaveBeenCalled();
  });
});
