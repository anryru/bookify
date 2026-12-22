import type { AppSettings } from '../shared/settings';
import type {
  LyricsSyncerJobStartResponse,
  LyricsSyncerStartOptions,
  LyricsSyncerTestResult,
  LyricsSyncerUpdate,
} from '../shared/lyricsSyncer';
import type { UpdateState } from '../shared/updater';
import type {
  MiniPlayerCommand,
  MiniPlayerNavigationTarget,
  MiniPlayerState,
} from '../shared/miniPlayer';
import type { PlaybackRate } from '../shared/playback';

declare global {
  namespace React {
    interface CSSProperties {
      WebkitAppRegion?: 'drag' | 'no-drag';
    }
  }

  interface Window {
    api: {
      settings: {
        get: () => Promise<AppSettings>;
        set: (partial: Partial<AppSettings>) => Promise<void>;
        clear: () => Promise<void>;
      };
      lyrics: {
        read: (filePath: string) => Promise<{ success: boolean; data?: string; error?: string }>;
        write: (dir: string, filename: string, content: string) => Promise<{ success: boolean; error?: string }>;
        browse: () => Promise<string | null>;
      };
      lyricsSyncer: {
        start: (
          libraryItemId: string,
          options?: LyricsSyncerStartOptions
        ) => Promise<LyricsSyncerJobStartResponse>;
        cancel: (libraryItemId: string) => Promise<void>;
        getStatus: (libraryItemId: string) => Promise<LyricsSyncerUpdate | null>;
        testConnection: () => Promise<LyricsSyncerTestResult>;
        setApiKey: (apiKey: string) => Promise<void>;
        onUpdate: (callback: (update: LyricsSyncerUpdate) => void) => () => void;
      };
      miniPlayer: {
        open: () => Promise<void>;
        getState: () => Promise<MiniPlayerState | null>;
        updateState: (state: MiniPlayerState | null) => void;
        command: (command: MiniPlayerCommand) => void;
        onState: (callback: (state: MiniPlayerState | null) => void) => () => void;
        onSeek: (callback: (time: number) => void) => () => void;
        onSetPlaybackRate: (callback: (rate: PlaybackRate) => void) => () => void;
        onSetVolume: (callback: (volume: number) => void) => () => void;
        onNavigate: (callback: (target: MiniPlayerNavigationTarget) => void) => () => void;
      };
      updater: {
        getState: () => Promise<UpdateState>;
        check: () => Promise<void>;
        download: () => Promise<void>;
        install: () => Promise<void>;
        onState: (callback: (state: UpdateState) => void) => () => void;
      };
    };
    electron: {
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
      resize: (deltaWidth: number) => Promise<void>;
      onBeforeQuit: (callback: () => void | Promise<void>) => () => void;
      confirmQuit: (result: { ok: boolean; error?: string }) => void;
      onMediaKey: (
        callback: (command: 'play-pause' | 'next' | 'previous') => void
      ) => () => void;
    };
  }
}

export {};
