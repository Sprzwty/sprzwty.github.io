import { useEffect, useState } from 'react';
import { List } from 'lucide-react';
import type { TocHeading } from '../../lib/headings';
import { useI18n } from '../../context/i18n';

interface TableOfContentsProps {
  headings: TocHeading[];
}

export function TableOfContents({ headings }: TableOfContentsProps) {
  const { t } = useI18n();
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? '');

  useEffect(() => {
    if (headings.length === 0) return;
    setActiveId(headings[0].id);

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 2) return null;

  const minLevel = Math.min(...headings.map((h) => h.level));

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  const list = (
    <ul className="flex flex-col gap-1.5 text-sm">
      {headings.map((h) => {
        const active = activeId === h.id;
        const depth = h.level - minLevel;
        return (
          <li key={h.id} style={{ paddingLeft: `${depth * 0.75}rem` }}>
            <button
              type="button"
              onClick={() => scrollTo(h.id)}
              className="text-left w-full py-0.5 transition-colors hover:text-foreground leading-snug"
              style={{
                color: active ? 'var(--foreground)' : 'var(--muted-foreground)',
                fontWeight: active ? 'var(--font-weight-medium)' : 'var(--font-weight-normal)',
              }}
            >
              {h.text}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Mobile / tablet collapsible TOC */}
      <details
        className="xl:hidden mb-8 rounded-lg border px-4 py-3"
        style={{ borderColor: 'var(--border)', background: 'var(--card)' }}
      >
        <summary
          className="cursor-pointer select-none flex items-center gap-2 text-sm"
          style={{ color: 'var(--foreground)', fontWeight: 'var(--font-weight-medium)' }}
        >
          <List className="size-4" />
          <span>{t.postDetail.toc}</span>
        </summary>
        <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          {list}
        </div>
      </details>

      {/* Desktop sticky sidebar TOC */}
      <aside className="hidden xl:block w-56 shrink-0" aria-label={t.postDetail.toc}>
        <div className="sticky top-24">
          <p
            className="text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5"
            style={{ color: 'var(--muted-foreground)', fontWeight: 'var(--font-weight-medium)' }}
          >
            <List className="size-3.5" />
            <span>{t.postDetail.toc}</span>
          </p>
          <nav className="max-h-[calc(100vh-8rem)] overflow-y-auto pr-2">
            {list}
          </nav>
        </div>
      </aside>
    </>
  );
}
