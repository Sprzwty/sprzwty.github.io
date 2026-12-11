import { Outlet } from 'react-router';
import { TopNav } from './TopNav';
import { Footer } from './Footer';
import { ScrollToTop } from './ScrollToTop';
import { Analytics } from '../shared/Analytics';
import { Toaster } from '../ui/sonner';
import { useI18n, localeFontFamily } from '../../context/i18n';

export function RootLayout() {
  const { locale } = useI18n();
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
      <Toaster />
    </div>
  );
}
