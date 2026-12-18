// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import { ABSClient } from '../../src/renderer/services/absClient';
import type { LibraryItem } from '../../src/renderer/types/abs';

const serverUrl = process.env.BOOKIFY_INTEGRATION_SERVER_URL;
const token = process.env.BOOKIFY_INTEGRATION_TOKEN;
const itemId = process.env.BOOKIFY_INTEGRATION_ITEM_ID;
const enabled = Boolean(serverUrl && token && itemId);

const state = vi.hoisted(() => ({
  engines: [] as any[],
  client: null as any,
  beforeQuit: null as null | (() => void | Promise<void>),
  settings: {
    volume: 0.8,
    defaultPlaybackRate: 1,
    progressMode: 'book' as 'book' | 'chapter',
    bookLyricsPath: '',
  },
}));

vi.mock('../../src/renderer/services/audioEngine', () => {
  class FakeAudioEngine {
    onTimeUpdateCallback: ((time: number) => void) | null = null;
    loadStream = vi.fn();
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    seek = vi.fn();
    setVolume = vi.fn();
    setPlaybackRate = vi.fn();
    destroy = vi.fn();
    getCurrentTime = vi.fn(() => 0);
    getDuration = vi.fn(() => 0);
    onTimeUpdate = vi.fn((callback: (time: number) => void) => {
      this.onTimeUpdateCallback = callback;
    });
    onEnded = vi.fn();
    onError = vi.fn();
    constructor() {
      state.engines.push(this);
    }
  }
  return { AudioEngine: FakeAudioEngine };
});

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';

type Player = ReturnType<typeof usePlayer>;

function installBridges() {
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
  Object.defineProperty(window, 'electron', {
    configurable: true,
    value: {
      onBeforeQuit: vi.fn((callback: () => void | Promise<void>) => {
        state.beforeQuit = callback;
        return vi.fn();
      }),
      confirmQuit: vi.fn(),
      onMediaKey: vi.fn(() => vi.fn()),
      minimize: vi.fn(),
      maximize: vi.fn(),
      close: vi.fn(),
      resize: vi.fn(),
    },
  });
}

function renderPlayer() {
  let player!: Player;
  function Harness() {
    player = usePlayer();
    return null;
  }
  render(
    <PlayerProvider>
      <Harness />
    </PlayerProvider>
  );
  return { getPlayer: () => player };
}

async function deleteProgress(): Promise<void> {
  const headers = { Authorization: `Bearer ${token}` };
  const existing = await fetch(`${serverUrl}/api/me/progress/${itemId}`, { headers });
  if (!existing.ok) return;
  const progress = await existing.json();
  if (!progress?.id) return;
  await fetch(`${serverUrl}/api/me/progress/${progress.id}`, {
    method: 'DELETE',
    headers,
  });
}

describe.skipIf(!enabled)('player lifecycle against the real server', () => {
  let book: LibraryItem;
  let otherDevice: ABSClient;

  beforeAll(async () => {
    // jsdom supplies its own AbortSignal, while the real fetch implementation
    // requires Node's; strip the signal for this network-only integration test.
    const realFetch = globalThis.fetch.bind(globalThis);
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      if (init && 'signal' in init) {
        const rest = { ...init };
        delete rest.signal;
        return realFetch(input, rest);
      }
      return realFetch(input, init);
    });

    state.client = new ABSClient(serverUrl!, token!);
    otherDevice = new ABSClient(serverUrl!, token!);

    const existing = await otherDevice.getProgress(itemId!);
    if (existing) {
      throw new Error(
        'Integration test item must not have existing progress; use an unstarted book'
      );
    }

    book = await state.client.getItem(itemId!);
  });

  afterEach(async () => {
    cleanup();
    delete (window as any).api;
    delete (window as any).electron;
    await deleteProgress();
    state.engines.length = 0;
    state.beforeQuit = null;
  });

  it('saves a paused position and resumes from a newer position written by another device', async () => {
    installBridges();
    const { getPlayer } = renderPlayer();

    await act(async () => {
      await getPlayer().playBook(book);
    });

    const engine = state.engines[0];
    await act(async () => {
      engine.getCurrentTime.mockReturnValue(120);
      engine.onTimeUpdateCallback?.(120);
    });
    await act(async () => {
      getPlayer().pause();
    });

    await vi.waitFor(async () => {
      const saved = await otherDevice.getProgress(itemId!);
      expect(saved?.currentTime).toBeCloseTo(120, 2);
    });

    // Another device writes a newer position while the app is paused.
    await otherDevice.updateProgress(itemId!, {
      currentTime: 300,
      duration: book.media.duration,
    });
    engine.seek.mockClear();

    await act(async () => {
      getPlayer().togglePlay();
    });

    await vi.waitFor(() => {
      expect(engine.seek).toHaveBeenCalledWith(300);
    });

    await state.beforeQuit?.();
  });
});
