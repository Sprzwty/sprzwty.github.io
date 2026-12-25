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
const KANA_RE = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const LATIN_WORD_RE = /\p{Script=Latin}+/gu;

/** Values for the `lang` attribute. */
export const LOCALE_HTML_LANG: Record<Locale, string> = { en: 'en', zh: 'zh-CN', ja: 'ja' };

/**
 * The language a text is mainly written in. It goes by shares, because most texts here
 * quote words from the others: Chinese notes are up to 60% English terms, English ones
 * at most 7% Chinese characters.
 */
export function contentLocale(value: string): Locale | undefined {
  const count = (re: RegExp) => value.match(re)?.length ?? 0;
  const kana = count(KANA_RE);
  const cjk = kana + count(HAN_RE);
  const words = count(LATIN_WORD_RE);
  if (cjk + words === 0) return undefined;
  if (cjk / (cjk + words) < 0.25) return 'en';
  return kana / cjk >= 0.2 ? 'ja' : 'zh';
}

/** The same as a `lang` attribute, for screen readers, fonts and line breaks. */
export function contentLanguage(value: string): string | undefined {
  const locale = contentLocale(value);
  return locale && LOCALE_HTML_LANG[locale];
}

/** The language an article opens in, unless that is the language of the interface. */
export function foreignLanguage(languages: Locale[], locale: Locale): Locale | undefined {
  const shown = ([locale, 'en', 'zh', 'ja'] as const).find((item) => languages.includes(item)); // same order as pick()
  return shown === locale ? undefined : shown;
}
