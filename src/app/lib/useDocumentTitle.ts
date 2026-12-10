import { useEffect } from 'react';

const SITE_NAME = 'Wang Tongyu';
const DEFAULT_DESCRIPTION = 'Personal blog of Wang Tongyu — engineering notes, thoughts, and life.';

function setMeta(selector: string, content: string) {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) el.content = content;
}

/** Sets document.title and updates meta description / Open Graph tags while mounted. */
export function useDocumentTitle(title?: string, description?: string) {
  useEffect(() => {
    const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
    const desc = description?.trim() || DEFAULT_DESCRIPTION;
    document.title = fullTitle;
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', fullTitle);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', desc);
  }, [title, description]);
}
