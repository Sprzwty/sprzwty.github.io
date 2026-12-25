import { Link } from 'react-router';
import { Button } from '../components/ui/button';
import { HeroSection } from '../components/blog/HeroSection';
import { FeaturedPost } from '../components/blog/FeaturedPost';
import { PostGrid } from '../components/blog/PostGrid';
import { posts } from '../data/posts';
import { lifeEvents } from '../data/life-events';
import { useI18n } from '../context/i18n';
import { formatDate, isoDate } from '../lib/formatDate';
import { contentLanguage, displayTitle } from '../lib/localized';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function HomePage() {
  const { t, locale } = useI18n();
  useDocumentTitle();

  const featured = posts
    .filter((post) => post.featured)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const [lead, ...alsoFeatured] = featured;
  const featuredIds = new Set(featured.map((post) => post.id));
  const latest = posts.filter((post) => !featuredIds.has(post.id)).slice(0, 6);
  const recentLife = lifeEvents.slice(0, 3);

  return (
    <div>
      <HeroSection />
      <div className="site-container py-12 sm:py-16 flex flex-col gap-14 sm:gap-16">
        {posts.length === 0 ? (
          <p className="text-center py-16 text-muted-foreground">{t.articles.empty}</p>
        ) : (
          <>
            {lead && (
              <section>
                <h2 className="mb-6 text-foreground">{t.home.featured}</h2>
                <FeaturedPost post={lead} />
                {alsoFeatured.length > 0 && (
                  <ul className="mt-4 divide-y divide-border border-y border-border">
                    {alsoFeatured.map((post) => (
                      <li key={post.id}>
                        <Link to={`/articles/${post.slug}`} className="flex items-baseline justify-between gap-4 py-3 text-sm hover:text-brand">
                          <span lang={contentLanguage(displayTitle(post.title, locale))} className="text-foreground">{displayTitle(post.title, locale)}</span>
                          <span className="shrink-0 text-muted-foreground tabular-nums">{formatDate(post.publishedAt, locale)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section>
              <PostGrid posts={latest} title={t.home.latest} />
              <div className="text-center mt-8">
                <Button variant="outline" size="lg" asChild>
                  <Link to="/articles">{t.home.viewAll}</Link>
                </Button>
              </div>
            </section>

            {recentLife.length > 0 && (
              <section>
                <div className="mb-4 flex items-baseline justify-between gap-4">
                  <h2 className="text-foreground">{t.home.recentLife}</h2>
                  <Link to="/life" className="text-sm text-brand">{t.nav.life}</Link>
                </div>
                <ul className="grid gap-3 sm:grid-cols-3">
                  {recentLife.map((event) => (
                    <li key={event.id}>
                      <Link to={`/life#${event.id}`} className="block rounded-lg border border-border p-4 hover:border-brand">
                        <p className="text-xs tabular-nums text-brand">{formatDate(isoDate(event), locale)}</p>
                        <p lang={contentLanguage(displayTitle(event.title, locale))} className="mt-2 text-foreground">{displayTitle(event.title, locale)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
