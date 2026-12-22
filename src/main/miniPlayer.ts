import { BrowserWindow, screen, type WebContents } from 'electron';
import path from 'node:path';
import type { MiniPlayerCommand, MiniPlayerState } from '../shared/miniPlayer';
import { isPlaybackRate } from '../shared/playback';
import { sendMediaCommand } from './desktop';

const MINI_WIDTH = 408;
const MINI_HEIGHT = 150;

let mainWindow: BrowserWindow | null = null;
let miniWindow: BrowserWindow | null = null;
let currentState: MiniPlayerState | null = null;

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isValidMiniPlayerLyric(value: unknown): boolean {
  if (value === null) return true;
  if (!isObject(value)) return false;

  const words = value.words;
  if (
    typeof value.text !== 'string' ||
    !Array.isArray(words) ||
    !words.every((word) => typeof word === 'string') ||
    typeof value.activeWordIndex !== 'number' ||
    !Number.isInteger(value.activeWordIndex)
  ) {
    return false;
  }

  if (value.activeWordIndex === -1) return words.length === 0;
  return value.activeWordIndex >= 0 && value.activeWordIndex < words.length;
}

export function isValidMiniPlayerState(value: unknown): value is MiniPlayerState {
  if (!isObject(value)) return false;
  const state = value;
  return (
    typeof state.bookId === 'string' &&
    typeof state.title === 'string' &&
    typeof state.author === 'string' &&
    typeof state.chapterTitle === 'string' &&
    typeof state.coverUrl === 'string' &&
    typeof state.isPlaying === 'boolean' &&
    typeof state.currentTime === 'number' &&
    Number.isFinite(state.currentTime) &&
    state.currentTime >= 0 &&
    typeof state.duration === 'number' &&
    Number.isFinite(state.duration) &&
    state.duration >= 0 &&
    typeof state.chapterStart === 'number' &&
    Number.isFinite(state.chapterStart) &&
    state.chapterStart >= 0 &&
    typeof state.chapterEnd === 'number' &&
    Number.isFinite(state.chapterEnd) &&
    state.chapterEnd >= 0 &&
    isPlaybackRate(state.playbackRate) &&
    typeof state.volume === 'number' &&
    Number.isFinite(state.volume) &&
    state.volume >= 0 &&
    state.volume <= 1 &&
    isValidMiniPlayerLyric(state.lyric) &&
    (state.progressMode === 'book' || state.progressMode === 'chapter') &&
    (state.language === 'en' || state.language === 'ru') &&
    (state.design === 'obsidian' || state.design === 'grimoire') &&
    (state.theme === 'dark' || state.theme === 'light' || state.theme === 'system')
  );
}

export function setMiniPlayerMainWindow(win: BrowserWindow | null): void {
  mainWindow = win;
}

export function isMiniPlayerMainContent(contents: WebContents): boolean {
  return !!mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents === contents;
}

export function isMiniPlayerWindowContent(contents: WebContents): boolean {
  return !!miniWindow && !miniWindow.isDestroyed() && miniWindow.webContents === contents;
}

export function getMiniPlayerState(): MiniPlayerState | null {
  return currentState;
}

export function setMiniPlayerState(state: MiniPlayerState | null): void {
  currentState = state;
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.webContents.send('mini-player:state', state);
  }
}

export function openMiniPlayer(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  if (miniWindow && !miniWindow.isDestroyed()) {
    if (miniWindow.isMinimized()) miniWindow.restore();
    miniWindow.show();
    miniWindow.focus();
    return;
  }

  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const x = Math.max(
    display.workArea.x,
    display.workArea.x + display.workArea.width - MINI_WIDTH - 24
  );
  const y = Math.max(
    display.workArea.y,
    display.workArea.y + display.workArea.height - MINI_HEIGHT - 24
  );

  const win = new BrowserWindow({
    width: MINI_WIDTH,
    height: MINI_HEIGHT,
    x,
    y,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#121212',
    title: 'Bookify Mini Player',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: !process.env.ELECTRON_RENDERER_URL,
      backgroundThrottling: false,
    },
  });

  miniWindow = win;
  try {
    win.setAlwaysOnTop(true, 'floating');
  } catch {
    // Some window managers do not support the floating level.
  }

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });
  win.on('closed', () => {
    if (miniWindow === win) miniWindow = null;
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL);
    url.searchParams.set('mini', '1');
    void win.loadURL(url.toString());
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'), {
      query: { mini: '1' },
    });
  }
}

export function closeMiniPlayer(): void {
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.close();
  }
  miniWindow = null;
}

function revealMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

export function handleMiniPlayerCommand(command: MiniPlayerCommand): void {
  if (!command || typeof command !== 'object' || !mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  switch (command.type) {
    case 'play-pause':
    case 'next':
    case 'previous':
      sendMediaCommand(mainWindow, command.type);
      break;
    case 'seek':
      if (Number.isFinite(command.time)) {
        mainWindow.webContents.send('mini-player:seek', command.time);
      }
      break;
    case 'set-rate':
      if (isPlaybackRate(command.rate)) {
        mainWindow.webContents.send('mini-player:set-rate', command.rate);
      }
      break;
    case 'set-volume':
      if (Number.isFinite(command.volume)) {
        const volume = Math.max(0, Math.min(1, command.volume));
        mainWindow.webContents.send('mini-player:set-volume', volume);
      }
      break;
    case 'show-main':
      revealMainWindow();
      break;
    case 'open-book':
    case 'open-author':
      revealMainWindow();
      mainWindow.webContents.send(
        'mini-player:navigate',
        command.type === 'open-book' ? 'book' : 'author'
      );
      break;
    case 'close':
      closeMiniPlayer();
      break;
  }
}
