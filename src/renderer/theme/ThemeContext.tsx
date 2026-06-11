import { createContext, useContext, useEffect, type ReactNode } from 'react';
import type { ThemeTokens } from './tokens';
import { obsidian } from './themes/obsidian';
import { grimoire } from './themes/grimoire';

export type DesignId = 'obsidian' | 'grimoire';

const themes: Record<DesignId, ThemeTokens> = {
  obsidian,
  grimoire,
};

const ThemeContext = createContext<ThemeTokens>(obsidian);

export function useTheme(): ThemeTokens {
  return useContext(ThemeContext);
}

interface ThemeProviderProps {
  design: DesignId;
  children: ReactNode;
}

export function ThemeProvider({ design, children }: ThemeProviderProps) {
  const theme = themes[design] ?? obsidian;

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
