// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  lockAcquired: true,
  windows: [] as any[],
  appHandlers: new Map<string, Function[]>(),
  appQuit: vi.fn(),
  requestSingleInstanceLock: vi.fn(),
  appWhenReady: vi.fn(),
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
    isMinimized = vi.fn(() => false);
    restore = vi.fn();
    show = vi.fn();
    focus = vi.fn();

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
    requestSingleInstanceLock: state.requestSingleInstanceLock,
    whenReady: state.appWhenReady,
    on: vi.fn((event: string, handler: Function) => {
      const handlers = state.appHandlers.get(event) ?? [];
      handlers.push(handler);
      state.appHandlers.set(event, handlers);
    }),
    quit: state.appQuit,
    getPath: vi.fn(() => '/tmp'),
    getVersion: vi.fn(() => '0.1.0'),
  };

  const ipcMain = {
    on: vi.fn(),
    once: vi.fn(),
    handle: vi.fn(),
    removeListener: vi.fn(),
  };

  const dialog = {
    showMessageBox: vi.fn().mockResolvedValue({ response: 0 }),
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

async function loadMain() {
  await import('../../src/main/index');
  await Promise.resolve();
  await Promise.resolve();
}

describe('single-instance lock', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.resetModules();
    vi.clearAllMocks();
    state.windows.length = 0;
    state.appHandlers.clear();
    state.lockAcquired = true;
    state.requestSingleInstanceLock.mockImplementation(() => state.lockAcquired);
    state.appWhenReady.mockImplementation(() => Promise.resolve());
    vi.stubGlobal('__dirname', '/virtual/bookify/out/main');
    vi.stubGlobal('__filename', '/virtual/bookify/out/main/index.js');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('quits without creating a window when the single-instance lock is not acquired', async () => {
    state.lockAcquired = false;

    await loadMain();
    await Promise.resolve();

    expect(state.requestSingleInstanceLock).toHaveBeenCalledTimes(1);
    expect(state.appQuit).toHaveBeenCalledTimes(1);
    expect(state.windows).toHaveLength(0);
  });

  it('restores and focuses the existing window when a second instance starts', async () => {
    await loadMain();

    expect(state.windows).toHaveLength(1);
    const window = state.windows[0];
    window.isMinimized.mockReturnValue(true);

    const handlers = state.appHandlers.get('second-instance') ?? [];
    expect(handlers.length).toBeGreaterThan(0);

    for (const handler of handlers) {
      handler({}, [], '/cwd', {});
    }

    expect(window.isMinimized).toHaveBeenCalled();
    expect(window.restore).toHaveBeenCalled();
    expect(window.show).toHaveBeenCalled();
    expect(window.focus).toHaveBeenCalled();
    expect(state.windows).toHaveLength(1);
  });
});
