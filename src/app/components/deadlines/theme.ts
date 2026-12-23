import type { Category } from '../../lib/deadlines/model';

const COLORS = new Set(['blue', 'orange', 'green', 'purple', 'yellow', 'pink', 'red', 'brown']);

/** Per-theme values live in src/styles/deadlines.css. Uncategorized and Notion's "default" are gray. */
export function categoryColor(category: string | null, categories: Category[]): string {
  const color = categories.find((c) => c.name === category)?.color ?? '';
  return `var(--deadline-${COLORS.has(color) ? color : 'gray'})`;
}

export const OVERDUE_COLOR = 'var(--deadline-overdue)';
export const BAR_COLOR = 'var(--deadline-bar)';
