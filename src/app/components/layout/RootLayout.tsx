import { Outlet } from 'react-router';
import { TopNav } from './TopNav';
import { Footer } from './Footer';
import { ScrollToTop } from './ScrollToTop';
import { BackToTop } from '../blog/ReadingChrome';
import { Analytics } from '../shared/Analytics';
import { Toaster } from '../ui/sonner';
import { useI18n, localeFontFamily } from '../../context/i18n';

export function RootLayout() {
  const { locale, t } = useI18n();
  return (
    <div
      className="min-h-screen flex flex-col bg-background"
      style={{ fontFamily: localeFontFamily[locale] }}
    >
      <ScrollToTop />
      <Analytics />
      <TopNav />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <BackToTop label={t.nav.backToTop} />
      <Toaster />
    </div>
  );
}
