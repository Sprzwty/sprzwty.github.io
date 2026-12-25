import { ImageWithFallback } from '../figma/ImageWithFallback';
import { colorForCategory, isStockCover } from '../../lib/categoryColor';
import { contentLanguage } from '../../lib/localized';
import type { Post } from '../../data/posts';

interface PostCoverProps {
  post: Post;
  title: string;
  className?: string;
  priority?: boolean;
}

/** Photo when the post has its own cover. Otherwise a typeset panel in the category color. */
export function PostCover({ post, title, className, priority = false }: PostCoverProps) {
  if (isStockCover(post.thumbnailUrl)) {
    return (
      <div
        className={`flex items-end p-5 sm:p-6 ${className ?? ''}`}
        style={{ backgroundColor: colorForCategory(post.category) }}
      >
        <p lang={contentLanguage(title)} className="text-lg sm:text-xl font-medium text-white line-clamp-4 leading-snug">{title}</p>
      </div>
    );
  }

  return (
    <ImageWithFallback
      src={post.thumbnailUrl}
      alt={title}
      loading={priority ? 'eager' : 'lazy'}
      className={className}
    />
  );
}
