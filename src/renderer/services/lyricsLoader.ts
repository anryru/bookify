export interface LyricsLine {
  start: number;
  end: number;
  text: string;
}

export interface LyricsData {
  title: string;
  language: string;
  lines: LyricsLine[];
}

export async function loadLyrics(lyricsPath: string): Promise<LyricsData | null> {
  if (!lyricsPath) return null;

  try {
    const result = await window.api.lyrics.read(lyricsPath);
    if (result.success && result.data) {
      const parsed = JSON.parse(result.data);
      if (parsed.lines && Array.isArray(parsed.lines)) {
        return {
          title: parsed.title || '',
          language: parsed.language || 'en',
          lines: parsed.lines,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveLyrics(dir: string, filename: string, data: LyricsData): Promise<boolean> {
  try {
    const content = JSON.stringify({ title: data.title, language: data.language, lines: data.lines }, null, 2);
    const result = await window.api.lyrics.write(dir, filename, content);
    console.log('[saveLyrics] result:', result);
    return result.success;
  } catch (err) {
    console.error('[saveLyrics] error:', err);
    return false;
  }
}

export function getCurrentLyricIndex(lines: LyricsLine[], currentTime: number): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (currentTime >= lines[i].start) {
      return i;
    }
  }
  return -1;
}
