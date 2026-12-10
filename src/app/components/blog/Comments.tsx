import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { useI18n, type Locale } from '../../context/i18n';
import { siteConfig } from '../../config/site';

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
  const { resolvedTheme } = useTheme();
  const { locale } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);

  const { repo, repoId, category, categoryId } = siteConfig.giscus;
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';
  const lang = GISCUS_LANG[locale];

  useEffect(() => {
    if (!repoId || !categoryId) return;
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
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
    script.setAttribute('data-theme', theme);
    script.setAttribute('data-lang', lang);
    script.setAttribute('data-loading', 'lazy');
    container.appendChild(script);
  }, [repo, repoId, category, categoryId, term, lang]);

  // Sync theme changes without reloading the iframe.
  useEffect(() => {
    const iframe = containerRef.current?.querySelector<HTMLIFrameElement>('iframe.giscus-frame');
    iframe?.contentWindow?.postMessage(
      { giscus: { setConfig: { theme } } },
      'https://giscus.app',
    );
  }, [theme]);

  if (!repoId || !categoryId) return null;

  return <section ref={containerRef} className="mt-10 lg:mt-12" aria-label="Comments" />;
}
