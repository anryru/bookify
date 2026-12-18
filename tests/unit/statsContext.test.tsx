import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import type { ListeningStats } from '../../src/renderer/services/absClient';

const state = vi.hoisted(() => ({
  client: null as any,
  isAuthenticated: true,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({
    client: state.client,
    isAuthenticated: state.isAuthenticated,
    isLoading: false,
  }),
}));

import { StatsProvider, useStats } from '../../src/renderer/context/StatsContext';

type StatsApi = ReturnType<typeof useStats>;

const stats: ListeningStats = {
  totalTime: 3600,
  items: {},
  days: {},
  dayOfWeek: {},
  today: 0,
  recentSessions: [],
};

let statsApi!: StatsApi;

function Harness() {
  statsApi = useStats();
  return null;
}

function renderStats() {
  return render(
    <StatsProvider>
      <Harness />
    </StatsProvider>
  );
}

function getStats(): StatsApi {
  return statsApi;
}

describe('StatsContext error handling', () => {
  beforeEach(() => {
    state.isAuthenticated = true;
    state.client = {
      getListeningStats: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('exposes the error and clears it after a successful retry', async () => {
    const client = state.client;
    client.getListeningStats
      .mockRejectedValueOnce(new Error('stats failed'))
      .mockResolvedValue(stats);

    renderStats();

    await waitFor(() => {
      expect(getStats().error).not.toBeNull();
    });
    expect(getStats().loading).toBe(false);
    expect(getStats().stats).toBeNull();

    await act(async () => {
      await getStats().refresh();
    });

    expect(getStats().stats).toEqual(stats);
    expect(getStats().error).toBeNull();
    expect(client.getListeningStats).toHaveBeenCalledTimes(2);
  });

  it('ignores a statistics response that arrives after logout', async () => {
    let resolveStats!: (value: ListeningStats) => void;
    const request = new Promise<ListeningStats>((resolve) => {
      resolveStats = resolve;
    });
    const client = {
      getListeningStats: vi.fn(() => request),
    };
    state.client = client;
    const { rerender } = renderStats();

    await waitFor(() => {
      expect(client.getListeningStats).toHaveBeenCalled();
    });
    expect(client.getListeningStats).toHaveBeenCalledWith(expect.anything());

    state.isAuthenticated = false;
    rerender(
      <StatsProvider>
        <Harness />
      </StatsProvider>
    );
    resolveStats(stats);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getStats().stats).toBeNull();
    expect(getStats().loading).toBe(false);
  });
});
