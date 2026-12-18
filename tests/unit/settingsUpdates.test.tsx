import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';

type UpdateListener = (state: any) => void;

const state = vi.hoisted(() => ({
  settings: null as any,
  check: vi.fn(),
  download: vi.fn(),
  install: vi.fn(),
  getState: vi.fn(),
  onState: vi.fn(),
  listener: null as UpdateListener | null,
  unsubscribe: vi.fn(),
  updateState: null as any,
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: state.settings,
    isLoading: false,
    updateSettings: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({
    serverConfig: { url: 'http://abs.test', username: 'reader' },
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { SettingsPage } from '../../src/renderer/components/Settings/SettingsPage';

describe('updates settings', () => {
  beforeEach(() => {
    state.settings = { ...DEFAULT_SETTINGS };
    state.updateState = {
      status: 'idle',
      currentVersion: '0.1.4',
      latestVersion: null,
      progress: null,
      error: null,
    };
    state.listener = null;
    state.check.mockReset().mockResolvedValue(undefined);
    state.download.mockReset().mockResolvedValue(undefined);
    state.install.mockReset().mockResolvedValue(undefined);
    state.getState.mockReset().mockImplementation(async () => state.updateState);
    state.unsubscribe.mockReset();
    state.onState.mockReset().mockImplementation((callback: UpdateListener) => {
      state.listener = callback;
      return state.unsubscribe;
    });

    Object.defineProperty(window, 'api', {
      configurable: true,
      value: {
        settings: {
          get: vi.fn().mockResolvedValue(state.settings),
          set: vi.fn().mockResolvedValue(undefined),
          clear: vi.fn().mockResolvedValue(undefined),
        },
        lyrics: {
          read: vi.fn().mockResolvedValue({ success: false }),
          write: vi.fn().mockResolvedValue({ success: true }),
          browse: vi.fn().mockResolvedValue(null),
        },
        lyricsSyncer: {
          start: vi.fn(),
          cancel: vi.fn(),
          getStatus: vi.fn().mockResolvedValue(null),
          testConnection: vi.fn().mockResolvedValue({ ok: true }),
          setApiKey: vi.fn(),
          onUpdate: vi.fn(() => vi.fn()),
        },
        updater: {
          getState: state.getState,
          check: state.check,
          download: state.download,
          install: state.install,
          onState: state.onState,
        },
      },
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
  });

  it('offers an explicit download button when an update is available', async () => {
    render(<SettingsPage />);
    await waitFor(() => {
      expect(screen.getByText('0.1.4')).toBeTruthy();
    });

    act(() => {
      state.listener?.({
        status: 'available',
        currentVersion: '0.1.4',
        latestVersion: '0.1.5',
        progress: null,
        error: null,
      });
    });

    const downloadButton = screen.getByRole('button', { name: 'settings.downloadUpdate' });
    expect(screen.queryByRole('button', { name: 'settings.checkForUpdates' })).toBeNull();
    fireEvent.click(downloadButton);

    await waitFor(() => {
      expect(state.download).toHaveBeenCalledTimes(1);
    });
    expect(state.install).not.toHaveBeenCalled();
  });

  it('checks for updates and offers to quit when an update is downloaded', async () => {
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('0.1.4')).toBeTruthy();
    });

    const checkButton = screen.getByRole('button', { name: 'settings.checkForUpdates' });
    expect((checkButton as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(checkButton);
    await waitFor(() => {
      expect(state.check).toHaveBeenCalledTimes(1);
    });

    act(() => {
      state.listener?.({
        status: 'downloaded',
        currentVersion: '0.1.4',
        latestVersion: '0.1.5',
        progress: 100,
        error: null,
      });
    });

    const installButton = screen.getByRole('button', { name: 'settings.quitToInstall' });
    fireEvent.click(installButton);

    await waitFor(() => {
      expect(state.install).toHaveBeenCalledTimes(1);
    });
  });
});
