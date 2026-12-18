import { describe, expect, it } from 'vitest';
import { isValidSettingsPatch } from '../../src/shared/settings';

describe('settings patch validation', () => {
  it('accepts valid partial settings', () => {
    expect(isValidSettingsPatch({})).toBe(true);
    expect(isValidSettingsPatch({
      volume: 0.5,
      progressMode: 'chapter',
      smartRewind: true,
      theme: 'system',
      design: 'grimoire',
      language: 'ru',
      gridDensity: 'compact',
      bookLyricsPath: '/lyrics',
      lyricsSyncerUrl: 'http://127.0.0.1:8787',
      lyricsSyncerAutoGenerate: true,
    })).toBe(true);
  });

  it('rejects unknown keys and invalid values', () => {
    expect(isValidSettingsPatch({ apiKey: 'secret' })).toBe(false);
    expect(isValidSettingsPatch({ volume: 2 })).toBe(false);
    expect(isValidSettingsPatch({ volume: 'loud' })).toBe(false);
    expect(isValidSettingsPatch({ progressMode: 'chapterish' })).toBe(false);
    expect(isValidSettingsPatch({ smartRewind: 'yes' })).toBe(false);
    expect(isValidSettingsPatch({ bookLyricsPath: 42 })).toBe(false);
    expect(isValidSettingsPatch({ lyricsSyncerAutoGenerate: 'yes' })).toBe(false);
    expect(isValidSettingsPatch(null)).toBe(false);
    expect(isValidSettingsPatch([])).toBe(false);
  });
});
