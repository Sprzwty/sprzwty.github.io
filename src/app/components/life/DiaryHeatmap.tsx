import { useMemo } from 'react';
import type { LifeEvent } from '../../data/life-events';

const DAYS_PER_WEEK = 7;
const LEVEL_ALPHA = [0, 45, 70, 100];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeek(date: Date): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() - next.getDay());
  return next;
}

/** Year of diary days, same grid as the fitness calendar, counted from entry dates. */
export function DiaryHeatmap({ events, label, less, more }: { events: LifeEvent[]; label: string; less: string; more: string }) {
  const days = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of events) {
      const key = `${event.year}-${pad(event.month)}-${pad(event.day)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const end = new Date();
    const start = addDays(end, -364);
    const out: { key: string; count: number }[] = [];
    for (let date = startOfWeek(start); date <= addDays(startOfWeek(end), DAYS_PER_WEEK - 1); date = addDays(date, 1)) {
      const key = dayKey(date);
      out.push({ key, count: counts.get(key) ?? 0 });
    }
    return out;
  }, [events]);

  return (
    <div className="mb-10 sm:mb-14">
      <p className="text-sm mb-3 text-muted-foreground">{label}</p>
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
          {days.map((day) => (
            <div
              key={day.key}
              className="size-3 rounded-[3px]"
              style={{
                background:
                  day.count === 0
                    ? 'var(--muted)'
                    : `color-mix(in srgb, var(--brand) ${LEVEL_ALPHA[Math.min(day.count, 3)]}% , transparent)`,
              }}
              title={day.count > 0 ? `${day.key} · ${day.count}` : day.key}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        {less}
        {LEVEL_ALPHA.map((alpha, index) => (
          <span
            key={alpha}
            className="size-3 rounded-[3px]"
            style={{
              background: index === 0 ? 'var(--muted)' : `color-mix(in srgb, var(--brand) ${alpha}%, transparent)`,
            }}
          />
        ))}
        {more}
      </div>
    </div>
  );
}
