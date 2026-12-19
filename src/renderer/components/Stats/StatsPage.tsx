import { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useStats } from '../../context/StatsContext';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../theme/ThemeContext';
import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import type { ListeningSession } from '../../services/absClient';

import { MonthChart } from './MonthChart';
import { HeatmapGrid } from './HeatmapGrid';
import {
  BAR_CHART_STYLE,
  BAR_WRAP_STYLE,
  CARDS_ROW_STYLE,
  HEADER_STYLE,
  PAGE_STYLE,
  SECTION_TITLE_STYLE,
  TABS_STYLE,
} from './statsStyles';
import {
  deterministicShuffle,
  formatHoursMin,
  formatMinutes,
  formatRelativeTime,
  hashString,
  isInPeriod,
} from './statsUtils';
import { calculateGoalProgress } from './goalUtils';

type Tab = 'week' | 'month' | 'year';

interface StatsPageProps {
  onBookClick?: (book: LibraryItem) => void;
}

export function StatsPage({ onBookClick }: StatsPageProps) {
  const { t } = useTranslation();
  const { stats, loading, error, refresh } = useStats();
  const { client } = useAuth();
  const { settings } = useSettings();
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
    const check = new Date(dayKeys[0]);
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

  const dailyGoal = useMemo(
    () => calculateGoalProgress(stats?.today ?? 0, settings.dailyGoalMinutes * 60),
    [stats?.today, settings.dailyGoalMinutes]
  );

  const yearlyGoal = useMemo(
    () => calculateGoalProgress(yearData?.totalSeconds ?? 0, settings.yearlyGoalHours * 3600),
    [yearData?.totalSeconds, settings.yearlyGoalHours]
  );

  const goalTrackStyle: CSSProperties = {
    height: 4,
    marginTop: 8,
    borderRadius: 2,
    backgroundColor: theme.colors.borderLight,
    overflow: 'hidden',
  };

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
                loading="lazy"
                decoding="async"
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
            {settings.dailyGoalMinutes > 0 && (
              <div style={CARD_STYLE}>
                <div style={CARD_LABEL_STYLE}>{t('stats.dailyGoal')}</div>
                <div style={CARD_VALUE_STYLE}>
                  {formatMinutes(stats.today)} / {settings.dailyGoalMinutes}
                </div>
                <div style={CARD_SUB_STYLE}>
                  {t('stats.minutes')} · {Math.round(dailyGoal.percent * 100)}%
                </div>
                <div
                  style={goalTrackStyle}
                  role="progressbar"
                  aria-label={t('stats.dailyGoal')}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(dailyGoal.percent * 100)}
                >
                  <div style={{ width: `${dailyGoal.percent * 100}%`, height: '100%', backgroundColor: theme.colors.accent }} />
                </div>
              </div>
            )}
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
                        loading="lazy"
                        decoding="async"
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
                {settings.yearlyGoalHours > 0 && (
                  <div>
                    <div style={{ fontSize: theme.fonts.sizeXs, color: theme.colors.textMuted, textTransform: 'uppercase' as const }}>{t('stats.yearlyGoal')}</div>
                    <div style={{ fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary }}>
                      {Math.round(yearlyGoal.percent * 100)}%
                    </div>
                    <div style={{ fontSize: theme.fonts.sizeSm, color: theme.colors.textMuted, marginTop: 4 }}>
                      {formatHoursMin(yearData.totalSeconds, t)} / {settings.yearlyGoalHours}{t('time.hour')}
                    </div>
                    <div
                      style={goalTrackStyle}
                      role="progressbar"
                      aria-label={t('stats.yearlyGoal')}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(yearlyGoal.percent * 100)}
                    >
                      <div style={{ width: `${yearlyGoal.percent * 100}%`, height: '100%', backgroundColor: theme.colors.accent }} />
                    </div>
                  </div>
                )}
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
