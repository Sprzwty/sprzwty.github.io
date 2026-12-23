import { LOCALE_HTML_LANG, useI18n } from '../../context/i18n';
import type { Deadline } from '../../lib/deadlines/model';
import { dueMs, isDateOnly, marginMs, splitDuration } from '../../lib/deadlines/time';

/** Localized wording for one deadline. */
export function useDeadlineText() {
  const { t, locale } = useI18n();
  const d = t.deadlines;
  const lang = LOCALE_HTML_LANG[locale];
  const duration = (ms: number) => d.duration(splitDuration(ms));

  return {
    duration,
    title: (item: Deadline) => item.title || d.untitled,
    category: (name: string | null) => name ?? d.uncategorized,
    /** "1 day, 3 hr, 20 min", "Overdue by …" or, for finished items, "Done … early". */
    remaining: (item: Deadline, now: number): string => {
      if (item.status === 'done') {
        const margin = marginMs(item);
        if (!margin) return d.done;
        return margin > 0 ? d.doneEarly(duration(margin)) : d.doneLate(duration(margin));
      }
      const due = dueMs(item);
      if (due === null) return d.noDue;
      if (due === now) return d.dueNow;
      return due > now ? duration(due - now) : d.overdueBy(duration(now - due));
    },
    /** Due date and, when Notion has one, the time. */
    dueAt: (item: Deadline): string | null => {
      const due = dueMs(item);
      if (due === null) return null;
      const dateOnly = isDateOnly(item.due!);
      return new Intl.DateTimeFormat(lang, {
        month: 'short', day: 'numeric', weekday: 'short',
        ...(!dateOnly && { hour: 'numeric', minute: '2-digit' }),
      }).format(dateOnly ? due - 1 : due);
    },
    format: (ms: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, options).format(ms),
  };
}
