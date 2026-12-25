import { ImageWithFallback } from '../figma/ImageWithFallback';
import { MarkdownContent } from '../shared/MarkdownContent';
import { Collapse } from './Collapse';
import { ExpandToggleLabel, CollapseFooter } from './ExpandToggle';
import { useDiaryEntry } from './useDiaryEntry';
import { useI18n } from '../../context/i18n';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import { excerptFromMarkdown } from '../../lib/excerpt';
import { formatDate, isoDate } from '../../lib/formatDate';
import type { LifeEvent } from '../../data/life-events';
import { cn } from '../ui/utils';

interface TimelineEventProps {
  event: LifeEvent;
  side: 'left' | 'right';
}

export function TimelineEvent({ event, side }: TimelineEventProps) {
  const { locale, t } = useI18n();
  const { linked, open, toggleRef, toggle, closeFromBelow } = useDiaryEntry(event.id);
  const date = isoDate(event);
  const title = displayTitle(event.title, locale);
  const description = event.description ? pick(event.description, locale) : '';

  return (
    <div
      id={event.id}
      className={`group relative flex items-start mb-10 pl-10 md:pl-0 ${
        !open && (side === 'left' ? 'md:flex-row-reverse' : 'md:flex-row')
      }`}
    >
      {/* Collapsed: alternates left/right in a half-width card, matching the timeline spine.
          Expanded: breaks out to full width — a long diary essay is not a comfortable read
          squeezed into a half-width column, so reading mode gets the whole row and a larger type size. */}
      <div
        className={`rounded-xl border border-border bg-card shadow-sm transition-[width,padding,box-shadow] hover:shadow-md ${
          open ? 'w-full p-6 sm:p-8' : `w-full md:w-[calc(50%-2rem)] p-5 ${side === 'left' ? 'md:mr-8' : 'md:ml-8'}`
        }`}
      >
        {/* The button is only the title, so that is all it is called. Its ::after covers the block, so a click anywhere works. */}
        <div className="relative">
          <time dateTime={date} className="mb-3 block text-sm font-medium tabular-nums text-brand">{formatDate(date, locale)}</time>

          <h3 lang={contentLanguage(title)} className={open ? 'mb-3' : 'mb-2'}>
            <button
              ref={toggleRef}
              type="button"
              onClick={toggle}
              aria-expanded={open}
              className={`cursor-pointer text-left leading-[1.4] text-foreground transition-colors hover:text-brand after:absolute after:inset-0 ${open ? 'text-xl sm:text-2xl' : 'text-base'}`}
            >
              {title}
            </button>
          </h3>

          {!open && (
            <p lang={contentLanguage(description)} className="text-sm text-muted-foreground leading-[1.6]">
              {excerptFromMarkdown(description)}
            </p>
          )}

          <ExpandToggleLabel open={open} expandLabel={t.life.expand} collapseLabel={t.life.collapse} className="text-xs mt-3" />
        </div>

        <Collapse open={open} instant={linked}>
          <div className="pt-4 max-w-3xl">
            {event.imageUrl && (
              <div className="rounded-lg overflow-hidden mb-5">
                <ImageWithFallback src={event.imageUrl} alt={title} className="w-full h-auto max-h-[50vh] object-cover block" />
              </div>
            )}
            <MarkdownContent content={description} headingLevel={4} className="text-base sm:text-lg" />
            <CollapseFooter collapseLabel={t.life.collapse} onCollapse={closeFromBelow} />
          </div>
        </Collapse>
      </div>

      <div
        className={cn(
          'absolute left-2.5 top-5 size-4 rounded-full border-2 border-background bg-brand z-10 shrink-0 transition-colors',
          !open && 'md:left-1/2 md:-translate-x-1/2',
        )}
      />
    </div>
  );
}
