import { afterEach, describe, expect, it, vi } from 'vitest';

const socketState = vi.hoisted(() => ({
  io: vi.fn(),
  socket: null as any,
}));

vi.mock('socket.io-client', () => ({
  io: socketState.io,
}));

import { connectBookmarkSocket } from '../../src/renderer/services/bookmarkSocket';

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

function setup() {
  const socket = new FakeSocket();
  socketState.socket = socket;
  socketState.io.mockReturnValue(socket);
  const onUserUpdated = vi.fn();
  const onConnectionChange = vi.fn();
  const onInvalidToken = vi.fn();

  const cleanup = connectBookmarkSocket({
    serverUrl: 'http://abs.test',
    authToken: 'token-1',
    onUserUpdated,
    onConnectionChange,
    onInvalidToken,
  });

  return { socket, cleanup, onUserUpdated, onConnectionChange, onInvalidToken };
}

describe('bookmark socket bridge', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('authenticates after every connect and reports the authenticated state only after init', () => {
    const { socket, cleanup, onConnectionChange } = setup();

    expect(socketState.io).toHaveBeenCalledWith(
      'http://abs.test',
      expect.objectContaining({ reconnection: true })
    );

    socket.fire('connect');
    expect(socket.emit).toHaveBeenCalledWith('auth', 'token-1');
    expect(onConnectionChange).not.toHaveBeenCalledWith(true);

    socket.fire('init');
    expect(onConnectionChange).toHaveBeenCalledWith(true);

    socket.fire('disconnect');
    expect(onConnectionChange).toHaveBeenCalledWith(false);

    cleanup();
  });

  it('forwards bookmarks from user_updated events', () => {
    const { socket, onUserUpdated, cleanup } = setup();
    const bookmarks = [
      { libraryItemId: 'book-1', title: 'Chapter', time: 12, createdAt: 1000 },
    ];

    socket.fire('user_updated', { id: 'user-1', bookmarks });
    expect(onUserUpdated).toHaveBeenCalledWith(expect.objectContaining({ bookmarks }));

    socket.fire('user_updated', { id: 'user-1' });
    expect(onUserUpdated).toHaveBeenCalledTimes(1);

    cleanup();
  });

  it('reports invalid tokens and disconnects on cleanup', () => {
    const { socket, cleanup, onConnectionChange, onInvalidToken } = setup();

    socket.fire('invalid_token');
    expect(onConnectionChange).toHaveBeenCalledWith(false);
    expect(onInvalidToken).toHaveBeenCalledTimes(1);

    cleanup();
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socket.off).toHaveBeenCalled();
  });
});
