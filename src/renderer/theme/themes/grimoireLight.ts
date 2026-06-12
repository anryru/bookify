import type { ThemeTokens } from '../tokens';

export const grimoireLight: ThemeTokens = {
  colors: {
    // Aged parchment background
    bg: '#f0e6d0',
    bgSurface: '#f5ede0',
    bgCard: '#faf5eb',
    bgHover: '#e8dcc8',
    bgInput: '#e8dcc8',
    bgOverlay: '#faf5eb',
    // Dark ink text
    textPrimary: '#2c1810',
    textSecondary: '#4a3520',
    textMuted: '#6a5540',
    textFaint: '#8a7560',
    // Gold accents — slightly deeper for contrast on light
    accent: '#a07828',
    accentText: '#faf5eb',
    accentHover: '#b89030',
    // Warm brown borders
    border: '#c8b898',
    borderLight: '#d8c8a8',
    // Muted red ink for danger
    danger: '#8b2020',
    dangerHover: '#a03030',
    success: '#3a7030',
    warning: '#a07828',
    scrollbar: '#c8b898',
    scrollbarHover: '#b0a080',
    accentSolid: '#a07828',
  },
  fonts: {
    family: "'Crimson Text', 'Georgia', 'Palatino Linotype', serif",
    familyMono: "'Courier New', Courier, monospace",
    sizeXs: 11,
    sizeSm: 13,
    sizeMd: 15,
    sizeLg: 17,
    sizeXl: 22,
    size2xl: 26,
    size3xl: 32,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 2,
    md: 4,
    lg: 8,
    xl: 12,
    full: 9999,
  },
};
