import { History } from 'lucide-react';
import type { Post } from '../../data/posts';
import { useI18n } from '../../context/i18n';
import { formatDate } from '../../lib/formatDate';
import { cn } from '../ui/utils';

/**
 * "Updated …" line for article lists. Renders nothing unless the article changed after publication.
 * In a file of its own, so that the lists don't load the Markdown renderer of <UpdateHistory>.
 */
export function UpdatedLabel({ post, className }: { post: Post; className?: string }) {
  const { locale, t } = useI18n();
  if (!post.updatedAt || post.updatedAt <= post.publishedAt) return null;
  return (
    <span className={cn('flex items-center gap-1.5 text-sm text-brand', className)}>
      <History className="size-3.5 shrink-0" aria-hidden="true" />
      {t.updates.updated(formatDate(post.updatedAt, locale))}
    </span>
  );
}
