import type { Locale } from '../context/i18n';

/** A string (plain text or Markdown source) available in one or more locales. English is required as the fallback. */
export type LocalizedText = { en: string; zh?: string; ja?: string };

/** Resolve a localized string for the active locale, falling back to English. */
export function pick(text: LocalizedText, locale: Locale): string {
  return text[locale] ?? text.en;
}

const HAN_RE = /\p{Script=Han}/gu;
const KANA_RE = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

/**
 * True when viewing in a non-Chinese locale (`en` or `ja`), no dedicated translation exists for that
 * locale, and the fallback text is predominantly Chinese (so readers can be informed and offered a
 * one-click switch to the Chinese UI).
 */
export function isChineseOnlyFallback(text: LocalizedText, locale: Locale): boolean {
  if (locale === 'zh') return false;
  if (locale === 'ja' && text.ja) return false;

  const displayed = pick(text, locale);
  if (!displayed) return false;

  // If the text contains Japanese kana, it is Japanese rather than Chinese-only.
  if (KANA_RE.test(displayed)) return false;

  const hanCount = (displayed.match(HAN_RE) || []).length;
  if (hanCount < 10) return false;

  // For `en`, a post that has an explicit distinct `zh` section different from `en` is localized;
  // untagged Chinese posts store their Chinese body directly under `en` (with `zh` undefined or equal).
  if (locale === 'en' && text.zh && text.zh !== text.en) {
    return false;
  }

  return true;
}
