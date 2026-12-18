import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import type {
  AudioTrack,
  Chapter,
  LibraryItem,
  MediaProgress,
  PlayResponse,
} from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  engines: [] as any[],
  trackers: [] as any[],
  client: null as any,
  settings: {
    volume: 0.8,
    defaultPlaybackRate: 1,
    progressMode: 'book' as 'book' | 'chapter',
    smartRewind: true,
    bookLyricsPath: '',
  },
}));

vi.mock('../../src/renderer/services/audioEngine', () => {
  class FakeAudioEngine {
    onTimeUpdateCallback: ((time: number) => void) | null = null;
    onEndedCallback: (() => void) | null = null;
    onErrorCallback: ((error: string) => void) | null = null;

    loadStream = vi.fn();
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    seek = vi.fn();
    setVolume = vi.fn();
    setPlaybackRate = vi.fn();
    destroy = vi.fn();
    getCurrentTime = vi.fn(() => 0);
    getDuration = vi.fn(() => 100);

    onTimeUpdate = vi.fn((callback: (time: number) => void) => {
      this.onTimeUpdateCallback = callback;
    });
    onEnded = vi.fn((callback: () => void) => {
      this.onEndedCallback = callback;
    });
    onError = vi.fn((callback: (error: string) => void) => {
      this.onErrorCallback = callback;
    });

    constructor() {
      state.engines.push(this);
    }
  }

  return { AudioEngine: FakeAudioEngine };
});

vi.mock('../../src/renderer/services/progressTracker', () => {
  class FakeProgressTracker {
    startTracking = vi.fn();
    stopTracking = vi.fn().mockResolvedValue(undefined);
    updateCurrentTime = vi.fn();

    constructor() {
      state.trackers.push(this);
    }
  }

  return { ProgressTracker: FakeProgressTracker };
});

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

import { PlayerProvider, usePlayer, usePlayerPlayback } from '../../src/renderer/context/PlayerContext';

type Player = ReturnType<typeof usePlayer>;

const chapter: Chapter = { id: 1, start: 0, end: 100, title: 'Chapter 1' };

const track: AudioTrack = {
  index: 0,
  startOffset: 0,
  duration: 100,
  contentUrl: '/api/items/book-1/file/1',
  mimeType: 'audio/mpeg',
  codec: 'mp3',
};

const secondTrack: AudioTrack = {
  index: 1,
  startOffset: 100,
  duration: 100,
  contentUrl: '/api/items/book-1/file/2',
  mimeType: 'audio/mpeg',
  codec: 'mp3',
};

function makeProgress(currentTime: number, lastUpdate = 0): MediaProgress {
  return {
    id: 'progress-1',
    libraryItemId: 'book-1',
    currentTime,
    duration: 100,
    progress: currentTime / 100,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate,
    startedAt: 0,
  };
}

function makeBook(progressTime = 0): LibraryItem {
  return {
    id: 'book-1',
    name: 'Book 1',
    media: {
      duration: 100,
      size: 0,
      tracks: [track],
      chapters: [chapter],
      displayTitle: 'Book 1',
      displayAuthor: 'Author',
    },
    progress: makeProgress(progressTime),
  };
}

function makeMultiTrackBook(): LibraryItem {
  const book = makeBook();
  return {
    ...book,
    media: {
      ...book.media,
      duration: 200,
      tracks: [track, secondTrack],
      chapters: [{ id: 1, start: 0, end: 200, title: 'Chapter 1' }],
    },
  };
}

function makePlayResponse(overrides: Partial<PlayResponse> = {}): PlayResponse {
  return {
    id: 'session-1',
    userId: 'user-1',
    libraryId: 'library-1',
    libraryItemId: 'book-1',
    bookId: 'book-1',
    episodeId: null,
    mediaType: 'book',
    mediaMetadata: {},
    chapters: [chapter],
    displayTitle: 'Book 1',
    displayAuthor: 'Author',
    coverPath: '',
    duration: 100,
    playMethod: 0,
    mediaPlayer: 'html5',
    deviceInfo: {},
    serverVersion: '1',
    startTime: 0,
    currentTime: 0,
    timeListening: 0,
    startedAt: 0,
    updatedAt: 0,
    stream: '',
    streamUrl: undefined,
    audioTracks: [track],
    ...overrides,
  };
}

function createClient(playResponse: PlayResponse = makePlayResponse()) {
  const book = makeBook();
  return {
    serverUrl: 'http://abs.test',
    authToken: 'test-token',
    playItem: vi.fn().mockResolvedValue(playResponse),
    getItem: vi.fn().mockResolvedValue(book),
    getProgress: vi.fn().mockResolvedValue(makeProgress(30)),
    createBookmark: vi.fn().mockResolvedValue({}),
    syncSession: vi.fn().mockResolvedValue(undefined),
    closeSession: vi.fn().mockResolvedValue(undefined),
  };
}

function installWindowApi() {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      settings: {
        get: vi.fn().mockResolvedValue({
          ...state.settings,
          theme: 'dark',
          design: 'obsidian',
          language: 'en',
          gridDensity: 'comfortable',
        }),
        set: vi.fn().mockResolvedValue(undefined),
        clear: vi.fn().mockResolvedValue(undefined),
      },
      lyrics: {
        read: vi.fn().mockResolvedValue({ success: false }),
        write: vi.fn().mockResolvedValue({ success: false }),
        browse: vi.fn().mockResolvedValue(null),
      },
    },
  });
}

function renderPlayer() {
  let player!: Player;
  function Harness() {
    player = usePlayer();
    return null;
  }
  const utils = render(
    <PlayerProvider>
      <Harness />
    </PlayerProvider>
  );
  return { ...utils, getPlayer: () => player };
}

function renderPlaybackSubscribers() {
  let player!: Player;
  let playback!: ReturnType<typeof usePlayerPlayback>;
  let lowFrequencyRenders = 0;

  function TimeSubscriber() {
    player = usePlayer();
    return null;
  }

  function PlaybackSubscriber() {
    playback = usePlayerPlayback();
    lowFrequencyRenders += 1;
    return null;
  }

  render(
    <PlayerProvider>
      <TimeSubscriber />
      <PlaybackSubscriber />
    </PlayerProvider>
  );

  return {
    getPlayer: () => player,
    getPlayback: () => playback,
    getLowFrequencyRenders: () => lowFrequencyRenders,
    resetLowFrequencyRenders: () => { lowFrequencyRenders = 0; },
  };
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('player sessions and resume', () => {
  beforeEach(() => {
    state.engines.length = 0;
    state.trackers.length = 0;
    state.settings.smartRewind = true;
    state.client = createClient();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
  });

  it('resumes a queued book from fresh server progress, not from a stale cached progress', async () => {
    const book = makeBook(10);
    state.client.getProgress.mockResolvedValue(makeProgress(30));
    state.client.playItem.mockResolvedValue(
      makePlayResponse({ currentTime: 20, audioTracks: [track] })
    );

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playQueue([book], 0);
    });

    expect(state.engines[0].seek).toHaveBeenCalledWith(30);
  });

  it('lets an explicit resume target override server progress', async () => {
    const book = makeBook(10);
    state.client.getProgress.mockResolvedValue(makeProgress(30));

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book, 15);
    });

    expect(state.engines[0].seek).toHaveBeenCalledWith(15);
  });

  it('applies Smart Rewind when resuming after a long break', async () => {
    const book = makeBook(10);
    const lastListenedAt = Date.now() - 25 * 60 * 60 * 1000;
    state.client.getProgress.mockResolvedValue(makeProgress(90, lastListenedAt));

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    expect(state.engines[0].seek).toHaveBeenCalledWith(60);
  });

  it('does not apply Smart Rewind when it is disabled or the resume target is explicit', async () => {
    const book = makeBook(10);
    const lastListenedAt = Date.now() - 25 * 60 * 60 * 1000;
    state.client.getProgress.mockResolvedValue(makeProgress(90, lastListenedAt));
    state.settings.smartRewind = false;

    const first = renderPlayer();
    await flushPromises();
    await act(async () => {
      await first.getPlayer().playBook(book);
    });
    expect(state.engines[0].seek).toHaveBeenCalledWith(90);

    cleanup();
    state.settings.smartRewind = true;
    state.engines.length = 0;
    state.client = createClient();
    state.client.getProgress.mockResolvedValue(makeProgress(90, lastListenedAt));

    const second = renderPlayer();
    await flushPromises();
    await act(async () => {
      await second.getPlayer().playBook(book, 90);
    });
    expect(state.engines[0].seek).toHaveBeenCalledWith(90);
  });

  it('passes the auth token to the HLS engine separately from the stream URL', async () => {
    const book = makeBook();
    const streamUrl = 'http://abs.test/hls/book-1/index.m3u8';
    state.client.playItem.mockResolvedValue(
      makePlayResponse({ streamUrl, audioTracks: [] })
    );

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    expect(state.engines[0].loadStream).toHaveBeenCalledWith(
      streamUrl,
      'test-token'
    );
  });

  it('resumes an HLS stream from fresh server progress', async () => {
    const book = makeBook(10);
    state.client.getProgress.mockResolvedValue(makeProgress(30));
    state.client.playItem.mockResolvedValue(
      makePlayResponse({
        currentTime: 20,
        streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
        audioTracks: [],
      })
    );

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    expect(state.engines[0].seek).toHaveBeenCalledWith(30);
  });

  it('applies the latest seek while a track switch is still loading', async () => {
    const book = makeMultiTrackBook();
    state.client.playItem.mockResolvedValue(
      makePlayResponse({
        duration: 200,
        chapters: book.media.chapters,
        audioTracks: [track, secondTrack],
      })
    );
    state.client.getProgress.mockResolvedValue(makeProgress(0));

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    const engine = state.engines[0];
    let resolvePlay!: () => void;
    engine.play.mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolvePlay = resolve; })
    );

    act(() => {
      getPlayer().seek(100);
    });
    act(() => {
      getPlayer().seek(150);
    });

    await act(async () => {
      resolvePlay();
      await Promise.resolve();
    });

    const seekTimes = engine.seek.mock.calls.map(([time]: [number]) => time);
    expect(seekTimes[seekTimes.length - 1]).toBe(50);
  });

  it('does not report playing before the play promise resolves', async () => {
    const book = makeBook();
    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    await act(async () => {
      getPlayer().pause();
    });

    const engine = state.engines[0];
    let resolvePlay!: () => void;
    engine.play.mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolvePlay = resolve; })
    );

    act(() => {
      getPlayer().togglePlay();
    });
    expect(getPlayer().isPlaying).toBe(false);

    await act(async () => {
      resolvePlay();
      await Promise.resolve();
    });
    expect(getPlayer().isPlaying).toBe(true);
  });

  it('does not re-render low-frequency playback subscribers when time updates', async () => {
    const book = makeBook();
    const subscribers = renderPlaybackSubscribers();
    await flushPromises();

    await act(async () => {
      await subscribers.getPlayer().playBook(book);
    });

    subscribers.resetLowFrequencyRenders();
    await act(async () => {
      state.engines[0].onTimeUpdateCallback?.(25);
      await Promise.resolve();
    });

    expect(subscribers.getPlayer().currentTime).toBe(25);
    expect(subscribers.getPlayback().currentBook?.id).toBe('book-1');
    expect(subscribers.getLowFrequencyRenders()).toBe(0);
  });

  it('creates the audio engine only once across provider re-renders', async () => {
    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      getPlayer().setVolume(0.5);
      await Promise.resolve();
    });

    expect(state.engines).toHaveLength(1);
  });

  it('closes the playback session when the book ends naturally', async () => {
    const book = makeBook();
    state.client.playItem.mockResolvedValue(
      makePlayResponse({
        streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
        audioTracks: [],
      })
    );

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    const tracker = state.trackers[0];
    await act(async () => {
      state.engines[0].onEndedCallback?.();
      await Promise.resolve();
    });

    const sessionClosed =
      tracker.stopTracking.mock.calls.length > 0 ||
      state.client.closeSession.mock.calls.length > 0;
    expect(sessionClosed).toBe(true);
  });

  it('does not treat a rejected play() as a successful playback start', async () => {
    const book = makeBook();
    const { getPlayer } = renderPlayer();
    await flushPromises();

    const engine = state.engines[0];
    engine.play.mockRejectedValueOnce(new Error('blocked by autoplay policy'));

    await act(async () => {
      await expect(getPlayer().playBook(book)).rejects.toThrow('blocked by autoplay policy');
    });

    expect(getPlayer().isPlaying).toBe(false);
    expect(getPlayer().sessionId).toBeNull();
    expect(state.trackers[0]?.startTracking).not.toHaveBeenCalled();
    expect(state.client.closeSession).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ currentTime: 30, timeListened: 0 })
    );
  });

  it('uses the latest playback settings when auto-advancing the queue', async () => {
    const firstBook = { ...makeBook(), id: 'book-1', name: 'Book 1' };
    const secondBook = { ...makeBook(), id: 'book-2', name: 'Book 2' };
    state.client.playItem.mockImplementation(async (itemId: string) => (
      makePlayResponse({
        id: `session-${itemId}`,
        libraryItemId: itemId,
        bookId: itemId,
        streamUrl: 'http://abs.test/hls/book/index.m3u8',
        audioTracks: [],
      })
    ));

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playQueue([firstBook, secondBook], 0);
    });

    await act(async () => {
      getPlayer().setPlaybackRate(2);
      await Promise.resolve();
    });

    const engine = state.engines[0];
    engine.setPlaybackRate.mockClear();

    await act(async () => {
      state.engines[0].onEndedCallback?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(engine.setPlaybackRate).toHaveBeenCalledWith(2);
    expect(engine.setPlaybackRate).not.toHaveBeenCalledWith(1);
  });

  it('starts a new session when replaying the same book after it finished', async () => {
    const book = makeBook();
    state.client.playItem.mockResolvedValue(
      makePlayResponse({
        id: 'session-1',
        streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
        audioTracks: [],
      })
    );

    const { getPlayer } = renderPlayer();
    await flushPromises();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    await act(async () => {
      state.engines[0].onEndedCallback?.();
      await Promise.resolve();
    });

    state.client.playItem.mockResolvedValue(
      makePlayResponse({
        id: 'session-2',
        streamUrl: 'http://abs.test/hls/book-1/index.m3u8',
        audioTracks: [],
      })
    );

    await act(async () => {
      await getPlayer().playBook(book);
    });

    expect(state.client.playItem).toHaveBeenCalledTimes(2);
  });
});
