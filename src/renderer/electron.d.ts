import type { AppSettings } from '../shared/settings';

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
