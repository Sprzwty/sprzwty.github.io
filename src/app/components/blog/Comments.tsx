import { useEffect, useRef, useState } from 'react';
import type { GiscusWidget } from 'giscus';
import { useI18n, localeFontFamily, type Locale } from '../../context/i18n';
import { cn } from '../ui/utils';
import { siteConfig } from '../../config/site';
import { buildGiscusTheme } from '../../lib/giscusTheme';

const GISCUS_ORIGIN = 'https://giscus.app';

/** How long the reader looks at "Loading…" before a link to GitHub takes its place. */
const PATIENCE_MS = 12_000;

const GISCUS_LANG: Record<Locale, string> = {
  en: 'en',
  zh: 'zh-CN',
  ja: 'ja',
};

interface CommentsProps {
  /** Names the discussion of a post. The slug, because it never changes. */
  term: string;
}

/**
 * Comments, which giscus.app keeps in GitHub Discussions.
 * Its package puts them into a frame. That is safer than its script, which would run in the page
 * itself and could read everything there.
 * Renders nothing until `VITE_GISCUS_REPO_ID` and `VITE_GISCUS_CATEGORY_ID` are configured.
 */
export function Comments({ term }: CommentsProps) {
  const { locale, t } = useI18n();
  const sectionRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>();

  const { repo, repoId, category, categoryId } = siteConfig.giscus;
  const lang = GISCUS_LANG[locale];
  const fontFamily = localeFontFamily[locale];

  useEffect(() => {
    if (!repoId || !categoryId) return;
    const container = containerRef.current;
    if (!container) return;

    setState('loading');
    let widget: GiscusWidget | undefined;
    let ready = false;
    let gone = false;

    import('giscus').then(() => {
      if (gone) return;
      widget = Object.assign(document.createElement('giscus-widget') as GiscusWidget, {
        className: 'block',
        repo,
        repoId,
        category,
        categoryId,
        mapping: 'specific',
        term,
        strict: '1',
        inputPosition: 'top',
        theme: buildGiscusTheme(fontFamily),
        lang,
        loading: 'lazy',
      });
      container.replaceChildren(widget);
    }, () => setState('failed'));

    // Re-theme in place, so a half-written comment survives a light/dark or accent change.
    const syncTheme = () => {
      if (!widget) return;
      const theme = buildGiscusTheme(fontFamily);
      if (theme !== widget.theme) widget.theme = theme;
    };

    // Giscus can only receive a theme once it has booted, which its first message signals.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== GISCUS_ORIGIN || ready) return;
      ready = true;
      setState('ready');
      if (widget) widget.theme = buildGiscusTheme(fontFamily);
    };

    // Giscus says nothing when it is blocked or down. It only starts to load near the screen, so the
    // time counts from there. Should it still arrive later, it replaces the message.
    let patience: number | undefined;
    const arrival = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || patience) return;
      patience = window.setTimeout(() => {
        if (!ready) setState('failed');
      }, PATIENCE_MS);
    });
    if (sectionRef.current) arrival.observe(sectionRef.current);

    // Mode and accent colour are applied to <html> as a class and inline custom properties.
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    window.addEventListener('message', onMessage);

    return () => {
      gone = true;
      container.replaceChildren();
      window.clearTimeout(patience);
      arrival.disconnect();
      window.removeEventListener('message', onMessage);
      observer.disconnect();
    };
  }, [repo, repoId, category, categoryId, term, lang, fontFamily]);

  if (!repoId || !categoryId) return null;

  return (
    <section ref={sectionRef} className={cn('mt-10 lg:mt-12', state !== 'ready' && 'min-h-80')} aria-label={t.comments.title}>
      {state === 'loading' && <p className="text-sm text-muted-foreground">{t.comments.loading}</p>}
      {state === 'failed' && (
        <p className="text-sm text-muted-foreground">
          {t.comments.failed}{' '}
          <a
            href={`https://github.com/${repo}/discussions?discussions_q=${encodeURIComponent(term)}`}
            target="_blank"
            rel="noreferrer"
            className="text-brand underline underline-offset-[3px]"
          >
            {t.comments.open}
          </a>
        </p>
      )}
      {/* Until giscus answers, the frame is empty or holds the error page of the browser. */}
      <div ref={containerRef} className={state === 'ready' ? undefined : state === 'failed' ? 'hidden' : 'invisible'} />
    </section>
  );
}
