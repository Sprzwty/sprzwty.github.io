import { useLayoutEffect, useRef, useState } from 'react';
import { Outlet, ScrollRestoration, type Location } from 'react-router';
import { TopNav } from './TopNav';
import { Footer } from './Footer';
import { useFocusAfterNavigation } from './useFocusAfterNavigation';
import { BackToTop } from '../blog/ReadingChrome';
import { Analytics } from '../shared/Analytics';
import { Toaster } from '../ui/sonner';
import { useI18n, localeFontFamily } from '../../context/i18n';

/** Every fresh page load has the key "default", so those positions are remembered by address. */
const scrollKey = ({ key, pathname, hash }: Location) => (key === 'default' ? pathname + hash : key);

/**
 * Pages arrive with their text (scripts/prerender.mjs), so a reader may have scrolled before the app
 * starts. ScrollRestoration expects an empty page and jumps to the top; this puts the reader back.
 */
function useKeepPlaceAtStart() {
  const [startedAt] = useState(() => (typeof window === 'undefined' ? 0 : window.scrollY));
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
      <ScrollRestoration getKey={scrollKey} />
      <Analytics />
      <TopNav />
      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
      <BackToTop label={t.nav.backToTop} />
      <Toaster />
    </div>
  );
}
