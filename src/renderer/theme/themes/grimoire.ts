import type { ThemeTokens } from '../tokens';

export const grimoire: ThemeTokens = {
  colors: {
    // Dark leather book cover background
    bg: '#1a0e06',
    bgSurface: '#2a1a0a',
    bgCard: '#342010',
    bgHover: '#4a2e18',
    bgInput: '#2a1a0a',
    bgOverlay: '#221608',
    // Parchment text — warm aged paper tones
    textPrimary: '#e8d5b0',
    textSecondary: '#c4a870',
    textMuted: '#8a7050',
    textFaint: '#5a4430',
    // Muted gold — illuminated manuscript accents
    accent: '#c49830',
    accentText: '#1a0e06',
    accentHover: '#d4a840',
    // Dark wood/leather borders
    border: '#3a2410',
    borderLight: '#4a3020',
    // Dark red ink for danger
    danger: '#8b2020',
    dangerHover: '#a03030',
    success: '#4a8040',
    warning: '#c49830',
    // Scrollbar — dark leather
    scrollbar: '#3a2410',
    scrollbarHover: '#4a3020',
    accentSolid: '#c49830',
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
