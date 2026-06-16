/* eslint-disable @typescript-eslint/no-empty-interface */
import type * as CSS from 'csstype';

type DesignId = 'obsidian' | 'grimoire';

interface AppSettings {
  serverUrl: string;
  token: string;
  userId: string;
  username: string;
  volume: number;
  playbackRate: number;
  defaultPlaybackRate: number;
  progressMode: 'book' | 'chapter';
  theme: 'dark' | 'light' | 'system';
  design: DesignId;
  language: 'en' | 'ru';
  syncInterval: number;
  autoPauseOnMinimize: boolean;
  bookLyricsEnabled: boolean;
  bookLyricsPath: string;
}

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
      download: {
        requestDownload: (itemId: string, serverUrl: string, token: string) => Promise<{ success: boolean; path?: string; error?: string }>;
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
    };
  }
}

export {};
