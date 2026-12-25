import { Link } from 'react-router';
import { Card, CardContent } from '../ui/card';
import { CategoryBadge } from './CategoryBadge';
import { LanguageTag } from './LanguageTag';
import { PostCover } from './PostCover';
import { UpdatedLabel } from './UpdatedLabel';
import { useI18n } from '../../context/i18n';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import { isStockCover } from '../../lib/categoryColor';
import { formatDate } from '../../lib/formatDate';
import type { Post } from '../../data/posts';

interface PostCardProps {
  post: Post;
  /** One below the heading above the cards. */
  headingLevel?: 2 | 3;
}

export function PostCard({ post, headingLevel = 3 }: PostCardProps) {
  const { locale, t } = useI18n();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const title = displayTitle(post.title, locale);
  const excerpt = pick(post.excerpt, locale);

  return (
    <Link to={`/articles/${post.slug}`} className="group block h-full">
      <Card className="h-full overflow-hidden gap-0 p-0 transition-shadow duration-200 hover:shadow-lg">
        <div className="aspect-[5/2] overflow-hidden">
          <PostCover post={post} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
        </div>
        <div className="flex flex-col flex-1 p-5">
          <div className="mb-3 flex flex-wrap items-center gap-2 empty:hidden">
            {!isStockCover(post.thumbnailUrl) && <CategoryBadge category={post.category} />}
            <LanguageTag languages={post.languages} />
          </div>
          <Heading lang={contentLanguage(title)} className="mb-3 line-clamp-2 text-xl text-card-foreground leading-snug">{title}</Heading>
          <CardContent className="p-0 flex-1">
            <p lang={contentLanguage(excerpt)} className="text-sm line-clamp-3 text-muted-foreground leading-relaxed">{excerpt}</p>
          </CardContent>
          <p className="pt-4 text-sm text-muted-foreground">
            {formatDate(post.publishedAt, locale)} · {t.minRead(post.readTimeMin)}
          </p>
          <UpdatedLabel post={post} className="mt-1" />
        </div>
      </Card>
    </Link>
  );
}
