import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (partial: Record<string, unknown>) => ipcRenderer.invoke('settings:set', partial),
    clear: () => ipcRenderer.invoke('settings:clear'),
  },
  download: {
    requestDownload: (itemId: string, serverUrl: string, token: string) =>
      ipcRenderer.invoke('download:request', itemId, serverUrl, token),
  },
  lyrics: {
    read: (filePath: string) => ipcRenderer.invoke('lyrics:read', filePath),
    write: (dir: string, filename: string, content: string) => ipcRenderer.invoke('lyrics:write', dir, filename, content),
    browse: () => ipcRenderer.invoke('lyrics:browse'),
  },
});

contextBridge.exposeInMainWorld('electron', {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  resize: (deltaWidth: number) => ipcRenderer.invoke('window:resize', deltaWidth),
});
