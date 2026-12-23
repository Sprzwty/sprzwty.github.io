import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { pageTitle, SITE_URL } from './pageMeta';

const DEFAULT_DESCRIPTION = 'Personal blog of Wang Tongyu — engineering notes, thoughts, and life.';

function setMeta(selector: string, content: string) {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) el.content = content;
}

/** Sets the title, description and address that browsers and link previews see for the current page. */
export function useDocumentTitle(title?: string, description?: string) {
  const { pathname } = useLocation();

  useEffect(() => {
    const fullTitle = pageTitle(title);
    const desc = description?.trim() || DEFAULT_DESCRIPTION;
    const url = SITE_URL + pathname;
    document.title = fullTitle;
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', fullTitle);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[property="og:url"]', url);
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', desc);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  }, [title, description, pathname]);
}
