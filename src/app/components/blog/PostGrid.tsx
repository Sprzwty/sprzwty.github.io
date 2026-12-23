import { PostCard } from './PostCard';
import type { Post } from '../../data/posts';

interface PostGridProps {
  posts: Post[];
  title?: string;
  columns?: 3 | 4;
  /** One below the heading above the cards. */
  headingLevel?: 2 | 3;
}

export function PostGrid({ posts, title, columns = 3, headingLevel }: PostGridProps) {
  const gridCols =
    columns === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section>
      {title && <h2 className="mb-6 sm:mb-8 text-foreground">{title}</h2>}
      <div className={`grid ${gridCols} gap-5 sm:gap-6 lg:gap-8`}>
        {posts.map((post) => (
          <PostCard key={post.id} post={post} headingLevel={headingLevel} />
        ))}
      </div>
    </section>
  );
}
