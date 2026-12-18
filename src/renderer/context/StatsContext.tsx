import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import type { ListeningStats } from '../services/absClient';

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
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!client) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await client.getListeningStats(controller.signal);
      if (requestId !== requestIdRef.current || controller.signal.aborted) return;
      setStats(data);
    } catch (err) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      setStats(null);
      setError(err instanceof Error ? err.message : 'Failed to load statistics');
    } finally {
      if (requestId === requestIdRef.current) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }, [client]);

  useEffect(() => {
    if (isAuthenticated) {
      refresh();
    } else {
      abortRef.current?.abort();
      abortRef.current = null;
      requestIdRef.current += 1;
      setStats(null);
      setError(null);
      setLoading(false);
    }

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      requestIdRef.current += 1;
    };
  }, [isAuthenticated, refresh]);

  return (
    <StatsContext.Provider value={{ stats, loading, error, refresh }}>
      {children}
    </StatsContext.Provider>
  );
}
