import { useTheme } from '../../theme/ThemeContext';

export function MonthChart({ days }: { days: Record<string, number> }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const theme = useTheme();

  const chartData: { day: number; seconds: number }[] = [];
  let maxSeconds = 0;
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const seconds = days[key] || 0;
    chartData.push({ day, seconds });
    if (seconds > maxSeconds) maxSeconds = seconds;
  }

  if (maxSeconds === 0) maxSeconds = 1;

  return (
    <div style={{ background: theme.colors.bgSurface, borderRadius: theme.radius.lg, padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 120 }}>
        {chartData.map((day) => {
          const heightPercent = (day.seconds / maxSeconds) * 100;
          return (
            <div
              key={day.day}
              style={{
                flex: 1,
                height: Math.max(heightPercent, 2),
                backgroundColor: day.seconds > 0 ? theme.colors.accent : theme.colors.borderLight,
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
