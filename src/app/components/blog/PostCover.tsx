import { ImageWithFallback } from '../figma/ImageWithFallback';
import { cn } from '../ui/utils';
import { isPublicCategory, isStockCover, labelColorForCategory } from '../../lib/categoryColor';
import type { Post } from '../../data/posts';

interface PostCoverProps {
  post: Post;
  className?: string;
  /** For the photo at the top of a page: the browser loads it before everything else. */
  priority?: boolean;
}

/** Photo when the post has its own cover. Otherwise a quiet panel with the name of the category. The title always stands beside it. */
export function PostCover({ post, className, priority = false }: PostCoverProps) {
  if (isStockCover(post.thumbnailUrl)) {
    const color = labelColorForCategory(post.category);
    return (
      <div className={cn('flex items-end p-5', className)} style={{ color, background: `color-mix(in srgb, ${color} 12%, var(--card))` }}>
        {isPublicCategory(post.category) && (
          <span lang="en" className="text-3xl font-normal leading-none" style={{ fontFamily: '"Source Serif 4", serif' }}>{post.category}</span>
        )}
      </div>
    );
  }

  // React 18 only knows this attribute in lower case, its types don't know it at all.
  const first = priority ? { fetchpriority: 'high' } : undefined;
  return <ImageWithFallback src={post.thumbnailUrl} alt="" loading={priority ? 'eager' : 'lazy'} className={className} {...first} />;
}
