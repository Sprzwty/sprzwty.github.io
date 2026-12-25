/** Shared by the pages in the browser (useDocumentTitle) and the ones written during the build (scripts/prerender.mjs). */
export const SITE_NAME = 'Wang Tongyu';
export const SITE_URL = 'https://sprzwty.github.io';

export function pageTitle(title?: string): string {
  return title ? `${title} · ${SITE_NAME}` : SITE_NAME;
}
