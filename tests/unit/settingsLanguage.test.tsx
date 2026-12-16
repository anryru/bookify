import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import { DEFAULT_SETTINGS } from '../../src/shared/settings';

const state = vi.hoisted(() => ({
  changeLanguage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/renderer/i18n', () => ({
  default: { changeLanguage: state.changeLanguage },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { SettingsProvider, useSettings } from '../../src/renderer/context/SettingsContext';

type SettingsApi = ReturnType<typeof useSettings>;

let settingsApi!: SettingsApi;

function Harness() {
  settingsApi = useSettings();
  return null;
}

function installWindowApi(storedLanguage: 'en' | 'ru') {
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: {
      settings: {
        get: vi.fn().mockResolvedValue({ ...DEFAULT_SETTINGS, language: storedLanguage }),
        set: vi.fn().mockResolvedValue(undefined),
        clear: vi.fn().mockResolvedValue(undefined),
      },
    },
  });
}

describe('stored language restoration', () => {
  beforeEach(() => {
    state.changeLanguage.mockClear();
    installWindowApi('ru');
  });

  afterEach(() => {
    cleanup();
    delete (window as any).api;
  });

  it('applies the stored language when settings are loaded', async () => {
    render(
      <SettingsProvider>
        <Harness />
      </SettingsProvider>
    );

    await waitFor(() => {
      expect(state.changeLanguage).toHaveBeenCalledWith('ru');
    });
    expect(settingsApi.settings.language).toBe('ru');
  });
});
