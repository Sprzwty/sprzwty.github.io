import { useEffect, useRef } from 'react';
import { useI18n, localeFontFamily, type Locale } from '../../context/i18n';
import { siteConfig } from '../../config/site';
import { buildGiscusTheme } from '../../lib/giscusTheme';

const GISCUS_ORIGIN = 'https://giscus.app';

const GISCUS_LANG: Record<Locale, string> = {
  en: 'en',
  zh: 'zh-CN',
  ja: 'ja',
};

interface CommentsProps {
  /** Stable identifier per post (uses post.slug so HashRouter URLs stay consistent). */
  term: string;
}

/**
 * Giscus comment widget backed by GitHub Discussions.
 * Renders nothing until `VITE_GISCUS_REPO_ID` and `VITE_GISCUS_CATEGORY_ID` are configured.
 */
export function Comments({ term }: CommentsProps) {
  const { locale } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);

  const { repo, repoId, category, categoryId } = siteConfig.giscus;
  const lang = GISCUS_LANG[locale];
  const fontFamily = localeFontFamily[locale];

  useEffect(() => {
    if (!repoId || !categoryId) return;
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';
    let appliedTheme = '';
    let ready = false;

    // Re-theme in place, so a half-written comment survives a light/dark or accent change.
    const syncTheme = () => {
      if (!ready) return;
      const theme = buildGiscusTheme(fontFamily);
      if (theme === appliedTheme) return;
      const iframe = container.querySelector<HTMLIFrameElement>('iframe.giscus-frame');
      iframe?.contentWindow?.postMessage({ giscus: { setConfig: { theme } } }, GISCUS_ORIGIN);
      appliedTheme = theme;
    };

    // Giscus can only receive a theme once it has booted, which its first message signals.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== GISCUS_ORIGIN || ready) return;
      ready = true;
      syncTheme();
    };

    // Mode and accent colour are applied to <html> as a class and inline custom properties.
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    window.addEventListener('message', onMessage);

    // Deferred so the theme providers' own mount effects have applied their tokens first.
    const timer = window.setTimeout(() => {
      appliedTheme = buildGiscusTheme(fontFamily);
      const script = document.createElement('script');
      script.src = `${GISCUS_ORIGIN}/client.js`;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-repo', repo);
      script.setAttribute('data-repo-id', repoId);
      script.setAttribute('data-category', category);
      script.setAttribute('data-category-id', categoryId);
      script.setAttribute('data-mapping', 'specific');
      script.setAttribute('data-term', term);
      script.setAttribute('data-strict', '1');
      script.setAttribute('data-reactions-enabled', '1');
      script.setAttribute('data-emit-metadata', '0');
      script.setAttribute('data-input-position', 'top');
      script.setAttribute('data-theme', appliedTheme);
      script.setAttribute('data-lang', lang);
      script.setAttribute('data-loading', 'lazy');
      container.appendChild(script);
    });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      observer.disconnect();
    };
  }, [repo, repoId, category, categoryId, term, lang, fontFamily]);

  if (!repoId || !categoryId) return null;

  return <section ref={containerRef} className="mt-10 lg:mt-12" aria-label="Comments" />;
}
