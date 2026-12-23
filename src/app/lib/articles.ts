import type { LocalizedText } from './localized';

/** One row of an article's update history (see scripts/lib/update-history.mjs). The note is inline Markdown. */
export interface PostUpdate {
  date: string;
  endDate?: string;
  note: string;
  meta?: string;
}

export interface ArticleText {
  body: LocalizedText;
  updates?: { en?: PostUpdate[]; zh?: PostUpdate[]; ja?: PostUpdate[] };
}

/** Written by the Notion sync, one file per article, so that no page loads the texts of the others. */
const files = import.meta.glob<ArticleText>('../data/post-bodies/*.json', { import: 'default' });

export async function loadArticle(slug: string): Promise<ArticleText | null> {
  return (await files[`../data/post-bodies/${slug}.json`]?.()) ?? null;
}

/** All of them by slug, for the search. */
export async function loadAllArticles(): Promise<Record<string, ArticleText | undefined>> {
  const slugs = Object.keys(files).map((path) => path.slice(path.lastIndexOf('/') + 1, -'.json'.length));
  const texts = await Promise.all(Object.values(files).map((load) => load()));
  return Object.fromEntries(slugs.map((slug, i) => [slug, texts[i]]));
}
