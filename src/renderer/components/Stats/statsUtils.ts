export type StatsTranslator = (key: string, opts?: Record<string, unknown>) => string;

export function formatMinutes(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${minutes}`;
}

export function formatHoursMin(seconds: number, t: StatsTranslator): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}${t('time.hour')} ${minutes}${t('time.minute')}`;
  return `${minutes}${t('time.minute')}`;
}

export function formatRelativeTime(timestamp: number, t: StatsTranslator): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return t('stats.justNow');
  if (minutes < 60) return t('stats.minutesAgo', { count: minutes });
  if (hours < 24) return t('stats.hoursAgo', { count: hours });
  if (days === 1) return t('stats.yesterday');
  return t('stats.daysAgo', { count: days });
}

export function isInPeriod(timestamp: number, startDate: Date, endDate: Date): boolean {
  const date = new Date(timestamp);
  return date >= startDate && date <= endDate;
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed || 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };

  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(next() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }

  return result;
}
