import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (partial: Record<string, unknown>) => ipcRenderer.invoke('settings:set', partial),
    clear: () => ipcRenderer.invoke('settings:clear'),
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
  onBeforeQuit: (callback: () => void | Promise<void>) => {
    const listener = () => {
      void callback();
    };
    ipcRenderer.on('app:before-quit', listener);
    return () => {
      ipcRenderer.removeListener('app:before-quit', listener);
    };
  },
  confirmQuit: (result: { ok: boolean; error?: string }) => {
    ipcRenderer.send('app:quit-ready', result);
  },
  onMediaKey: (callback: (command: 'play-pause' | 'next' | 'previous') => void) => {
    const listener = (_event: unknown, command: 'play-pause' | 'next' | 'previous') => {
      callback(command);
    };
    ipcRenderer.on('media-key', listener);
    return () => {
      ipcRenderer.removeListener('media-key', listener);
    };
  },
});
