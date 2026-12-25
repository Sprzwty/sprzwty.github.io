import { useLayoutEffect, useRef, useState } from 'react';
import { Outlet, ScrollRestoration, type Location } from 'react-router';
import { TopNav } from './TopNav';
import { Footer } from './Footer';
import { useFocusAfterNavigation } from './useFocusAfterNavigation';
import { BackToTop } from '../blog/ReadingChrome';
import { Analytics } from '../shared/Analytics';
import { Toaster } from '../ui/sonner';
import { useI18n, localeFontFamily } from '../../context/i18n';

/** Where ScrollRestoration keeps the position of every page in this tab. */
const PLACES_KEY = 'scroll-places';

/** Every fresh page load has the key "default", so those positions are remembered by address. */
const scrollKey = ({ key, pathname, hash }: Location) => (key === 'default' ? pathname + hash : key);

/** A new visit starts at the top or at its section. Only a reload and "Back" return to the old place. */
function forgetEarlierVisit() {
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (visit?.type !== 'navigate') return;
  try {
    const places = JSON.parse(sessionStorage.getItem(PLACES_KEY) ?? '{}');
    delete places[window.location.pathname + window.location.hash];
    sessionStorage.setItem(PLACES_KEY, JSON.stringify(places));
  } catch {
    // Without storage nothing is remembered in the first place.
  }
}

/**
 * Pages arrive with their text (scripts/prerender.mjs), so a reader may have scrolled before the app
 * starts. ScrollRestoration expects an empty page and jumps to the top; this puts the reader back.
 */
function useKeepPlaceAtStart() {
  const [startedAt] = useState(() => {
    if (typeof window === 'undefined') return 0;
    forgetEarlierVisit();
    return window.scrollY;
  });
  useLayoutEffect(() => {
    if (startedAt > 0) window.scrollTo(0, startedAt);
  }, [startedAt]);
}

export function RootLayout() {
  const { locale, t } = useI18n();
  const mainRef = useRef<HTMLElement>(null);
  useFocusAfterNavigation(mainRef);
  useKeepPlaceAtStart();

  return (
    <div
      className="min-h-screen flex flex-col bg-background"
      style={{ fontFamily: localeFontFamily[locale] }}
    >
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:text-foreground"
      >
        {t.nav.skip}
      </a>
      <ScrollRestoration getKey={scrollKey} storageKey={PLACES_KEY} />
      <Analytics />
      <TopNav />
      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
      <BackToTop label={t.nav.backToTop} />
      <Toaster containerAriaLabel={t.nav.notifications} />
    </div>
  );
}
