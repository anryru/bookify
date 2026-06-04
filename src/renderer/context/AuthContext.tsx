import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { ABSClient } from '../services/absClient';
import type { User, ServerConfig } from '../types/abs';

const STORAGE_KEY = 'bookplayer_auth';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  serverConfig: ServerConfig | null;
  error: string | null;
  client: ABSClient | null;
}

interface AuthContextValue extends AuthState {
  login: (serverUrl: string, username: string, password: string) => Promise<void>;
  loginWithApiKey: (serverUrl: string, apiKey: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [serverConfig, setServerConfig] = useState<ServerConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [client, setClient] = useState<ABSClient | null>(null);

  const saveConfig = useCallback((config: ServerConfig) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }, []);

  const clearConfig = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const login = useCallback(
    async (serverUrl: string, username: string, password: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const c = new ABSClient(serverUrl, '');
        const response = await c.login(username, password);
        const token = response.user.token;

        const config: ServerConfig = {
          url: serverUrl,
          token,
          userId: response.user.id,
          username: response.user.username,
        };

        const authedClient = new ABSClient(serverUrl, token);
        const authResult = await authedClient.authorize();

        saveConfig(config);
        setServerConfig(config);
        setClient(authedClient);
        setUser(authResult.user);
        setIsAuthenticated(true);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Authentication failed';
        setError(message);
        setIsAuthenticated(false);
        setUser(null);
        setServerConfig(null);
        setClient(null);
      } finally {
        setIsLoading(false);
      }
    },
    [saveConfig]
  );

  const loginWithApiKey = useCallback(
    async (serverUrl: string, apiKey: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const c = new ABSClient(serverUrl, apiKey);
        const authResult = await c.authorize();

        const config: ServerConfig = {
          url: serverUrl,
          token: apiKey,
          userId: authResult.user.id,
          username: authResult.user.username,
        };

        saveConfig(config);
        setServerConfig(config);
        setClient(c);
        setUser(authResult.user);
        setIsAuthenticated(true);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Authentication failed';
        setError(message);
        setIsAuthenticated(false);
        setUser(null);
        setServerConfig(null);
        setClient(null);
      } finally {
        setIsLoading(false);
      }
    },
    [saveConfig]
  );

  const logout = useCallback(() => {
    clearConfig();
    setIsAuthenticated(false);
    setIsLoading(false);
    setUser(null);
    setServerConfig(null);
    setClient(null);
    setError(null);
  }, [clearConfig]);

  // On mount, try to restore session from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      setIsLoading(false);
      return;
    }

    try {
      const config: ServerConfig = JSON.parse(stored);
      const c = new ABSClient(config.url, config.token);

      c.authorize()
        .then((result) => {
          setServerConfig(config);
          setClient(c);
          setUser(result.user);
          setIsAuthenticated(true);
          setIsLoading(false);
        })
        .catch(() => {
          clearConfig();
          setIsLoading(false);
        });
    } catch {
      clearConfig();
      setIsLoading(false);
    }
  }, [clearConfig]);

  const value: AuthContextValue = {
    isAuthenticated,
    isLoading,
    user,
    serverConfig,
    error,
    client,
    login,
    loginWithApiKey,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
