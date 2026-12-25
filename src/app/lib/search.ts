import type { Locale } from '../context/i18n';
import type { LifeEvent } from '../data/life-events';
import type { Post } from '../data/posts';
import { loadAllArticles, type ArticleText } from './articles';
import { displayTitle, pick, type LocalizedText } from './localized';

export interface SearchData {
  posts: Post[];
  articles: Record<string, ArticleText | undefined>;
  events: LifeEvent[];
  lifeBodies: Record<string, LocalizedText>;
}

export interface Hit {
  id: string;
  href: string;
  kind: 'article' | 'life';
  title: string;
  snippet: string;
  category: string;
  languages: Locale[];
}

/** Everything that can be found. Loaded when the search box opens, not with every page. */
export async function loadSearchData(): Promise<SearchData> {
  const [{ posts }, articles, { lifeEvents }, { lifeBodies }] = await Promise.all([
    import('../data/posts'),
    loadAllArticles(),
    import('../data/life-events'),
    import('../data/life-bodies'),
  ]);
  return { posts, articles, events: lifeEvents, lifeBodies };
}

export function highlight(text: string, query: string) {
  const parts: { text: string; match: boolean }[] = [];
  const lower = text.toLowerCase();
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(query, i);
    if (idx === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (idx > i) parts.push({ text: text.slice(i, idx), match: false });
    parts.push({ text: text.slice(idx, idx + query.length), match: true });
    i = idx + query.length;
  }
  return parts;
}

function plain(markdown: string): string {
  return markdown.replace(/[#>*_`~\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
}

function snippetAround(text: string, query: string): string {
  const plainText = plain(text);
  const idx = plainText.toLowerCase().indexOf(query);
  if (idx < 0) return plainText.slice(0, 140);
  const start = Math.max(0, idx - 48);
  const end = Math.min(plainText.length, idx + query.length + 72);
  return `${start > 0 ? '…' : ''}${plainText.slice(start, end)}${end < plainText.length ? '…' : ''}`;
}

function matches(query: string, parts: string[]): boolean {
  return parts.join(' ').toLowerCase().includes(query);
}

/** `query` is trimmed and in lower case. */
export function search({ posts, articles, events, lifeBodies }: SearchData, query: string, locale: Locale): Hit[] {
  const hits: Hit[] = [];
  for (const post of posts) {
    const title = displayTitle(post.title, locale);
    const excerpt = pick(post.excerpt, locale);
    const body = pick(articles[post.slug]?.body ?? {}, locale);
    if (!matches(query, [title, excerpt, body, post.category])) continue;
    hits.push({
      id: post.id,
      href: `/articles/${post.slug}`,
      kind: 'article',
      title,
      snippet: snippetAround(body || excerpt, query),
      category: post.category,
      languages: post.languages,
    });
  }
  for (const event of events) {
    const title = displayTitle(event.title, locale);
    const body = pick(lifeBodies[event.id] ?? {}, locale);
    if (!matches(query, [title, body, event.category])) continue;
    hits.push({
      id: event.id,
      href: `/life#${event.id}`,
      kind: 'life',
      title,
      snippet: snippetAround(body, query),
      category: event.category,
      languages: [],
    });
  }
  return hits;
}
