import { Badge } from '../ui/badge';
import { isPublicCategory, labelColorForCategory } from '../../lib/categoryColor';
import type { Category } from '../../data/posts';

interface CategoryBadgeProps {
  category: Category;
}

export function CategoryBadge({ category }: CategoryBadgeProps) {
  if (!isPublicCategory(category)) return null;
  const color = labelColorForCategory(category);
  return (
    <Badge variant="outline" lang="en" style={{ color, borderColor: color }}>
      {category}
    </Badge>
  );
}
