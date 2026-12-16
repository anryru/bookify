import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressTracker } from '../../src/renderer/services/progressTracker';

function createClient() {
  return {
    syncSession: vi.fn().mockResolvedValue(undefined),
    closeSession: vi.fn().mockResolvedValue(undefined),
  };
}

describe('ProgressTracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('keeps accumulated listening time after a failed sync and sends it on the next attempt', async () => {
    const client = createClient();
    client.syncSession
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);

    const tracker = new ProgressTracker(client as never, 10);
    tracker.updateCurrentTime(0);
    tracker.startTracking('session-1');

    await vi.advanceTimersByTimeAsync(10_000);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(client.syncSession).toHaveBeenCalledTimes(2);
    expect(client.syncSession.mock.calls[1][1].timeListened).toBeCloseTo(20, 5);
  });

  it('does not start a second sync while the previous one is still in flight', async () => {
    const client = createClient();
    let resolveFirstSync!: () => void;
    client.syncSession.mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolveFirstSync = resolve; })
    );

    const tracker = new ProgressTracker(client as never, 10);
    tracker.startTracking('session-1');

    await vi.advanceTimersByTimeAsync(10_000);
    expect(client.syncSession).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(client.syncSession).toHaveBeenCalledTimes(1);

    resolveFirstSync();
    await Promise.resolve();
  });

  it('closes the session on stopTracking and stops the sync interval', async () => {
    const client = createClient();
    const tracker = new ProgressTracker(client as never, 10);
    tracker.startTracking('session-1');

    await tracker.stopTracking(42, 100);

    expect(client.closeSession).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ currentTime: 42 })
    );

    const callsAfterStop = client.syncSession.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(client.syncSession).toHaveBeenCalledTimes(callsAfterStop);
  });
});
