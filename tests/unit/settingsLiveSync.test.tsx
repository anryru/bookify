import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';

const state = vi.hoisted(() => ({
  engines: [] as any[],
  client: null as any,
}));

vi.mock('../../src/renderer/services/audioEngine', () => {
  class FakeAudioEngine {
    loadStream = vi.fn();
    play = vi.fn().mockResolvedValue(undefined);
    pause = vi.fn();
    seek = vi.fn();
    setVolume = vi.fn();
    setPlaybackRate = vi.fn();
    destroy = vi.fn();
    getCurrentTime = vi.fn(() => 0);
    getDuration = vi.fn(() => 0);
    onTimeUpdate = vi.fn();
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

vi.mock('../../src/renderer/i18n', () => ({
  default: { changeLanguage: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { PlayerProvider, usePlayer } from '../../src/renderer/context/PlayerContext';
import { SettingsProvider, useSettings } from '../../src/renderer/context/SettingsContext';

type Player = ReturnType<typeof usePlayer>;
type Settings = ReturnType<typeof useSettings>;

let player!: Player;
let settings!: Settings;

function Harness() {
  player = usePlayer();
  settings = useSettings();
  return null;
}

function installWindowApi() {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      settings: {
        get: vi.fn().mockResolvedValue({ ...DEFAULT_SETTINGS }),
        set: vi.fn().mockResolvedValue(undefined),
        clear: vi.fn().mockResolvedValue(undefined),
      },
    },
  });
}

function renderProviders() {
  render(
    <SettingsProvider>
      <PlayerProvider>
        <Harness />
      </PlayerProvider>
    </SettingsProvider>
  );
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('live synchronization between settings and player', () => {
  it('persists each settings update exactly once under StrictMode', async () => {
    render(
      <React.StrictMode>
        <SettingsProvider>
          <PlayerProvider>
            <Harness />
          </PlayerProvider>
        </SettingsProvider>
      </React.StrictMode>
    );
    await flushPromises();

    const persist = (window as any).api.settings.set as ReturnType<typeof vi.fn>;
    persist.mockClear();

    await act(async () => {
      settings.updateSettings({ volume: 0.35 });
    });

    expect(persist).toHaveBeenCalledTimes(1);
    expect(persist).toHaveBeenCalledWith({ volume: 0.35 });
  });
  beforeEach(() => {
    state.engines.length = 0;
    state.client = {};
    localStorage.clear();
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete (window as any).api;
  });

  it('applies the volume from settings to the player immediately', async () => {
    renderProviders();
    await flushPromises();

    await act(async () => {
      settings.updateSettings({ volume: 0.4 });
    });

    await waitFor(() => {
      expect(state.engines[0].setVolume).toHaveBeenCalledWith(0.4);
    });
    expect(player.volume).toBe(0.4);
  });

  it('reflects volume changes made in the player in the settings state', async () => {
    renderProviders();
    await flushPromises();

    await act(async () => {
      player.setVolume(0.3);
    });

    await waitFor(() => {
      expect(settings.settings.volume).toBe(0.3);
    });
  });

  it('applies the progress mode from settings to the player immediately', async () => {
    renderProviders();
    await flushPromises();

    await act(async () => {
      settings.updateSettings({ progressMode: 'chapter' });
    });

    await waitFor(() => {
      expect(player.progressMode).toBe('chapter');
    });
  });

  it('reflects progress mode changes made in the player in the settings state', async () => {
    renderProviders();
    await flushPromises();

    await act(async () => {
      player.toggleProgressMode();
    });

    await waitFor(() => {
      expect(settings.settings.progressMode).toBe('chapter');
    });
  });
});
