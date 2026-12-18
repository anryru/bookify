import type { BookLyricsData } from '../shared/bookLyrics';
import type {
  LyricsSyncerJob,
  LyricsSyncerJobStartResponse,
  LyricsSyncerStartOptions,
  LyricsSyncerTestResult,
} from '../shared/lyricsSyncer';

export interface LyricsSyncerClientConfig {
  baseUrl: string;
  apiKey: string;
}

export class LyricsSyncerRequestError extends Error {
  readonly code?: string;
  readonly status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'LyricsSyncerRequestError';
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
const RESULT_REQUEST_TIMEOUT_MS = 60000;

export class LyricsSyncerClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: LyricsSyncerClientConfig, fetchImpl: typeof fetch = fetch) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.fetchImpl = fetchImpl;
  }

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS
  ): Promise<T> {
    let response: Response;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      response = await this.fetchImpl(this.url(path), {
        ...init,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          ...(init.headers as Record<string, string> | undefined),
        },
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new LyricsSyncerRequestError(`Lyrics syncer request timed out after ${timeoutMs}ms`, 0);
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new LyricsSyncerRequestError(`Lyrics syncer request failed: ${message}`, 0);
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      let code: string | undefined;
      let message = `Lyrics syncer request failed (HTTP ${response.status})`;

      try {
        const body = await response.json() as {
          error?: { code?: unknown; message?: unknown };
        };
        if (body?.error) {
          if (typeof body.error.code === 'string') {
            code = body.error.code;
          }
          if (typeof body.error.message === 'string' && body.error.message) {
            message = `Lyrics syncer request failed (HTTP ${response.status}${code ? ` ${code}` : ''}): ${body.error.message}`;
          } else if (code) {
            message = `Lyrics syncer request failed (HTTP ${response.status} ${code})`;
          }
        }
      } catch {
        // Keep the generic message when the response has no JSON error body.
      }

      throw new LyricsSyncerRequestError(message, response.status, code);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    if (!text) {
      return undefined as T;
    }

    try {
      return JSON.parse(text) as T;
    } catch {
      throw new LyricsSyncerRequestError('Lyrics syncer returned invalid JSON', response.status);
    }
  }

  async testConnection(): Promise<LyricsSyncerTestResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS);
    try {
      const response = await this.fetchImpl(this.url('/health'), {
        method: 'GET',
        signal: controller.signal,
      });
      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}` };
      }

      const body = await response.json() as { version?: unknown };
      return {
        ok: true,
        version: typeof body?.version === 'string' ? body.version : undefined,
      };
    } catch (error) {
      return {
        ok: false,
        error: controller.signal.aborted
          ? `Lyrics syncer request timed out after ${DEFAULT_REQUEST_TIMEOUT_MS}ms`
          : (error instanceof Error ? error.message : String(error)),
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async createJob(
    libraryItemId: string,
    options?: LyricsSyncerStartOptions
  ): Promise<LyricsSyncerJobStartResponse> {
    const body: Record<string, unknown> = { libraryItemId };
    if (options?.force !== undefined) {
      body.force = options.force;
    }
    if (options?.language !== undefined) {
      body.language = options.language;
    }

    return this.request<LyricsSyncerJobStartResponse>('/v1/jobs', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getJob(jobId: string): Promise<LyricsSyncerJob> {
    return this.request<LyricsSyncerJob>(`/v1/jobs/${encodeURIComponent(jobId)}`);
  }

  async getResult(jobId: string): Promise<BookLyricsData> {
    return this.request<BookLyricsData>(
      `/v1/jobs/${encodeURIComponent(jobId)}/result`,
      {},
      RESULT_REQUEST_TIMEOUT_MS
    );
  }

  async cancelJob(jobId: string): Promise<void> {
    await this.request<void>(`/v1/jobs/${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
    });
  }
}
