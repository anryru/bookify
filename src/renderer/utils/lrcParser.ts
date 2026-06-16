import type { LyricsData, LyricsLine } from '../services/lyricsLoader';

/**
 * Parse LRC format content into LyricsData.
 * Supports standard LRC timestamps: [mm:ss.xx] text
 * Also handles [mm:ss.xxx] (milliseconds) and [mm:ss] (no fraction).
 */
export function parseLrc(content: string): LyricsData | null {
  const lines = content.split('\n');
  const parsedLines: LyricsLine[] = [];

  // Match [mm:ss.xx], [mm:ss.xxx], [mm:ss]
  const timeRe = /^(\d{2}):(\d{2})(?:\.(\d{2,3}))?$/;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Find all timestamp tags at the start of the line
    // e.g. [01:23.45][01:25.00] text
    const tagMatch = line.match(/^\[(\d{2}:\d{2}(?:\.\d{2,3})?)\](.*)/);
    if (!tagMatch) continue;

    const timeStr = tagMatch[1];
    const text = tagMatch[2].trim();
    if (!text) continue;

    const parts = timeStr.match(timeRe);
    if (!parts) continue;

    const minutes = parseInt(parts[1], 10);
    const seconds = parseInt(parts[2], 10);
    const fraction = parts[3]
      ? parts[3].length === 3
        ? parseInt(parts[3], 10) / 1000
        : parseInt(parts[3], 10) / 100
      : 0;

    const start = minutes * 60 + seconds + fraction;
    parsedLines.push({ start, end: 0, text });
  }

  if (parsedLines.length === 0) return null;

  // Calculate end times from next line's start
  for (let i = 0; i < parsedLines.length - 1; i++) {
    parsedLines[i].end = parsedLines[i + 1].start;
  }
  // Last line: estimate end as start + 5s
  parsedLines[parsedLines.length - 1].end = parsedLines[parsedLines.length - 1].start + 5;

  return {
    title: '',
    language: 'und',
    lines: parsedLines,
  };
}
