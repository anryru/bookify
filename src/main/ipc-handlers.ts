import { ipcMain, BrowserWindow, dialog } from 'electron';
import { getSettings, setSettings, clearSettings } from './store';
import * as https from 'https';
import * as http from 'http';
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

  ipcMain.handle('download:request', async (event, itemId: string, serverUrl: string, token: string) => {
    const win = BrowserWindow.getFocusedWindow();
    if (!win) return { success: false, error: 'No window' };

    console.log('Download request:', { itemId, serverUrl });

    // Get download info from ABS
    const downloadUrl = `${serverUrl.replace(/\/+$/, '')}/api/items/${itemId}/download`;
    console.log('Download URL:', downloadUrl);
    const fileInfo = await new Promise<{ name: string; url: string }[]>((resolve, reject) => {
      const mod = downloadUrl.startsWith('https') ? https : http;
      const req = mod.get(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
      }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => { chunks.push(chunk); });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
            resolve(parsed.files || []);
          } catch {
            reject(new Error('Invalid response'));
          }
        });
      });
      req.on('error', reject);
      req.setTimeout(15000, () => { req.destroy(); reject(new Error('Timeout')); });
    });

    console.log('FileInfo:', fileInfo);
    if (!fileInfo.length) return { success: false, error: 'No files' };

    // Ask user where to save
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      defaultPath: fileInfo[0].name,
      filters: [{ name: 'All Files', extensions: ['*'] }],
    });
    if (canceled || !filePath) return { success: false, error: 'Cancelled' };

    // Download the file
    await new Promise<void>((resolve, reject) => {
      const fileUrl = fileInfo[0].url.startsWith('http')
        ? fileInfo[0].url
        : `${serverUrl.replace(/\/+$/, '')}${fileInfo[0].url}`;
      const mod = fileUrl.startsWith('https') ? https : http;
      const req = mod.get(fileUrl, {
        headers: { Authorization: `Bearer ${token}` },
      }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          // Follow redirect
          const redirectUrl = res.headers.location;
          const mod2 = redirectUrl.startsWith('https') ? https : http;
          const req2 = mod2.get(redirectUrl, (res2) => {
            const fileStream = fs.createWriteStream(filePath);
            res2.pipe(fileStream);
            fileStream.on('finish', () => { fileStream.close(); resolve(); });
            fileStream.on('error', reject);
          });
          req2.on('error', reject);
          return;
        }
        const fileStream = fs.createWriteStream(filePath);
        res.pipe(fileStream);
        fileStream.on('finish', () => { fileStream.close(); resolve(); });
        fileStream.on('error', reject);
      });
      req.on('error', reject);
      req.setTimeout(60000, () => { req.destroy(); reject(new Error('Download timeout')); });
    });

    return { success: true, filePath };
  });

  ipcMain.handle('lyrics:read', async (_event, filePath: string) => {
    try {
      const data = await fs.readFile(filePath, 'utf-8');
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
      await fs.writeFile(filePath, content, 'utf-8');
      console.log('[lyrics:write] saved to', filePath);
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
