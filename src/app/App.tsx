import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from 'next-themes';
import { AccentColorProvider } from './context/accent';
import { I18nProvider, type Locale } from './context/i18n';

interface AppProps {
  /** Fixed language, for pages rendered during the build. Browsers use the visitor's own. */
  locale?: Locale;
  children: ReactNode;
}

export default function App({ locale, children }: AppProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AccentColorProvider>
        <I18nProvider initialLocale={locale}>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </I18nProvider>
      </AccentColorProvider>
    </ThemeProvider>
  );
}
