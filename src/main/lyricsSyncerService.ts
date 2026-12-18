import type { BookLyricsData } from '../shared/bookLyrics';
import type {
  LyricsSyncerJobError,
  LyricsSyncerJobStatus,
  LyricsSyncerPersistedJob,
  LyricsSyncerStartOptions,
  LyricsSyncerUpdate,
} from '../shared/lyricsSyncer';
import { LyricsSyncerRequestError, type LyricsSyncerClient } from './lyricsSyncerClient';

interface ActiveJob extends LyricsSyncerPersistedJob {
  status: LyricsSyncerJobStatus;
  progress: number | null;
  error: LyricsSyncerJobError | null;
  timer: ReturnType<typeof setTimeout> | null;
  retryCount: number;
}

function isTransientRequestError(error: unknown): boolean {
  if (!(error instanceof LyricsSyncerRequestError)) return false;
  return error.status === 0
    || error.status === 408
    || error.status === 429
    || error.status >= 500;
}

export interface LyricsSyncerServiceDeps {
  getClient: () => LyricsSyncerClient | null;
  getBookLyricsPath: () => string;
  saveResult: (dir: string, filename: string, data: BookLyricsData) => Promise<void> | void;
  getPersistedJobs: () => LyricsSyncerPersistedJob[];
  setPersistedJobs: (jobs: LyricsSyncerPersistedJob[]) => void;
  emitUpdate: (update: LyricsSyncerUpdate) => void;
  pollIntervalMs?: number;
}

const TERMINAL_STATUSES: LyricsSyncerJobStatus[] = ['done', 'failed', 'cancelled'];

export class LyricsSyncerService {
  private readonly active = new Map<string, ActiveJob>();
  private readonly pollIntervalMs: number;
  private disposed = false;

  constructor(private readonly deps: LyricsSyncerServiceDeps) {
    this.pollIntervalMs = deps.pollIntervalMs ?? 2500;
  }

  async startGeneration(
    libraryItemId: string,
    options?: LyricsSyncerStartOptions
  ) {
    const client = this.deps.getClient();
    if (!client) {
      throw new Error('Lyrics syncer is not configured');
    }
    if (!this.deps.getBookLyricsPath()) {
      throw new Error('Book lyrics directory is not configured');
    }

    const response = await client.createJob(libraryItemId, options);
    const existing = this.active.get(response.libraryItemId);
    if (existing) {
      this.clearTimer(existing);
    }

    const entry: ActiveJob = {
      jobId: response.jobId,
      libraryItemId: response.libraryItemId,
      status: response.status,
      progress: null,
      error: null,
      timer: null,
      retryCount: 0,
    };

    this.active.set(entry.libraryItemId, entry);
    this.persist();
    this.emit(entry);

    if (TERMINAL_STATUSES.includes(entry.status)) {
      if (entry.status === 'done') {
        await this.finish(entry);
      } else {
        this.remove(entry);
      }
    } else {
      this.schedule(entry);
    }

    return response;
  }

  async resume(): Promise<void> {
    if (this.disposed) return;

    for (const persisted of this.deps.getPersistedJobs()) {
      if (!persisted?.jobId || !persisted?.libraryItemId) continue;
      if (this.active.has(persisted.libraryItemId)) continue;

      const entry: ActiveJob = {
        jobId: persisted.jobId,
        libraryItemId: persisted.libraryItemId,
        status: 'queued',
        progress: null,
        error: null,
        timer: null,
        retryCount: 0,
      };
      this.active.set(entry.libraryItemId, entry);
      this.schedule(entry);
    }
  }

  async cancelGeneration(libraryItemId: string): Promise<void> {
    const entry = this.active.get(libraryItemId);
    if (!entry) return;

    this.clearTimer(entry);
    this.active.delete(libraryItemId);
    this.persist();

    const client = this.deps.getClient();
    if (client) {
      try {
        await client.cancelJob(entry.jobId);
      } catch {
        // The local job is already stopped; the syncer will stop when it can.
      }
    }

    this.emit({
      ...entry,
      status: 'cancelled',
      error: null,
    });
  }

  getStatus(libraryItemId: string): LyricsSyncerUpdate | null {
    const entry = this.active.get(libraryItemId);
    if (!entry) return null;
    return this.toUpdate(entry);
  }

  dispose(): void {
    this.disposed = true;
    for (const entry of this.active.values()) {
      this.clearTimer(entry);
    }
    this.active.clear();
  }

  private toUpdate(entry: ActiveJob): LyricsSyncerUpdate {
    return {
      jobId: entry.jobId,
      libraryItemId: entry.libraryItemId,
      status: entry.status,
      progress: entry.progress,
      error: entry.error,
    };
  }

  private emit(entry: ActiveJob): void {
    this.deps.emitUpdate(this.toUpdate(entry));
  }

  private persist(): void {
    this.deps.setPersistedJobs(
      Array.from(this.active.values()).map(({ jobId, libraryItemId }) => ({
        jobId,
        libraryItemId,
      }))
    );
  }

  private clearTimer(entry: ActiveJob): void {
    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
  }

  private schedule(entry: ActiveJob, delayMs = this.pollIntervalMs): void {
    if (this.disposed || entry.timer) return;
    if (this.active.get(entry.libraryItemId) !== entry) return;

    entry.timer = setTimeout(() => {
      entry.timer = null;
      void this.poll(entry);
    }, delayMs);
  }

  private isCurrent(entry: ActiveJob): boolean {
    return !this.disposed && this.active.get(entry.libraryItemId) === entry;
  }

  private async poll(entry: ActiveJob): Promise<void> {
    if (!this.isCurrent(entry)) return;

    const client = this.deps.getClient();
    if (!client) {
      this.fail(entry, {
        code: 'SYNCER_UNAVAILABLE',
        message: 'Lyrics syncer is not configured',
      });
      return;
    }

    try {
      const job = await client.getJob(entry.jobId);
      if (!this.isCurrent(entry)) return;

      entry.retryCount = 0;
      entry.status = job.status;
      entry.progress = job.progress ?? null;
      entry.error = job.error ?? null;

      if (job.status === 'done') {
        await this.finish(entry);
        return;
      }

      this.emit(entry);

      if (job.status === 'failed' || job.status === 'cancelled') {
        this.remove(entry);
        return;
      }

      this.schedule(entry);
    } catch (error) {
      if (!this.isCurrent(entry)) return;

      if (isTransientRequestError(error)) {
        entry.retryCount += 1;
        const backoffMs = Math.min(
          this.pollIntervalMs * (2 ** Math.min(entry.retryCount, 5)),
          30000
        );
        this.schedule(entry, backoffMs);
        return;
      }

      this.fail(entry, {
        code: 'SYNCER_UNAVAILABLE',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private async finish(entry: ActiveJob): Promise<void> {
    const client = this.deps.getClient();
    if (!client) {
      this.fail(entry, {
        code: 'SYNCER_UNAVAILABLE',
        message: 'Lyrics syncer is not configured',
      });
      return;
    }

    try {
      const data = await client.getResult(entry.jobId);
      if (!this.isCurrent(entry)) return;

      const dir = this.deps.getBookLyricsPath();
      if (!dir) {
        throw new Error('Book lyrics directory is not configured');
      }

      await this.deps.saveResult(dir, `${entry.libraryItemId}.booklyrics.json`, data);
      if (!this.isCurrent(entry)) return;

      entry.status = 'done';
      entry.error = null;
      this.active.delete(entry.libraryItemId);
      this.persist();
      this.emit(entry);
    } catch (error) {
      if (this.isCurrent(entry)) {
        this.fail(entry, {
          code: 'SAVE_FAILED',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  private fail(entry: ActiveJob, error: LyricsSyncerJobError): void {
    entry.status = 'failed';
    entry.error = error;
    this.clearTimer(entry);
    this.active.delete(entry.libraryItemId);
    this.persist();
    this.emit(entry);
  }

  private remove(entry: ActiveJob): void {
    this.clearTimer(entry);
    this.active.delete(entry.libraryItemId);
    this.persist();
  }
}
