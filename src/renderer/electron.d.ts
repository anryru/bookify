/* eslint-disable @typescript-eslint/no-empty-interface */
import type * as CSS from 'csstype';

declare global {
  namespace React {
    interface CSSProperties {
      WebkitAppRegion?: 'drag' | 'no-drag';
    }
  }

  interface Window {
    api: {
      settings: {
        get: () => Promise<Record<string, unknown>>;
        set: (partial: Record<string, unknown>) => Promise<void>;
        clear: () => Promise<void>;
      };
    };
    electron: {
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
    };
  }
}

export {};
