import type { AppSettings, EpubFont, EpubTheme } from '../../../../shared/settings';

export interface EpubReaderThemeColors {
  background: string;
  text: string;
  toolbar: string;
  border: string;
  muted: string;
}

export interface EpubReaderDisplaySettings extends EpubReaderThemeColors {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
}

export const EPUB_FONT_FAMILIES: Record<EpubFont, string> = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "'Cascadia Mono', Consolas, monospace",
};

export const EPUB_THEME_COLORS: Record<EpubTheme, EpubReaderThemeColors> = {
  light: {
    background: '#ffffff',
    text: '#222222',
    toolbar: '#f2f2f2',
    border: '#dddddd',
    muted: '#666666',
  },
  sepia: {
    background: '#f5f0e8',
    text: '#333333',
    toolbar: '#e8e0d0',
    border: '#cccccc',
    muted: '#666666',
  },
  dark: {
    background: '#181818',
    text: '#dddddd',
    toolbar: '#242424',
    border: '#3a3a3a',
    muted: '#999999',
  },
};

export function getEpubReaderDisplaySettings(
  settings: Pick<AppSettings, 'epubFont' | 'epubFontSize' | 'epubLineHeight' | 'epubTheme'>
): EpubReaderDisplaySettings {
  const font = EPUB_FONT_FAMILIES[settings.epubFont] ?? EPUB_FONT_FAMILIES.serif;
  const colors = EPUB_THEME_COLORS[settings.epubTheme] ?? EPUB_THEME_COLORS.sepia;
  const fontSize = Number.isFinite(settings.epubFontSize)
    ? Math.min(32, Math.max(12, settings.epubFontSize))
    : 18;
  const lineHeight = Number.isFinite(settings.epubLineHeight)
    ? Math.min(2.4, Math.max(1.2, settings.epubLineHeight))
    : 1.8;

  return {
    ...colors,
    fontFamily: font,
    fontSize,
    lineHeight,
  };
}
