import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { List } from 'lucide-react';
import type { TocHeading } from '../../lib/headings';
import { contentLanguage } from '../../lib/localized';
import { useI18n } from '../../context/i18n';

/** Distance from the viewport top at which a heading becomes current (just below where a link to it lands). */
const ACTIVE_OFFSET_PX = 100;

interface TableOfContentsProps {
  headings: TocHeading[];
  /** `inline` folds up above the text on small screens, `sidebar` stays beside it on large ones. */
  variant: 'inline' | 'sidebar';
}

export function TableOfContents({ headings, variant }: TableOfContentsProps) {
  const { t } = useI18n();
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? '');

  const navRef = useRef<HTMLElement>(null);

  // The current section is the last heading scrolled past the offset. Headings are looked up on each
  // update because the Markdown renderer can replace their DOM nodes when it re-renders.
  useEffect(() => {
    if (headings.length === 0) return;

    const update = () => {
      let current = headings[0].id;
      const { scrollHeight } = document.documentElement;
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= scrollHeight - 2;
      if (atBottom) {
        current = headings[headings.length - 1].id;
      } else {
        for (const h of headings) {
          const el = document.getElementById(h.id);
          if (!el) continue;
          if (el.getBoundingClientRect().top > ACTIVE_OFFSET_PX) break;
          current = h.id;
        }
      }
      setActiveId(current);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [headings]);

  // Keep the current item visible in a long list, scrolling only the list and never the page.
  useEffect(() => {
    const nav = navRef.current;
    const item = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !item) return;
    const navBox = nav.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    if (itemBox.top < navBox.top || itemBox.bottom > navBox.bottom) {
      nav.scrollTop += itemBox.top - navBox.top - (navBox.height - itemBox.height) / 2;
    }
  }, [activeId]);

  if (headings.length < 2) return null;

  const minLevel = Math.min(...headings.map((h) => h.level));

  const list = (
    <ul lang={contentLanguage(headings.map((h) => h.text).join(' '))} className="flex flex-col gap-1.5 text-sm">
      {headings.map((h) => {
        const active = activeId === h.id;
        const depth = h.level - minLevel;
        return (
          <li key={h.id} style={{ paddingLeft: `${depth * 0.75}rem` }}>
            <Link
              to={`#${encodeURIComponent(h.id)}`}
              aria-current={active ? 'location' : undefined}
              className="block border-l-2 pl-2.5 py-0.5 transition-colors hover:text-foreground leading-snug"
              style={{
                borderColor: active ? 'var(--brand)' : 'transparent',
                color: active ? 'var(--brand)' : 'var(--muted-foreground)',
                fontWeight: active ? 'var(--font-weight-medium)' : 'var(--font-weight-normal)',
              }}
            >
              {h.text}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  if (variant === 'inline') {
    return (
      <details
        className="lg:hidden mb-8 rounded-lg border px-4 py-3"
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
    );
  }

  return (
    // Full height, so the sticky block can travel alongside the article.
    <div className="hidden lg:block w-56 shrink-0 self-stretch">
      <div className="sticky top-24">
        <p
          className="text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5"
          style={{ color: 'var(--muted-foreground)', fontWeight: 'var(--font-weight-medium)' }}
        >
          <List className="size-3.5" />
          <span>{t.postDetail.toc}</span>
        </p>
        <nav ref={navRef} aria-label={t.postDetail.toc} className="max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 pl-1 -ml-1">
          {list}
        </nav>
      </div>
    </div>
  );
}
