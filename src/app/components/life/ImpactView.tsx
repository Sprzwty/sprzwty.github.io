import { ChevronDown } from 'lucide-react';
import { motion } from 'framer-motion';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { MarkdownContent } from '../shared/MarkdownContent';
import { Collapse } from './Collapse';
import { CollapsibleSection } from './CollapsibleSection';
import { ExpandToggleLabel, CollapseFooter } from './ExpandToggle';
import { useDiaryEntry } from './useDiaryEntry';
import { useDiaryYears } from './useDiaryYears';
import { useI18n, type Locale } from '../../context/i18n';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import { excerptFromMarkdown } from '../../lib/excerpt';
import type { LifeEvent } from '../../data/life-events';

function formatMonth(year: number, month: number, day: number, locale: Locale) {
  const d = new Date(year, month - 1, day);
  if (locale === 'zh') return { day: String(day).padStart(2, '0'), month: d.toLocaleDateString('zh-CN', { month: 'long' }) };
  if (locale === 'ja') return { day: String(day), month: d.toLocaleDateString('ja-JP', { month: 'long' }) };
  return { day: String(day).padStart(2, '0'), month: d.toLocaleDateString('en-US', { month: 'long' }) };
}

interface ImpactEntryProps {
  event: LifeEvent;
  isLast: boolean;
}

function ImpactEntry({ event, isLast }: ImpactEntryProps) {
  const { locale, t } = useI18n();
  const { linked, open, toggleRef, toggle, closeFromBelow } = useDiaryEntry(event.id);
  const { day, month } = formatMonth(event.year, event.month, event.day, locale);
  const title = displayTitle(event.title, locale);
  const description = event.description ? pick(event.description, locale) : '';

  return (
    <article id={event.id} className="group">
      <div className="py-10 sm:py-14">
        {/* Toggle button holds only text — no nested links/images, so it stays valid + fully clickable. */}
        <button ref={toggleRef} type="button" onClick={toggle} aria-expanded={open} className="block w-full text-left cursor-pointer">
          <div className="flex items-baseline gap-3 mb-6">
            <span
              className="text-7xl sm:text-8xl tabular-nums select-none transition-colors"
              style={{ color: 'var(--brand)', fontWeight: 'var(--font-weight-medium)', lineHeight: 1, opacity: 0.35 }}
            >
              {day}
            </span>
            <span className="text-xl sm:text-2xl" style={{ color: 'var(--muted-foreground)', fontWeight: 'var(--font-weight-medium)', lineHeight: 1 }}>
              {month}
            </span>
          </div>

          <h2
            lang={contentLanguage(title)}
            className="text-3xl sm:text-4xl mb-3"
            style={{ color: 'var(--foreground)', fontWeight: 'var(--font-weight-medium)', lineHeight: 1.2, letterSpacing: '-0.02em' }}
          >
            {title}
          </h2>

          {!open && (
            <p lang={contentLanguage(description)} className="max-w-3xl text-base sm:text-lg mb-2" style={{ color: 'var(--muted-foreground)', lineHeight: 1.7 }}>
              {excerptFromMarkdown(description, 160)}
            </p>
          )}

          <ExpandToggleLabel open={open} expandLabel={t.life.expand} collapseLabel={t.life.collapse} className="text-sm" />
        </button>

        <Collapse open={open} instant={linked}>
          <div className="pt-5">
            <MarkdownContent content={description} className="max-w-3xl text-base sm:text-lg" />

            {event.imageUrl && (
              <div className="mt-8 rounded-2xl overflow-hidden">
                <ImageWithFallback src={event.imageUrl} alt={title} className="w-full h-auto max-h-[50vh] object-cover block" />
              </div>
            )}
            <CollapseFooter collapseLabel={t.life.collapse} onCollapse={closeFromBelow} className="max-w-3xl" />
          </div>
        </Collapse>
      </div>

      {!isLast && <div className="h-px w-full" style={{ background: 'var(--border)' }} />}
    </article>
  );
}

interface ImpactViewProps {
  events: LifeEvent[];
}

export function ImpactView({ events }: ImpactViewProps) {
  const { t } = useI18n();
  const years = useDiaryYears(events);

  return (
    <div>
      {years.map(({ year, label, events: entries, defaultOpen, forceOpen }) => (
        <CollapsibleSection
          key={year}
          defaultOpen={defaultOpen}
          forceOpen={forceOpen}
          header={({ open }) => (
            <div className="flex items-center gap-4 py-6 sticky top-14 sm:top-16 z-10 transition-opacity hover:opacity-80" style={{ background: 'var(--background)' }}>
              <span
                className="text-5xl sm:text-6xl"
                style={{ color: 'var(--foreground)', fontWeight: 'var(--font-weight-medium)', letterSpacing: '-0.03em', lineHeight: 1 }}
              >
                {label}
              </span>
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                {t.life.entryCount(entries.length)}
              </span>
              <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="flex shrink-0" style={{ color: 'var(--muted-foreground)' }}>
                <ChevronDown className="size-5" />
              </motion.span>
            </div>
          )}
        >
          {entries.map((event, i) => (
            <ImpactEntry key={event.id} event={event} isLast={i === entries.length - 1} />
          ))}
        </CollapsibleSection>
      ))}
    </div>
  );
}
