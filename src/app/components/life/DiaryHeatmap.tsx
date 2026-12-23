import { useLayoutEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../../context/i18n';
import { displayTitle } from '../../lib/localized';
import { formatDate, formatMonth, isoDate } from '../../lib/formatDate';
import type { LifeEvent } from '../../data/life-events';

const DAY_MS = 86_400_000;
const WEEKS = 53;
/** Strength of the colour for 0, 1, 2 and more entries a day. Even one stands out from an empty day by 3:1. */
const LEVELS = ['var(--muted)', ...[60, 80, 100].map((share) => `color-mix(in srgb, var(--brand) ${share}%, transparent)`)];
/** A month with fewer weeks than this has no room for its name. */
const WEEKS_PER_NAME = 3;

/** The last 53 weeks from Sunday to Saturday, as `YYYY-MM-DD`. Counted in UTC, where every day has 24 hours. */
function pastYear(): string[] {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const saturday = today + (6 - new Date(today).getUTCDay()) * DAY_MS;
  return Array.from({ length: WEEKS * 7 }, (_, i) => new Date(saturday - (WEEKS * 7 - 1 - i) * DAY_MS).toISOString().slice(0, 10));
}

/**
 * A year of diary days. The sentence above says the same in words, and the entries follow below, so
 * the squares are for the eye and the mouse only: nobody has to tab through or listen to 371 days.
 */
export function DiaryHeatmap({ events }: { events: LifeEvent[] }) {
  const { locale, t } = useI18n();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const days = useMemo(pastYear, []);

  const byDay = new Map<string, LifeEvent[]>();
  const byMonth = new Map<string, number>();
  for (const event of events) {
    const day = isoDate(event);
    if (day < days[0] || day > days[days.length - 1]) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), event]);
    byMonth.set(day.slice(0, 7), (byMonth.get(day.slice(0, 7)) ?? 0) + 1);
  }
  const total = [...byMonth.values()].reduce((sum, count) => sum + count, 0);
  const [busiest] = [...byMonth].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));

  const monthOfWeek = (week: number) => days[week * 7 + 6]?.slice(0, 7);
  const months = Array.from({ length: WEEKS }, (_, week) => week)
    .filter((week) => monthOfWeek(week) !== monthOfWeek(week - 1))
    .map((week, index, starts) => ({ week, month: monthOfWeek(week), weeks: (starts[index + 1] ?? WEEKS) - week }))
    .filter(({ weeks }) => weeks >= WEEKS_PER_NAME);

  // The newest weeks are at the end, which small screens would not show.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) scroller.scrollLeft = scroller.scrollWidth;
  }, []);

  if (!busiest) return null;

  return (
    <div className="mb-10 sm:mb-14">
      <p className="text-sm mb-3 text-muted-foreground">{t.life.heatmap(total, formatMonth(`${busiest[0]}-01`, locale), busiest[1])}</p>
      <div aria-hidden="true">
        <div ref={scrollerRef} tabIndex={-1} className="overflow-x-auto pb-1">
          <div className="grid w-max grid-flow-col grid-rows-[1rem_repeat(7,0.75rem)] auto-cols-[0.75rem] gap-1 text-xs leading-none text-muted-foreground">
            {months.map(({ week, month }) => (
              <span key={month} className="w-0 whitespace-nowrap" style={{ gridColumn: week + 1, gridRow: 1 }}>
                {formatMonth(`${month}-01`, locale, 'short')}
              </span>
            ))}
            {days.map((day, index) => {
              const entries = byDay.get(day) ?? [];
              const square = {
                className: 'rounded-[3px]',
                style: { gridColumn: Math.floor(index / 7) + 1, gridRow: (index % 7) + 2, background: LEVELS[Math.min(entries.length, LEVELS.length - 1)] },
              };
              if (entries.length === 0) return <span key={day} {...square} />;
              const titles = entries.map((entry) => displayTitle(entry.title, locale)).join(' · ');
              return <Link key={day} to={`#${entries[0].id}`} tabIndex={-1} title={`${formatDate(day, locale)} · ${titles}`} {...square} />;
            })}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          {t.life.less}
          {LEVELS.map((color) => <span key={color} className="size-3 rounded-[3px]" style={{ background: color }} />)}
          {t.life.more}
        </div>
      </div>
    </div>
  );
}
