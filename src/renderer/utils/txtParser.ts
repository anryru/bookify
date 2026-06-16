import type { LyricsData, LyricsLine } from '../services/lyricsLoader';

/**
 * Parse plain text content into LyricsData.
 * Each non-empty line becomes a lyric line with auto-generated 5-second timing.
 */
export function parseTxt(content: string): LyricsData | null {
  const lines = content.split('\n');
  const parsedLines: LyricsLine[] = [];

  for (const rawLine of lines) {
    const text = rawLine.trim();
    if (!text) continue;
    parsedLines.push({ start: 0, end: 0, text });
  }

  if (parsedLines.length === 0) return null;

  // Assign 5-second intervals
  for (let i = 0; i < parsedLines.length; i++) {
    parsedLines[i].start = i * 5;
    parsedLines[i].end = (i + 1) * 5;
  }

  return {
    title: '',
    language: 'und',
    lines: parsedLines,
  };
}
