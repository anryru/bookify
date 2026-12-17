export interface BookLyricsWord {
  w: string;
  s: number;
  e: number;
}

export interface BookLyricsChapter {
  chapterId: number;
  chapterTitle: string;
  start: number;
  end: number;
  words: BookLyricsWord[];
}

export interface BookLyricsData {
  version: string;
  libraryItemId: string;
  language: string;
  generatedAt: string;
  chapters: BookLyricsChapter[];
}
