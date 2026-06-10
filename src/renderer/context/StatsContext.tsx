import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import type { ListeningStats, ListeningSession } from '../services/absClient';

interface StatsContextType {
  stats: ListeningStats | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const StatsContext = createContext<StatsContextType | null>(null);

export function useStats(): StatsContextType {
  const ctx = useContext(StatsContext);
  if (!ctx) {
    throw new Error('useStats must be used within StatsProvider');
  }
  return ctx;
}

export function StatsProvider({ children }: { children: ReactNode }) {
  const { client, isAuthenticated } = useAuth();
  const [stats, setStats] = useState<ListeningStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setError(null);
    try {
      const data = await client.getListeningStats();
      setStats(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load stats';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    if (isAuthenticated) {
      refresh();
    } else {
      setStats(null);
      setError(null);
    }
  }, [isAuthenticated, refresh]);

  return (
    <StatsContext.Provider value={{ stats, loading, error, refresh }}>
      {children}
    </StatsContext.Provider>
  );
}
