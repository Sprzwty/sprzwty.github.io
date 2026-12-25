import { ChevronDown } from 'lucide-react';
import { motion } from 'framer-motion';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { MarkdownContent } from '../shared/MarkdownContent';
import { Collapse } from './Collapse';
import { CollapsibleSection } from './CollapsibleSection';
import { ExpandToggleLabel, CollapseFooter } from './ExpandToggle';
import { useDiaryEntry } from './useDiaryEntry';
import { useDiaryYears } from './useDiaryYears';
import { useI18n } from '../../context/i18n';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import { excerptFromMarkdown } from '../../lib/excerpt';
import { formatMonth, isoDate } from '../../lib/formatDate';
import type { LifeEvent } from '../../data/life-events';

interface ImpactEntryProps {
  event: LifeEvent;
  isLast: boolean;
}

function ImpactEntry({ event, isLast }: ImpactEntryProps) {
  const { locale, t } = useI18n();
  const { linked, open, toggleRef, toggle, closeFromBelow } = useDiaryEntry(event.id);
  const date = isoDate(event);
  const title = displayTitle(event.title, locale);
  const description = event.description ? pick(event.description, locale) : '';

  return (
    <article id={event.id} className="group">
      <div className="py-8 sm:py-10">
        {/* The button is only the title, so that is all it is called. Its ::after covers the block, so a click anywhere works. */}
        <div className="relative">
          <time dateTime={date} className="mb-5 flex items-baseline gap-3 font-medium leading-none">
            <span className="text-5xl sm:text-6xl tabular-nums text-brand">{locale === 'ja' ? event.day : date.slice(-2)}</span>
            <span className="text-xl sm:text-2xl text-muted-foreground">{formatMonth(date, locale)}</span>
          </time>

          <h3 lang={contentLanguage(title)} className="mb-3">
            <button
              ref={toggleRef}
              type="button"
              onClick={toggle}
              aria-expanded={open}
              className="cursor-pointer text-left text-2xl sm:text-3xl leading-tight tracking-[-0.02em] text-foreground transition-colors hover:text-brand after:absolute after:inset-0"
            >
              {title}
            </button>
          </h3>

          {!open && (
            <p lang={contentLanguage(description)} className="max-w-3xl text-base sm:text-lg mb-2 text-muted-foreground leading-[1.7]">
              {excerptFromMarkdown(description, 160)}
            </p>
          )}

          <ExpandToggleLabel open={open} expandLabel={t.life.expand} collapseLabel={t.life.collapse} className="text-sm" />
        </div>

        <Collapse open={open} instant={linked}>
          <div className="pt-5">
            <MarkdownContent content={description} headingLevel={4} className="max-w-3xl text-base sm:text-lg" />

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
            <span className="flex items-center gap-4 py-6 transition-opacity hover:opacity-80">
              <span className="text-5xl sm:text-6xl leading-none tracking-[-0.03em] text-foreground">{label}</span>
              <span className="text-sm font-normal text-muted-foreground">{t.life.entryCount(entries.length)}</span>
              <span className="flex-1 h-px bg-border" />
              <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="flex shrink-0 text-muted-foreground">
                <ChevronDown className="size-5" />
              </motion.span>
            </span>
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
