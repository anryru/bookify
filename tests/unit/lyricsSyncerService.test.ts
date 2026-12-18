// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LyricsSyncerRequestError } from '../../src/main/lyricsSyncerClient';
import { LyricsSyncerService } from '../../src/main/lyricsSyncerService';

const job = (overrides: Record<string, unknown> = {}) => ({
  jobId: 'job-1',
  libraryItemId: 'book-1',
  status: 'queued',
  progress: null,
  error: null,
  createdAt: '2026-12-17T01:00:00Z',
  updatedAt: '2026-12-17T01:00:00Z',
  ...overrides,
});

const result = {
  version: '1.0',
  libraryItemId: 'book-1',
  language: 'ru',
  generatedAt: '2026-12-17T02:00:00Z',
  chapters: [
    {
      chapterId: 0,
      chapterTitle: 'Глава 1',
      start: 0,
      end: 10,
      words: [
        { w: 'Он', s: 0.5, e: 0.8 },
        { w: 'пришёл', s: 0.8, e: 1.2 },
      ],
    },
  ],
};

function setup(overrides: {
  persisted?: Array<{ jobId: string; libraryItemId: string }>;
  bookLyricsPath?: string;
  client?: any;
} = {}) {
  const client = overrides.client ?? {
    createJob: vi.fn(),
    getJob: vi.fn(),
    getResult: vi.fn(),
    cancelJob: vi.fn(),
  };
  let persisted = overrides.persisted ?? [];
  const saveResult = vi.fn().mockResolvedValue(undefined);
  const emitUpdate = vi.fn();
  const service = new LyricsSyncerService({
    getClient: () => client,
    getBookLyricsPath: () => overrides.bookLyricsPath ?? '/lyrics',
    saveResult,
    getPersistedJobs: () => persisted,
    setPersistedJobs: (jobs: Array<{ jobId: string; libraryItemId: string }>) => {
      persisted = jobs;
    },
    emitUpdate,
    pollIntervalMs: 1000,
  });

  return {
    service,
    client,
    saveResult,
    emitUpdate,
    getPersistedJobs: () => persisted,
  };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('LyricsSyncerService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('polls a job until done, saves the result, and clears the active job', async () => {
    const { service, client, saveResult, emitUpdate, getPersistedJobs } = setup();
    client.createJob.mockResolvedValue({
      jobId: 'job-1',
      libraryItemId: 'book-1',
      status: 'queued',
      deduplicated: false,
    });
    client.getJob
      .mockResolvedValueOnce(job({ status: 'transcribing', progress: 0.4 }))
      .mockResolvedValueOnce(job({ status: 'done', progress: 1 }));
    client.getResult.mockResolvedValue(result);

    await service.startGeneration('book-1', { force: true });

    expect(client.createJob).toHaveBeenCalledWith('book-1', { force: true });
    expect(getPersistedJobs()).toEqual([
      expect.objectContaining({ jobId: 'job-1', libraryItemId: 'book-1' }),
    ]);
    expect(client.getJob).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    await flush();

    expect(client.getJob).toHaveBeenCalledTimes(1);
    expect(emitUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ libraryItemId: 'book-1', jobId: 'job-1', status: 'transcribing' })
    );

    await vi.advanceTimersByTimeAsync(1000);
    await flush();

    expect(client.getJob).toHaveBeenCalledTimes(2);
    expect(client.getResult).toHaveBeenCalledWith('job-1');
    expect(saveResult).toHaveBeenCalledWith('/lyrics', 'book-1.booklyrics.json', result);
    expect(getPersistedJobs()).toEqual([]);
    expect(emitUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        libraryItemId: 'book-1',
        jobId: 'job-1',
        status: 'done',
        progress: 1,
        error: null,
      })
    );
    service.dispose();
  });

  it('restores an active job and resumes polling for it', async () => {
    const { service, client, saveResult, emitUpdate, getPersistedJobs } = setup({
      persisted: [{ jobId: 'job-9', libraryItemId: 'book-9' }],
    });
    client.getJob.mockResolvedValue(job({ jobId: 'job-9', libraryItemId: 'book-9', status: 'done', progress: 1 }));
    client.getResult.mockResolvedValue({ ...result, libraryItemId: 'book-9' });

    await service.resume();
    await vi.advanceTimersByTimeAsync(1000);
    await flush();

    expect(client.getJob).toHaveBeenCalledWith('job-9');
    expect(saveResult).toHaveBeenCalledWith(
      '/lyrics',
      'book-9.booklyrics.json',
      expect.objectContaining({ libraryItemId: 'book-9' })
    );
    expect(getPersistedJobs()).toEqual([]);
    expect(emitUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ libraryItemId: 'book-9', jobId: 'job-9', status: 'done' })
    );
    service.dispose();
  });

  it('cancels an active job and stops polling it', async () => {
    const { service, client, emitUpdate, getPersistedJobs } = setup();
    client.createJob.mockResolvedValue({
      jobId: 'job-1',
      libraryItemId: 'book-1',
      status: 'queued',
      deduplicated: false,
    });
    client.cancelJob.mockResolvedValue(undefined);

    await service.startGeneration('book-1');
    emitUpdate.mockClear();

    await service.cancelGeneration('book-1');
    await vi.advanceTimersByTimeAsync(5000);
    await flush();

    expect(client.cancelJob).toHaveBeenCalledWith('job-1');
    expect(emitUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ libraryItemId: 'book-1', jobId: 'job-1', status: 'cancelled' })
    );
    expect(getPersistedJobs()).toEqual([]);
    expect(client.getJob).not.toHaveBeenCalled();
    service.dispose();
  });

  it('propagates a failed job and does not save a result', async () => {
    const { service, client, saveResult, emitUpdate, getPersistedJobs } = setup();
    client.createJob.mockResolvedValue({
      jobId: 'job-1',
      libraryItemId: 'book-1',
      status: 'queued',
      deduplicated: false,
    });
    client.getJob.mockResolvedValue(
      job({
        status: 'failed',
        error: { code: 'NO_EPUB', message: 'The item has no EPUB' },
      })
    );

    await service.startGeneration('book-1');
    await vi.advanceTimersByTimeAsync(1000);
    await flush();

    expect(client.getResult).not.toHaveBeenCalled();
    expect(saveResult).not.toHaveBeenCalled();
    expect(getPersistedJobs()).toEqual([]);
    expect(emitUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'failed',
        error: { code: 'NO_EPUB', message: 'The item has no EPUB' },
      })
    );
    service.dispose();
  });

  it('retries transient polling failures without losing the active job', async () => {
    const { service, client, getPersistedJobs } = setup();
    client.createJob.mockResolvedValue({
      jobId: 'job-1',
      libraryItemId: 'book-1',
      status: 'queued',
      deduplicated: false,
    });
    client.getJob
      .mockRejectedValueOnce(new LyricsSyncerRequestError('network timeout', 0))
      .mockResolvedValue(job({ status: 'queued' }));

    await service.startGeneration('book-1');
    await vi.advanceTimersByTimeAsync(1000);
    await flush();

    expect(client.getJob).toHaveBeenCalledTimes(1);
    expect(getPersistedJobs()).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(2000);
    await flush();

    expect(client.getJob).toHaveBeenCalledTimes(2);
    expect(getPersistedJobs()).toHaveLength(1);
    service.dispose();
  });

  it('fails a job on a permanent polling error', async () => {
    const { service, client, getPersistedJobs, emitUpdate } = setup();
    client.createJob.mockResolvedValue({
      jobId: 'job-1',
      libraryItemId: 'book-1',
      status: 'queued',
      deduplicated: false,
    });
    client.getJob.mockRejectedValue(new LyricsSyncerRequestError('unauthorized', 401));

    await service.startGeneration('book-1');
    await vi.advanceTimersByTimeAsync(1000);
    await flush();

    expect(getPersistedJobs()).toEqual([]);
    expect(emitUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        libraryItemId: 'book-1',
        jobId: 'job-1',
        status: 'failed',
      })
    );
    service.dispose();
  });

  it('refuses to start without a lyrics directory or syncer configuration', async () => {
    const withoutDirectory = setup({ bookLyricsPath: '' });
    await expect(withoutDirectory.service.startGeneration('book-1')).rejects.toThrow();
    expect(withoutDirectory.client.createJob).not.toHaveBeenCalled();
    withoutDirectory.service.dispose();

    const noClient = new LyricsSyncerService({
      getClient: () => null,
      getBookLyricsPath: () => '/lyrics',
      saveResult: vi.fn(),
      getPersistedJobs: () => [],
      setPersistedJobs: vi.fn(),
      emitUpdate: vi.fn(),
    });
    await expect(noClient.startGeneration('book-1')).rejects.toThrow();
    noClient.dispose();
  });
});
