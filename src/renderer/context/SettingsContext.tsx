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
import { DEFAULT_SETTINGS, type AppSettings } from '../../shared/settings';
import { flushActiveSession } from '../services/sessionFlush';

interface SettingsContextValue {
  settings: AppSettings;
  isLoading: boolean;
  updateSettings: (partial: Partial<AppSettings>) => void;
  disconnect: () => Promise<void>;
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
        const next = { ...DEFAULT_SETTINGS, ...(stored as Partial<AppSettings>) };
        setSettings(next);
        if (next.language) {
          i18n.changeLanguage(next.language).catch(() => {});
        }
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

  const disconnect = useCallback(async () => {
    const ok = window.confirm(t('settings.disconnectConfirm'));
    if (!ok) return;
    try {
      await flushActiveSession();
    } catch {
      // Disconnect even if the final progress flush fails.
    }
    try {
      await window.api.settings.clear();
    } catch {
      // Local cleanup must still happen.
    }
    localStorage.removeItem('bookify_auth');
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
