import { ipcMain, BrowserWindow, dialog } from 'electron';
import { getSettings, setSettings, clearSettings } from './store';
import * as fs from 'fs';
import * as path from 'path';

export function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', () => getSettings());
  ipcMain.handle('settings:set', (_event, partial) => setSettings(partial));
  ipcMain.handle('settings:clear', () => clearSettings());

  ipcMain.handle('window:minimize', () => {
    BrowserWindow.getFocusedWindow()?.minimize();
  });
  ipcMain.handle('window:maximize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.isMaximized() ? win.unmaximize() : win.maximize();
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
      const data = fs.readFileSync(filePath, 'utf-8');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('lyrics:write', async (_event, dir: string, filename: string, content: string) => {
    try {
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
