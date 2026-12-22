import { useId, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ChevronDown, History } from 'lucide-react';
import type { Post } from '../../data/posts';
import type { PostUpdate } from '../../data/post-bodies';
import { useI18n } from '../../context/i18n';
import { formatDate } from '../../lib/formatDate';

/** "Updated …" line for article lists. Renders nothing unless the article changed after publication. */
export function UpdatedLabel({ post, className }: { post: Post; className?: string }) {
  const { locale, t } = useI18n();
  if (!post.updatedAt || post.updatedAt <= post.publishedAt) return null;
  return (
    <span className={`flex items-center gap-1.5 text-sm ${className ?? ''}`} style={{ color: 'var(--brand)' }}>
      <History className="size-3.5 shrink-0" aria-hidden="true" />
      {t.updates.updated(formatDate(post.updatedAt, locale))}
    </span>
  );
}

/** Toggle plus timeline. Meant for a wrapping flex row: the timeline takes a full row of its own. */
export function UpdateHistory({ updates, updatedAt }: { updates: PostUpdate[]; updatedAt: string }) {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm transition-colors hover:bg-accent cursor-pointer"
        style={{ borderColor: 'var(--border)', color: 'var(--brand)' }}
      >
        <History className="size-3.5 shrink-0" aria-hidden="true" />
        <span>
          {t.updates.updated(formatDate(updatedAt, locale))} · {t.updates.count(updates.length)}
        </span>
        <ChevronDown className={`size-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      <section
        id={panelId}
        hidden={!open}
        aria-label={t.updates.history}
        className="basis-full mt-3 pt-5 border-t"
        style={{ borderColor: 'var(--border)' }}
      >
        <ol>
          {updates.map((update, index) => (
            <li
              key={`${update.date}-${index}`}
              className="relative grid gap-x-6 gap-y-1 pl-6 pb-5 last:pb-0 sm:grid-cols-[11rem_1fr]"
            >
              {index < updates.length - 1 && (
                <span className="absolute left-[3px] top-3 -bottom-2 w-px" style={{ background: 'var(--border)' }} aria-hidden="true" />
              )}
              <span
                className="absolute left-0 top-[7px] size-[7px] rounded-full"
                style={{ background: index === 0 ? 'var(--brand)' : 'var(--muted-foreground)' }}
                aria-hidden="true"
              />
              <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                <span className="block">{formatDate(update.date, locale, update.endDate)}</span>
                {update.meta && <span className="block text-xs mt-0.5">{update.meta}</span>}
              </span>
              <div className="min-w-0 text-sm leading-relaxed" style={{ color: 'var(--foreground)' }}>
                <ReactMarkdown>{update.note}</ReactMarkdown>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
