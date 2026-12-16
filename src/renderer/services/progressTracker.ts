import { ABSClient } from './absClient';

export class ProgressTracker {
  private client: ABSClient;
  private syncIntervalMs: number;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private sessionId: string | null = null;
  private lastCurrentTime = 0;
  private duration = 0;
  private playing = false;
  private accumulatedMs = 0;
  private lastTickAt = 0;
  private inFlight: Promise<void> | null = null;

  constructor(client: ABSClient, syncIntervalSec = 10) {
    this.client = client;
    this.syncIntervalMs = syncIntervalSec * 1000;
  }

  startTracking(sessionId: string, duration = 0): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    this.sessionId = sessionId;
    this.duration = duration;
    this.lastCurrentTime = 0;
    this.accumulatedMs = 0;
    this.playing = true;
    this.lastTickAt = Date.now();
    this.intervalId = setInterval(() => this.tick(), this.syncIntervalMs);
  }

  async stopTracking(currentTime: number, duration: number): Promise<void> {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    this.accumulate();
    this.lastCurrentTime = currentTime;
    this.duration = duration;
    this.playing = false;

    const sessionId = this.sessionId;
    if (!sessionId) return;

    if (this.inFlight) {
      try {
        await this.inFlight;
      } catch {
        // The final sync below will retry with the accumulated time.
      }
    }

    try {
      await this.retryFinalOperation(() => this.syncNow());
    } catch (error) {
      this.sessionId = null;
      throw error;
    }

    try {
      await this.retryFinalOperation(() =>
        this.client.closeSession(sessionId, {
          currentTime,
          timeListened: this.accumulatedMs / 1000,
        })
      );
    } catch (error) {
      this.sessionId = null;
      throw error;
    }

    this.sessionId = null;
  }

  private async retryFinalOperation<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await new Promise<void>((resolve) => setTimeout(resolve, 500));
        }
      }
    }

    throw lastError;
  }

  updateCurrentTime(time: number): void {
    this.lastCurrentTime = time;
  }

  setPlaying(playing: boolean): void {
    if (this.playing === playing) return;

    if (!playing) {
      this.accumulate();
    }

    this.playing = playing;
    this.lastTickAt = Date.now();
  }

  getSessionId(): string | null {
    return this.sessionId;
  }

  async flushProgress(): Promise<void> {
    if (!this.sessionId) return;

    this.accumulate();

    if (this.inFlight) {
      try {
        await this.inFlight;
      } catch {
        // The sync below retries with the accumulated time.
      }
    }

    await this.syncNow();
  }

  private tick(): void {
    this.accumulate();

    if (!this.sessionId || this.inFlight || !this.playing) {
      return;
    }

    const syncPromise = this.syncNow();
    this.inFlight = syncPromise;

    void syncPromise
      .catch(() => {
        // Keep the accumulated time and retry on the next tick.
      })
      .finally(() => {
        if (this.inFlight === syncPromise) {
          this.inFlight = null;
        }
      });
  }

  private accumulate(): void {
    const now = Date.now();
    if (this.playing) {
      this.accumulatedMs += Math.max(0, now - this.lastTickAt);
    }
    this.lastTickAt = now;
  }

  private async syncNow(): Promise<void> {
    const sessionId = this.sessionId;
    if (!sessionId) return;

    const timeListenedMs = this.accumulatedMs;

    await this.client.syncSession(sessionId, {
      currentTime: this.lastCurrentTime,
      timeListened: timeListenedMs / 1000,
      duration: this.duration,
    });

    this.accumulatedMs = Math.max(0, this.accumulatedMs - timeListenedMs);
  }
}
