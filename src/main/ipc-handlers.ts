import { ipcMain } from 'electron';
import { getSettings, setSettings, clearSettings } from './store';

export function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', () => getSettings());
  ipcMain.handle('settings:set', (_event, partial) => setSettings(partial));
  ipcMain.handle('settings:clear', () => clearSettings());
}
