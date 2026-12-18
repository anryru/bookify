import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import React from 'react';

const state = vi.hoisted(() => ({
  player: null as any,
  client: null as any,
}));

vi.mock('../../src/renderer/context/PlayerContext', () => ({
  usePlayer: () => state.player,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

import { useMediaSession } from '../../src/renderer/hooks/useMediaSession';

const actions = new Map<string, ((details?: any) => void) | null>();
const setActionHandler = vi.fn((action: string, handler: ((details?: any) => void) | null) => {
  actions.set(action, handler);
});
const setPositionState = vi.fn();

class FakeMediaMetadata {
  title: string;
  artist: string;
  album: string;
  artwork: unknown[];

  constructor(init: { title?: string; artist?: string; album?: string; artwork?: unknown[] }) {
    this.title = init.title ?? '';
    this.artist = init.artist ?? '';
    this.album = init.album ?? '';
    this.artwork = init.artwork ?? [];
  }
}

function makeBook() {
  return {
    id: 'book-1',
    name: 'Кровь и железо',
    media: {
      displayTitle: 'Кровь и железо',
      displayAuthor: 'Аберкромби Джо',
      metadata: {
        title: 'Кровь и железо',
        authorName: 'Аберкромби Джо',
      },
    },
    series: [{ id: 'series-1', name: 'Первый закон' }],
  };
}

function makePlayer(overrides: Record<string, unknown> = {}) {
  return {
    currentBook: makeBook(),
    currentChapter: { id: 7, title: 'Глава 7 · Дождь и сталь', start: 0, end: 100 },
    isPlaying: true,
    currentTime: 10,
    duration: 100,
    playbackRate: 1.25,
    togglePlay: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    nextChapter: vi.fn(),
    prevChapter: vi.fn(),
    ...overrides,
  };
}

function Harness() {
  useMediaSession();
  return null;
}

describe('OS media session bridge', () => {
  beforeEach(() => {
    actions.clear();
    setActionHandler.mockClear();
    setPositionState.mockClear();
    state.player = makePlayer();
    state.client = {
      getItemCoverUrl: vi.fn(() => 'http://abs.test/api/items/book-1/cover?width=512'),
    };

    Object.defineProperty(window.navigator, 'mediaSession', {
      configurable: true,
      value: {
        metadata: null,
        playbackState: 'none',
        setActionHandler,
        setPositionState,
      },
    });
    vi.stubGlobal('MediaMetadata', FakeMediaMetadata);
  });

  afterEach(() => {
    cleanup();
    delete (window.navigator as unknown as Record<string, unknown>).mediaSession;
    vi.unstubAllGlobals();
  });

  it('publishes book metadata, playback state and position to the OS', () => {
    render(<Harness />);
    const mediaSession = window.navigator.mediaSession;

    expect(mediaSession.metadata).toMatchObject({
      title: 'Кровь и железо',
      artist: 'Аберкромби Джо',
      album: 'Глава 7 · Дождь и сталь',
    });
    expect(mediaSession.metadata?.artwork).toEqual([
      {
        src: 'http://abs.test/api/items/book-1/cover?width=512',
        sizes: '512x512',
      },
    ]);
    expect(mediaSession.playbackState).toBe('playing');
    expect(setPositionState).toHaveBeenCalledWith({
      duration: 100,
      playbackRate: 1.25,
      position: 10,
    });
    expect(actions.has('play')).toBe(true);
    expect(actions.has('pause')).toBe(true);
    expect(actions.has('nexttrack')).toBe(true);
    expect(actions.has('previoustrack')).toBe(true);
    expect(actions.has('seekto')).toBe(true);
    expect(actions.has('seekbackward')).toBe(true);
    expect(actions.has('seekforward')).toBe(true);
  });

  it('maps OS media controls to player actions', () => {
    state.player = makePlayer({ isPlaying: true, currentTime: 60 });
    const { rerender } = render(<Harness />);

    actions.get('pause')?.();
    expect(state.player.pause).toHaveBeenCalledTimes(1);

    actions.get('play')?.();
    expect(state.player.togglePlay).not.toHaveBeenCalled();

    actions.get('nexttrack')?.();
    actions.get('previoustrack')?.();
    expect(state.player.nextChapter).toHaveBeenCalledTimes(1);
    expect(state.player.prevChapter).toHaveBeenCalledTimes(1);

    actions.get('seekto')?.({ seekTime: 42.5 });
    actions.get('seekbackward')?.({ seekOffset: 30 });
    actions.get('seekforward')?.({ seekOffset: 15 });
    expect(state.player.seek).toHaveBeenNthCalledWith(1, 42.5);
    expect(state.player.seek).toHaveBeenNthCalledWith(2, 30);
    expect(state.player.seek).toHaveBeenNthCalledWith(3, 75);

    state.player = makePlayer({ isPlaying: false, currentTime: 60 });
    rerender(<Harness />);
    actions.get('play')?.();
    expect(state.player.togglePlay).toHaveBeenCalledTimes(1);
  });

  it('clears the OS media panel when no book is loaded and on unmount', () => {
    state.player = makePlayer({ currentBook: null, currentChapter: null, isPlaying: false });
    const { unmount } = render(<Harness />);
    const mediaSession = window.navigator.mediaSession;

    expect(mediaSession.metadata).toBeNull();
    expect(mediaSession.playbackState).toBe('none');
    expect(setPositionState).toHaveBeenCalledWith();

    unmount();

    for (const action of [
      'play',
      'pause',
      'previoustrack',
      'nexttrack',
      'seekto',
      'seekbackward',
      'seekforward',
    ]) {
      expect(actions.get(action)).toBeNull();
    }
  });
});
