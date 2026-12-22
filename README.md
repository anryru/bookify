# Bookify

**English** | [Русский](README.ru.md)

A cross-platform desktop client for [Audiobookshelf](https://www.audiobookshelf.org/) that brings audiobook playback, EPUB reading, and synchronized listening and reading progress into one app. Built with Electron, React, and TypeScript.

[Download the latest release](https://github.com/anryru/bookify/releases/latest)

![Bookify home screen with the audio player](docs/screenshots/home.png)

## Screenshots

| Library | Book details |
| --- | --- |
| ![Library](docs/screenshots/library.png) | ![Book details](docs/screenshots/book.png) |
| EPUB reader | EPUB table of contents |
| ![EPUB reader with an embedded illustration](docs/screenshots/reader.png) | ![EPUB table of contents](docs/screenshots/reader-toc.png) |
| Statistics | Grimoire design |
| ![Statistics](docs/screenshots/stats.png) | ![Grimoire design](docs/screenshots/grimoire.png) |

## Contents

- [Features](#features)
- [Desktop integration](#desktop-integration)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Known limitations](#known-limitations)
- [License](#license)

## Features

### Audiobookshelf connection

- Connect to any Audiobookshelf server by URL.
- Sign in with a username and password or an API key.
- Books from every book library on the connected server are merged into one library view.
- Listening and reading progress synchronized with the server.

### Library and discovery

- Cover-first home page with **Continue Listening**, **Continue Reading**, and **Recently Added**.
- Infinite library grid that loads 50 books per page.
- Full-library search merged with local results across books, authors, series, and narrators.
- Series, collections, authors, and narrators with server-backed counts, detail pages, and series/author progress bars.
- Library filters by listening status (all, in progress, finished, not started) and sorting by title, author, series, date added, or progress, with ascending/descending order. The remaining pages load automatically when a filter or sort is active.
- Configurable grid density.

### Book details and playback

- Cover, author, narrator, series, description, tags, chapters, and bookmarks.
- Resume from Audiobookshelf progress, including cross-device updates.
- HLS streaming or direct playback of source audio files.
- Play/pause, seek, chapter navigation, volume control, playback speed from 0.5x to 2x, and progress display by book or chapter.
- Playback queue for series and collections.
- Bookmark creation and management.

### EPUB reader

- Built-in EPUB reading.
- Nested table of contents with navigation to chapters and notes.
- Section navigation with buttons and the left/right arrow keys.
- Embedded EPUB images, including URL-encoded paths and illustrations.
- Reading settings for font, font size, line height, and light/sepia/dark theme, applied immediately from the reader toolbar or Settings.
- Full-book search with chapter snippets and in-book highlighting.
- Continue Reading shelf on the home page for EPUBs with saved reading progress.
- Reading position stored locally and synchronized with Audiobookshelf using `ebookLocation` and `ebookProgress`; the newest update wins across devices.

### Statistics

- Listening time, books finished, active days, and recent sessions.
- Week, month, and year views.
- Year-in-review collage, listening heatmap, top author/narrator/genre, and detailed session history.
- Listening streak, configurable daily goal, and yearly goal progress cards in Settings → Goals.

### Audiobook text

- Audiobook text in the collapsible right sidebar.
- Supports LRC, JSON, and TXT files, including drag-and-drop.
- Optional word-level text sync for EPUB and audiobook pairs through the companion Docker text syncer.
- Highlights the current line or word by timestamp, auto-scrolls, and seeks on click.
- Save audiobook text as JSON to a configured folder.
- Configure the syncer URL, API key, and text folder under Settings → Text sync.

![Audiobook text in the Lyrics tab with the current word highlighted in Кровь и железо](docs/screenshots/lyrics.png)

### Interface

- Two complete designs: **Obsidian** (default) and **Grimoire**.
- Dark, light, and system themes.
- English and Russian localization with live language switching.
- Collapsible right sidebar with Chapters and Lyrics tabs.
- Configurable grid density and audiobook text folder.
- Three book-themed loading animations (Shuffle, Shelf, Stack), selectable in Settings.

## Desktop integration

- Sleep timer with 5, 10, 15, 30, 45, and 60 minute presets, or end of the current chapter.
- Smart Rewind: after a 24-hour break, playback resumes 30 seconds earlier. Can be disabled in Settings.
- Compact always-on-top mini player with cover art, book/chapter metadata, playback speed, a vertical volume slider, a running lyrics line that highlights and centers the current word, progress, and playback controls. Its progress bar follows the book/chapter progress setting; clicking the book title or author name in the mini player or main player opens the corresponding page.
- System media controls on Windows, macOS, and Linux with book/chapter metadata, cover art, playback progress, and chapter navigation.
- System tray icon with Show, Play/Pause, Next chapter, Previous chapter, and Quit actions.
- Minimizing or closing the window hides it to the tray when a tray is available; quit from the tray menu to exit the app.
- Media keys for Play/Pause, Next, and Previous are handled through the system media session.
- Native window controls and persistent playback settings.
- Auto-updates from GitHub Releases, with a manual check, an explicit **Download update** button, download progress, and **Quit and install** in Settings → Updates.

![Sleep timer menu in the player](docs/screenshots/sleep-timer.png)

## Tech stack

- **Electron** — desktop runtime
- **React 18** — user interface
- **TypeScript** — type safety
- **electron-vite** — development and build tooling
- **HLS.js** — streaming playback
- **epubjs** — EPUB parsing and rendering
- **Framer Motion** — interface animations
- **i18next** — localization
- **electron-store** — local settings
- **electron-updater** — automatic updates
- **Playwright** — Electron E2E tests
- **Vitest** — unit and integration tests
- **Audiobookshelf API** — backend integration

## Getting started

### Requirements

- Node.js 18+
- npm
- A working Audiobookshelf server

### Development

```bash
# Clone the repository
git clone https://github.com/anryru/bookify.git
cd bookify

# Install dependencies
npm install

# Start the app in development mode
npm run dev
```

### Build

```bash
# Build the application
npm run build

# Type-check both TypeScript projects
npm run typecheck

# Build installers for the current platform
npm run dist
```

## Testing

```bash
# Unit tests — no network required
npm test

# Integration tests against a real Audiobookshelf server
npm run test:integration

# Electron E2E tests against a real Audiobookshelf server
npm run test:e2e
```

Integration tests use:

- `BOOKIFY_INTEGRATION_SERVER_URL`
- `BOOKIFY_INTEGRATION_TOKEN`
- `BOOKIFY_INTEGRATION_ITEM_ID`

E2E tests use:

- `BOOKIFY_E2E_SERVER_URL`
- `BOOKIFY_E2E_TOKEN`
- `BOOKIFY_E2E_SEARCH_QUERY`
- `BOOKIFY_E2E_EXPECTED_TITLE`
- Optional: `BOOKIFY_E2E_ITEM_ID` for the pause/resume and cross-device progress scenario.

Tests that modify progress require an unstarted book and remove the progress they create when they finish. The integration and E2E suites are intentionally excluded from the default `npm test` run.

## Project structure

```text
bookify/
├── src/
│   ├── main/                  # Electron main process
│   │   ├── index.ts           # Entry point and window lifecycle
│   │   ├── desktop.ts         # Tray, media keys, desktop integration
│   │   ├── updater.ts         # Auto-update setup
│   │   ├── ipc-handlers.ts    # IPC handlers
│   │   └── store.ts           # electron-store settings
│   ├── preload/               # Preload bridge
│   ├── shared/                # Shared settings types and defaults
│   └── renderer/              # React application
│       ├── components/        # UI components
│       │   ├── Auth/
│       │   ├── Book/
│       │   ├── Layout/        # Layout, sidebars, chapters, text
│       │   ├── Player/
│       │   ├── Reader/        # EPUB reader
│       │   ├── Settings/
│       │   ├── Stats/
│       │   └── ...
│       ├── context/           # React contexts
│       ├── i18n/              # Localization
│       ├── services/          # API client, audio engine, progress
│       ├── theme/             # Theme system
│       │   └── book/          # Grimoire design
│       ├── types/             # TypeScript types
│       └── utils/
├── tests/
│   ├── unit/                  # Vitest unit tests
│   ├── integration/           # Real-server integration tests
│   └── e2e/                   # Playwright Electron tests
├── docs/screenshots/          # README screenshots
├── assets/                    # Application icons
├── .github/workflows/         # Release workflow
├── electron.vite.config.ts
├── electron-builder.yml
├── package.json
├── README.md
└── README.ru.md
```

## Configuration

- Interface and player settings are stored in the Electron user data directory with `electron-store`.
- The server URL, token, and basic user information are stored in the application's `localStorage`.
- Stored settings include volume, default playback speed, progress mode, theme, design, language, grid density, and the audiobook text folder.

## Known limitations

- Release builds are currently unsigned; Windows SmartScreen and macOS Gatekeeper may show warnings on first launch.

## License

GPL-3.0. See [LICENSE](LICENSE).
