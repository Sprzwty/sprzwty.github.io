import { useI18n } from '../../context/i18n';
import { foreignLanguage, LOCALE_HTML_LANG } from '../../lib/localized';
import type { Post } from '../../data/posts';

/** Names the language an article opens in ("Chinese"), if it isn't the one the reader chose. */
export function LanguageTag({ languages }: Pick<Post, 'languages'>) {
  const { locale } = useI18n();
  const language = foreignLanguage(languages, locale);
  if (!language) return null;
  return (
    <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
      {new Intl.DisplayNames(LOCALE_HTML_LANG[locale], { type: 'language' }).of(language)}
    </span>
  );
}
