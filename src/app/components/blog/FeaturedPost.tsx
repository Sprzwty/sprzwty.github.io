import { Link } from 'react-router';
import { Button } from '../ui/button';
import { CategoryBadge } from './CategoryBadge';
import { LanguageTag } from './LanguageTag';
import { PostCover } from './PostCover';
import { UpdatedLabel } from './UpdatedLabel';
import { useI18n } from '../../context/i18n';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import type { Post } from '../../data/posts';

interface FeaturedPostProps {
  post: Post;
}

export function FeaturedPost({ post }: FeaturedPostProps) {
  const { t, locale } = useI18n();
  const title = displayTitle(post.title, locale);
  const excerpt = pick(post.excerpt, locale);

  return (
    <article className="border border-border rounded-xl overflow-hidden flex flex-col md:flex-row bg-card">
      <Link to={`/articles/${post.slug}`} className="md:w-1/2 lg:w-7/12 aspect-video md:aspect-auto overflow-hidden block">
        <PostCover post={post} title={title} priority className="w-full h-full object-cover transition-transform duration-300 hover:scale-105" />
      </Link>
      <div className="md:w-1/2 lg:w-5/12 p-6 sm:p-8 lg:p-10 xl:p-12 flex flex-col gap-4 justify-center">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={post.category} />
          <LanguageTag languages={post.languages} />
        </div>
        <Link to={`/articles/${post.slug}`} className="group/title">
          <h2
            lang={contentLanguage(title)}
            className="text-2xl sm:text-3xl"
            style={{ color: 'var(--foreground)', lineHeight: 1.2, letterSpacing: '-0.02em', fontWeight: 'var(--font-weight-medium)' }}
          >
            {title}
          </h2>
        </Link>
        <p lang={contentLanguage(excerpt)} className="text-muted-foreground leading-relaxed">{excerpt}</p>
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
