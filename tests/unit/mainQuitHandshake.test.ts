// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  windows: [] as any[],
  ipcOnHandlers: new Map<string, Function[]>(),
  ipcHandleHandlers: new Map<string, Function>(),
  appOnHandlers: new Map<string, Function[]>(),
  order: [] as string[],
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
    minimize = vi.fn();
    maximize = vi.fn();
    unmaximize = vi.fn();
    isMaximized = vi.fn(() => false);
    getBounds = vi.fn(() => ({ x: 0, y: 0, width: 1400, height: 900 }));
    setBounds = vi.fn();
    isDestroyed = vi.fn(() => false);
    close = vi.fn(() => {
      state.order.push('close');
    });
    destroy = vi.fn(() => {
      state.order.push('close');
    });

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
    whenReady: vi.fn(() => Promise.resolve()),
    on: vi.fn((event: string, handler: Function) => {
      const handlers = state.appOnHandlers.get(event) ?? [];
      handlers.push(handler);
      state.appOnHandlers.set(event, handlers);
    }),
    quit: vi.fn(),
    getPath: vi.fn(() => '/tmp/bookify'),
    getVersion: vi.fn(() => '0.1.0'),
  };

  const ipcMain = {
    on: vi.fn((channel: string, handler: Function) => {
      const handlers = state.ipcOnHandlers.get(channel) ?? [];
      handlers.push(handler);
      state.ipcOnHandlers.set(channel, handlers);
    }),
    once: vi.fn((channel: string, handler: Function) => {
      const handlers = state.ipcOnHandlers.get(channel) ?? [];
      handlers.push(handler);
      state.ipcOnHandlers.set(channel, handlers);
    }),
    handle: vi.fn((channel: string, handler: Function) => {
      state.ipcHandleHandlers.set(channel, handler);
    }),
    removeListener: vi.fn(),
    removeAllListeners: vi.fn(),
  };

  const dialog = {
    showMessageBox: vi.fn(async () => {
      state.order.push('dialog');
      return { response: 0 };
    }),
    showMessageBoxSync: vi.fn(() => {
      state.order.push('dialog');
      return 0;
    }),
    showErrorBox: vi.fn(() => {
      state.order.push('dialog');
    }),
  };

  return {
    app,
    BrowserWindow: MockBrowserWindow,
    ipcMain,
    dialog,
  };
});

vi.mock('../../src/main/store', () => ({
  getSettings: vi.fn(() => ({})),
  setSettings: vi.fn(),
  clearSettings: vi.fn(),
  getLyricsSyncerApiKey: vi.fn(() => ''),
  setLyricsSyncerApiKey: vi.fn(),
  getPersistedLyricsSyncerJobs: vi.fn(() => []),
  setPersistedLyricsSyncerJobs: vi.fn(),
}));

async function loadMainWindow() {
  await import('../../src/main/index');
  await Promise.resolve();
  await Promise.resolve();
  const window = state.windows[0];
  if (!window) {
    throw new Error('Main window was not created');
  }
  return window;
}

function emitWindowClose(window: any) {
  const closeHandlers = window.handlers.get('close') ?? [];
  expect(closeHandlers.length).toBeGreaterThan(0);

  const event = { preventDefault: vi.fn() };
  for (const handler of closeHandlers) {
    handler(event);
  }
  return event;
}

function emitQuitReady(payload: { ok: boolean; error?: string }) {
  const handlers = state.ipcOnHandlers.get('app:quit-ready') ?? [];
  expect(handlers.length).toBeGreaterThan(0);

  return handlers.map((handler) =>
    handler({ sender: state.windows[0].webContents }, payload)
  );
}

async function flushPromises() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('main process quit handshake', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.resetModules();
    vi.clearAllMocks();
    state.windows.length = 0;
    state.ipcOnHandlers.clear();
    state.ipcHandleHandlers.clear();
    state.appOnHandlers.clear();
    state.order.length = 0;
    vi.stubGlobal('__dirname', '/virtual/bookify/out/main');
    vi.stubGlobal('__filename', '/virtual/bookify/out/main/index.js');
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('prevents closing, asks the renderer to flush and closes after a successful confirmation', async () => {
    const window = await loadMainWindow();

    const event = emitWindowClose(window);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(window.webContents.send).toHaveBeenCalledWith('app:before-quit');
    expect(state.order).not.toContain('close');

    await emitQuitReady({ ok: true });
    await flushPromises();

    expect(state.order).toContain('close');
    expect(state.order).not.toContain('dialog');
  });

  it('shows an error dialog before closing when the renderer reports a failed flush', async () => {
    const window = await loadMainWindow();

    emitWindowClose(window);
    await emitQuitReady({ ok: false, error: 'offline' });
    await flushPromises();

    expect(state.order).toContain('dialog');
    expect(state.order).toContain('close');
    expect(state.order.indexOf('dialog')).toBeLessThan(state.order.indexOf('close'));
  });

  it('waits up to 3 seconds for the renderer, then shows an error and closes', async () => {
    vi.useFakeTimers();
    const window = await loadMainWindow();

    emitWindowClose(window);

    await vi.advanceTimersByTimeAsync(2_999);
    expect(state.order).not.toContain('dialog');
    expect(state.order).not.toContain('close');

    await vi.advanceTimersByTimeAsync(1);
    await flushPromises();

    expect(state.order).toContain('dialog');
    expect(state.order).toContain('close');
    expect(state.order.indexOf('dialog')).toBeLessThan(state.order.indexOf('close'));
  });
});
