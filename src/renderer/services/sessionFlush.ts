export interface SessionFlushResult {
  ok: boolean;
  error?: string;
}

type SessionFlushHandler = () => Promise<SessionFlushResult>;

let handler: SessionFlushHandler | null = null;

export function registerSessionFlushHandler(next: SessionFlushHandler | null): void {
  handler = next;
}

export async function flushActiveSession(): Promise<SessionFlushResult> {
  if (!handler) {
    return { ok: true };
  }

  try {
    return await handler();
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
