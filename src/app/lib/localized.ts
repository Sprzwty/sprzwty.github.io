import type { Locale } from '../context/i18n';

/** A string (plain text or Markdown source) available in one or more locales. */
export type LocalizedText = { en?: string; zh?: string; ja?: string };

/**
 * Notion's language-section template. These sentences are not translations.
 * Treat them as missing so the reader sees the language that was actually written.
 */
const PLACEHOLDER_COPIES = [
  'this is the english version of the post.',
  'これはこの記事の日本語版です。',
];

export function isPlaceholderCopy(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().replace(/[。.]/g, '').toLowerCase();
  return PLACEHOLDER_COPIES.some((item) => item.replace(/[。.]/g, '').toLowerCase() === normalized);
}

function usable(value: string | undefined): string | undefined {
  if (!value || !value.trim() || isPlaceholderCopy(value)) return undefined;
  return value;
}

/** Resolve a localized string. Empty and template placeholder values fall through to another language. */
export function pick(text: LocalizedText, locale: Locale): string {
  return usable(text[locale]) ?? usable(text.en) ?? usable(text.zh) ?? usable(text.ja) ?? '';
}

/** Diary titles often repeat the date that is already shown above the entry. */
const DATE_PREFIX = /^(?:\d{4}-\d{2}-\d{2}|\d{4}\.\d{2}\.\d{2})[\s-]+/;

export function stripDatePrefix(value: string): string {
  return value.replace(DATE_PREFIX, '');
}

export function displayTitle(text: LocalizedText, locale: Locale): string {
  return stripDatePrefix(pick(text, locale));
}

const HAN_RE = /\p{Script=Han}/gu;
const KANA_RE = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** BCP 47 tag for the text actually on screen, so CJK fallback is not styled as English. */
export function contentLanguage(value: string): 'zh-CN' | 'ja' | undefined {
  if (KANA_RE.test(value)) return 'ja';
  HAN_RE.lastIndex = 0;
  if (HAN_RE.test(value)) return 'zh-CN';
  return undefined;
}

/**
 * True when viewing in a non-Chinese locale (`en` or `ja`), no dedicated translation exists for that
 * locale, and the fallback text is predominantly Chinese (so readers can be informed and offered a
 * one-click switch to the Chinese UI).
 */
export function isChineseOnlyFallback(text: LocalizedText, locale: Locale): boolean {
  if (locale === 'zh') return false;
  if (locale === 'ja' && usable(text.ja)) return false;

  const displayed = pick(text, locale);
  if (!displayed) return false;

  // If the text contains Japanese kana, it is Japanese rather than Chinese-only.
  if (KANA_RE.test(displayed)) return false;

  const hanCount = (displayed.match(HAN_RE) || []).length;
  if (hanCount < 10) return false;

  // A real English (or Japanese) translation is not a Chinese-only fallback.
  // Placeholder / empty `en` still displays `zh`, and that case should keep the notice.
  const own = usable(text[locale]);
  if (own && locale === 'en' && text.zh && text.zh !== text.en) {
    return false;
  }

  return true;
}
