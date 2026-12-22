import type { Locale } from '../context/i18n';

const DATE_LOCALE: Record<Locale, string> = { en: 'en-US', zh: 'zh-CN', ja: 'ja-JP' };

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
