import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Search, X } from 'lucide-react';
import { Button } from '../ui/button';
import { CategoryBadge } from '../blog/CategoryBadge';
import { useI18n } from '../../context/i18n';
import { displayTitle, pick, type LocalizedText } from '../../lib/localized';
import type { Post } from '../../data/posts';
import type { LifeEvent } from '../../data/life-events';

interface Hit {
  id: string;
  href: string;
  kind: 'article' | 'life';
  title: string;
  snippet: string;
  category?: string;
}

function highlight(text: string, query: string) {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  const lower = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(lowerQ, i);
    if (idx === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (idx > i) parts.push({ text: text.slice(i, idx), match: false });
    parts.push({ text: text.slice(idx, idx + q.length), match: true });
    i = idx + q.length;
  }
  return parts;
}

function plain(markdown: string): string {
  return markdown.replace(/[#>*_`~\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
}

function snippetAround(text: string, query: string): string {
  const plainText = plain(text);
  const idx = plainText.toLowerCase().indexOf(query.trim().toLowerCase());
  if (idx < 0) return plainText.slice(0, 140);
  const start = Math.max(0, idx - 48);
  const end = Math.min(plainText.length, idx + query.trim().length + 72);
  return `${start > 0 ? '…' : ''}${plainText.slice(start, end)}${end < plainText.length ? '…' : ''}`;
}

function matches(query: string, parts: string[]): boolean {
  const haystack = parts.join(' ').toLowerCase();
  return haystack.includes(query);
}

export function SearchBar() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [events, setEvents] = useState<LifeEvent[] | null>(null);
  const [postBodies, setPostBodies] = useState<Record<string, LocalizedText> | null>(null);
  const [lifeBodies, setLifeBodies] = useState<Record<string, LocalizedText> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 150);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    if (!open || posts) return;
    void import('../../data/posts').then((module) => setPosts(module.posts));
    void import('../../data/life-events').then((module) => setEvents(module.lifeEvents));
  }, [open, posts]);

  useEffect(() => {
    if (debounced.trim().length < 2 || postBodies) return;
    void import('../../data/post-bodies').then((module) => setPostBodies(module.postBodies));
    void import('../../data/life-bodies').then((module) => setLifeBodies(module.lifeBodies));
  }, [debounced, postBodies]);

  const results = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    if (q.length < 2 || !posts || !events) return [];
    const hits: Hit[] = [];
    for (const post of posts) {
      const body = postBodies?.[post.slug];
      const title = displayTitle(post.title, locale);
      const excerpt = pick(post.excerpt, locale);
      const bodyText = body ? pick(body, locale) : '';
      if (!matches(q, [title, excerpt, bodyText, post.category])) continue;
      hits.push({
        id: post.id,
        href: `/articles/${post.slug}`,
        kind: 'article',
        title,
        snippet: snippetAround(bodyText || excerpt, q),
        category: post.category,
      });
    }
    for (const event of events) {
      const body = lifeBodies?.[event.id];
      const title = displayTitle(event.title, locale);
      const bodyText = body ? pick(body, locale) : '';
      if (!matches(q, [title, bodyText, event.category])) continue;
      hits.push({
        id: event.id,
        href: `/life#${event.id}`,
        kind: 'life',
        title,
        snippet: snippetAround(bodyText, q),
        category: event.category,
      });
    }
    return hits.slice(0, 20);
  }, [debounced, locale, posts, events, postBodies, lifeBodies]);

  useEffect(() => setActiveIndex(0), [debounced]);

  useEffect(() => {
    if (open) {
      opened.current = true;
      const id = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(id);
    }
    setQuery('');
    setDebounced('');
    if (opened.current) triggerRef.current?.focus();
  }, [open]);

  const handleSelect = (href: string) => {
    navigate(href);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') setOpen(false);
    else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (
      event.key === 'Enter'
      && event.target === inputRef.current
      && !event.nativeEvent.isComposing // Enter also confirms Chinese and Japanese input
      && event.keyCode !== 229 // the same, in Safari
      && results[activeIndex]
    ) {
      event.preventDefault(); // or the same key press reopens the search box
      handleSelect(results[activeIndex].href);
    }
  };

  return (
    <>
      <Button ref={triggerRef} variant="ghost" size="icon" aria-label={t.nav.search} title={`${t.nav.search} (Ctrl+K)`} onClick={() => setOpen(true)}>
        <Search className="size-4" />
      </Button>

      {open && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-50 flex flex-col px-4 bg-black/50"
          onClick={(event) => { if (event.target === overlayRef.current) setOpen(false); }}
          onKeyDown={onKeyDown}
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.search}
        >
          <div className="w-full max-w-xl mx-auto mt-20 rounded-xl shadow-2xl overflow-hidden bg-card border border-border">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.nav.searchPlaceholder}
                className="flex-1 bg-transparent outline-none text-sm text-foreground"
              />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close search">
                <X className="size-4 text-muted-foreground" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {debounced.trim().length >= 2 && results.length === 0 && (
                <p className="px-4 py-6 text-sm text-center text-muted-foreground">{t.search.noResults}</p>
              )}
              {results.map((hit, index) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => handleSelect(hit.href)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className="w-full text-left px-4 py-3"
                  style={{ background: index === activeIndex ? 'var(--accent)' : 'transparent' }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    {hit.category && <CategoryBadge category={hit.category} />}
                    <span className="text-xs text-muted-foreground">{hit.kind === 'life' ? t.search.life : t.search.articles}</span>
                  </div>
                  <p className="text-sm font-medium text-foreground truncate">
                    {highlight(hit.title, debounced).map((seg, key) => (
                      <span key={key} className={seg.match ? 'bg-brand-soft text-foreground rounded-sm' : undefined}>{seg.text}</span>
                    ))}
                  </p>
                  {hit.snippet && <p className="text-xs mt-1 text-muted-foreground line-clamp-2">{hit.snippet}</p>}
                </button>
              ))}
              {debounced.trim().length < 2 && (
                <p className="px-4 py-6 text-sm text-center text-muted-foreground">{t.nav.searchPlaceholder}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
