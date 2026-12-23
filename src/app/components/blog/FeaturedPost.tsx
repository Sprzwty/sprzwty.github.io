import { Link } from 'react-router';
import { Button } from '../ui/button';
import { CategoryBadge } from './CategoryBadge';
import { LanguageTag } from './LanguageTag';
import { PostCover } from './PostCover';
import { UpdatedLabel } from './UpdatedLabel';
import { useI18n } from '../../context/i18n';
import { cn } from '../ui/utils';
import { isStockCover } from '../../lib/categoryColor';
import { formatDate } from '../../lib/formatDate';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import type { Post } from '../../data/posts';

interface FeaturedPostProps {
  post: Post;
}

export function FeaturedPost({ post }: FeaturedPostProps) {
  const { t, locale } = useI18n();
  const title = displayTitle(post.title, locale);
  const excerpt = pick(post.excerpt, locale);
  const hasCover = !isStockCover(post.thumbnailUrl);

  return (
    <article className="border border-border rounded-xl overflow-hidden flex flex-col md:flex-row bg-card">
      {/* The title below leads to the same page, so keyboards and screen readers skip the photo. */}
      {hasCover && (
        <Link to={`/articles/${post.slug}`} aria-hidden="true" tabIndex={-1} className="md:w-1/2 lg:w-7/12 aspect-video md:aspect-auto overflow-hidden block">
          <PostCover post={post} priority className="w-full h-full object-cover transition-transform duration-300 hover:scale-105" />
        </Link>
      )}
      <div className={cn('p-6 sm:p-8 lg:p-10 xl:p-12 flex flex-col gap-4 justify-center', hasCover ? 'md:w-1/2 lg:w-5/12' : 'max-w-3xl')}>
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={post.category} />
          <LanguageTag languages={post.languages} />
        </div>
        <h3 lang={contentLanguage(title)} className="text-2xl sm:text-3xl leading-[1.2] tracking-[-0.02em]">
          <Link to={`/articles/${post.slug}`} className="text-foreground transition-colors hover:text-brand">{title}</Link>
        </h3>
        <p lang={contentLanguage(excerpt)} className="text-muted-foreground leading-relaxed">{excerpt}</p>
        <p className="text-sm text-muted-foreground">{formatDate(post.publishedAt, locale)} · {t.minRead(post.readTimeMin)}</p>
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
