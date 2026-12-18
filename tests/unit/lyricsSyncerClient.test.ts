// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LyricsSyncerClient, LyricsSyncerRequestError } from '../../src/main/lyricsSyncerClient';

function mockResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(typeof body === 'string' ? body : JSON.stringify(body)),
    headers: new Headers({ 'content-type': 'application/json' }),
  } as unknown as Response;
}

function getHeader(init: RequestInit | undefined, name: string): string | null {
  const headers = init?.headers;
  if (!headers) return null;
  if (headers instanceof Headers) return headers.get(name);
  if (Array.isArray(headers)) {
    const pair = headers.find(([key]) => key.toLowerCase() === name.toLowerCase());
    return pair?.[1] ?? null;
  }
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase());
  return entry ? String(entry[1]) : null;
}

function createClient(fetchMock: ReturnType<typeof vi.fn>) {
  return new LyricsSyncerClient(
    { baseUrl: 'http://syncer.test/', apiKey: 'syncer-secret' },
    fetchMock as unknown as typeof fetch
  );
}

describe('LyricsSyncerClient', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('checks connection through /health and normalizes the base URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ status: 'ok', version: '0.1.0' }));
    const client = createClient(fetchMock);

    const result = await client.testConnection();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://syncer.test/health',
      expect.objectContaining({ method: 'GET' })
    );
    expect(result).toEqual({ ok: true, version: '0.1.0' });
  });

  it('reports an unreachable syncer without throwing', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED'));
    const client = createClient(fetchMock);

    const result = await client.testConnection();

    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('creates a job with the syncer API key and the requested options', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockResponse(
        {
          jobId: 'job-1',
          libraryItemId: 'book-1',
          status: 'queued',
          deduplicated: false,
        },
        202
      )
    );
    const client = createClient(fetchMock);

    const result = await client.createJob('book-1', { force: true, language: 'ru' });

    expect(result.jobId).toBe('job-1');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://syncer.test/v1/jobs',
      expect.objectContaining({ method: 'POST' })
    );
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(getHeader(init, 'authorization')).toBe('Bearer syncer-secret');
    expect(getHeader(init, 'content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({
      libraryItemId: 'book-1',
      force: true,
      language: 'ru',
    });
  });

  it('polls job status and downloads the result using the job id', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(mockResponse({
        jobId: 'job-1',
        libraryItemId: 'book-1',
        status: 'transcribing',
        progress: 0.5,
        error: null,
        createdAt: '2026-12-17T01:00:00Z',
        updatedAt: '2026-12-17T01:01:00Z',
      }))
      .mockResolvedValueOnce(mockResponse({
        version: '1.0',
        libraryItemId: 'book-1',
        language: 'ru',
        generatedAt: '2026-12-17T02:00:00Z',
        chapters: [{ chapterId: 0, chapterTitle: 'Глава 1', start: 0, end: 10, words: [] }],
      }));
    const client = createClient(fetchMock);

    const job = await client.getJob('job-1');
    expect(job.status).toBe('transcribing');
    expect(job.progress).toBe(0.5);
    expect(fetchMock.mock.calls[0][0]).toBe('http://syncer.test/v1/jobs/job-1');

    const result = await client.getResult('job-1');
    expect(result.libraryItemId).toBe('book-1');
    expect(result.chapters).toHaveLength(1);
    expect(fetchMock.mock.calls[1][0]).toBe('http://syncer.test/v1/jobs/job-1/result');
  });

  it('cancels a job with DELETE', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse(null, 204));
    const client = createClient(fetchMock);

    await client.cancelJob('job-1');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://syncer.test/v1/jobs/job-1',
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('rejects non-successful responses and never exposes the API key in the error', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockResponse(
        { error: { code: 'UNAUTHORIZED', message: 'Invalid syncer API key' } },
        401
      )
    );
    const client = createClient(fetchMock);

    const error = await client.createJob('book-1').catch((err) => err);

    expect(error).toBeInstanceOf(Error);
    expect(String(error.message)).toMatch(/401|UNAUTHORIZED|unauthorized/i);
    expect(String(error.message)).not.toContain('syncer-secret');
  });

  it('times out a hanging request and exposes it as a retryable request error', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => (
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      })
    ));
    const client = createClient(fetchMock);

    const result = client.getJob('job-1').catch((error) => error);
    await vi.advanceTimersByTimeAsync(15000);
    const error = await result;

    expect(error).toBeInstanceOf(LyricsSyncerRequestError);
    expect(error.status).toBe(0);
    expect(String(error.message)).toMatch(/timed out/i);
    vi.useRealTimers();
  });
});
