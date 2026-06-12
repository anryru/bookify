import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import type { DesignId } from '../theme/ThemeContext';

export interface AppSettings {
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
  gridDensity: 'compact' | 'comfortable';
}

const DEFAULT_SETTINGS: AppSettings = {
  serverUrl: '',
  token: '',
  userId: '',
  username: '',
  volume: 0.8,
  playbackRate: 1.0,
  defaultPlaybackRate: 1.0,
  progressMode: 'book',
  theme: 'dark',
  design: 'obsidian',
  language: 'en',
  syncInterval: 10,
  autoPauseOnMinimize: false,
  bookLyricsEnabled: false,
  bookLyricsPath: '',
  gridDensity: 'comfortable',
};

interface SettingsContextValue {
  settings: AppSettings;
  isLoading: boolean;
  updateSettings: (partial: Partial<AppSettings>) => void;
  disconnect: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return ctx;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    window.api.settings
      .get()
      .then((stored) => {
        setSettings({ ...DEFAULT_SETTINGS, ...(stored as Partial<AppSettings>) });
      })
      .catch(() => {
        // keep defaults
      })
      .finally(() => setIsLoading(false));
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        window.api.settings.set(partial).catch(() => {});
        if (partial.language && partial.language !== prev.language) {
          i18n.changeLanguage(partial.language).catch(() => {});
        }
        return next;
      });
    },
    []
  );

  const disconnect = useCallback(() => {
    const ok = window.confirm(t('settings.disconnectConfirm'));
    if (!ok) return;
    window.api.settings.clear().catch(() => {});
    localStorage.removeItem('bookplayer_auth');
    window.location.reload();
  }, [t]);

  const value: SettingsContextValue = {
    settings,
    isLoading,
    updateSettings,
    disconnect,
  };

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}
