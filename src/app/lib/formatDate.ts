import type { Locale } from '../context/i18n';

const DATE_LOCALE: Record<Locale, string> = { en: 'en-US', zh: 'zh-CN', ja: 'ja-JP' };

/** The day of a diary entry as `YYYY-MM-DD`. */
export function isoDate({ year, month, day }: { year: number; month: number; day: number }): string {
  return [year, ...[month, day].map((part) => String(part).padStart(2, '0'))].join('-');
}

/** Formats a `YYYY-MM-DD` date, or a range when `endIso` is given. UTC, so no time zone shifts the day. */
export function formatDate(iso: string, locale: Locale, endIso?: string): string {
  const format = new Intl.DateTimeFormat(DATE_LOCALE[locale], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return endIso ? format.formatRange(new Date(iso), new Date(endIso)) : format.format(new Date(iso));
}

/** The name of the month of a `YYYY-MM-DD` date: "December", or "Dec" when `short`. */
export function formatMonth(iso: string, locale: Locale, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(DATE_LOCALE[locale], { month: style, timeZone: 'UTC' }).format(new Date(iso));
}
