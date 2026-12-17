import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';

const state = vi.hoisted(() => ({
  settings: null as any,
  updateSettings: vi.fn(),
  testConnection: vi.fn().mockResolvedValue({ ok: true, version: '0.1.0' }),
  setApiKey: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: state.settings,
    isLoading: false,
    updateSettings: state.updateSettings,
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

function installWindowApi() {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      lyrics: {
        read: vi.fn().mockResolvedValue({ success: false }),
        write: vi.fn().mockResolvedValue({ success: true }),
        browse: vi.fn().mockResolvedValue(null),
      },
      lyricsSyncer: {
        start: vi.fn(),
        cancel: vi.fn(),
        getStatus: vi.fn().mockResolvedValue(null),
        testConnection: state.testConnection,
        setApiKey: state.setApiKey,
        onUpdate: vi.fn(() => vi.fn()),
      },
    },
  });
}

describe('lyrics syncer settings', () => {
  beforeEach(() => {
    state.settings = {
      ...DEFAULT_SETTINGS,
      lyricsSyncerUrl: 'http://127.0.0.1:8787',
      lyricsSyncerAutoGenerate: false,
    };
    state.updateSettings.mockReset();
    state.testConnection.mockReset().mockResolvedValue({ ok: true, version: '0.1.0' });
    state.setApiKey.mockReset().mockResolvedValue(undefined);
    installWindowApi();
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
  });

  it('renders the syncer URL and saves URL changes through settings', () => {
    render(<SettingsPage />);

    const urlInput = screen.getByLabelText('settings.lyricsSyncerUrl');
    expect((urlInput as HTMLInputElement).value).toBe('http://127.0.0.1:8787');

    fireEvent.change(urlInput, { target: { value: 'http://192.168.1.10:8787' } });

    expect(state.updateSettings).toHaveBeenCalledWith({
      lyricsSyncerUrl: 'http://192.168.1.10:8787',
    });
  });

  it('toggles automatic generation', () => {
    render(<SettingsPage />);

    const checkbox = screen.getByLabelText('settings.lyricsSyncerAutoGenerate');
    fireEvent.click(checkbox);

    expect(state.updateSettings).toHaveBeenCalledWith({ lyricsSyncerAutoGenerate: true });
  });

  it('tests the connection to the syncer', async () => {
    render(<SettingsPage />);

    fireEvent.click(screen.getByRole('button', { name: 'settings.lyricsSyncerTest' }));

    await waitFor(() => {
      expect(state.testConnection).toHaveBeenCalled();
    });
  });

  it('stores the API key through the main-process bridge', async () => {
    render(<SettingsPage />);

    const apiKeyInput = screen.getByLabelText('settings.lyricsSyncerApiKey');
    expect((apiKeyInput as HTMLInputElement).type).toBe('password');

    fireEvent.change(apiKeyInput, { target: { value: 'secret-key' } });
    fireEvent.click(screen.getByRole('button', { name: 'settings.lyricsSyncerSaveKey' }));

    await waitFor(() => {
      expect(state.setApiKey).toHaveBeenCalledWith('secret-key');
    });
  });
});
