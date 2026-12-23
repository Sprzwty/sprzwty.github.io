import { Link, useSearchParams } from 'react-router';
import { Badge } from '../components/ui/badge';
import { LanguageTag } from '../components/blog/LanguageTag';
import { UpdatedLabel } from '../components/blog/UpdatedLabel';
import { PostGrid } from '../components/blog/PostGrid';
import { posts } from '../data/posts';
import { useI18n } from '../context/i18n';
import { contentLanguage, displayTitle, pick } from '../lib/localized';
import { isPublicCategory } from '../lib/categoryColor';
import { formatDate } from '../lib/formatDate';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function ArticlesPage() {
  const { t, locale } = useI18n();
  useDocumentTitle(t.nav.articles, t.articles.subtitle(posts.length));
  const [params, setParams] = useSearchParams();
  const activeCategory = params.get('category');

  const counts = new Map<string, number>();
  for (const post of posts) {
    if (!isPublicCategory(post.category)) continue;
    counts.set(post.category, (counts.get(post.category) ?? 0) + 1);
  }
  const categories = [...counts.keys()];
  const filtered = activeCategory ? posts.filter((post) => post.category === activeCategory) : posts;
  const series = activeCategory === 'Research';

  const selectCategory = (category: string | null) => {
    const next = new URLSearchParams(params);
    if (!category || category === activeCategory) next.delete('category');
    else next.set('category', category);
    setParams(next, { preventScrollReset: true });
  };

  return (
    <div className="site-container py-12 sm:py-16">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl tracking-tight text-foreground">{t.articles.title}</h1>
        <p className="mt-2 text-muted-foreground">{t.articles.subtitle(posts.length)}</p>
      </div>

      <div role="group" aria-label={t.articles.category} className="flex flex-wrap gap-2 mb-8">
        <button type="button" aria-pressed={activeCategory === null} onClick={() => selectCategory(null)}>
          <Badge variant={activeCategory === null ? 'default' : 'outline'} className="cursor-pointer px-3 py-1">
            {t.articles.all} {posts.length}
          </Badge>
        </button>
        {categories.map((category) => (
          <button key={category} type="button" lang="en" aria-pressed={activeCategory === category} onClick={() => selectCategory(category)}>
            <Badge variant={activeCategory === category ? 'default' : 'outline'} className="cursor-pointer px-3 py-1">
              {category} {counts.get(category)}
            </Badge>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-muted-foreground">{t.articles.empty}</p>
      ) : series ? (
        <ol className="border-t border-border">
          {filtered.map((post, index) => (
            <li key={post.id} className="border-b border-border">
              <Link to={`/articles/${post.slug}`} className="grid grid-cols-[2rem_1fr] sm:grid-cols-[2.5rem_1fr_auto] gap-x-4 gap-y-1 py-4 items-baseline">
                <span className="text-sm tabular-nums text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 lang={contentLanguage(displayTitle(post.title, locale))} className="text-lg font-normal text-foreground">{displayTitle(post.title, locale)}</h2>
                    <LanguageTag languages={post.languages} />
                  </div>
                  <p lang={contentLanguage(pick(post.excerpt, locale))} className="mt-1 text-sm text-muted-foreground line-clamp-2">{pick(post.excerpt, locale)}</p>
                  <UpdatedLabel post={post} className="mt-1" />
                </div>
                {/* Below the text on phones, in a column of its own elsewhere. */}
                <span className="col-start-2 sm:col-start-3 sm:row-start-1 text-sm tabular-nums text-muted-foreground">{formatDate(post.publishedAt, locale)}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <PostGrid posts={filtered} columns={4} headingLevel={2} />
      )}
    </div>
  );
}
