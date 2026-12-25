const CATEGORY_COLORS: Record<string, string> = {
  Research: '#660874',
  Thought: '#0F6E56',
  Experience: '#9A3412',
  Fitness: '#1D4E89',
  Announcement: '#854D0E',
  Diary: '#6D28D9',
  Study: '#3F6212',
  Health: '#9F1239',
};

const HIDDEN_CATEGORIES = new Set(['test', 'uncategorized']);

/** Notebook stock photo used when a Notion page has no cover. */
const STOCK_COVER_IDS = ['photo-1517694712202-14dd9538aa97'];

export function isPublicCategory(category: string): boolean {
  return !HIDDEN_CATEGORIES.has(category.trim().toLowerCase());
}

export function isStockCover(url: string | undefined): boolean {
  if (!url) return true;
  return STOCK_COVER_IDS.some((id) => url.includes(id));
}

/** Text and border colour of labels. Differs between light and dark mode, see `--category-*` in theme.css. */
export function labelColorForCategory(category: string): string {
  return CATEGORY_COLORS[category] ? `var(--category-${category.toLowerCase()})` : 'var(--category-other)';
}

/** Solid cover colour under white text, the same in light and dark mode. */
export function colorForCategory(category: string): string {
  return CATEGORY_COLORS[category] ?? '#3F3F46';
}
