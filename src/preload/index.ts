import { contextBridge, ipcRenderer } from 'electron';
import type { LyricsSyncerUpdate } from '../shared/lyricsSyncer';
import type { UpdateState } from '../shared/updater';
import type {
  MiniPlayerCommand,
  MiniPlayerNavigationTarget,
  MiniPlayerState,
} from '../shared/miniPlayer';
import type { PlaybackRate } from '../shared/playback';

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
  lyricsSyncer: {
    start: (libraryItemId: string, options?: { force?: boolean; language?: string }) =>
      ipcRenderer.invoke('lyrics-syncer:start', libraryItemId, options),
    cancel: (libraryItemId: string) => ipcRenderer.invoke('lyrics-syncer:cancel', libraryItemId),
    getStatus: (libraryItemId: string) => ipcRenderer.invoke('lyrics-syncer:status', libraryItemId),
    testConnection: () => ipcRenderer.invoke('lyrics-syncer:test'),
    setApiKey: (apiKey: string) => ipcRenderer.invoke('lyrics-syncer:set-api-key', apiKey),
    onUpdate: (callback: (update: LyricsSyncerUpdate) => void) => {
      const listener = (_event: unknown, update: LyricsSyncerUpdate) => {
        callback(update);
      };
      ipcRenderer.on('lyrics-syncer:update', listener);
      return () => {
        ipcRenderer.removeListener('lyrics-syncer:update', listener);
      };
    },
  },
  miniPlayer: {
    open: () => ipcRenderer.invoke('mini-player:open'),
    getState: () => ipcRenderer.invoke('mini-player:get-state'),
    updateState: (state: MiniPlayerState | null) =>
      ipcRenderer.send('mini-player:update-state', state),
    command: (command: MiniPlayerCommand) =>
      ipcRenderer.send('mini-player:command', command),
    onState: (callback: (state: MiniPlayerState | null) => void) => {
      const listener = (_event: unknown, state: MiniPlayerState | null) => {
        callback(state);
      };
      ipcRenderer.on('mini-player:state', listener);
      return () => {
        ipcRenderer.removeListener('mini-player:state', listener);
      };
    },
    onSeek: (callback: (time: number) => void) => {
      const listener = (_event: unknown, time: number) => {
        callback(time);
      };
      ipcRenderer.on('mini-player:seek', listener);
      return () => {
        ipcRenderer.removeListener('mini-player:seek', listener);
      };
    },
    onSetPlaybackRate: (callback: (rate: PlaybackRate) => void) => {
      const listener = (_event: unknown, rate: PlaybackRate) => {
        callback(rate);
      };
      ipcRenderer.on('mini-player:set-rate', listener);
      return () => {
        ipcRenderer.removeListener('mini-player:set-rate', listener);
      };
    },
    onSetVolume: (callback: (volume: number) => void) => {
      const listener = (_event: unknown, volume: number) => {
        callback(volume);
      };
      ipcRenderer.on('mini-player:set-volume', listener);
      return () => {
        ipcRenderer.removeListener('mini-player:set-volume', listener);
      };
    },
    onNavigate: (callback: (target: MiniPlayerNavigationTarget) => void) => {
      const listener = (_event: unknown, target: MiniPlayerNavigationTarget) => {
        callback(target);
      };
      ipcRenderer.on('mini-player:navigate', listener);
      return () => {
        ipcRenderer.removeListener('mini-player:navigate', listener);
      };
    },
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:state'),
    check: () => ipcRenderer.invoke('updater:check'),
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    onState: (callback: (state: UpdateState) => void) => {
      const listener = (_event: unknown, state: UpdateState) => {
        callback(state);
      };
      ipcRenderer.on('updater:state', listener);
      return () => {
        ipcRenderer.removeListener('updater:state', listener);
      };
    },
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
