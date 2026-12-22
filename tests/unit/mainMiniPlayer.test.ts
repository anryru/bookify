// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MiniPlayerState } from '../../src/shared/miniPlayer';

const state = vi.hoisted(() => ({
  windows: [] as any[],
  sendMediaCommand: vi.fn(),
}));

vi.mock('electron', () => {
  class MockBrowserWindow {
    options: any;
    handlers = new Map<string, Function[]>();
    webContents = { send: vi.fn() };
    loadFile = vi.fn().mockResolvedValue(undefined);
    loadURL = vi.fn().mockResolvedValue(undefined);
    show = vi.fn();
    focus = vi.fn();
    isMinimized = vi.fn(() => false);
    restore = vi.fn();
    isDestroyed = vi.fn(() => false);
    setAlwaysOnTop = vi.fn();
    close = vi.fn(() => {
      const handlers = this.handlers.get('closed') ?? [];
      for (const handler of handlers) handler();
    });
    once = vi.fn((event: string, handler: Function) => {
      const handlers = this.handlers.get(event) ?? [];
      handlers.push(handler);
      this.handlers.set(event, handlers);
      return this;
    });
    on = vi.fn((event: string, handler: Function) => {
      const handlers = this.handlers.get(event) ?? [];
      handlers.push(handler);
      this.handlers.set(event, handlers);
      return this;
    });

    constructor(options: any) {
      this.options = options;
      state.windows.push(this);
    }
  }

  return {
    BrowserWindow: MockBrowserWindow,
    screen: {
      getCursorScreenPoint: vi.fn(() => ({ x: 100, y: 100 })),
      getDisplayNearestPoint: vi.fn(() => ({
        workArea: { x: 0, y: 0, width: 1920, height: 1040 },
      })),
    },
  };
});

vi.mock('../../src/main/desktop', () => ({
  sendMediaCommand: state.sendMediaCommand,
}));

function makeState(overrides: Partial<MiniPlayerState> = {}): MiniPlayerState {
  return {
    bookId: 'book-1',
    title: 'Test Book',
    author: 'Test Author',
    chapterTitle: 'Chapter 1',
    coverUrl: 'http://abs.test/cover.jpg',
    isPlaying: true,
    currentTime: 12,
    duration: 100,
    chapterStart: 0,
    chapterEnd: 100,
    playbackRate: 1,
    volume: 0.8,
    lyric: {
      text: 'Current lyric line',
      words: [],
      activeWordIndex: -1,
    },
    progressMode: 'book',
    language: 'en',
    design: 'obsidian',
    theme: 'dark',
    ...overrides,
  };
}

function makeMainWindow() {
  return {
    webContents: { send: vi.fn() },
    isDestroyed: vi.fn(() => false),
    isMinimized: vi.fn(() => false),
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
  };
}

async function loadModule() {
  return await import('../../src/main/miniPlayer');
}

describe('main-process mini player window', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    state.windows.length = 0;
    vi.stubGlobal('__dirname', '/virtual/bookify/out/main');
    delete process.env.ELECTRON_RENDERER_URL;
  });

  it('opens a small frameless always-on-top window with the mini route', async () => {
    const { openMiniPlayer, setMiniPlayerMainWindow } = await loadModule();
    const mainWindow = makeMainWindow();
    setMiniPlayerMainWindow(mainWindow as any);

    openMiniPlayer();

    expect(state.windows).toHaveLength(1);
    const mini = state.windows[0];
    expect(mini.options).toMatchObject({
      width: 408,
      height: 150,
      frame: false,
      resizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      show: false,
    });
    expect(mini.loadFile).toHaveBeenCalledWith(
      expect.stringMatching(/renderer[\\/]index\.html$/),
      { query: { mini: '1' } }
    );
  });

  it('forwards current state and playback commands between the two windows', async () => {
    const { openMiniPlayer, setMiniPlayerMainWindow, setMiniPlayerState, handleMiniPlayerCommand } =
      await loadModule();
    const mainWindow = makeMainWindow();
    setMiniPlayerMainWindow(mainWindow as any);
    openMiniPlayer();
    const mini = state.windows[0];

    const nextState = makeState();
    setMiniPlayerState(nextState);
    expect(mini.webContents.send).toHaveBeenCalledWith('mini-player:state', nextState);

    handleMiniPlayerCommand({ type: 'play-pause' });
    handleMiniPlayerCommand({ type: 'next' });
    handleMiniPlayerCommand({ type: 'previous' });
    expect(state.sendMediaCommand).toHaveBeenNthCalledWith(1, mainWindow, 'play-pause');
    expect(state.sendMediaCommand).toHaveBeenNthCalledWith(2, mainWindow, 'next');
    expect(state.sendMediaCommand).toHaveBeenNthCalledWith(3, mainWindow, 'previous');

    handleMiniPlayerCommand({ type: 'seek', time: 42 });
    expect(mainWindow.webContents.send).toHaveBeenCalledWith('mini-player:seek', 42);

    handleMiniPlayerCommand({ type: 'set-rate', rate: 1.5 });
    expect(mainWindow.webContents.send).toHaveBeenCalledWith('mini-player:set-rate', 1.5);

    handleMiniPlayerCommand({ type: 'set-volume', volume: 0.35 });
    expect(mainWindow.webContents.send).toHaveBeenCalledWith('mini-player:set-volume', 0.35);

    handleMiniPlayerCommand({ type: 'set-volume', volume: 4 });
    expect(mainWindow.webContents.send).toHaveBeenLastCalledWith('mini-player:set-volume', 1);

    handleMiniPlayerCommand({ type: 'show-main' });
    expect(mainWindow.show).toHaveBeenCalled();
    expect(mainWindow.focus).toHaveBeenCalled();

    handleMiniPlayerCommand({ type: 'open-book' });
    expect(mainWindow.webContents.send).toHaveBeenCalledWith('mini-player:navigate', 'book');

    handleMiniPlayerCommand({ type: 'open-author' });
    expect(mainWindow.webContents.send).toHaveBeenCalledWith('mini-player:navigate', 'author');

    handleMiniPlayerCommand({ type: 'close' });
    expect(mini.close).toHaveBeenCalled();
  });

  it('validates state sent from the main window', async () => {
    const { isValidMiniPlayerState } = await loadModule();

    expect(isValidMiniPlayerState(makeState())).toBe(true);
    expect(isValidMiniPlayerState(makeState({ language: 'de' as 'en' }))).toBe(false);
    expect(isValidMiniPlayerState(makeState({ currentTime: -1 }))).toBe(false);
    expect(isValidMiniPlayerState({ ...makeState(), playbackRate: 1.33 })).toBe(false);
    expect(isValidMiniPlayerState({ ...makeState(), volume: 1.1 })).toBe(false);
    expect(isValidMiniPlayerState({ ...makeState(), volume: Number.NaN })).toBe(false);
    expect(isValidMiniPlayerState(makeState({ lyric: null }))).toBe(true);
    expect(isValidMiniPlayerState(makeState({
      lyric: { text: 'Line', words: ['Line'], activeWordIndex: 1 },
    }))).toBe(false);
    expect(isValidMiniPlayerState(makeState({
      lyric: { text: 'Line', words: ['Line'], activeWordIndex: -1 },
    }))).toBe(false);
    expect(isValidMiniPlayerState(makeState({
      lyric: { text: 'Line', words: [], activeWordIndex: 0 },
    }))).toBe(false);
    expect(isValidMiniPlayerState(makeState({
      lyric: { text: 'Line', words: ['Line', 'two'], activeWordIndex: 0 },
    }))).toBe(true);
    expect(isValidMiniPlayerState({ ...makeState(), progressMode: 'page' })).toBe(false);
    expect(isValidMiniPlayerState({ ...makeState(), design: 'unknown' })).toBe(false);
    expect(isValidMiniPlayerState(null)).toBe(false);
  });
});
