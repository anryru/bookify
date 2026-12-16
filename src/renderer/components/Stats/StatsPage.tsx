import { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useStats } from '../../context/StatsContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import type { ListeningSession } from '../../services/absClient';

type Tab = 'week' | 'month' | 'year';

function formatMinutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${m}`;
}

function formatHoursMin(seconds: number, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}${t('time.hour')} ${m}${t('time.minute')}`;
  return `${m}${t('time.minute')}`;
}

function formatRelativeTime(timestamp: number, t: (key: string, opts?: Record<string, unknown>) => string): string {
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

function isSameDay(d1: Date, d2: Date): boolean {
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
}

function isInPeriod(timestamp: number, startDate: Date, endDate: Date): boolean {
  const d = new Date(timestamp);
  return d >= startDate && d <= endDate;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed || 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

const PAGE_STYLE: CSSProperties = {
  padding: '24px 32px',
  paddingBottom: 40,
};

const HEADER_STYLE: CSSProperties = {
  marginBottom: 24,
};

const SECTION_TITLE_STYLE: CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  margin: '24px 0 12px 0',
};

const TABS_STYLE: CSSProperties = {
  display: 'flex',
  gap: 8,
};

const CARDS_ROW_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: 16,
  marginBottom: 24,
};

const BAR_CHART_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: 8,
  height: 160,
  padding: '16px 0',
};

const BAR_WRAP_STYLE: CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 4,
  height: '100%',
  justifyContent: 'flex-end',
};

interface StatsPageProps {
  onBookClick?: (book: LibraryItem) => void;
}

export function StatsPage({ onBookClick }: StatsPageProps) {
  const { t } = useTranslation();
  const { stats, loading, error, refresh } = useStats();
  const { client } = useAuth();
  const theme = useTheme();

  const TITLE_STYLE: CSSProperties = {
    fontSize: theme.fonts.size3xl,
    fontWeight: 700,
    margin: '0 0 16px 0',
    color: theme.colors.textSecondary,
  };

  const SECTION_TITLE: CSSProperties = {
    ...SECTION_TITLE_STYLE,
    color: theme.colors.textSecondary,
  };

  const TAB_STYLE = (active: boolean): CSSProperties => ({
    padding: '8px 20px',
    borderRadius: 20,
    border: 'none',
    fontSize: theme.fonts.sizeMd,
    fontWeight: 600,
    cursor: 'pointer',
    background: active ? theme.colors.accent : theme.colors.bgHover,
    color: active ? theme.colors.accentText : theme.colors.textMuted,
    transition: 'all 0.15s',
  });

  const CARD_STYLE: CSSProperties = {
    background: theme.colors.bgSurface,
    borderRadius: theme.radius.lg,
    padding: 20,
  };

  const CARD_LABEL_STYLE: CSSProperties = {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginBottom: 4,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
  };

  const CARD_VALUE_STYLE: CSSProperties = {
    fontSize: theme.fonts.size2xl,
    fontWeight: 700,
    color: theme.colors.textSecondary,
  };

  const CARD_SUB_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    color: theme.colors.textFaint,
    marginTop: 4,
  };

  const BAR_LABEL_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeXs,
    color: theme.colors.textMuted,
  };

  const [activeTab, setActiveTab] = useState<Tab>('week');

  // Keep period boundaries stable across re-renders.
  const now = useMemo(() => new Date(), []);
  const { weekStart, weekEnd, monthStart, monthEnd, yearStart, yearEnd } = useMemo(() => {
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(now);
    weekEnd.setHours(23, 59, 59, 999);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const yearStart = new Date(now.getFullYear(), 0, 1);
    const yearEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);

    return { weekStart, weekEnd, monthStart, monthEnd, yearStart, yearEnd };
  }, [now]);

  // Deduplicate sessions by libraryItemId (keep earliest in period)
  const dedupSessions = useCallback((sessions: ListeningSession[] | undefined) => {
    if (!sessions) return [];
    const seen = new Map<string, ListeningSession>();
    for (const s of sessions) {
      if (!seen.has(s.libraryItemId)) {
        seen.set(s.libraryItemId, s);
      }
    }
    return Array.from(seen.values());
  }, []);

  // Filter sessions by period
  const weekSessions = useMemo(() => {
    if (!stats?.recentSessions) return [];
    const filtered = stats.recentSessions.filter((s) => isInPeriod(s.startedAt, weekStart, weekEnd));
    return dedupSessions(filtered);
  }, [stats, weekStart, weekEnd, dedupSessions]);

  const monthSessions = useMemo(() => {
    if (!stats?.recentSessions) return [];
    const filtered = stats.recentSessions.filter((s) => isInPeriod(s.startedAt, monthStart, monthEnd));
    return dedupSessions(filtered);
  }, [stats, monthStart, monthEnd, dedupSessions]);

  const yearSessions = useMemo(() => {
    if (!stats?.recentSessions) return [];
    const filtered = stats.recentSessions.filter((s) => isInPeriod(s.startedAt, yearStart, yearEnd));
    return dedupSessions(filtered);
  }, [stats, yearStart, yearEnd, dedupSessions]);

  // Compute weekly data
  const weekData = useMemo(() => {
    if (!stats?.days) return null;
    const days: { date: Date; label: string; seconds: number; dayName: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        date: d,
        label: t(`calendar.day${d.getDay()}`),
        seconds: stats.days[key] || 0,
        dayName: key,
      });
    }
    const total = days.reduce((s, d) => s + d.seconds, 0);
    const activeDays = days.filter((d) => d.seconds > 0);
    const avg = activeDays.length > 0 ? total / activeDays.length : 0;
    const best = days.reduce((max, d) => (d.seconds > max.seconds ? d : max), days[0]);
    return { days, total, avg, best, activeDaysCount: activeDays.length };
  }, [stats, now]);

  // Compute streak
  const streak = useMemo(() => {
    if (!stats?.days) return 0;
    const dayKeys = Object.keys(stats.days).filter((k) => stats.days[k] > 0).sort().reverse();
    if (dayKeys.length === 0) return 0;
    let count = 0;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (dayKeys[0] !== today && dayKeys[0] !== yesterday) return 0;
    let check = new Date(dayKeys[0]);
    for (const key of dayKeys) {
      const expected = check.toISOString().slice(0, 10);
      if (key === expected) {
        count++;
        check.setDate(check.getDate() - 1);
      } else {
        break;
      }
    }
    return count;
  }, [stats]);

  // Compute books finished
  const booksFinished = useMemo(() => {
    if (!stats?.recentSessions) return 0;
    return stats.recentSessions.filter((s) => {
      if (s.duration > 0 && s.currentTime / s.duration > 0.9) return true;
      return false;
    }).length;
  }, [stats]);

  // Compute monthly data
  const monthData = useMemo(() => {
    if (!stats?.days) return null;
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    let total = 0;
    let activeDays = 0;
    for (const [key, seconds] of Object.entries(stats.days)) {
      const d = new Date(key);
      if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        total += seconds;
        if (seconds > 0) activeDays++;
      }
    }
    return { total, activeDays };
  }, [stats, now]);

  // Compute yearly data
  const yearData = useMemo(() => {
    if (!stats?.days || !stats?.items) return null;
    const currentYear = now.getFullYear();
    let totalSeconds = 0;
    let activeDays = 0;
    const months = new Array(12).fill(0);
    const authorMap = new Map<string, number>();
    const genreMap = new Map<string, number>();
    const narratorMap = new Map<string, number>();

    for (const [key, seconds] of Object.entries(stats.days)) {
      const d = new Date(key);
      if (d.getFullYear() === currentYear) {
        totalSeconds += seconds;
        if (seconds > 0) activeDays++;
        months[d.getMonth()] += seconds;
      }
    }

    for (const item of Object.values(stats.items)) {
      const time = item.timeListening;
      for (const author of item.mediaMetadata.authors) {
        authorMap.set(author.name, (authorMap.get(author.name) || 0) + time);
      }
      for (const genre of item.mediaMetadata.genres) {
        genreMap.set(genre, (genreMap.get(genre) || 0) + time);
      }
      for (const narrator of item.mediaMetadata.narrators) {
        narratorMap.set(narrator, (narratorMap.get(narrator) || 0) + time);
      }
    }

    const topAuthor = [...authorMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const topGenre = [...genreMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const topNarrator = [...narratorMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const bestMonthIdx = months.reduce((maxIdx, val, idx) => (val > months[maxIdx] ? idx : maxIdx), 0);
    const monthNames = [t('calendar.month0'), t('calendar.month1'), t('calendar.month2'), t('calendar.month3'), t('calendar.month4'), t('calendar.month5'), t('calendar.month6'), t('calendar.month7'), t('calendar.month8'), t('calendar.month9'), t('calendar.month10'), t('calendar.month11')];

    // Get unique book IDs and their coverPaths from recent sessions
    const sessionBookIds = new Map<string, string>();
    for (const s of stats.recentSessions) {
      if (!sessionBookIds.has(s.libraryItemId)) {
        sessionBookIds.set(s.libraryItemId, s.coverPath);
      }
    }
    const bookItemIds = [...sessionBookIds.keys()].slice(0, 20);

    return {
      totalSeconds,
      activeDays,
      totalSessions: stats.recentSessions.length,
      topAuthor: topAuthor?.[0] || '—',
      topGenre: topGenre?.[0] || '—',
      topNarrator: topNarrator?.[0] || '—',
      bestMonth: monthNames[bestMonthIdx],
      bookItemIds,
      months,
    };
  }, [stats, now]);

  const [failedCoverIds, setFailedCoverIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setFailedCoverIds(new Set());
  }, [yearData]);

  const markCoverFailed = useCallback((itemId: string) => {
    setFailedCoverIds((prev) => {
      if (prev.has(itemId)) return prev;
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
  }, []);

  // Stable collage layout for the year card.
  const yearCollageRows = useMemo(() => {
    if (!yearData || yearData.bookItemIds.length === 0) return [];

    const grid = 6;
    const totalCells = grid * grid;
    const ids = yearData.bookItemIds;
    const validIds = ids.filter((id) => !failedCoverIds.has(id));
    if (validIds.length === 0) return [];

    const cells: string[] = [];
    for (let i = 0; i < totalCells; i++) {
      cells.push(ids[i % ids.length]);
    }

    const seed = hashString(`${now.getFullYear()}:${ids.join('|')}`);
    const shuffled = deterministicShuffle(cells, seed);
    const rows: string[][] = [];
    for (let r = 0; r < grid; r++) {
      const row = shuffled.slice(r * grid, (r + 1) * grid).map((itemId, cIdx) => (
        failedCoverIds.has(itemId)
          ? validIds[(r * grid + cIdx) % validIds.length]
          : itemId
      ));
      rows.push(row);
    }
    return rows;
  }, [yearData, now, failedCoverIds]);

  // Yearly heatmap data
  const heatmapData = useMemo(() => {
    if (!stats?.days) return [];
    const year = now.getFullYear();
    const days: { date: string; seconds: number; level: number }[] = [];
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);

    let maxSeconds = 0;
    for (const d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      if (stats.days[key] && stats.days[key] > maxSeconds) {
        maxSeconds = stats.days[key];
      }
    }

    for (const d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const seconds = stats.days[key] || 0;
      const level = maxSeconds > 0 ? Math.ceil((seconds / maxSeconds) * 4) : 0;
      days.push({ date: key, seconds, level });
    }
    return days;
  }, [stats, now]);

  const handleSessionClick = useCallback(async (session: ListeningSession) => {
    if (!client || !onBookClick) return;
    try {
      const book = await client.getItem(session.libraryItemId);
      onBookClick(book);
    } catch {
      // ignore
    }
  }, [client, onBookClick]);

  if (loading) {
    return (
      <div style={PAGE_STYLE}>
        <p style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeLg }}>{t('common.loading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={PAGE_STYLE} role="alert">
        <p style={{ color: theme.colors.danger, fontSize: theme.fonts.sizeLg }}>{t('common.error')}: {error}</p>
        <button
          type="button"
          onClick={() => { void refresh(); }}
          style={{
            backgroundColor: theme.colors.bgInput,
            color: theme.colors.textSecondary,
            border: 'none',
            borderRadius: theme.radius.md,
            padding: '8px 16px',
            fontSize: theme.fonts.sizeMd,
            cursor: 'pointer',
          }}
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (!stats) {
    return (
      <div style={PAGE_STYLE}>
        <p style={{ color: theme.colors.textMuted, fontSize: theme.fonts.sizeLg }}>{t('stats.noData')}</p>
      </div>
    );
  }

  const maxWeekSeconds = weekData ? Math.max(...weekData.days.map((d) => d.seconds), 1) : 1;

  const renderSessions = (sessions: ListeningSession[]) => (
    <div style={{ background: theme.colors.bgSurface, borderRadius: theme.radius.lg, overflow: 'hidden' }}>
      {sessions.length === 0 && (
        <div style={{ padding: 20, color: theme.colors.textFaint, textAlign: 'center' }}>{t('stats.noData')}</div>
      )}
      {sessions.slice(0, 10).map((session, idx) => {
        const coverUrl = client
          ? client.getItemCoverUrl(session.libraryItemId, 200)
          : null;
        return (
          <div
            key={session.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 16px',
              borderBottom: idx < Math.min(sessions.length, 10) - 1 ? `1px solid ${theme.colors.bgHover}` : 'none',
              cursor: onBookClick ? 'pointer' : 'default',
            }}
            onClick={() => handleSessionClick(session)}
          >
            {coverUrl && (
              <img
                src={coverUrl}
                alt=""
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: theme.radius.sm,
                  objectFit: 'cover',
                  flexShrink: 0,
                }}
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: theme.fonts.sizeMd, color: theme.colors.textSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {session.displayTitle}
              </div>
              <div style={{ fontSize: 12, color: theme.colors.textFaint }}>
                {formatRelativeTime(session.startedAt, t)}
              </div>
            </div>
            <div style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.textMuted, flexShrink: 0 }}>
              {session.timeListening < 60
                ? `${Math.round(session.timeListening)} ${t('stats.seconds')}`
                : formatHoursMin(session.timeListening, t)}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div style={PAGE_STYLE}>
      <div style={HEADER_STYLE}>
        <h1 style={TITLE_STYLE}>{t('stats.title')}</h1>
        <div style={TABS_STYLE}>
          {(['week', 'month', 'year'] as Tab[]).map((tab) => (
            <button key={tab} style={TAB_STYLE(activeTab === tab)} onClick={() => setActiveTab(tab)}>
              {t(`stats.${tab}`)}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'week' && weekData && (
        <>
          <div style={CARDS_ROW_STYLE}>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.booksFinished')}</div>
              <div style={CARD_VALUE_STYLE}>{booksFinished}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.daysListened')}</div>
              <div style={CARD_VALUE_STYLE}>{weekData.activeDaysCount}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.minutesListened')}</div>
              <div style={CARD_VALUE_STYLE}>{formatMinutes(weekData.total)}</div>
              <div style={CARD_SUB_STYLE}>{formatHoursMin(weekData.total, t)}</div>
            </div>
          </div>

          <h3 style={SECTION_TITLE}>{t('stats.last7Days')}</h3>
          <div style={{ background: theme.colors.bgSurface, borderRadius: theme.radius.lg, padding: 20 }}>
            <div style={BAR_CHART_STYLE}>
              {weekData.days.map((day) => {
                const heightPct = maxWeekSeconds > 0 ? (day.seconds / maxWeekSeconds) * 120 : 0;
                return (
                  <div key={day.dayName} style={BAR_WRAP_STYLE}>
                    <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textSecondary, fontWeight: 600 }}>
                      {day.seconds > 0 ? formatMinutes(day.seconds) : ''}
                    </div>
                    <div
                      style={{
                        width: '100%',
                        height: Math.max(heightPct, 2),
                        backgroundColor: day.seconds > 0 ? theme.colors.accent : theme.colors.borderLight,
                        borderRadius: theme.radius.sm,
                        minHeight: 2,
                      }}
                    />
                    <div style={BAR_LABEL_STYLE}>{day.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ ...CARDS_ROW_STYLE, marginTop: 16 }}>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.weeklyTotal')}</div>
              <div style={CARD_VALUE_STYLE}>{formatHoursMin(weekData.total, t)}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.dailyAverage')}</div>
              <div style={CARD_VALUE_STYLE}>{formatMinutes(weekData.avg)}</div>
              <div style={CARD_SUB_STYLE}>{t('stats.minutes')}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.bestDay')}</div>
              <div style={CARD_VALUE_STYLE}>{formatMinutes(weekData.best.seconds)}</div>
              <div style={CARD_SUB_STYLE}>{weekData.best.label}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.streak')}</div>
              <div style={CARD_VALUE_STYLE}>{streak}</div>
              <div style={CARD_SUB_STYLE}>{t('stats.days')} {t('stats.consecutive')}</div>
            </div>
          </div>

          <h3 style={SECTION_TITLE}>{t('stats.recentSessions')}</h3>
          {renderSessions(weekSessions)}
        </>
      )}

      {activeTab === 'month' && monthData && (
        <>
          <div style={CARDS_ROW_STYLE}>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.minutesListened')}</div>
              <div style={CARD_VALUE_STYLE}>{formatMinutes(monthData.total)}</div>
              <div style={CARD_SUB_STYLE}>{formatHoursMin(monthData.total, t)}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.daysListened')}</div>
              <div style={CARD_VALUE_STYLE}>{monthData.activeDays}</div>
            </div>
            <div style={CARD_STYLE}>
              <div style={CARD_LABEL_STYLE}>{t('stats.dailyAverage')}</div>
              <div style={CARD_VALUE_STYLE}>
                {monthData.activeDays > 0 ? formatMinutes(monthData.total / monthData.activeDays) : '0'}
              </div>
              <div style={CARD_SUB_STYLE}>{t('stats.minutes')}</div>
            </div>
          </div>

          <h3 style={SECTION_TITLE}>{t('stats.listeningTime')}</h3>
          <MonthChart days={stats.days} />

          <h3 style={SECTION_TITLE}>{t('stats.recentSessions')}</h3>
          {renderSessions(monthSessions)}
        </>
      )}

      {activeTab === 'year' && yearData && (
        <>
          <div style={{
            background: `linear-gradient(135deg, ${theme.colors.bgSurface} 0%, ${theme.colors.bg} 100%)`,
            borderRadius: theme.radius.xl,
            padding: 24,
            marginBottom: 24,
            position: 'relative',
            overflow: 'hidden',
          }}>
            {yearCollageRows.length > 0 && client && (
              <div style={{
                position: 'absolute',
                top: '-400%',
                left: 0,
                right: 0,
                bottom: 0,
                pointerEvents: 'none',
                zIndex: 0,
                transform: 'rotate(30deg)',
                transformOrigin: 'center center',
                opacity: 0.15,
              }}>
                {yearCollageRows.map((row, r) => (
                  <div key={r} style={{
                    display: 'flex',
                    gap: 12,
                    marginBottom: 12,
                    marginLeft: r % 2 === 0 ? 0 : 60,
                  }}>
                    {row.map((itemId, cIdx) => (
                      <img
                        key={`${r}-${cIdx}`}
                        src={client.getItemCoverUrl(itemId, 200)}
                        alt=""
                        onError={() => markCoverFailed(itemId)}
                        style={{ width: 320, height: 320, borderRadius: theme.radius.sm, objectFit: 'cover', flexShrink: 0, background: theme.colors.bgHover }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
            <div style={{ position: 'relative', zIndex: 1 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: theme.colors.accent, margin: '0 0 16px 0' }}>
                {t('stats.yearInReview')} {now.getFullYear()}
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.booksCompleted')}</div>
                  <div style={{ fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary }}>{booksFinished}</div>
                </div>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.totalTime')}</div>
                  <div style={{ fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary }}>{formatHoursMin(yearData.totalSeconds, t)}</div>
                </div>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.sessions')}</div>
                  <div style={{ fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary }}>{yearData.totalSessions}</div>
                </div>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.topNarrator')}</div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: theme.colors.textSecondary }}>{yearData.topNarrator}</div>
                </div>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.topGenre')}</div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: theme.colors.textSecondary }}>{yearData.topGenre}</div>
                </div>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.topAuthor')}</div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: theme.colors.textSecondary }}>{yearData.topAuthor}</div>
                </div>
                <div>
                  <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.bestMonth')}</div>
                  <div style={{ fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary }}>{yearData.bestMonth}</div>
                </div>
              </div>
            </div>
          </div>

          <h3 style={SECTION_TITLE}>
            {t('stats.listeningActivity')}
          </h3>
          <div style={{ background: theme.colors.bgSurface, borderRadius: theme.radius.lg, padding: 20, overflowX: 'auto' }}>
            <HeatmapGrid data={heatmapData} activeDays={yearData.activeDays} t={t} />
          </div>

          <h3 style={SECTION_TITLE}>{t('stats.recentSessions')}</h3>
          {renderSessions(yearSessions)}
        </>
      )}
    </div>
  );
}

function MonthChart({ days }: { days: Record<string, number> }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const theme = useTheme();

  const chartData: { day: number; seconds: number }[] = [];
  let maxSeconds = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const seconds = days[key] || 0;
    chartData.push({ day: d, seconds });
    if (seconds > maxSeconds) maxSeconds = seconds;
  }

  if (maxSeconds === 0) maxSeconds = 1;

  return (
    <div style={{ background: theme.colors.bgSurface, borderRadius: theme.radius.lg, padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 120 }}>
        {chartData.map((d) => {
          const heightPct = (d.seconds / maxSeconds) * 100;
          return (
            <div
              key={d.day}
              style={{
                flex: 1,
                height: Math.max(heightPct, 2),
                backgroundColor: d.seconds > 0 ? theme.colors.accent : theme.colors.borderLight,
                borderRadius: 2,
                minHeight: 2,
              }}
            />
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
        <span style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textFaint }}>1</span>
        <span style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textFaint }}>{daysInMonth}</span>
      </div>
    </div>
  );
}

interface HeatmapDay {
  date: string;
  seconds: number;
  level: number;
}

function parseDateStr(s: string): { year: number; month: number; day: number; dow: number } {
  const [y, m, d] = s.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return { year: y, month: m - 1, day: d, dow };
}

function HeatmapGrid({ data, activeDays, t }: { data: HeatmapDay[]; activeDays: number; t: (key: string, opts?: Record<string, unknown>) => string }) {
  const theme = useTheme();
  const levelColors = [theme.colors.bgHover, '#0d3320', '#145230', theme.colors.accent, '#2aff8a'];
  const MONTH_NAMES = [t('calendar.month0'), t('calendar.month1'), t('calendar.month2'), t('calendar.month3'), t('calendar.month4'), t('calendar.month5'), t('calendar.month6'), t('calendar.month7'), t('calendar.month8'), t('calendar.month9'), t('calendar.month10'), t('calendar.month11')];
  const DOW_LABELS = [t('calendar.day1'), t('calendar.day2'), t('calendar.day3'), t('calendar.day4'), t('calendar.day5'), t('calendar.day6'), t('calendar.day0')];
  const SHOWN = new Set([0, 6]);
  const CELL = 13;
  const GAP = 2;

  const scrollRef = useRef<HTMLDivElement>(null);
  const userScrolledRef = useRef(false);
  const lastAutoScrollAtRef = useRef(0);
  const lastAutoScrollLeftRef = useRef(0);

  // Detect year from the most common year in first 7 entries
  const yearCounts = new Map<number, number>();
  for (const d of data.slice(0, 14)) {
    if (d.date) {
      const y = parseInt(d.date.split('-')[0]);
      yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
    }
  }
  let year = new Date().getFullYear();
  let maxCount = 0;
  for (const [y, c] of yearCounts) {
    if (c > maxCount) { maxCount = c; year = y; }
  }

  // Find Jan 1 of the target year
  const jan1Idx = data.findIndex((d) => {
    if (!d.date) return false;
    const [y, m, day] = d.date.split('-').map(Number);
    return y === year && m === 1 && day === 1;
  });

  const jan1Dow = jan1Idx >= 0 ? parseDateStr(data[jan1Idx].date).dow : 1;
  const padCount = jan1Dow === 0 ? 6 : jan1Dow - 1;

  // Build weeks: include padding days before Jan 1, then all year days
  const weeks: HeatmapDay[][] = [];
  let currentWeek: HeatmapDay[] = [];

  // Add empty padding cells for days before Jan 1
  for (let i = 0; i < padCount; i++) {
    currentWeek.push({ date: '', seconds: 0, level: -1 });
  }

  // Start from the data entry that includes padding (days before Jan 1)
  const dataStart = Math.max(0, jan1Idx - padCount);

  for (let i = dataStart; i < data.length; i++) {
    const day = data[i];
    // Skip days from previous year beyond padding
    if (day.date) {
      const [y] = day.date.split('-').map(Number);
      if (y < year && currentWeek.length >= padCount) continue;
    }
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  // Month labels: use first real day of each week, skip prev year weeks
  const monthLabelByWeek: string[] = new Array(weeks.length).fill('');
  let lastMonth = -1;

  weeks.forEach((w, wi) => {
    const firstReal = w.find((d) => d.date);
    if (!firstReal) return;
    const pd = parseDateStr(firstReal.date);
    if (pd.year !== year) return;
    if (pd.month !== lastMonth) {
      monthLabelByWeek[wi] = MONTH_NAMES[pd.month];
      lastMonth = pd.month;
    }
  });

  const scrollToCurrentWeek = useCallback(() => {
    const el = scrollRef.current;
    if (!el || userScrolledRef.current) return;

    const today = new Date();
    const dayIndex = Math.floor(
      (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(year, 0, 1)) / 86400000
    );
    const currentWeek = Math.max(
      0,
      Math.min(weeks.length - 1, Math.floor((padCount + dayIndex) / 7))
    );
    const weekWidth = CELL + GAP;
    const target = currentWeek * weekWidth + CELL / 2 - el.clientWidth / 2;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);

    el.scrollLeft = Math.max(0, Math.min(maxScroll, target));
    lastAutoScrollAtRef.current = Date.now();
    lastAutoScrollLeftRef.current = el.scrollLeft;
  }, [year, padCount, weeks.length]);

  useLayoutEffect(() => {
    scrollToCurrentWeek();
  }, [scrollToCurrentWeek]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const onResize = () => {
      if (!userScrolledRef.current) scrollToCurrentWeek();
    };

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    observer?.observe(el);
    window.addEventListener('resize', onResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [scrollToCurrentWeek]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    // Ignore the scroll event triggered by our own auto-scroll.
    if (Date.now() - lastAutoScrollAtRef.current < 200) return;
    if (Math.abs(el.scrollLeft - lastAutoScrollLeftRef.current) > 2) {
      userScrolledRef.current = true;
    }
  };

  if (data.length === 0) return null;

  return (
    <div>
      <div style={{ fontSize: 12, color: theme.colors.textMuted, marginBottom: 8 }}>
        {t('stats.listeningDays', { count: activeDays })}
      </div>

      <div style={{ display: 'flex' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: GAP, width: 28, flexShrink: 0 }}>
          <div style={{ height: 14 }} />
          {DOW_LABELS.map((label, i) => (
            <div key={i} style={{ height: CELL, fontSize: 9, color: SHOWN.has(i) ? theme.colors.textMuted : 'transparent', lineHeight: `${CELL}px` }}>
              {label}
            </div>
          ))}
        </div>

        <div ref={scrollRef} onScroll={handleScroll} style={{ overflowX: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', gap: GAP, marginBottom: 2 }}>
            {monthLabelByWeek.map((label, i) => (
              <div key={i} style={{ width: CELL, fontSize: 9, color: theme.colors.textFaint, flexShrink: 0 }}>
                {label}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: GAP }}>
            {weeks.map((w, wi) => (
              <div key={wi} style={{ display: 'flex', flexDirection: 'column', gap: GAP }}>
                {w.map((day, di) => (
                  <div
                    key={di}
                    style={{
                      width: CELL,
                      height: CELL,
                      borderRadius: 2,
                      backgroundColor: day.level < 0 ? 'transparent' : levelColors[day.level],
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: GAP, marginLeft: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 9, color: theme.colors.textFaint, marginRight: 2 }}>{t('stats.less')}</span>
          {levelColors.map((color, i) => (
            <div key={i} style={{ width: CELL, height: CELL, borderRadius: 2, backgroundColor: color }} />
          ))}
          <span style={{ fontSize: 9, color: theme.colors.textFaint, marginLeft: 2 }}>{t('stats.more')}</span>
        </div>
      </div>
    </div>
  );
}
