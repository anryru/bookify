export interface ServerConfig {
  url: string;
  token: string;
  userId: string;
  username: string;
}

export interface User {
  id: string;
  username: string;
  type: 'user' | 'admin';
  token: string;
  bookmarks: AudioBookmark[];
  mediaProgress: MediaProgress[];
}

export interface Library {
  id: string;
  name: string;
  mediaType: 'book' | 'podcast';
  displayOrder: number;
}

export interface EbookFile {
  ino: string;
  filename: string;
  path: string;
  relPath: string;
  extension: string;
  format: string; // 'epub' | 'pdf' | 'mobi' | 'azw3' | 'txt' | 'cbz' | string
  // Present in newer Audiobookshelf responses; older Bookify fixtures use
  // filename/path/extension/format at the top level.
  ebookFormat?: string;
  metadata?: {
    filename?: string;
    ext?: string;
    path?: string;
    relPath?: string;
    size?: number;
  };
  addedAt: number;
  updatedAt: number;
  size: number;
}

export interface LibraryItem {
  id: string;
  name: string;
  author?: string;
  narrators?: string[];
  coverPath?: string;
  addedAt?: number;
  updatedAt?: number;
  media: {
    duration: number;
    size: number;
    tracks: AudioTrack[];
    chapters: Chapter[];
    displayAuthor?: string;
    displayTitle?: string;
    ebookFile?: EbookFile;
    metadata?: {
      title?: string;
      authorName?: string;
      authorNameLF?: string;
      seriesName?: string;
      narratorName?: string;
      genres?: string[];
      description?: string;
      authors?: { id: string; name: string }[];
      narrators?: string[];
      series?: { id: string; name: string; sequence?: string }[];
    };
  };
  series?: { id: string; name: string; sequence?: string }[];
  tags?: string[];
  progress?: MediaProgress;
}

export interface Chapter {
  id: number;
  start: number;
  end: number;
  title: string;
}

export interface AudioTrack {
  index: number;
  startOffset: number;
  duration: number;
  contentUrl: string;
  mimeType: string;
  codec: string;
  metadata?: { filename: string };
}

export interface Series {
  id: string;
  name: string;
  description?: string | null;
  libraryId: string;
  addedAt?: number;
  updatedAt?: number;
  books: LibraryItem[];
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  books: LibraryItem[];
}

export interface LibrarySearchResults {
  book?: { libraryItem: LibraryItem }[];
  authors?: Author[];
  series?: { series: Series; books: LibraryItem[] }[];
  narrators?: { name: string; numBooks: number }[];
}

export interface MediaProgress {
  id: string;
  libraryItemId: string;
  episodeId?: string | null;
  currentTime: number;
  duration: number;
  progress: number;
  isFinished: boolean;
  hideFromContinueListening: boolean;
  lastUpdate: number;
  startedAt: number;
  ebookLocation?: string | null;
  ebookProgress?: number;
  finishedAt?: number | null;
}

export interface AudioBookmark {
  libraryItemId: string;
  title: string;
  time: number;
  createdAt: number;
}

export interface PlaybackSession {
  id: string;
  libraryItemId: string;
  stream: string;
  streamUrl?: string;
  startTime: number;
  currentTime: number;
  duration: number;
  audioTracks: AudioTrack[];
}

export interface LoginResponse {
  user: {
    id: string;
    username: string;
    type: string;
    token: string;
    mediaProgress: MediaProgress[];
    bookmarks: AudioBookmark[];
  };
  userDefaultLibraryId: string;
}

export interface PlayResponse {
  id: string;
  userId: string;
  libraryId: string;
  libraryItemId: string;
  bookId: string;
  episodeId: string | null;
  mediaType: 'book' | 'podcast';
  mediaMetadata: Record<string, unknown>;
  chapters: Chapter[];
  displayTitle: string;
  displayAuthor: string;
  coverPath: string;
  duration: number;
  playMethod: number;
  mediaPlayer: string;
  deviceInfo: Record<string, unknown>;
  serverVersion: string;
  startTime: number;
  currentTime: number;
  timeListening: number;
  startedAt: number;
  updatedAt: number;
  stream: string;
  streamUrl?: string;
  audioTracks: AudioTrack[];
}

export interface Author {
  id: string;
  name: string;
  numBooks?: number;
  libraryId?: string;
}

export interface AuthorDetails extends Author {
  libraryItems?: LibraryItem[];
}

export interface Narrator {
  id: string;
  name: string;
  numBooks?: number;
  libraryId?: string;
}
