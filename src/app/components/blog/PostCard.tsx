import { Link } from 'react-router';
import { Card, CardContent } from '../ui/card';
import { CategoryBadge } from './CategoryBadge';
import { PostCover } from './PostCover';
import { useI18n } from '../../context/i18n';
import { displayTitle, pick } from '../../lib/localized';
import type { Post } from '../../data/posts';

function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(
    locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US',
    { month: 'short', day: 'numeric', year: 'numeric' }
  );
}

export function PostCard({ post }: { post: Post }) {
  const { locale, t } = useI18n();
  const title = displayTitle(post.title, locale);

  return (
    <Link to={`/articles/${post.slug}`} className="group block h-full">
      <Card className="h-full overflow-hidden gap-0 p-0 transition-shadow duration-200 hover:shadow-lg">
        <div className="aspect-video overflow-hidden">
          <PostCover post={post} title={title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
        </div>
        <div className="flex flex-col flex-1 p-5">
          <CategoryBadge category={post.category} />
          <h3 className="mt-3 mb-3 line-clamp-2 text-xl text-card-foreground leading-snug">{title}</h3>
          <CardContent className="p-0 flex-1">
            <p className="text-sm line-clamp-3 text-muted-foreground leading-relaxed">{pick(post.excerpt, locale)}</p>
          </CardContent>
          <p className="pt-4 text-sm text-muted-foreground">
            {formatDate(post.publishedAt, locale)} · {t.minRead(post.readTimeMin)}
          </p>
        </div>
      </Card>
    </Link>
  );
}
