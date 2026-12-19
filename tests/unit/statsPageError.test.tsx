import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

const state = vi.hoisted(() => ({
  refresh: vi.fn(),
}));

vi.mock('../../src/renderer/context/StatsContext', () => ({
  useStats: () => ({
    stats: null,
    loading: false,
    error: 'Request failed',
    refresh: state.refresh,
  }),
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: null }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: { dailyGoalMinutes: 30, yearlyGoalHours: 100 } }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { StatsPage } from '../../src/renderer/components/Stats/StatsPage';

describe('StatsPage error state', () => {
  afterEach(() => {
    cleanup();
    state.refresh.mockReset();
  });

  it('shows the error and a retry button that requests the statistics again', () => {
    render(<StatsPage onBookClick={vi.fn()} />);

    expect(screen.getByText(/Request failed/)).toBeTruthy();

    const retryButton = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retryButton);

    expect(state.refresh).toHaveBeenCalledTimes(1);
  });
});
