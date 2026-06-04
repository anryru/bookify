import { ABSClient } from './absClient';

export class ProgressTracker {
  private client: ABSClient;
  private sessionId: string | null = null;
  private syncInterval: number;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private lastSyncTime = 0;
  private lastCurrentTime = 0;

  constructor(client: ABSClient, syncIntervalSec = 10) {
    this.client = client;
    this.syncInterval = syncIntervalSec * 1000;
  }

  startTracking(sessionId: string): void {
    this.sessionId = sessionId;
    this.lastSyncTime = Date.now();
    this.lastCurrentTime = 0;

    this.intervalId = setInterval(() => {
      this.sync();
    }, this.syncInterval);
  }

  async stopTracking(currentTime: number, duration: number): Promise<void> {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.sessionId) {
      const timeListened = Math.max(0, currentTime - this.lastCurrentTime);
      try {
        await this.client.syncSession(this.sessionId, {
          currentTime,
          timeListened,
          duration,
        });
        await this.client.closeSession(this.sessionId, {
          currentTime,
          timeListened,
        });
      } catch {
        // Silently fail — progress will be synced on next session
      }
      this.sessionId = null;
    }
  }

  updateCurrentTime(time: number): void {
    this.lastCurrentTime = time;
  }

  private async sync(): Promise<void> {
    if (!this.sessionId) return;
    const now = Date.now();
    const timeListened = (now - this.lastSyncTime) / 1000;
    this.lastSyncTime = now;

    try {
      await this.client.syncSession(this.sessionId, {
        currentTime: this.lastCurrentTime,
        timeListened,
        duration: 0,
      });
    } catch {
      // Retry on next interval
    }
  }

  getSessionId(): string | null {
    return this.sessionId;
  }
}
