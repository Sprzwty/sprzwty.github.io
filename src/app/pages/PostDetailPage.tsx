import { useMemo } from 'react';
import { useParams, Link } from 'react-router';
import { ArrowLeft, ArrowRight, Languages } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Separator } from '../components/ui/separator';
import { cn } from '../components/ui/utils';
import { CategoryBadge } from '../components/blog/CategoryBadge';
import { PostCover } from '../components/blog/PostCover';
import { ReadingProgress } from '../components/blog/ReadingChrome';
import { AuthorMeta } from '../components/blog/AuthorMeta';
import { UpdateHistory } from '../components/blog/UpdateHistory';
import { TableOfContents } from '../components/blog/TableOfContents';
import { SelectionQuoteBar } from '../components/blog/SelectionQuoteBar';
import { Comments } from '../components/blog/Comments';
import { MarkdownContent } from '../components/shared/MarkdownContent';
import { siteConfig } from '../config/site';
import { posts } from '../data/posts';
import { postBodies, postUpdates } from '../data/post-bodies';
import { useI18n } from '../context/i18n';
import { isStockCover } from '../lib/categoryColor';
import { contentLanguage, displayTitle, foreignLanguage, pick } from '../lib/localized';
import { extractHeadings } from '../lib/headings';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function PostDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale, setLocale } = useI18n();
  const postIndex = posts.findIndex((p) => p.slug === slug);
  const post = postIndex >= 0 ? posts[postIndex] : undefined;

  const localizedBody = post ? postBodies[post.slug] ?? { en: '' } : { en: '' };
  const title = post ? displayTitle(post.title, locale) : t.postDetail.notFound;
  const excerpt = post ? pick(post.excerpt, locale) : undefined;
  const body = post ? pick(localizedBody, locale) : '';
  const history = post ? postUpdates[post.slug] : undefined;
  const updates = history?.[locale] ?? history?.en ?? history?.zh ?? history?.ja;

  useDocumentTitle(title, excerpt);

  const headings = useMemo(() => extractHeadings(body), [body]);
  const showChineseNotice = post ? foreignLanguage(post.languages, locale) === 'zh' : false;

  if (!post) {
    return (
      <div className="site-container-reading py-32 text-center flex flex-col items-center gap-6">
        <h1 style={{ color: 'var(--foreground)' }}>{t.postDetail.notFound}</h1>
        <Button variant="outline" asChild>
          <Link to="/articles">{t.postDetail.back}</Link>
        </Button>
      </div>
    );
  }

  const prevPost = postIndex > 0 ? posts[postIndex - 1] : undefined;
  const nextPost = postIndex >= 0 && postIndex < posts.length - 1 ? posts[postIndex + 1] : undefined;

  return (
    <article className="site-container-editorial py-12 sm:py-16 lg:py-20">
      <ReadingProgress />
      <header className="flex flex-col gap-4 mb-8 lg:mb-10">
        <CategoryBadge category={post.category} />
        <h1
          lang={contentLanguage(title)}
          className="text-3xl sm:text-4xl lg:text-5xl tracking-tight"
          style={{ color: 'var(--foreground)', lineHeight: '1.18' }}
        >
          {title}
        </h1>
        <AuthorMeta author={post.author} date={post.publishedAt} readTime={post.readTimeMin}>
          {post.updatedAt && updates && (
            <UpdateHistory key={post.slug} updates={updates} updatedAt={post.updatedAt} />
          )}
        </AuthorMeta>
      </header>

      {showChineseNotice && (
        <div
          role="note"
          className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm"
          style={{
            borderColor: 'var(--border)',
            background: 'var(--muted)',
            color: 'var(--foreground)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <Languages className="size-4 shrink-0" style={{ color: 'var(--muted-foreground)' }} />
            <span>{t.postDetail.chineseOnlyNotice}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setLocale('zh')}>
            {t.postDetail.switchToChinese}
          </Button>
        </div>
      )}

      {/* The fixed shape keeps the text in place while the photo loads. */}
      {!isStockCover(post.thumbnailUrl) && (
        <div className="aspect-[5/2] rounded-xl lg:rounded-2xl overflow-hidden mb-10 lg:mb-14">
          <PostCover post={post} title={title} priority className="size-full object-cover block" />
        </div>
      )}

      {/* The column for the contents has its place from the start: the list itself arrives after the text. */}
      <div className={cn(headings.length > 1 && 'lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-12')}>
        <div className="min-w-0">
          <TableOfContents headings={headings} variant="inline" />

          <SelectionQuoteBar
            title={title}
            author={post.author.name}
            url={`${siteConfig.siteUrl}/articles/${post.slug}`}
          >
            <MarkdownContent content={body} className="text-base sm:text-[1.0625rem]" />
          </SelectionQuoteBar>

          <Separator className="my-10 lg:my-12" />

          {(prevPost || nextPost) && (
            <nav
              aria-label="Article navigation"
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8"
            >
              {prevPost ? (
                <Link
                  to={`/articles/${prevPost.slug}`}
                  className="group flex flex-col gap-1 rounded-lg border p-4 transition-colors hover:bg-accent"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted-foreground)' }}>
                    <ArrowLeft className="size-3.5" />
                    {t.postDetail.prev}
                  </span>
                  <span
                    lang={contentLanguage(displayTitle(prevPost.title, locale))}
                    className="text-sm line-clamp-2"
                    style={{ color: 'var(--foreground)', fontWeight: 'var(--font-weight-medium)' }}
                  >
                    {displayTitle(prevPost.title, locale)}
                  </span>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextPost && (
                <Link
                  to={`/articles/${nextPost.slug}`}
                  className="group flex flex-col items-end text-right gap-1 rounded-lg border p-4 transition-colors hover:bg-accent"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted-foreground)' }}>
                    {t.postDetail.next}
                    <ArrowRight className="size-3.5" />
                  </span>
                  <span
                    lang={contentLanguage(displayTitle(nextPost.title, locale))}
                    className="text-sm line-clamp-2"
                    style={{ color: 'var(--foreground)', fontWeight: 'var(--font-weight-medium)' }}
                  >
                    {displayTitle(nextPost.title, locale)}
                  </span>
                </Link>
              )}
            </nav>
          )}

          <Button variant="outline" asChild>
            <Link to="/articles">{t.postDetail.back}</Link>
          </Button>

          <Comments term={post.slug} />
        </div>

        <TableOfContents headings={headings} variant="sidebar" />
      </div>
    </article>
  );
}
