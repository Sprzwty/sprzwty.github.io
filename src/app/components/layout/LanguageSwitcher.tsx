import { useI18n, type Locale } from '../../context/i18n';
import { LOCALE_HTML_LANG } from '../../lib/localized';
import { Button } from '../ui/button';

const locales: { value: Locale; label: string; name: string }[] = [
  { value: 'en', label: 'EN', name: 'English' },
  { value: 'zh', label: '中', name: '中文' },
  { value: 'ja', label: '日', name: '日本語' },
];

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div role="group" aria-label={t.nav.language} className="flex items-center gap-0.5">
      {locales.map(({ value, label, name }) => (
        <Button
          key={value}
          type="button"
          variant="ghost"
          size="sm"
          lang={LOCALE_HTML_LANG[value]}
          aria-label={name}
          title={name}
          aria-pressed={locale === value}
          onClick={() => setLocale(value)}
          className="px-2 h-8 text-xs rounded-md font-normal text-muted-foreground aria-pressed:bg-accent aria-pressed:font-medium aria-pressed:text-foreground"
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
