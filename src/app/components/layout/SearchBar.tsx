import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Search, X } from 'lucide-react';
import { Button } from '../ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '../ui/dialog';
import { CategoryBadge } from '../blog/CategoryBadge';
import { LanguageTag } from '../blog/LanguageTag';
import { useI18n } from '../../context/i18n';
import { contentLanguage } from '../../lib/localized';
import { highlight, loadSearchData, search, type SearchData } from '../../lib/search';

const MIN_LENGTH = 2;

export function SearchBar() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<SearchData | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const leaving = useRef(false);
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;

  const results = useMemo(
    () => (data && query.length >= MIN_LENGTH ? search(data, query, locale) : []),
    [data, query, locale],
  );

  let status = t.search.hint;
  if (failed) status = t.search.failed;
  else if (query.length >= MIN_LENGTH) {
    if (!data) status = t.search.loading;
    else status = results.length > 0 ? t.search.count(results.length) : t.search.noResults;
  }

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
    if (!open || data) return;
    setFailed(false);
    loadSearchData().then(setData, () => setFailed(true));
  }, [open, data]);

  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(text.trim().toLowerCase());
      setActiveIndex(0);
    }, 150);
    return () => clearTimeout(id);
  }, [text]);

  const onOpenChange = (next: boolean) => {
    leaving.current = false;
    setOpen(next);
  };

  /** Closes the box for a page change, which places the focus itself. */
  const leave = () => {
    leaving.current = true;
    setOpen(false);
  };

  const moveTo = (index: number) => {
    setActiveIndex(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return; // these keys belong to Chinese or Japanese input
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveTo(Math.min(activeIndex + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveTo(Math.max(activeIndex - 1, 0));
    } else if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault(); // or the same key press reopens the search box
      navigate(results[activeIndex].href);
      leave();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t.nav.search} title={`${t.nav.search} (Ctrl+K)`}>
          <Search className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          setText('');
          setQuery('');
          if (leaving.current) event.preventDefault();
        }}
        // Gone at once when it closes: while it fades out, the page behind stays hidden from screen readers.
        className="top-20 translate-y-0 flex flex-col gap-0 overflow-hidden rounded-xl bg-card p-0 shadow-2xl data-[state=closed]:hidden sm:max-w-xl"
      >
        <DialogTitle className="sr-only">{t.nav.search}</DialogTitle>
        <div className="flex items-center gap-3 border-b border-border py-1 pl-4 pr-1.5 focus-within:border-ring focus-within:shadow-[0_1px_0_var(--ring)]">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            role="combobox"
            aria-label={t.nav.searchPlaceholder}
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results[activeIndex] ? optionId(activeIndex) : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t.nav.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none sm:text-sm"
          />
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label={t.close}>
              <X className="size-4 text-muted-foreground" />
            </Button>
          </DialogClose>
        </div>
        <div className="max-h-[min(24rem,calc(100dvh-9rem))] overflow-y-auto">
          <p role="status" className={results.length > 0 ? 'sr-only' : 'px-4 py-6 text-sm text-center text-muted-foreground'}>
            {status}
          </p>
          {failed && (
            <div className="pb-6 text-center">
              <Button variant="outline" size="sm" onClick={() => window.location.reload()}>{t.pageError.reload}</Button>
            </div>
          )}
          <div role="listbox" id={listId} aria-label={t.nav.search}>
            {results.map((hit, index) => (
              <Link
                key={hit.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={-1}
                to={hit.href}
                onClick={(event) => {
                  if (!event.ctrlKey && !event.metaKey && !event.shiftKey) leave(); // those open another tab
                }}
                onMouseMove={() => setActiveIndex(index)}
                className="block px-4 py-3"
                style={{ background: index === activeIndex ? 'var(--accent)' : 'transparent' }}
              >
                <span className="flex items-center gap-2 mb-1">
                  <CategoryBadge category={hit.category} />
                  <LanguageTag languages={hit.languages} />
                  <span className="text-xs text-muted-foreground">{hit.kind === 'life' ? t.search.life : t.search.articles}</span>
                </span>
                <span lang={contentLanguage(hit.title)} className="block text-sm font-medium text-foreground truncate">
                  {highlight(hit.title, query).map((part, key) => (
                    <span key={key} className={part.match ? 'bg-brand-soft text-foreground rounded-sm' : undefined}>{part.text}</span>
                  ))}
                </span>
                {hit.snippet && (
                  <span lang={contentLanguage(hit.snippet)} className="mt-1 text-xs text-muted-foreground line-clamp-2">{hit.snippet}</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
