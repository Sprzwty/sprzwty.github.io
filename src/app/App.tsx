import { RouterProvider } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from 'next-themes';
import { AccentColorProvider } from './context/accent';
import { I18nProvider } from './context/i18n';
import { router } from './routes';

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AccentColorProvider>
        <I18nProvider>
          <MotionConfig reducedMotion="user">
            <RouterProvider router={router} />
          </MotionConfig>
        </I18nProvider>
      </AccentColorProvider>
    </ThemeProvider>
  );
}
