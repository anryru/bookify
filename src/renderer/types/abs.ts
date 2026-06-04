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

export interface LibraryItem {
  id: string;
  name: string;
  author?: string;
  narrators?: string[];
  coverPath?: string;
  media: {
    duration: number;
    size: number;
    tracks: AudioTrack[];
    chapters: Chapter[];
    displayAuthor?: string;
    displayTitle?: string;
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
  items: LibraryItem[];
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  books: LibraryItem[];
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
  libraryItem: LibraryItem;
  streamUrl: string;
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
  libraryItem: LibraryItem;
  streamUrl: string;
  startTime: number;
  currentTime: number;
  duration: number;
  audioTracks: AudioTrack[];
}

export interface Author {
  id: string;
  name: string;
}

export interface Narrator {
  id: string;
  name: string;
}
