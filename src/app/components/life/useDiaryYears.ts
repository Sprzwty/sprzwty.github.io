import { useLocation } from 'react-router';
import { useI18n } from '../../context/i18n';
import type { LifeEvent } from '../../data/life-events';

/** Two, so that the first entry in January does not fold away the whole year before it. */
const YEARS_OPEN_AT_START = 2;

export interface DiaryYear {
  year: number;
  label: string;
  events: LifeEvent[];
  defaultOpen: boolean;
  /** The address points at an entry of this year, so it has to be open. */
  forceOpen: boolean;
}

/** Diary entries grouped by year, newest year first. */
export function useDiaryYears(events: LifeEvent[]): DiaryYear[] {
  const { locale } = useI18n();
  const { hash } = useLocation();

  const byYear = new Map<number, LifeEvent[]>();
  for (const event of events) byYear.set(event.year, [...(byYear.get(event.year) ?? []), event]);

  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, entries], index) => ({
      year,
      label: locale === 'ja' ? `${year}年` : locale === 'zh' ? `${year} 年` : String(year),
      events: entries,
      defaultOpen: index < YEARS_OPEN_AT_START,
      forceOpen: entries.some((event) => hash === `#${event.id}`),
    }));
}
