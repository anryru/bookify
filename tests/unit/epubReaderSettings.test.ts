import { describe, expect, it } from 'vitest';
import {
  EPUB_THEME_COLORS,
  getEpubReaderDisplaySettings,
} from '../../src/renderer/components/Reader/epub/epubReaderSettings';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';

describe('EPUB reader display settings', () => {
  it('resolves font, size, line height, and theme colors', () => {
    expect(getEpubReaderDisplaySettings({
      ...DEFAULT_SETTINGS,
      epubFont: 'sans',
      epubFontSize: 22,
      epubLineHeight: 1.5,
      epubTheme: 'dark',
    })).toMatchObject({
      fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
      fontSize: 22,
      lineHeight: 1.5,
      ...EPUB_THEME_COLORS.dark,
    });
  });

  it('clamps out-of-range values and falls back to sepia defaults', () => {
    expect(getEpubReaderDisplaySettings({
      ...DEFAULT_SETTINGS,
      epubFontSize: 100,
      epubLineHeight: 0.5,
      epubTheme: 'sepia',
    })).toMatchObject({
      fontSize: 32,
      lineHeight: 1.2,
      ...EPUB_THEME_COLORS.sepia,
    });
  });
});
