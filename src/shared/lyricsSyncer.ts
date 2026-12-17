export type LyricsSyncerJobStatus =
  | 'queued'
  | 'fetching'
  | 'parsing'
  | 'transcribing'
  | 'aligning'
  | 'done'
  | 'failed'
  | 'cancelled';

export interface LyricsSyncerJobError {
  code: string;
  message: string;
}

export interface LyricsSyncerJob {
  jobId: string;
  libraryItemId: string;
  status: LyricsSyncerJobStatus;
  progress: number | null;
  error: LyricsSyncerJobError | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface LyricsSyncerJobStartResponse {
  jobId: string;
  libraryItemId: string;
  status: LyricsSyncerJobStatus;
  deduplicated: boolean;
}

export interface LyricsSyncerStartOptions {
  force?: boolean;
  language?: string;
}

export interface LyricsSyncerUpdate {
  jobId: string;
  libraryItemId: string;
  status: LyricsSyncerJobStatus;
  progress: number | null;
  error: LyricsSyncerJobError | null;
}

export interface LyricsSyncerPersistedJob {
  jobId: string;
  libraryItemId: string;
}

export interface LyricsSyncerTestResult {
  ok: boolean;
  version?: string;
  error?: string;
}
