import { Link } from 'react-router';
import { Card, CardContent } from '../ui/card';
import { CategoryBadge } from './CategoryBadge';
import { LanguageTag } from './LanguageTag';
import { PostCover } from './PostCover';
import { UpdatedLabel } from './UpdatedLabel';
import { useI18n } from '../../context/i18n';
import { contentLanguage, displayTitle, pick } from '../../lib/localized';
import { formatDate } from '../../lib/formatDate';
import type { Post } from '../../data/posts';

export function PostCard({ post }: { post: Post }) {
  const { locale, t } = useI18n();
  const title = displayTitle(post.title, locale);
  const excerpt = pick(post.excerpt, locale);

  return (
    <Link to={`/articles/${post.slug}`} className="group block h-full">
      <Card className="h-full overflow-hidden gap-0 p-0 transition-shadow duration-200 hover:shadow-lg">
        <div className="aspect-video overflow-hidden">
          <PostCover post={post} title={title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
        </div>
        <div className="flex flex-col flex-1 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={post.category} />
            <LanguageTag languages={post.languages} />
          </div>
          <h3 lang={contentLanguage(title)} className="mt-3 mb-3 line-clamp-2 text-xl text-card-foreground leading-snug">{title}</h3>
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
