import { ipcMain, BrowserWindow, dialog } from 'electron';
import {
  getSettings,
  setSettings,
  clearSettings,
  getLyricsSyncerApiKey,
  setLyricsSyncerApiKey,
  getPersistedLyricsSyncerJobs,
  setPersistedLyricsSyncerJobs,
} from './store';
import { LyricsSyncerClient } from './lyricsSyncerClient';
import { LyricsSyncerService } from './lyricsSyncerService';
import {
  checkForUpdates,
  downloadUpdate,
  getUpdateState,
  quitAndInstallUpdate,
} from './updater';
import {
  isAllowedLyricsDirectory,
  isSafeLibraryItemId,
  isSafeLyricsFilename,
  resolveAllowedLyricsPath,
} from './lyricsFiles';
import type {
  LyricsSyncerStartOptions,
  LyricsSyncerUpdate,
} from '../shared/lyricsSyncer';
import type { MiniPlayerCommand, MiniPlayerState } from '../shared/miniPlayer';
import { isPlaybackRate } from '../shared/playback';
import {
  getMiniPlayerState,
  handleMiniPlayerCommand,
  isMiniPlayerMainContent,
  isMiniPlayerWindowContent,
  isValidMiniPlayerState,
  openMiniPlayer,
  setMiniPlayerState,
} from './miniPlayer';
import * as fs from 'fs';
import * as path from 'path';

let lyricsSyncerService: LyricsSyncerService | null = null;

function getLyricsSyncerService(): LyricsSyncerService {
  if (!lyricsSyncerService) {
    lyricsSyncerService = new LyricsSyncerService({
      getClient: () => {
        const settings = getSettings();
        const url = settings.lyricsSyncerUrl?.trim();
        const apiKey = getLyricsSyncerApiKey();
        if (!url || !apiKey) return null;
        return new LyricsSyncerClient({
          baseUrl: url,
          apiKey,
        });
      },
      getBookLyricsPath: () => getSettings().bookLyricsPath?.trim() || '',
      saveResult: (dir, filename, data) => {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(
          path.join(dir, filename),
          JSON.stringify(data, null, 2),
          'utf-8'
        );
      },
      getPersistedJobs: getPersistedLyricsSyncerJobs,
      setPersistedJobs: setPersistedLyricsSyncerJobs,
      emitUpdate: (update: LyricsSyncerUpdate) => {
        for (const win of BrowserWindow.getAllWindows()) {
          if (!win.isDestroyed()) {
            win.webContents.send('lyrics-syncer:update', update);
          }
        }
      },
    });
  }
  return lyricsSyncerService;
}

export function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', () => getSettings());
  ipcMain.handle('settings:set', (_event, partial) => setSettings(partial));
  ipcMain.handle('settings:clear', () => clearSettings());

  ipcMain.handle('updater:state', () => getUpdateState());
  ipcMain.handle('updater:check', () => checkForUpdates());
  ipcMain.handle('updater:download', () => downloadUpdate());
  ipcMain.handle('updater:install', () => {
    quitAndInstallUpdate();
  });

  ipcMain.handle('mini-player:open', (event) => {
    if (!isMiniPlayerMainContent(event.sender)) return;
    openMiniPlayer();
  });
  ipcMain.handle('mini-player:get-state', () => getMiniPlayerState());
  ipcMain.on('mini-player:update-state', (event, state: MiniPlayerState | null) => {
    if (!isMiniPlayerMainContent(event.sender)) return;
    if (state === null) {
      setMiniPlayerState(null);
      return;
    }
    if (isValidMiniPlayerState(state)) {
      setMiniPlayerState(state);
    }
  });
  ipcMain.on('mini-player:command', (event, command: MiniPlayerCommand) => {
    if (!isMiniPlayerWindowContent(event.sender)) return;
    if (!command || typeof command !== 'object') return;
    if (command.type === 'seek') {
      if (typeof command.time !== 'number' || !Number.isFinite(command.time)) return;
    } else if (command.type === 'set-rate') {
      if (!isPlaybackRate(command.rate)) return;
    } else if (command.type === 'set-volume') {
      if (typeof command.volume !== 'number' || !Number.isFinite(command.volume)) return;
    } else if (!['play-pause', 'next', 'previous', 'show-main', 'close', 'open-book', 'open-author'].includes(command.type)) {
      return;
    }
    handleMiniPlayerCommand(command);
  });

  ipcMain.handle(
    'lyrics-syncer:start',
    (_event, libraryItemId: string, options?: LyricsSyncerStartOptions) => {
      if (typeof libraryItemId !== 'string' || !isSafeLibraryItemId(libraryItemId)) {
        throw new Error('Invalid libraryItemId');
      }
      return getLyricsSyncerService().startGeneration(libraryItemId, options);
    }
  );

  ipcMain.handle('lyrics-syncer:cancel', async (_event, libraryItemId: string) => {
    await getLyricsSyncerService().cancelGeneration(libraryItemId);
  });

  ipcMain.handle('lyrics-syncer:status', (_event, libraryItemId: string) => {
    return getLyricsSyncerService().getStatus(libraryItemId);
  });

  ipcMain.handle('lyrics-syncer:test', async () => {
    const settings = getSettings();
    const url = settings.lyricsSyncerUrl?.trim();
    if (!url) {
      return { ok: false, error: 'Lyrics syncer URL is not configured' };
    }
    const apiKey = getLyricsSyncerApiKey();
    if (!apiKey) {
      return { ok: false, error: 'Lyrics syncer API key is not configured' };
    }
    const client = new LyricsSyncerClient({
      baseUrl: url,
      apiKey,
    });
    return client.testConnection();
  });

  ipcMain.handle('lyrics-syncer:set-api-key', (_event, apiKey: string) => {
    if (typeof apiKey !== 'string') {
      throw new Error('API key must be a string');
    }
    setLyricsSyncerApiKey(apiKey);
  });

  void getLyricsSyncerService().resume();

  ipcMain.handle('window:minimize', () => {
    BrowserWindow.getFocusedWindow()?.minimize();
  });
  ipcMain.handle('window:maximize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      if (win.isMaximized()) {
        win.unmaximize();
      } else {
        win.maximize();
      }
    }
  });
  ipcMain.handle('window:close', () => {
    BrowserWindow.getFocusedWindow()?.close();
  });
  ipcMain.handle('window:resize', (_event, deltaWidth: number) => {
    const win = BrowserWindow.getFocusedWindow();
    if (win && !win.isMaximized()) {
      const bounds = win.getBounds();
      win.setBounds({ ...bounds, width: bounds.width + deltaWidth });
    }
  });

  ipcMain.handle('lyrics:read', (_event, filePath: string) => {
    try {
      if (typeof filePath !== 'string') {
        return { success: false, error: 'Access denied' };
      }
      const baseDir = getSettings().bookLyricsPath?.trim() || '';
      const resolved = resolveAllowedLyricsPath(baseDir, filePath);
      if (!resolved) {
        return { success: false, error: 'Access denied' };
      }
      const data = fs.readFileSync(resolved, 'utf-8');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('lyrics:write', async (_event, dir: string, filename: string, content: string) => {
    try {
      if (typeof dir !== 'string' || typeof filename !== 'string' || typeof content !== 'string') {
        return { success: false, error: 'Access denied' };
      }
      const baseDir = getSettings().bookLyricsPath?.trim() || '';
      if (!isAllowedLyricsDirectory(baseDir, dir) || !isSafeLyricsFilename(filename)) {
        return { success: false, error: 'Access denied' };
      }
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const filePath = path.join(dir, filename);
      fs.writeFileSync(filePath, content, 'utf-8');
      return { success: true };
    } catch (error) {
      console.error('[lyrics:write] error:', error);
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('lyrics:browse', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });
}
