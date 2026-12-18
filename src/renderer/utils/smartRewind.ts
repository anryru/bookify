export const SMART_REWIND_SECONDS = 30;
export const SMART_REWIND_AFTER_MS = 24 * 60 * 60 * 1000;

export function applySmartRewind(
  currentTime: number,
  lastListenedAt: number,
  enabled: boolean,
  now: number = Date.now()
): number {
  if (!enabled || !Number.isFinite(currentTime) || currentTime <= 0) {
    return currentTime;
  }
  if (!Number.isFinite(lastListenedAt) || lastListenedAt <= 0) {
    return currentTime;
  }
  if (now - lastListenedAt < SMART_REWIND_AFTER_MS) {
    return currentTime;
  }
  return Math.max(0, currentTime - SMART_REWIND_SECONDS);
}
