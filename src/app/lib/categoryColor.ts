/** Fixed category colors. The same hue is used in light and dark mode. */
const CATEGORY_COLORS: Record<string, string> = {
  Research: '#660874',
  Thought: '#0F6E56',
  Experience: '#9A3412',
  Fitness: '#1D4E89',
  Announcement: '#854D0E',
  Diary: '#6D28D9',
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

export function colorForCategory(category: string): string {
  return CATEGORY_COLORS[category] ?? '#3F3F46';
}
