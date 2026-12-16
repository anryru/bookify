import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressTracker } from '../../src/renderer/services/progressTracker';

function createClient() {
  return {
    syncSession: vi.fn(),
    closeSession: vi.fn(),
  };
}

describe('final sync and close retries', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('retries a failed final sync up to three times with a 0.5s delay', async () => {
    const client = createClient();
    client.syncSession
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);
    client.closeSession.mockResolvedValue(undefined);

    const tracker = new ProgressTracker(client as never, 10);
    tracker.startTracking('session-1');

    const stopPromise = tracker.stopTracking(42, 100);
    void stopPromise.catch(() => {});

    await vi.advanceTimersByTimeAsync(0);
    expect(client.syncSession).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(500);
    expect(client.syncSession).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(500);
    await expect(stopPromise).resolves.toBeUndefined();
    expect(client.syncSession).toHaveBeenCalledTimes(3);
    expect(client.closeSession).toHaveBeenCalledTimes(1);
  });

  it('retries a failed closeSession up to three times with a 0.5s delay', async () => {
    const client = createClient();
    client.syncSession.mockResolvedValue(undefined);
    client.closeSession
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);

    const tracker = new ProgressTracker(client as never, 10);
    tracker.startTracking('session-1');

    const stopPromise = tracker.stopTracking(42, 100);
    void stopPromise.catch(() => {});

    await vi.advanceTimersByTimeAsync(0);
    expect(client.closeSession).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(500);
    expect(client.closeSession).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(500);
    await expect(stopPromise).resolves.toBeUndefined();
    expect(client.closeSession).toHaveBeenCalledTimes(3);
  });

  it('rejects after three failed final sync attempts', async () => {
    const client = createClient();
    client.syncSession.mockRejectedValue(new Error('offline'));
    client.closeSession.mockResolvedValue(undefined);

    const tracker = new ProgressTracker(client as never, 10);
    tracker.startTracking('session-1');

    const stopPromise = tracker.stopTracking(42, 100);
    void stopPromise.catch(() => {});
    const rejection = expect(stopPromise).rejects.toThrow('offline');

    await vi.advanceTimersByTimeAsync(1_000);
    await rejection;

    expect(client.syncSession).toHaveBeenCalledTimes(3);
  });
});
