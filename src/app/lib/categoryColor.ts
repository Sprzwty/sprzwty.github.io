/** Each has its own colour, see `--category-*` in theme.css. */
const COLORED_CATEGORIES = new Set(['Research', 'Thought', 'Experience', 'Fitness', 'Announcement', 'Diary', 'Study', 'Health']);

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

/** For text and borders, and thinned out for panels. Differs between light and dark mode. */
export function labelColorForCategory(category: string): string {
  return COLORED_CATEGORIES.has(category) ? `var(--category-${category.toLowerCase()})` : 'var(--category-other)';
}
