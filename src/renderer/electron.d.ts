import type { AppSettings } from '../shared/settings';
import type {
  LyricsSyncerJobStartResponse,
  LyricsSyncerStartOptions,
  LyricsSyncerTestResult,
  LyricsSyncerUpdate,
} from '../shared/lyricsSyncer';
import type { UpdateState } from '../shared/updater';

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
