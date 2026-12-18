import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import type { StatsTranslator } from './statsUtils';

export interface HeatmapDay {
  date: string;
  seconds: number;
  level: number;
}

function parseDateStr(value: string): { year: number; month: number; day: number; dow: number } {
  const [year, month, day] = value.split('-').map(Number);
  const dow = new Date(year, month - 1, day).getDay();
  return { year, month: month - 1, day, dow };
}

export function HeatmapGrid({
  data,
  activeDays,
  t,
}: {
  data: HeatmapDay[];
  activeDays: number;
  t: StatsTranslator;
}) {
  const theme = useTheme();
  const levelColors = [
    theme.colors.bgHover,
    '#0d3320',
    '#145230',
    theme.colors.accent,
    '#2aff8a',
  ];
  const monthNames = [
    t('calendar.month0'),
    t('calendar.month1'),
    t('calendar.month2'),
    t('calendar.month3'),
    t('calendar.month4'),
    t('calendar.month5'),
    t('calendar.month6'),
    t('calendar.month7'),
    t('calendar.month8'),
    t('calendar.month9'),
    t('calendar.month10'),
    t('calendar.month11'),
  ];
  const dayOfWeekLabels = [
    t('calendar.day1'),
    t('calendar.day2'),
    t('calendar.day3'),
    t('calendar.day4'),
    t('calendar.day5'),
    t('calendar.day6'),
    t('calendar.day0'),
  ];
  const shownDayOfWeek = new Set([0, 6]);
  const cellSize = 13;
  const gap = 2;

  const scrollRef = useRef<HTMLDivElement>(null);
  const userScrolledRef = useRef(false);
  const lastAutoScrollAtRef = useRef(0);
  const lastAutoScrollLeftRef = useRef(0);

  // Detect year from the most common year in the first entries.
  const yearCounts = new Map<number, number>();
  for (const day of data.slice(0, 14)) {
    if (day.date) {
      const year = parseInt(day.date.split('-')[0]);
      yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    }
  }
  let year = new Date().getFullYear();
  let maxCount = 0;
  for (const [candidateYear, count] of yearCounts) {
    if (count > maxCount) {
      maxCount = count;
      year = candidateYear;
    }
  }

  const januaryFirstIndex = data.findIndex((day) => {
    if (!day.date) return false;
    const [candidateYear, month, dayOfMonth] = day.date.split('-').map(Number);
    return candidateYear === year && month === 1 && dayOfMonth === 1;
  });

  const januaryFirstDow = januaryFirstIndex >= 0
    ? parseDateStr(data[januaryFirstIndex].date).dow
    : 1;
  const paddingCount = januaryFirstDow === 0 ? 6 : januaryFirstDow - 1;

  const weeks: HeatmapDay[][] = [];
  let currentWeek: HeatmapDay[] = [];

  for (let index = 0; index < paddingCount; index++) {
    currentWeek.push({ date: '', seconds: 0, level: -1 });
  }

  const dataStart = Math.max(0, januaryFirstIndex - paddingCount);

  for (let index = dataStart; index < data.length; index++) {
    const day = data[index];
    if (day.date) {
      const [candidateYear] = day.date.split('-').map(Number);
      if (candidateYear < year && currentWeek.length >= paddingCount) continue;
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

  const monthLabelByWeek: string[] = new Array(weeks.length).fill('');
  let lastMonth = -1;

  weeks.forEach((week, weekIndex) => {
    const firstRealDay = week.find((day) => day.date);
    if (!firstRealDay) return;
    const parsed = parseDateStr(firstRealDay.date);
    if (parsed.year !== year) return;
    if (parsed.month !== lastMonth) {
      monthLabelByWeek[weekIndex] = monthNames[parsed.month];
      lastMonth = parsed.month;
    }
  });

  const scrollToCurrentWeek = useCallback(() => {
    const element = scrollRef.current;
    if (!element || userScrolledRef.current) return;

    const today = new Date();
    const dayIndex = Math.floor(
      (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(year, 0, 1)) / 86400000
    );
    const currentWeekIndex = Math.max(
      0,
      Math.min(weeks.length - 1, Math.floor((paddingCount + dayIndex) / 7))
    );
    const weekWidth = cellSize + gap;
    const target = currentWeekIndex * weekWidth + cellSize / 2 - element.clientWidth / 2;
    const maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);

    element.scrollLeft = Math.max(0, Math.min(maxScroll, target));
    lastAutoScrollAtRef.current = Date.now();
    lastAutoScrollLeftRef.current = element.scrollLeft;
  }, [year, paddingCount, weeks.length]);

  useLayoutEffect(() => {
    scrollToCurrentWeek();
  }, [scrollToCurrentWeek]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const onResize = () => {
      if (!userScrolledRef.current) scrollToCurrentWeek();
    };

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    observer?.observe(element);
    window.addEventListener('resize', onResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [scrollToCurrentWeek]);

  const handleScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    // Ignore the scroll event triggered by our own auto-scroll.
    if (Date.now() - lastAutoScrollAtRef.current < 200) return;
    if (Math.abs(element.scrollLeft - lastAutoScrollLeftRef.current) > 2) {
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
        <div style={{ display: 'flex', flexDirection: 'column', gap, width: 28, flexShrink: 0 }}>
          <div style={{ height: 14 }} />
          {dayOfWeekLabels.map((label, index) => (
            <div
              key={index}
              style={{
                height: cellSize,
                fontSize: 9,
                color: shownDayOfWeek.has(index) ? theme.colors.textMuted : 'transparent',
                lineHeight: `${cellSize}px`,
              }}
            >
              {label}
            </div>
          ))}
        </div>

        <div ref={scrollRef} onScroll={handleScroll} style={{ overflowX: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', gap, marginBottom: 2 }}>
            {monthLabelByWeek.map((label, index) => (
              <div key={index} style={{ width: cellSize, fontSize: 9, color: theme.colors.textFaint, flexShrink: 0 }}>
                {label}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap }}>
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} style={{ display: 'flex', flexDirection: 'column', gap }}>
                {week.map((day, dayIndex) => (
                  <div
                    key={dayIndex}
                    style={{
                      width: cellSize,
                      height: cellSize,
                      borderRadius: 2,
                      backgroundColor: day.level < 0 ? 'transparent' : levelColors[day.level],
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap, marginLeft: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 9, color: theme.colors.textFaint, marginRight: 2 }}>{t('stats.less')}</span>
          {levelColors.map((color, index) => (
            <div key={index} style={{ width: cellSize, height: cellSize, borderRadius: 2, backgroundColor: color }} />
          ))}
          <span style={{ fontSize: 9, color: theme.colors.textFaint, marginLeft: 2 }}>{t('stats.more')}</span>
        </div>
      </div>
    </div>
  );
}
