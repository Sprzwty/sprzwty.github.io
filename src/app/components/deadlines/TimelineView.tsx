import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pin } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { byPriority, isOpen } from '../../lib/deadlines/insights';
import type { Category, Deadline, Period } from '../../lib/deadlines/model';
import { DAY, HOUR, addDays, dueMs, spanBetween, spanToPeriod, startMs, startOfDay } from '../../lib/deadlines/time';
import { smoothScroll } from '../../lib/motion';
import { Button } from '../ui/button';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { BAR_COLOR, OVERDUE_COLOR, categoryColor } from './theme';
import { useDeadlineText } from './useDeadlineText';
import { useSpanDrag } from './useSpanDrag';

/** Pixels per day, days shown before today, and the least and most days shown after it. */
const SCALES = {
  day: { dayWidth: 480, before: 2, minAfter: 4, maxAfter: 14 },
  week: { dayWidth: 96, before: 14, minAfter: 18, maxAfter: 90 },
  month: { dayWidth: 36, before: 45, minAfter: 45, maxAfter: 365 },
} as const;
export type Scale = keyof typeof SCALES;

const HOURS_PER_TICK = 3;
/** Room to the right of the last bar for its label. */
const LABEL_SPACE = 320;
const LABEL_PADDING = 12;
const MIN_BAR_WIDTH = 6;
const NOW_LINE_WIDTH = 3;
/** The selected period is written above the pointer, or below it when the timeline or the site header ends there. */
const PERIOD_ABOVE = 52;
const PERIOD_BELOW = 32;
const PERIOD_HEIGHT = 28;
const HEADER_HEIGHT = 65;
/** "Now" sits a third of the way in, so most of the view is the time that is left. */
const NOW_POSITION = 1 / 3;

interface TimelineViewProps {
  items: Deadline[];
  categories: Category[];
  now: number;
  scale: Scale;
  onScaleChange: (scale: Scale) => void;
  onOpen: (item: Deadline) => void;
  /** A period was selected for a new item. */
  onCreate: (period: Period) => void;
}

interface Segment { key: number; left: number; width: number; label: string; current: boolean }

export function TimelineView({ items, categories, now, scale, onScaleChange, onOpen, onCreate }: TimelineViewProps) {
  const { t, locale } = useI18n();
  const d = t.deadlines;
  const text = useDeadlineText();
  /** Items whose label does not fit inside the visible part of the bar and is shown after it. */
  const [outside, setOutside] = useState<ReadonlySet<string>>(new Set());
  const scroller = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const frame = useRef(0);

  const rows = useMemo(() => items.filter((it) => isOpen(it) && it.due).sort(byPriority), [items]);
  const { dayWidth, before, minAfter, maxAfter } = SCALES[scale];
  const today = startOfDay(now);
  const from = addDays(today, -before);
  const lastDue = Math.max(today, ...rows.map((it) => dueMs(it)!));
  const daysAfter = Math.ceil((lastDue - today) / DAY + LABEL_SPACE / dayWidth);
  const dayCount = before + Math.min(maxAfter, Math.max(minAfter, daysAfter));
  const x = (ms: number) => ((ms - from) / DAY) * dayWidth;
  const totalWidth = x(addDays(from, dayCount));
  const nowX = x(now);

  const wholeDays = scale !== 'day';
  const toSpan = (...positions: [number, number]) => {
    const [a, b] = positions.map((px) => Math.round(from + (Math.min(Math.max(px, 0), totalWidth) / dayWidth) * DAY));
    return spanBetween(a, b, wholeDays);
  };
  const selection = useSpanDrag(scroller, area, toSpan, (span) => onCreate(spanToPeriod(span, wholeDays)));

  const periodTop = selection && (Math.min(selection.y, selection.clientY - HEADER_HEIGHT) < PERIOD_ABOVE
    ? Math.min(selection.y + PERIOD_BELOW, area.current!.offsetHeight - PERIOD_HEIGHT)
    : selection.y - PERIOD_ABOVE);

  const bars = rows.map((item) => {
    // An item can be added after it was already due.
    const start = x(Math.min(startMs(item), dueMs(item)!));
    const left = Math.min(Math.max(0, start), totalWidth);
    const right = Math.min(Math.max(x(dueMs(item)!), left + MIN_BAR_WIDTH), totalWidth);
    return { item, left, right, clipped: start < 0 };
  });

  const { groups, ticks } = useMemo(() => {
    const days = Array.from({ length: dayCount }, (_, i) => addDays(from, i));
    const segment = (start: number, end: number, label: string, current: boolean): Segment =>
      ({ key: start, left: x(start), width: x(end) - x(start), label, current });
    const daySegments = days.map((day) => segment(
      day,
      addDays(day, 1),
      text.format(day, scale === 'month' ? { day: 'numeric' } : scale === 'week' ? { day: 'numeric', weekday: 'short' } : { month: 'long', day: 'numeric', weekday: 'short' }),
      day === today,
    ));
    if (scale === 'day') {
      const hours = days.flatMap((day) => Array.from({ length: 24 / HOURS_PER_TICK }, (_, i) => day + i * HOURS_PER_TICK * HOUR));
      return { groups: daySegments, ticks: hours.map((h) => segment(h, h + HOURS_PER_TICK * HOUR, text.format(h, { hour: 'numeric' }), false)) };
    }
    const monthStarts = days.filter((day, i) => i === 0 || new Date(day).getDate() === 1);
    return {
      groups: monthStarts.map((day, i) => segment(day, monthStarts[i + 1] ?? addDays(from, dayCount), text.format(day, { year: 'numeric', month: 'long' }), false)),
      ticks: daySegments,
    };
  }, [scale, from, dayCount, today, locale]);

  const placeLabels = () => {
    const box = scroller.current;
    if (!box) return;
    const next = new Set(bars.filter(({ item, left, right }) => {
      const width = labels.current.get(item.id)?.offsetWidth ?? 0;
      return right - Math.max(left, box.scrollLeft) < width + 2 * LABEL_PADDING;
    }).map(({ item }) => item.id));
    setOutside((prev) => (prev.size === next.size && [...next].every((id) => prev.has(id)) ? prev : next));
  };
  // Label widths change with the text, so check after every render; the state only changes when a label has to move.
  useLayoutEffect(placeLabels);

  const scrollToNow = (behavior: ScrollBehavior) => {
    const box = scroller.current;
    box?.scrollTo({ left: nowX - box.clientWidth * NOW_POSITION, behavior });
  };
  useLayoutEffect(() => scrollToNow('instant'), [scale]);

  const page = (direction: 1 | -1) => {
    const box = scroller.current;
    box?.scrollBy({ left: direction * box.clientWidth * 0.8, behavior: smoothScroll() });
  };

  const label = (item: Deadline) => {
    const overdue = dueMs(item)! < now;
    return (
      <button
        type="button"
        ref={(el) => { if (el) labels.current.set(item.id, el); else labels.current.delete(item.id); }}
        onClick={() => onOpen(item)}
        className="sticky z-10 flex h-full w-max cursor-pointer flex-col justify-center rounded-md text-left"
        style={{ left: LABEL_PADDING, marginLeft: LABEL_PADDING }}
      >
        <span className="flex items-center gap-1.5 text-sm sm:text-base" style={{ color: 'var(--foreground)', lineHeight: 1.5 }}>
          {item.pinned && <Pin className="size-3.5 shrink-0" style={{ color: 'var(--muted-foreground)' }} />}
          <span className="max-w-[14rem] truncate sm:max-w-xs">{text.title(item)}</span>
        </span>
        <span className="text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--muted-foreground)', fontWeight: 'var(--font-weight-normal)' }}>
          <span style={overdue ? { color: OVERDUE_COLOR } : undefined}>{text.remaining(item, now)}</span>
          {item.category && ` · ${item.category}`}
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup type="single" variant="outline" size="sm" aria-label={d.timeline.scale} value={scale} onValueChange={(v) => v && onScaleChange(v as Scale)}>
          {(Object.keys(SCALES) as Scale[]).map((s) => <ToggleGroupItem key={s} value={s} className="flex-none px-3">{d.timeline[s]}</ToggleGroupItem>)}
        </ToggleGroup>
        <p className="order-last w-full text-xs sm:order-none sm:w-auto sm:flex-1" style={{ color: 'var(--muted-foreground)' }}>
          <span className="pointer-coarse:hidden">{d.timeline.dragHint}</span>
          <span className="hidden pointer-coarse:inline">{d.timeline.holdHint}</span>
        </p>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label={d.timeline.earlier} onClick={() => page(-1)}><ChevronLeft className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => scrollToNow('smooth')}>{d.timeline.now}</Button>
          <Button variant="ghost" size="icon" aria-label={d.timeline.later} onClick={() => page(1)}><ChevronRight className="size-4" /></Button>
        </div>
      </div>

      <div
        ref={scroller}
        className="overflow-x-auto pb-2"
        onScroll={() => {
          cancelAnimationFrame(frame.current);
          frame.current = requestAnimationFrame(placeLabels);
        }}
      >
        {/* The space below the last bar leaves room to start a selection. */}
        <div ref={area} className="relative cursor-crosshair pb-14 select-none" style={{ width: totalWidth }}>
          {selection && (
            <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex overflow-clip">
              <div
                className="absolute inset-y-0 rounded-md border-x-2"
                style={{
                  left: x(selection.start),
                  width: x(selection.end) - x(selection.start),
                  borderColor: 'var(--brand)',
                  background: 'color-mix(in oklab, var(--brand) 16%, transparent)',
                }}
              />
              <div className="shrink-0" style={{ width: x(selection.start) }} />
              <span
                className="sticky inset-x-0 h-fit w-max shrink-0 rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground tabular-nums shadow-md"
                style={{ marginTop: periodTop! }}
              >
                {text.span(selection, wholeDays)}
              </span>
            </div>
          )}
          <div className="relative h-6">
            {groups.map((g) => (
              <div key={g.key} className="absolute inset-y-0" style={{ left: g.left, width: g.width }}>
                <span className="sticky block w-fit max-w-full truncate px-1 text-sm font-medium" style={{ left: 0, color: g.current ? 'var(--brand)' : 'var(--foreground)' }}>{g.label}</span>
              </div>
            ))}
          </div>
          <div className="relative h-7 text-xs tabular-nums">
            {ticks.map((tick) => (
              <span
                key={tick.key}
                className={`absolute whitespace-nowrap ${scale === 'day' ? 'pl-1' : 'text-center'}`}
                style={{
                  left: tick.left,
                  width: tick.width,
                  color: tick.current ? 'var(--brand)' : 'var(--muted-foreground)',
                  fontWeight: tick.current ? 'var(--font-weight-medium)' : undefined,
                }}
              >
                {tick.label}
              </span>
            ))}
          </div>
          {rows.length === 0 && <p className="sticky left-0 w-fit py-10 text-sm" style={{ color: 'var(--muted-foreground)' }}>{d.timeline.empty}</p>}
          <ul className="flex flex-col gap-2">
            {bars.map(({ item, left, right, clipped }) => (
              <li key={item.id} className="relative flex h-14">
                <div className="shrink-0" style={{ width: left }} />
                <div className={`shrink-0 rounded-xl ${clipped ? 'rounded-l-none' : ''}`} style={{ width: right - left, background: BAR_COLOR }}>
                  {!outside.has(item.id) && label(item)}
                </div>
                <div className="min-w-0 flex-1">{outside.has(item.id) && label(item)}</div>
                <span
                  aria-hidden
                  className="absolute inset-y-0 rounded-full"
                  style={{ left: nowX - NOW_LINE_WIDTH / 2, width: NOW_LINE_WIDTH, background: categoryColor(item.category, categories) }}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
