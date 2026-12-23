import type { Deadline, Period } from './model.ts';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateOnly(value: string): boolean {
  return DATE_ONLY.test(value);
}

/** Local midnight at the start of the day `offset` days after a `YYYY-MM-DD` date. */
function localMidnight(value: string, offset: number): number {
  const [, y, m, d] = DATE_ONLY.exec(value)!;
  return new Date(Number(y), Number(m) - 1, Number(d) + offset).getTime();
}

/** A date without a time is the start of that day. */
export function toMs(value: string): number {
  return isDateOnly(value) ? localMidnight(value, 0) : Date.parse(value);
}

/** A date without a time is due when that day ends. */
export function dueMs(item: Pick<Deadline, 'due'>): number | null {
  if (!item.due) return null;
  return isDateOnly(item.due) ? localMidnight(item.due, 1) : Date.parse(item.due);
}

/** Due − completed: positive means early, null when either is unknown. */
export function marginMs(item: Deadline): number | null {
  const due = dueMs(item);
  if (due === null || !item.completedAt) return null;
  if (!isDateOnly(item.completedAt)) return due - Date.parse(item.completedAt);
  // A completion date typed in Notion without a time: compare days, so the due day itself is on time.
  return startOfDay(isDateOnly(item.due!) ? due - 1 : due) - localMidnight(item.completedAt, 0);
}

/** The bar on the timeline starts here: the range start if Notion has one, otherwise when the item was added. */
export function startMs(item: Deadline): number {
  return toMs(item.rangeStart ?? item.createdAt);
}

export function startOfDay(ms: number): number {
  return new Date(ms).setHours(0, 0, 0, 0);
}

/** Calendar days, so daylight-saving changes do not shift the result. */
export function addDays(ms: number, days: number): number {
  const d = new Date(ms);
  return d.setDate(d.getDate() + days);
}

/** A period picked on the timeline. `end` is the first moment after it. */
export interface Span {
  start: number;
  end: number;
}

const HALF_HOUR = 30 * MINUTE;

/** Every day, or every half hour, that the time between two moments touches. */
export function spanBetween(a: number, b: number, wholeDays: boolean): Span {
  const first = Math.min(a, b);
  // Stopping exactly where the next one begins does not add it.
  const last = Math.max(first, Math.max(a, b) - 1);
  // Some time zones skip midnight when daylight saving begins, so add the day first.
  if (wholeDays) return { start: startOfDay(first), end: startOfDay(addDays(last, 1)) };
  const floor = (ms: number) => ms - ((ms - startOfDay(ms)) % HALF_HOUR);
  return { start: floor(first), end: floor(last) + HALF_HOUR };
}

/** Whole days become dates without a time, so the last day counts in full. */
export function spanToPeriod({ start, end }: Span, wholeDays: boolean): Period {
  return wholeDays
    ? { rangeStart: toLocalDay(start), due: toLocalDay(end - 1) }
    : { rangeStart: isoAt(start), due: isoAt(end) };
}

/** Current time without seconds, so a countdown agrees with the clock on the wall. */
export function currentMinute(): number {
  return Math.floor(Date.now() / MINUTE) * MINUTE;
}

export interface DurationParts {
  days: number;
  hours: number;
  minutes: number;
}

export function splitDuration(ms: number): DurationParts {
  const total = Math.floor(Math.abs(ms) / MINUTE);
  return { days: Math.floor(total / 1440), hours: Math.floor((total % 1440) / 60), minutes: total % 60 };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Value for `<input type="date">`, in local time. */
export function toLocalDay(ms: number): string {
  return toLocalInput(ms).slice(0, 10);
}

/** Value for `<input type="datetime-local">`, in local time. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ISO with the local UTC offset, which is how Notion shows it. */
function isoAt(ms: number): string {
  const offset = -new Date(ms).getTimezoneOffset();
  const abs = Math.abs(offset);
  return `${toLocalInput(ms)}:00${offset < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Local `YYYY-MM-DDTHH:mm` to ISO. */
export function toIso(local: string): string {
  return isoAt(new Date(local).getTime());
}

/**
 * `date` written with the same UTC offset as `iso`. Notion applies the offset of a range's start to its end as well,
 * so a range with two different offsets would be saved with the wrong end.
 */
export function withOffsetOf(iso: string, date: Date): string {
  const zone = iso.endsWith('Z') ? '+00:00' : iso.slice(-6);
  const minutes = (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4))) * (zone.startsWith('-') ? -1 : 1);
  return new Date(date.getTime() + minutes * MINUTE).toISOString().replace('Z', zone);
}
