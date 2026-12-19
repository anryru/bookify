import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { ListeningStats } from '../../src/renderer/services/absClient';

const state = vi.hoisted(() => ({
  stats: null as ListeningStats | null,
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
  useSettings: () => ({ settings: { dailyGoalMinutes: 30, yearlyGoalHours: 100 } }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { StatsPage } from '../../src/renderer/components/Stats/StatsPage';

function makeStats(): ListeningStats {
  const day = new Date().toISOString().slice(0, 10);
  return {
    totalTime: 100,
    items: {},
    days: { [day]: 100 },
    dayOfWeek: {},
    today: 100,
    recentSessions: [],
  };
}

function expectedScrollLeft(): number {
  const today = new Date();
  const month = today.getMonth();
  const date = today.getDate();
  const jan1 = new Date(today.getFullYear(), 0, 1);
  const padCount = jan1.getDay() === 0 ? 6 : jan1.getDay() - 1;
  const dayIndex = Math.floor(
    (Date.UTC(today.getFullYear(), month, date) - Date.UTC(today.getFullYear(), 0, 1)) / 86400000
  );
  const weekIndex = Math.floor((padCount + dayIndex) / 7);
  return Math.max(0, Math.min(600, weekIndex * (13 + 2) + 13 / 2 - 400 / 2));
}

describe('Stats listening activity horizontal scroll', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 0));
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1000);
    state.stats = makeStats();
    state.client = {
      getItemCoverUrl: vi.fn((id: string) => `http://abs.test/cover/${id}`),
      getItem: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function getScrollContainer(): HTMLElement {
    const elements = document.querySelectorAll<HTMLElement>('div[style*="overflow-x: auto"]');
    expect(elements.length).toBeGreaterThan(0);
    return elements[elements.length - 1];
  }

  it('scrolls to the current week when the year view opens', async () => {
    render(<StatsPage onBookClick={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'stats.year' }));

    const scrollElement = getScrollContainer();

    await waitFor(() => {
      expect(scrollElement.scrollLeft).toBeCloseTo(expectedScrollLeft(), 1);
    });
  });

  it('does not return to the current week after the user scrolls and the window is resized', async () => {
    render(<StatsPage onBookClick={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'stats.year' }));

    const scrollElement = getScrollContainer();
    await waitFor(() => {
      expect(scrollElement.scrollLeft).toBeCloseTo(expectedScrollLeft(), 1);
    });

    vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 1));
    scrollElement.scrollLeft = 100;
    fireEvent.scroll(scrollElement);

    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      await Promise.resolve();
    });

    expect(scrollElement.scrollLeft).toBe(100);
  });
});
