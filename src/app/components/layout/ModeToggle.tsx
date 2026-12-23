import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Segmented } from '../shared/Segmented';
import { Button } from '../ui/button';
import { useI18n } from '../../context/i18n';

/** The quick switch in the header. */
export function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Until mounted, theme is unknown — render a stable placeholder to avoid
  // a hydration mismatch / wrong-icon flash.
  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label={t.theme.toggle} disabled>
        <Sun className="size-4 opacity-0" />
      </Button>
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <Button variant="ghost" size="icon" aria-label={t.theme.toggle} onClick={() => setTheme(isDark ? 'light' : 'dark')}>
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}

/** The full choice in the settings: only here a visitor can go back to following the device. */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  return (
    <Segmented
      size="sm"
      label={t.theme.label}
      value={theme}
      onChange={setTheme}
      options={[
        { value: 'system', label: t.theme.system, icon: Monitor },
        { value: 'light', label: t.theme.light, icon: Sun },
        { value: 'dark', label: t.theme.dark, icon: Moon },
      ]}
    />
  );
}
