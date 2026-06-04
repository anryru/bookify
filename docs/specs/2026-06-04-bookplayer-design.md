# BookPlayer — Design Document

**Date:** 2026-06-04
**Status:** Draft → Pending Review
**Author:** OWL + anryru

---

## 1. Overview

BookPlayer is a desktop audiobook player for Windows, built with Electron + React + TypeScript. It connects to an AudioBookShelf (ABS) server to stream audiobooks. The UI is inspired by Spotify's design language.

### Goals

- Clean, Spotify-like desktop audiobook player
- Connect to any AudioBookShelf server via API key or login
- Full playback controls: play/pause, seek, speed, chapter navigation
- Resume from last position (server-side progress sync)
- Bookmarks via ABS API
- Book Lyrics support (text synced to audio timestamps)
- Multi-language UI (i18n)

### Non-Goals (Phase 1)

- Server-side management (use ABS web UI for that)
- Podcast support (audiobooks only for now)
- Mobile platforms
- Social features

---

## 2. Technology Stack

| Layer | Technology |
|-------|-----------|
| Desktop shell | Electron 34+ |
| UI framework | React 18 |
| Language | TypeScript 5.7+ |
| Bundler | Vite 6 + electron-vite |
| Audio engine | HLS.js (HLS streaming from ABS) |
| State management | React Context (no Redux) |
| Settings storage | electron-store |
| i18n | react-i18next |
| Build & distribute | electron-builder → .exe via GitHub Releases |
| Git workflow | `main` (stable) / `develop` (integration) / `feature/*` |

---

## 3. Project Structure

```
bookplayer/
├── src/
│   ├── main/                       # Electron main process
│   │   ├── index.ts                # Entry point
│   │   └── ipc-handlers.ts         # IPC bridges
│   │
│   ├── renderer/                   # React application
│   │   ├── index.html
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   │
│   │   ├── components/
│   │   │   ├── Layout/
│   │   │   │   ├── AppLayout.tsx       # LeftSidebar + Content + RightSidebar + PlayerBar
│   │   │   │   ├── LeftSidebar.tsx     # Navigation
│   │   │   │   ├── RightSidebar.tsx    # Context-sensitive sidebar
│   │   │   │   └── ContentArea.tsx     # Main content
│   │   │   │
│   │   │   ├── Auth/
│   │   │   │   └── AuthScreen.tsx      # Server URL + login/API key
│   │   │   │
│   │   │   ├── Player/
│   │   │   │   ├── PlayerBar.tsx       # Bottom player bar (always visible)
│   │   │   │   ├── PlaybackControls.tsx # Play/Pause/Prev/Next
│   │   │   │   ├── ProgressSlider.tsx  # Seek slider (book/chapter mode)
│   │   │   │   ├── VolumeControl.tsx   # Volume slider
│   │   │   │   ├── NowPlayingInfo.tsx  # Cover + title + author in bar
│   │   │   │   ├── SpeedControl.tsx    # 0.5x / 1x / 1.2x / 1.5x / 2x
│   │   │   │   ├── ProgressModeToggle.tsx # Book ↔ Chapter slider mode
│   │   │   │   └── LyricsOverlay.tsx   # Book Lyrics display
│   │   │   │
│   │   │   ├── Book/
│   │   │   │   ├── BookList.tsx        # Grid of book cards
│   │   │   │   ├── BookCard.tsx        # Single book card
│   │   │   │   ├── BookDetail.tsx      # Full book page
│   │   │   │   ├── BookHeader.tsx      # Cover + title + metadata
│   │   │   │   ├── BookMeta.tsx        # Narrators, year, genres, tags, etc.
│   │   │   │   ├── BookDescription.tsx # Description with expand
│   │   │   │   ├── BookTabs.tsx        # Chapters | Bookmarks tabs
│   │   │   │   ├── ChapterList.tsx     # Chapter list with progress
│   │   │   │   ├── BookmarkList.tsx    # User bookmarks
│   │   │   │   └── SeriesBooks.tsx    # Other books in series
│   │   │   │
│   │   │   ├── Home/
│   │   │   │   └── HomePage.tsx        # Continue Listening, Recently Added, etc.
│   │   │   │
│   │   │   ├── Search/
│   │   │   │   └── SearchView.tsx      # Search across library
│   │   │   │
│   │   │   └── Common/
│   │   │       ├── CoverImage.tsx      # Cover with fallback
│   │   │       ├── LoadingSpinner.tsx
│   │   │       └── ErrorMessage.tsx
│   │   │
│   │   ├── context/
│   │   │   ├── AuthContext.tsx         # Auth state + server config
│   │   │   ├── PlayerContext.tsx       # Playback state
│   │   │   └── LibraryContext.tsx      # Cached library data
│   │   │
│   │   ├── hooks/
│   │   │   ├── usePlayer.ts            # Player control hook
│   │   │   ├── useABSApi.ts            # ABS API operations
│   │   │   └── useProgress.ts          # Progress sync logic
│   │   │
│   │   ├── services/
│   │   │   ├── absClient.ts            # HTTP client for ABS API
│   │   │   ├── audioEngine.ts          # HLS.js wrapper
│   │   │   ├── progressTracker.ts      # Sync loop + session management
│   │   │   ├── bookmarkService.ts      # Bookmark CRUD via API
│   │   │   └── bookLyricsService.ts    # Load/parse booklyrics.json
│   │   │
│   │   ├── types/
│   │   │   └── abs.ts                  # All TypeScript interfaces
│   │   │
│   │   ├── i18n/
│   │   │   ├── index.ts                # i18next configuration
│   │   │   └── locales/
│   │   │       ├── en.json             # English (source of truth)
│   │   │       └── ru.json             # Russian
│   │   │
│   │   └── utils/
│   │       ├── formatTime.ts           # Seconds → "11 hr 49 min"
│   │       ├── formatSize.ts           # Bytes → "679.21 MB"
│   │       └── formatDuration.ts       # Seconds → "1:23:40"
│   │
│   └── shared/
│       └── types.ts                    # Shared types (main ↔ renderer)
│
├── assets/
│   ├── icon.ico                       # Windows app icon
│   └── icon.png                       # macOS/Linux icon
│
├── docs/
│   └── specs/
│       └── 2026-06-04-bookplayer-design.md  # This file
│
├── electron.vite.config.ts
├── electron-builder.yml
├── package.json
├── tsconfig.json
└── README.md
```

---

## 4. AudioBookShelf API Integration

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/login` | Username + password → JWT token |
| `POST` | `/api/authorize` | Validate existing token |
| `POST` | `/api/api-keys` | Create API key (admin) |

Token passed as `Authorization: Bearer <token>` header.

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/libraries` | List all libraries |
| `GET` | `/api/items/:id` | Get book details (chapters, tracks, duration) |
| `GET` | `/api/items/:id/cover?width=400` | Book cover image |
| `GET` | `/api/me` | Current user + bookmarks + progress |
| `GET` | `/api/me/items-in-progress?limit=25` | Books currently being listened |
| `GET` | `/api/me/progress/:libraryItemId` | Progress for a specific book |
| `PATCH` | `/api/me/progress/:libraryItemId` | Update progress directly |

### Playback Sessions (HLS Streaming)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/items/:id/play` | Open session → returns `streamUrl` (.m3u8) |
| `GET` | `/api/session/:id` | Get session details |
| `POST` | `/api/session/:id/sync` | Update position (every 10 sec during playback) |
| `POST` | `/api/session/:id/close` | Close session → server saves final progress |

### Bookmarks

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/me` | Get all user bookmarks (`user.bookmarks[]`) |
| `POST` | `/api/me/item/:id/bookmark` | Create bookmark (`time` in seconds, `title`) |
| `PATCH` | `/api/me/item/:id/bookmark` | Update bookmark title |
| `DELETE` | `/api/me/item/:id/bookmark/:time` | Delete bookmark by time position |

### Library Organization

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/series` | List all series |
| `GET` | `/api/series/:id` | Series details with books |
| `GET` | `/api/collections` | List all collections |
| `GET` | `/api/collections/:id` | Collection details with books |

### WebSocket (Socket.io)

| Event | Description |
|-------|-------------|
| `user_item_progress_updated` | Emitted when user's media progress changes |
| `stream_progress` | Transcode progress updates |

---

## 5. Data Models

```typescript
// Server & Auth
interface ServerConfig {
  url: string;
  token: string;
  userId: string;
  username: string;
}

interface User {
  id: string;
  username: string;
  type: 'user' | 'admin';
  token: string;
  bookmarks: AudioBookmark[];
  mediaProgress: MediaProgress[];
}

// Library
interface LibraryItem {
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
  series?: Series[];
  tags?: string[];
  progress?: MediaProgress;
}

interface Chapter {
  id: number;
  start: number;
  end: number;
  title: string;
}

interface AudioTrack {
  index: number;
  startOffset: number;
  duration: number;
  contentUrl: string;
  mimeType: string;
  codec: string;
  metadata?: { filename: string };
}

interface Series {
  id: string;
  name: string;
  items: LibraryItem[];
}

interface Collection {
  id: string;
  name: string;
  description?: string;
  books: LibraryItem[];
}

// Progress
interface MediaProgress {
  id: string;
  libraryItemId: string;
  episodeId?: string;
  currentTime: number;
  duration: number;
  progress: number;          // 0.0 - 1.0
  isFinished: boolean;
  hideFromContinueListening: boolean;
  lastUpdate: number;
  startedAt: number;
  finishedAt?: number;
}

// Bookmarks
interface AudioBookmark {
  libraryItemId: string;
  title: string;
  time: number;
  createdAt: number;
}

// Playback Session
interface PlaybackSession {
  id: string;
  libraryItem: LibraryItem;
  streamUrl: string;
  startTime: number;
  currentTime: number;
  duration: number;
  audioTracks: AudioTrack[];
}

// Book Lyrics
interface BookLyrics {
  version: string;
  libraryItemId: string;
  language: string;
  generatedAt: string;
  chapters: LyricsChapter[];
}

interface LyricsChapter {
  chapterId: number;
  chapterTitle: string;
  start: number;
  end: number;
  words: WordTiming[];
}

interface WordTiming {
  w: string;
  s: number;
  e: number;
}
```

---

## 6. State Management

### AuthContext

```typescript
interface AuthState {
  isAuthenticated: boolean;
  serverConfig: ServerConfig | null;
  user: User | null;
  error: string | null;
}
// Actions: login, logout, authorize
```

### PlayerContext

```typescript
interface PlayerState {
  currentBook: LibraryItem | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  currentChapter: Chapter | null;
  playbackRate: number;              // 0.5 | 1 | 1.2 | 1.5 | 2
  volume: number;                    // 0.0 - 1.0
  progressMode: 'book' | 'chapter';
  sessionId: string | null;
  bookLyrics: {
    enabled: boolean;
    lyricsPath: string;
    currentWords: WordTiming[];
    currentWordIndex: number;
  };
}
// Actions: play, pause, seek, seekToChapter, setPlaybackRate,
//          setVolume, setProgressMode, nextChapter, prevChapter,
//          bookmark, toggleBookLyrics
```

### LibraryContext

```typescript
interface LibraryState {
  libraries: Library[];
  books: LibraryItem[];
  series: Series[];
  collections: Collection[];
  inProgress: LibraryItem[];
  recentlyAdded: LibraryItem[];
  bookmarks: Record<string, AudioBookmark[]>;
  loading: boolean;
  error: string | null;
}
// Actions: loadLibraries, loadBooks, loadInProgress,
//          loadBookmarks, refreshLibrary
```

---

## 7. Key User Flows

### Playback Flow

```
User clicks "Play" on a book
  → PlayerContext.playBook(itemId)
    → absClient.playItem(itemId)           // POST /api/items/:id/play
      ← { sessionId, streamUrl, ... }
    → absClient.getProgress(itemId)        // GET /api/me/progress/:id
      ← { currentTime: 5020, duration: 18000 }
    → audioEngine.loadStream(streamUrl)    // HLS.js loads .m3u8
    → audioEngine.seek(currentTime)        // Resume from saved position
    → audioEngine.play()
    → progressTracker.startTracking()      // Sync every 10 sec

User pauses
  → audioEngine.pause()
  → progressTracker.stopTracking()
  → absClient.syncSession(id, time)        // Final sync
  → absClient.closeSession(id)             // Server saves progress

User switches book
  → closeSession(oldId)
  → playItem(newId)
  → resume(position)
```

### Bookmark Flow

```
User clicks 🔖 in PlayerBar
  → bookmarkService.create(itemId, currentTime, chapterTitle)
    → absClient.createBookmark(itemId, time, title)
      ← POST /api/me/item/:id/bookmark
    → UI: toast "Bookmark added"

User views bookmarks on BookDetail page
  → BookTabs → "Your Bookmarks" tab
  → BookmarkList: [{ time: 5020, chapter: "Ch. 5", ... }]
  → Click bookmark → seek to position + play
  → Delete → absClient.deleteBookmark(itemId, time)
```

---

## 8. UI Layout

### AppLayout (3-column + player bar)

```
┌─────────────────────────────────────────────────────────────┐
│  [≡]  BookPlayer                              [🔍] [👤]    │
├──────────┬────────────────────────────┬─────────────────────┤
│          │                            │                     │
│  LEFT    │      MAIN CONTENT          │    RIGHT SIDEBAR    │
│  SIDEBAR │                            │    (contextual)     │
│          │                            │                     │
│ 🏠 Home  │   Book cards / Search /    │   Chapters list     │
│ 📖 Cont. │   Book detail / Series     │   + progress        │
│ 📚 Lib.  │                            │                     │
│ 📦 Ser.  │                            │   OR (when idle)    │
│ 📚 Coll. │                            │   Hidden            │
│ 👤 Auth. │                            │                     │
│ 🎙️ Narr. │                            │                     │
│ 📊 Stats │                            │                     │
│ ⚙️ Sett. │                            │                     │
│          │                            │                     │
├──────────┴────────────────────────────┴─────────────────────┤
│  [📖]  Book Title — Author    ⏮ ⏯ ⏭  [████████░]  🔊  ⚙  │
│  1x  🔖  [Book|Chapter]                                       │
└─────────────────────────────────────────────────────────────┘
```

### Left Sidebar Navigation

```
🏠 Home
📖 Continue Listening
────────────────────
📚 Library
📦 Series
📚 Collections
👤 Authors
🎙️ Narrators
📊 Statistics
────────────────────
⚙️ Settings
```

### Right Sidebar Visibility

| State | Right Sidebar |
|-------|--------------|
| Nothing playing, not on book page | Hidden |
| Book playing | Chapter list + current chapter progress |
| On book page | Description + chapter list + bookmarks tab |
| Paused, not on book page | Hidden |

### Home Page Sections

1. **Continue Listening** — horizontal book cards with progress bars
2. **Recently Added** — newest books in library
3. **Continue Series** — series with partial progress
4. **Explore** — random book recommendations

### Book Detail Page

```
┌─────────────────────────────────────────────┐
│  [Cover]  Book Title                        │
│           Series Name #N                    │
│           by Author Name                    │
│                                             │
│  [▶ Listen]  [🔖 Bookmarks]                 │
│                                             │
│  Narrators: Name                            │
│  Year: 1990                                 │
│  Genres: [Fantasy] [Heroic Fantasy]         │
│  Tags: [tag1] [tag2] [tag3] ...             │
│  Language: Russian                          │
│  Duration: 11 hr 49 min                     │
│  Size: 679.21 MB                            │
│                                             │
│  Description:                               │
│  Lorem ipsum dolor sit amet... [Show more]  │
│                                             │
│  [Chapters (24)] [Your Bookmarks (3)]       │
│  ─────────────────────────────────────────  │
│  1. Chapter 1 ................. 42:30       │
│  2. Chapter 2 ................. 38:15       │
│  3. Chapter 3 ................. 45:00  🔖   │
│  ...                                        │
│                                             │
│  Series: Series Name                        │
│  [Cover1] [Cover2] [...] [CoverN]           │
└─────────────────────────────────────────────┘
```

### Player Bar

```
┌─────────────────────────────────────────────────────────────┐
│ [📖] Now Playing Title — Author    ⏮ ⏯ ⏭  [██████░░░]  🔊 │
│       Series Name                  1x  🔖  [Book|Chapter]   │
└─────────────────────────────────────────────────────────────┘
```

Features:
- **Speed control**: cycle through 0.5x → 1x → 1.2x → 1.5x → 2x
- **Progress slider toggle**: "Book" (full book progress) ↔ "Chapter" (current chapter progress)
- **Bookmark button**: 🔖 — one-click bookmark at current position
- **Chapter navigation**: ⏮ previous chapter, ⏭ next chapter
- **Volume**: 🔊 slider
- **Book Lyrics toggle**: 📖 — enable/disable lyrics overlay

---

## 9. Book Lyrics (Text Sync)

### Concept

Display book text synchronized with audio playback, similar to Spotify lyrics or karaoke. Words are highlighted in real-time as they're spoken.

### Architecture

Book Lyrics is an **optional, decoupled feature**:

1. **Docker container** (separate project) generates `booklyrics.json` files
2. **BookPlayer** reads and displays them
3. Player works fully without lyrics — zero dependency

### Docker Syncer (Separate Repository)

```
booklyrics-syncer/
├── Dockerfile
├── src/
│   ├── aligner.py              # faster-whisper + LCS alignment
│   ├── epub_parser.py          # Extract text from EPUB
│   └── audio_splitter.py       # Split audio by chapters
├── models/                     # Whisper models (downloaded on first run)
└── output/
    └── booklyrics.json
```

**Requirements**: 4 GB RAM, 2 CPU cores, ~2 GB disk for model
**Processing time**: ~30-60 min for 10-hour book (CPU), ~5-10 min (GPU)

### booklyrics.json Format

```json
{
  "version": "1.0",
  "libraryItemId": "li_abc123",
  "language": "ru",
  "generatedAt": "2025-01-15T10:30:00Z",
  "chapters": [
    {
      "chapterId": 0,
      "chapterTitle": "Глава 1",
      "start": 0.0,
      "end": 2520.0,
      "words": [
        {"w": "Он", "s": 0.5, "e": 0.8},
        {"w": "пришёл", "s": 0.8, "e": 1.2},
        {"w": "из", "s": 1.2, "e": 1.4}
      ]
    }
  ]
}
```

### Player Integration

- Settings → Book Lyrics → enable + set folder path
- PlayerBar → 📖 button to toggle overlay
- LyricsOverlay component shows text with current word highlighted
- Click any word → seek to that position

---

## 10. Internationalization (i18n)

### Library: react-i18next

### Supported Languages (Phase 1)

- English (en) — source of truth
- Russian (ru)

### File Structure

```
src/renderer/i18n/
├── index.ts
└── locales/
    ├── en.json
    └── ru.json
```

### Key Principles

1. English is always the source of truth
2. Keys organized by feature namespace (common, player, book, auth, settings)
3. ICU format for plurals: `{{count}} chapter` / `{{count}} chapters`
4. Language names in their own script (never flags)
5. Stored in electron-store: `language: "en"`
6. Weblate for community translations (Phase 2)

---

## 11. Settings

Stored via `electron-store` (JSON on disk):

```typescript
{
  "serverUrl": "http://192.168.1.100:13378",
  "token": "eyJhbG...",
  "userId": "usr_abc123",
  "username": "reader",
  "volume": 0.8,
  "playbackRate": 1.0,
  "defaultPlaybackRate": 1.0,
  "progressMode": "book",
  "theme": "dark",
  "language": "en",
  "syncInterval": 10,
  "autoPauseOnMinimize": false,
  "bookLyricsEnabled": false,
  "bookLyricsPath": ""
}
```

### Settings UI Sections

- **Server** — URL, username, disconnect
- **Audio** — volume, default playback rate
- **Player** — slider mode (book/chapter), auto-pause
- **Interface** — theme (dark/light/system), language
- **Book Lyrics** — enable, folder path
- **Sync** — sync interval, clear cache
- **Account** — disconnect

---

## 12. Build & Distribution

### Development

```bash
npm run dev          # Start with hot reload
```

### Production Build

```bash
npm run build        # Compile TypeScript + bundle
npm run dist         # Build .exe installer
npm run dist:portable # Build portable .exe
```

### Distribution via GitHub

1. Push to `develop` → integration
2. Merge to `main` → stable
3. Tag release: `git tag v0.1.0`
4. GitHub Actions builds .exe
5. Upload to GitHub Releases
6. Users download and install

### electron-builder config

```yaml
appId: com.bookplayer.app
productName: BookPlayer
win:
  target: nsis
  icon: assets/icon.ico
nsis:
  oneClick: false
  perMachine: false
  shortcutName: BookPlayer
```

Expected output: `bookplayer-0.1.0-setup.exe` (~80-120 MB)

---

## 13. Development Phases

### Phase 1 — MVP (Weeks 1-4)

| Week | Focus | Deliverables |
|------|-------|-------------|
| 1 | Scaffold | Project setup, Electron + Vite + React, AuthScreen, basic layout |
| 2 | Player Core | ABS API client, AudioEngine (HLS.js), ProgressTracker, PlayerBar |
| 3 | Content | BookList, BookCard, BookDetail, ChapterList, Home page |
| 4 | Features | Speed control, slider mode toggle, bookmarks, i18n (en/ru) |

### Phase 2 — Polish (Weeks 5-6)

- Series, Collections, Authors, Narrators pages
- Statistics page
- Search
- Book Lyrics display (read booklyrics.json)
- Right sidebar context switching
- Sleep timer

### Phase 3 — Ecosystem (Weeks 7-8)

- Book Lyrics Docker container (separate repo)
- ABS text book download support
- Weblate integration for community translations
- Auto-update via electron-updater

---

## 14. Open Questions

1. **Sleep timer** — UI design and duration options (to be defined in Phase 2)
2. **Auto-update** — electron-updater configuration (Phase 3)
3. **Tray icon** — minimize to tray behavior (Phase 2)
4. **Keyboard shortcuts** — media keys, global shortcuts (Phase 2)
5. **Book Lyrics Docker** — which Whisper model size to target (small vs medium)
