import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';

const state = vi.hoisted(() => ({
  client: {
    serverUrl: 'http://abs.test',
    authToken: 'token-1',
  },
  refreshBookmarks: vi.fn(),
  applyBookmarks: vi.fn(),
  io: vi.fn(),
  socket: null as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => ({
    refreshBookmarks: state.refreshBookmarks,
    applyBookmarks: state.applyBookmarks,
  }),
}));

vi.mock('socket.io-client', () => ({
  io: state.io,
}));

import { useBookmarkSync } from '../../src/renderer/hooks/useBookmarkSync';

class FakeSocket {
  listeners = new Map<string, Set<(...args: any[]) => void>>();
  emit = vi.fn();
  disconnect = vi.fn();

  on = vi.fn((event: string, listener: (...args: any[]) => void) => {
    const listeners = this.listeners.get(event) ?? new Set();
    listeners.add(listener);
    this.listeners.set(event, listeners);
  });

  off = vi.fn((event: string, listener: (...args: any[]) => void) => {
    this.listeners.get(event)?.delete(listener);
  });

  fire(event: string, ...args: any[]) {
    for (const listener of [...(this.listeners.get(event) ?? [])]) {
      listener(...args);
    }
  }
}

function Harness({ active }: { active: boolean }) {
  useBookmarkSync(active);
  return null;
}

describe('useBookmarkSync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.refreshBookmarks = vi.fn().mockResolvedValue(undefined);
    state.applyBookmarks = vi.fn();
    state.socket = new FakeSocket();
    state.io.mockReturnValue(state.socket);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('refreshes once when the bookmarks tab opens and applies socket updates', async () => {
    render(<Harness active />);

    expect(state.refreshBookmarks).toHaveBeenCalledTimes(1);
    expect(state.io).toHaveBeenCalledWith(
      'http://abs.test',
      expect.objectContaining({ reconnection: true })
    );

    const bookmarks = [
      { libraryItemId: 'book-1', title: 'Chapter', time: 10, createdAt: 1 },
    ];
    act(() => {
      state.socket.fire('user_updated', { id: 'user-1', bookmarks });
    });
    expect(state.applyBookmarks).toHaveBeenCalledWith(bookmarks);
  });

  it('polls while the socket is not authenticated, then pauses polling after init', async () => {
    render(<Harness active />);
    expect(state.refreshBookmarks).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(state.refreshBookmarks).toHaveBeenCalledTimes(2);

    act(() => {
      state.socket.fire('connect');
      state.socket.fire('init');
    });
    const callsAfterInit = state.refreshBookmarks.mock.calls.length;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(state.refreshBookmarks).toHaveBeenCalledTimes(callsAfterInit);
  });

  it('disconnects and stops syncing when the tab closes', () => {
    const { unmount } = render(<Harness active />);

    unmount();

    expect(state.socket.disconnect).toHaveBeenCalledTimes(1);
    expect(state.io).toHaveBeenCalledTimes(1);
  });
});
