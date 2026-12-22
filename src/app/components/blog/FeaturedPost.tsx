import { Link } from 'react-router';
import { Button } from '../ui/button';
import { CategoryBadge } from './CategoryBadge';
import { PostCover } from './PostCover';
import { UpdatedLabel } from './UpdateHistory';
import { useI18n } from '../../context/i18n';
import { displayTitle, pick } from '../../lib/localized';
import type { Post } from '../../data/posts';

interface FeaturedPostProps {
  post: Post;
}

export function FeaturedPost({ post }: FeaturedPostProps) {
  const { t, locale } = useI18n();
  const title = displayTitle(post.title, locale);

  return (
    <article className="border border-border rounded-xl overflow-hidden flex flex-col md:flex-row bg-card">
      <Link to={`/articles/${post.slug}`} className="md:w-1/2 lg:w-7/12 aspect-video md:aspect-auto overflow-hidden block">
        <PostCover post={post} title={title} priority className="w-full h-full object-cover transition-transform duration-300 hover:scale-105" />
      </Link>
      <div className="md:w-1/2 lg:w-5/12 p-6 sm:p-8 lg:p-10 xl:p-12 flex flex-col gap-4 justify-center">
        <CategoryBadge category={post.category} />
        <Link to={`/articles/${post.slug}`} className="group/title">
          <h2
            className="text-2xl sm:text-3xl"
            style={{ color: 'var(--foreground)', lineHeight: 1.2, letterSpacing: '-0.02em', fontWeight: 'var(--font-weight-medium)' }}
          >
            {title}
          </h2>
        </Link>
        <p className="text-muted-foreground leading-relaxed">{pick(post.excerpt, locale)}</p>
        <p className="text-sm text-muted-foreground">{post.publishedAt} · {t.minRead(post.readTimeMin)}</p>
        <UpdatedLabel post={post} />
        <div>
          <Button variant="outline" asChild>
            <Link to={`/articles/${post.slug}`}>{t.readMore}</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
