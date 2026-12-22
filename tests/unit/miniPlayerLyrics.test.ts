import { describe, expect, it } from 'vitest';
import {
  getCurrentLyricFragment,
  getCurrentLyricLine,
  type LyricsContent,
} from '../../src/renderer/services/lyricsLoader';

const lineLyrics: LyricsContent = {
  title: 'Test',
  language: 'en',
  lines: [
    { start: 0, end: 5, text: 'First line' },
    { start: 10, end: 15, text: 'Second line' },
  ],
};

const syncedLyrics: LyricsContent = {
  version: '1.0',
  libraryItemId: 'book-1',
  language: 'ru',
  generatedAt: '',
  chapters: [
    {
      chapterId: 1,
      chapterTitle: 'Глава 1',
      start: 0,
      end: 20,
      words: [
        { w: 'Он', s: 0.5, e: 0.8 },
        { w: 'вошёл', s: 0.8, e: 1.0 },
        { w: '.', s: 1.0, e: 1.1 },
        { w: 'Тишина', s: 2.0, e: 2.4 },
        { w: 'была', s: 2.4, e: 2.7 },
        { w: 'абсолютной', s: 2.7, e: 3.0 },
        { w: '!', s: 3.0, e: 3.1 },
      ],
    },
  ],
};

describe('getCurrentLyricLine', () => {
  it('returns the active line for line-based lyrics', () => {
    expect(getCurrentLyricLine(lineLyrics, -1)).toBe('');
    expect(getCurrentLyricLine(lineLyrics, 0.5)).toBe('First line');
    expect(getCurrentLyricLine(lineLyrics, 10.5)).toBe('Second line');
    expect(getCurrentLyricLine(null, 5)).toBe('');
    expect(getCurrentLyricLine(lineLyrics, Number.NaN)).toBe('');
  });

  it('returns the current sentence for synced word lyrics', () => {
    expect(getCurrentLyricLine(syncedLyrics, 0.1)).toBe('');
    expect(getCurrentLyricLine(syncedLyrics, 0.9)).toBe('Он вошёл.');
    expect(getCurrentLyricLine(syncedLyrics, 2.5)).toBe('Тишина была абсолютной!');
  });

  it('stops the ticker outside the timed chapters', () => {
    expect(getCurrentLyricLine(syncedLyrics, 25)).toBe('');
  });

  it('keeps punctuation attached to the previous word', () => {
    const content: LyricsContent = {
      version: '1.0',
      libraryItemId: 'book-1',
      language: 'en',
      generatedAt: '',
      chapters: [
        {
          chapterId: 1,
          chapterTitle: 'Chapter 1',
          start: 0,
          end: 10,
          words: [
            { w: 'Hello', s: 0, e: 0.5 },
            { w: 'world', s: 0.5, e: 1 },
            { w: ',', s: 1, e: 1.1 },
            { w: 'again', s: 1.1, e: 1.5 },
            { w: '.', s: 1.5, e: 1.6 },
          ],
        },
      ],
    };

    expect(getCurrentLyricLine(content, 1.2)).toBe('Hello world, again.');
  });
});

describe('getCurrentLyricFragment', () => {
  it('returns line-based lyrics without a word index', () => {
    expect(getCurrentLyricFragment(lineLyrics, 0.5)).toEqual({
      text: 'First line',
      words: [],
      activeWordIndex: -1,
    });
    expect(getCurrentLyricFragment(lineLyrics, -1)).toBeNull();
  });

  it('returns the words and the active word index for synced lyrics', () => {
    expect(getCurrentLyricFragment(syncedLyrics, 0.9)).toEqual({
      text: 'Он вошёл.',
      words: ['Он', 'вошёл', '.'],
      activeWordIndex: 1,
    });
    expect(getCurrentLyricFragment(syncedLyrics, 2.5)).toEqual({
      text: 'Тишина была абсолютной!',
      words: ['Тишина', 'была', 'абсолютной', '!'],
      activeWordIndex: 1,
    });
    expect(getCurrentLyricFragment(syncedLyrics, 0.1)).toBeNull();
  });
});
