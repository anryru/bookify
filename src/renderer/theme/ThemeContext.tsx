import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ThemeTokens } from './tokens';
import { obsidian } from './themes/obsidian';
import { obsidianLight } from './themes/obsidianLight';
import { grimoire } from './themes/grimoire';
import { grimoireLight } from './themes/grimoireLight';

export type DesignId = 'obsidian' | 'grimoire';
export type ThemeMode = 'dark' | 'light' | 'system';

const darkThemes: Record<DesignId, ThemeTokens> = {
  obsidian,
  grimoire,
};

const lightThemes: Record<DesignId, ThemeTokens> = {
  obsidian: obsidianLight,
  grimoire: grimoireLight,
};

const ThemeContext = createContext<ThemeTokens>(obsidian);

export function useTheme(): ThemeTokens {
  return useContext(ThemeContext);
}

function resolveSystemMode(): 'dark' | 'light' {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

interface ThemeProviderProps {
  design: DesignId;
  themeMode: ThemeMode;
  children: ReactNode;
}

export function ThemeProvider({ design, themeMode, children }: ThemeProviderProps) {
  const [resolvedMode, setResolvedMode] = useState<'dark' | 'light'>(() =>
    themeMode === 'system' ? resolveSystemMode() : themeMode
  );

  useEffect(() => {
    if (themeMode === 'system') {
      setResolvedMode(resolveSystemMode());
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const handler = () => setResolvedMode(mq.matches ? 'light' : 'dark');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    setResolvedMode(themeMode);
  }, [themeMode]);

  const theme = resolvedMode === 'light'
    ? (lightThemes[design] ?? obsidianLight)
    : (darkThemes[design] ?? obsidian);

  useEffect(() => {
    document.documentElement.style.setProperty('--theme-bg', theme.colors.bg);
    document.documentElement.style.setProperty('--theme-bg-surface', theme.colors.bgSurface);
    document.documentElement.style.setProperty('--theme-bg-card', theme.colors.bgCard);
    document.documentElement.style.setProperty('--theme-text', theme.colors.textPrimary);
    document.documentElement.style.setProperty('--theme-text-secondary', theme.colors.textSecondary);
    document.documentElement.style.setProperty('--theme-text-muted', theme.colors.textMuted);
    document.documentElement.style.setProperty('--theme-accent', theme.colors.accent);
    document.documentElement.style.setProperty('--theme-border', theme.colors.border);
    document.documentElement.style.setProperty('--theme-scrollbar', theme.colors.scrollbar);
    document.documentElement.style.setProperty('--theme-scrollbar-hover', theme.colors.scrollbarHover);
  }, [theme]);

  return (
    <ThemeContext.Provider value={theme}>
      {children}
    </ThemeContext.Provider>
  );
}
