export interface AppSettings {
  volume: number;
  defaultPlaybackRate: number;
  progressMode: 'book' | 'chapter';
  smartRewind: boolean;
  theme: 'dark' | 'light' | 'system';
  design: 'obsidian' | 'grimoire';
  language: 'en' | 'ru';
  gridDensity: 'compact' | 'comfortable';
  bookLyricsPath: string;
  lyricsSyncerUrl: string;
  lyricsSyncerAutoGenerate: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  volume: 0.8,
  defaultPlaybackRate: 1.0,
  progressMode: 'book',
  smartRewind: true,
  theme: 'dark',
  design: 'obsidian',
  language: 'en',
  gridDensity: 'comfortable',
  bookLyricsPath: '',
  lyricsSyncerUrl: '',
  lyricsSyncerAutoGenerate: false,
};

const SETTINGS_KEYS = new Set<keyof AppSettings>(Object.keys(DEFAULT_SETTINGS) as Array<keyof AppSettings>);

export function isValidSettingsPatch(value: unknown): value is Partial<AppSettings> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;

  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!SETTINGS_KEYS.has(key as keyof AppSettings)) return false;

    switch (key) {
      case 'volume':
        if (typeof entry !== 'number' || !Number.isFinite(entry) || entry < 0 || entry > 1) return false;
        break;
      case 'defaultPlaybackRate':
        if (typeof entry !== 'number' || !Number.isFinite(entry) || entry < 0.25 || entry > 4) return false;
        break;
      case 'progressMode':
        if (entry !== 'book' && entry !== 'chapter') return false;
        break;
      case 'smartRewind':
        if (typeof entry !== 'boolean') return false;
        break;
      case 'theme':
        if (entry !== 'dark' && entry !== 'light' && entry !== 'system') return false;
        break;
      case 'design':
        if (entry !== 'obsidian' && entry !== 'grimoire') return false;
        break;
      case 'language':
        if (entry !== 'en' && entry !== 'ru') return false;
        break;
      case 'gridDensity':
        if (entry !== 'compact' && entry !== 'comfortable') return false;
        break;
      case 'bookLyricsPath':
      case 'lyricsSyncerUrl':
        if (typeof entry !== 'string') return false;
        break;
      case 'lyricsSyncerAutoGenerate':
        if (typeof entry !== 'boolean') return false;
        break;
    }
  }

  return true;
}
