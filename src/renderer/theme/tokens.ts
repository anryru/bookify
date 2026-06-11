export interface ThemeColors {
  bg: string;
  bgSurface: string;
  bgCard: string;
  bgHover: string;
  bgInput: string;
  bgOverlay: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentText: string;
  accentHover: string;
  border: string;
  borderLight: string;
  danger: string;
  dangerHover: string;
  success: string;
  warning: string;
  scrollbar: string;
  scrollbarHover: string;
}

export interface ThemeFonts {
  family: string;
  familyMono: string;
  sizeXs: number;
  sizeSm: number;
  sizeMd: number;
  sizeLg: number;
  sizeXl: number;
  size2xl: number;
  size3xl: number;
}

export interface ThemeSpacing {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
}

export interface ThemeBorderRadius {
  sm: number;
  md: number;
  lg: number;
  xl: number;
  full: number;
}

export interface ThemeColorsComplete extends ThemeColors {
  accentSolid: string;
}

export interface ThemeTokens {
  colors: ThemeColorsComplete;
  fonts: ThemeFonts;
  spacing: ThemeSpacing;
  radius: ThemeBorderRadius;
}
