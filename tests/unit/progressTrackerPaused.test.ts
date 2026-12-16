import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressTracker } from '../../src/renderer/services/progressTracker';

function createClient() {
  return {
    syncSession: vi.fn().mockResolvedValue(undefined),
    closeSession: vi.fn().mockResolvedValue(undefined),
  };
}

describe('ProgressTracker while paused', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('does not send periodic progress updates while paused', async () => {
    const client = createClient();
    const tracker = new ProgressTracker(client as never, 10);

    tracker.startTracking('session-1');
    tracker.updateCurrentTime(42);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(client.syncSession).toHaveBeenCalledTimes(1);

    tracker.setPlaying(false);
    await tracker.flushProgress();
    expect(client.syncSession).toHaveBeenCalledTimes(2);
    expect(client.syncSession.mock.calls[1][1].currentTime).toBe(42);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(client.syncSession).toHaveBeenCalledTimes(2);
  });
});
