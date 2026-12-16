import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import type { ListeningStats } from '../../src/renderer/services/absClient';

const state = vi.hoisted(() => ({
  client: null as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({
    client: state.client,
    isAuthenticated: true,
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
  render(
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
});
