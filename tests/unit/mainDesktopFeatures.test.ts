// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  windows: [] as any[],
  trays: [] as any[],
  menus: [] as any[],
  appHandlers: new Map<string, Function[]>(),
  trayHandlers: new Map<string, Function[]>(),
  globalShortcut: {
    register: vi.fn(),
    unregister: vi.fn(),
    unregisterAll: vi.fn(),
  },
  appQuit: vi.fn(),
}));

vi.mock('electron', () => {
  class MockBrowserWindow {
    static getAllWindows = vi.fn(() => state.windows);
    static getFocusedWindow = vi.fn(() => state.windows[0] ?? null);

    handlers = new Map<string, Function[]>();
    visible = true;
    minimized = false;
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
    isVisible = vi.fn(() => this.visible);
    isMinimized = vi.fn(() => this.minimized);
    show = vi.fn(() => {
      this.visible = true;
    });
    hide = vi.fn(() => {
      this.visible = false;
    });
    focus = vi.fn();
    restore = vi.fn();
    close = vi.fn();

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

  class MockTray {
    handlers = new Map<string, Function[]>();
    setToolTip = vi.fn();
    setContextMenu = vi.fn();
    destroy = vi.fn();

    on = vi.fn((event: string, handler: Function) => {
      const handlers = state.trayHandlers.get(event) ?? [];
      handlers.push(handler);
      state.trayHandlers.set(event, handlers);
      return this;
    });

    constructor() {
      state.trays.push(this);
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
    quit: state.appQuit,
    isPackaged: false,
    getPath: vi.fn(() => '/tmp/bookify'),
    getVersion: vi.fn(() => '0.1.1'),
    getLocale: vi.fn(() => 'en-US'),
  };

  const ipcMain = {
    on: vi.fn(),
    once: vi.fn(),
    handle: vi.fn(),
    removeListener: vi.fn(),
  };

  const dialog = {
    showMessageBox: vi.fn(async () => ({ response: 0 })),
    showMessageBoxSync: vi.fn(() => 0),
  };

  const Menu = {
    buildFromTemplate: vi.fn((template: any[]) => {
      const menu = { template };
      state.menus.push(menu);
      return menu;
    }),
  };

  const nativeImage = {
    createFromPath: vi.fn((filePath: string) => ({
      filePath,
      isEmpty: () => false,
    })),
  };

  return {
    app,
    BrowserWindow: MockBrowserWindow,
    Tray: MockTray,
    Menu,
    nativeImage,
    globalShortcut: state.globalShortcut,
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
  await Promise.resolve();
}

function emitWindowEvent(window: any, eventName: string, event?: any) {
  const handlers = window.handlers.get(eventName) ?? [];
  expect(handlers.length).toBeGreaterThan(0);
  for (const handler of handlers) {
    handler(event);
  }
  return event;
}

function emitAppEvent(eventName: string) {
  const handlers = state.appHandlers.get(eventName) ?? [];
  expect(handlers.length).toBeGreaterThan(0);
  for (const handler of handlers) {
    handler();
  }
}

function findTrayMenuItem(label: RegExp) {
  const menu = state.menus[state.menus.length - 1];
  expect(menu).toBeTruthy();
  return menu.template.find((item: any) => label.test(item.label));
}

describe('desktop tray and media key integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    state.windows.length = 0;
    state.trays.length = 0;
    state.menus.length = 0;
    state.appHandlers.clear();
    state.trayHandlers.clear();
    state.globalShortcut.register.mockClear();
    state.globalShortcut.unregister.mockClear();
    state.appQuit.mockClear();
    vi.stubGlobal('__dirname', '/virtual/bookify/out/main');
    vi.stubGlobal('__filename', '/virtual/bookify/out/main/index.js');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a tray and hides the window instead of exiting when it is closed', async () => {
    await loadMain();

    expect(state.trays).toHaveLength(1);
    const window = state.windows[0];
    const event = emitWindowEvent(window, 'close', { preventDefault: vi.fn() });

    expect(event.preventDefault).toHaveBeenCalled();
    expect(window.hide).toHaveBeenCalled();
    expect(window.webContents.send).not.toHaveBeenCalledWith('app:before-quit');
  });

  it('hides the window when minimized and restores it from a tray click', async () => {
    await loadMain();
    const window = state.windows[0];
    const tray = state.trays[0];

    const minimizeEvent = emitWindowEvent(window, 'minimize', { preventDefault: vi.fn() });
    expect(minimizeEvent.preventDefault).toHaveBeenCalled();
    expect(window.hide).toHaveBeenCalled();

    window.visible = true;
    const clickHandlers = state.trayHandlers.get('click') ?? [];
    expect(clickHandlers.length).toBeGreaterThan(0);
    clickHandlers[0]();
    expect(window.hide).toHaveBeenCalled();

    window.visible = false;
    clickHandlers[0]();
    expect(window.show).toHaveBeenCalled();
    expect(window.focus).toHaveBeenCalled();
    expect(tray).toBeTruthy();
  });

  it('has a tray Quit item that asks Electron to exit', async () => {
    await loadMain();

    const quitItem = findTrayMenuItem(/quit/i);
    expect(quitItem).toBeTruthy();
    quitItem.click();

    expect(state.appQuit).toHaveBeenCalled();
  });

  it('registers global media keys and routes them to the renderer', async () => {
    await loadMain();
    const window = state.windows[0];

    const registered = state.globalShortcut.register.mock.calls.map((call) => call[0]);
    expect(registered).toEqual(
      expect.arrayContaining(['MediaPlayPause', 'MediaNextTrack', 'MediaPreviousTrack'])
    );

    const playPauseCall = state.globalShortcut.register.mock.calls.find(
      (call) => call[0] === 'MediaPlayPause'
    );
    playPauseCall![1]();
    expect(window.webContents.send).toHaveBeenCalledWith('media-key', 'play-pause');
  });

  it('unregisters media keys and destroys the tray when the app quits', async () => {
    await loadMain();

    emitAppEvent('before-quit');

    expect(state.globalShortcut.unregister).toHaveBeenCalledWith('MediaPlayPause');
    expect(state.trays[0].destroy).toHaveBeenCalled();
  });
});
