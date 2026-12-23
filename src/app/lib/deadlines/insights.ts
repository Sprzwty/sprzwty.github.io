import type { Deadline } from './model.ts';
import { DAY, addDays, dueMs, isDateOnly, marginMs, startMs, startOfDay } from './time.ts';

export const URGENCIES = ['overdue', 'day', 'week', 'later', 'none'] as const;
export type Urgency = (typeof URGENCIES)[number];

/** Share of the available time after which an open item counts as running out of time. */
const AT_RISK_SHARE = 0.75;

export const isOpen = (item: Deadline) => item.status !== 'done';

export function urgencyOf(item: Deadline, now: number): Urgency {
  const due = dueMs(item);
  if (due === null) return 'none';
  const left = due - now;
  if (left < 0) return 'overdue';
  if (left <= DAY) return 'day';
  return left <= 7 * DAY ? 'week' : 'later';
}

/** Pinned first, then by due time; items without a due date last. */
export function byPriority(a: Deadline, b: Deadline): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return (dueMs(a) ?? Infinity) - (dueMs(b) ?? Infinity) || a.title.localeCompare(b.title);
}

/** 0–1: how much of the time between start and due has passed. */
export function timeUsed(item: Deadline, now: number): number | null {
  const due = dueMs(item);
  if (due === null) return null;
  const start = startMs(item);
  if (due <= start) return 1;
  return Math.min(1, Math.max(0, (now - start) / (due - start)));
}

export interface Summary {
  open: number;
  overdue: number;
  day: number;
  week: number;
  next: Deadline | null;
}

export function summarize(items: Deadline[], now: number): Summary {
  const open = items.filter(isOpen);
  const count = (...urgencies: Urgency[]) => open.filter((d) => urgencies.includes(urgencyOf(d, now))).length;
  const upcoming = open.filter((d) => (dueMs(d) ?? -Infinity) >= now);
  return {
    open: open.length,
    overdue: count('overdue'),
    day: count('day'),
    week: count('day', 'week'),
    next: upcoming.reduce<Deadline | null>((best, d) => (best && dueMs(best)! <= dueMs(d)! ? best : d), null),
  };
}

export interface Punctuality {
  finished: number;
  onTime: number;
  /** Average of due − completed: positive means early. */
  averageMargin: number;
}

/** Over finished items that had a due date; null when there are none. */
export function punctuality(items: Deadline[]): Punctuality | null {
  const margins = items.filter((d) => d.status === 'done').map(marginMs).filter((m) => m !== null);
  if (margins.length === 0) return null;
  return {
    finished: margins.length,
    onTime: margins.filter((m) => m >= 0).length,
    averageMargin: margins.reduce((sum, m) => sum + m, 0) / margins.length,
  };
}

export interface WorkloadDay {
  /** Local midnight. */
  day: number;
  items: Deadline[];
}

/** Open items per calendar day from today on. Overdue items are left out. */
export function workload(items: Deadline[], now: number, days: number): WorkloadDay[] {
  const today = startOfDay(now);
  const open = items.filter((d) => isOpen(d) && urgencyOf(d, now) !== 'overdue').sort(byPriority);
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i);
    const end = addDays(today, i + 1);
    return {
      day,
      items: open.filter((d) => {
        const due = dueMs(d);
        if (due === null) return false;
        // A date-only item is due at the midnight that ends its day, so it belongs to the day before.
        const at = isDateOnly(d.due!) ? due - 1 : due;
        return at >= day && at < end;
      }),
    };
  });
}

export interface CategoryRow {
  category: string | null;
  open: number;
  overdue: number;
  next: Deadline | null;
  punctuality: Punctuality | null;
}

export function categoryRows(items: Deadline[], now: number): CategoryRow[] {
  const groups = new Map<string | null, Deadline[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return [...groups]
    .map(([category, group]) => {
      const { open, overdue, next } = summarize(group, now);
      return { category, open, overdue, next, punctuality: punctuality(group) };
    })
    .sort((a, b) => b.open - a.open || (a.category ?? '').localeCompare(b.category ?? ''));
}

/** Open, not yet overdue items that have used up most of their time, most urgent first. */
export function atRisk(items: Deadline[], now: number): Deadline[] {
  return items
    .filter((d) => isOpen(d) && urgencyOf(d, now) !== 'overdue' && (timeUsed(d, now) ?? 0) >= AT_RISK_SHARE)
    .sort((a, b) => dueMs(a)! - dueMs(b)!);
}
