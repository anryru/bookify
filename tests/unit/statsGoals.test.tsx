import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { ListeningStats } from '../../src/renderer/services/absClient';

const state = vi.hoisted(() => ({
  stats: null as ListeningStats | null,
  settings: { dailyGoalMinutes: 30, yearlyGoalHours: 1 },
  client: null as any,
}));

vi.mock('../../src/renderer/context/StatsContext', () => ({
  useStats: () => ({
    stats: state.stats,
    loading: false,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: state.settings }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { StatsPage } from '../../src/renderer/components/Stats/StatsPage';

function makeStats(): ListeningStats {
  const day = new Date().toISOString().slice(0, 10);
  return {
    totalTime: 1800,
    items: {},
    days: { [day]: 1800 },
    dayOfWeek: {},
    today: 1800,
    recentSessions: [],
  };
}

describe('stats goals', () => {
  beforeEach(() => {
    state.stats = makeStats();
    state.settings = { dailyGoalMinutes: 30, yearlyGoalHours: 1 };
    state.client = {
      getItemCoverUrl: vi.fn((id: string) => `http://abs.test/cover/${id}`),
      getItem: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('shows daily and yearly goal progress', () => {
    render(<StatsPage onBookClick={vi.fn()} />);

    expect(screen.getByText('stats.dailyGoal')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'stats.dailyGoal' }).getAttribute('aria-valuenow'))
      .toBe('100');

    fireEvent.click(screen.getByRole('button', { name: 'stats.year' }));
    expect(screen.getByText('stats.yearlyGoal')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'stats.yearlyGoal' }).getAttribute('aria-valuenow'))
      .toBe('50');
  });

  it('hides goal cards when the goals are disabled', () => {
    state.settings = { dailyGoalMinutes: 0, yearlyGoalHours: 0 };
    render(<StatsPage onBookClick={vi.fn()} />);

    expect(screen.queryByText('stats.dailyGoal')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'stats.year' }));
    expect(screen.queryByText('stats.yearlyGoal')).toBeNull();
  });
});
