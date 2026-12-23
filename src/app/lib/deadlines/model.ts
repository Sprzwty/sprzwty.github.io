export const STATUSES = ['todo', 'doing', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export interface Deadline {
  id: string;
  title: string;
  /** ISO datetime, or `YYYY-MM-DD` when Notion has no time (due at the end of that day). */
  due: string | null;
  /** Start of the Notion date range, as an ISO datetime or `YYYY-MM-DD`. Null when `Due` is a single date. */
  rangeStart: string | null;
  createdAt: string;
  category: string | null;
  status: Status;
  pinned: boolean;
  notes: string;
  completedAt: string | null;
  /** The item's page in Notion. */
  url: string;
}

/** The two dates of a deadline, which Notion keeps in one property. */
export type Period = Pick<Deadline, 'rangeStart' | 'due'>;

export interface Category {
  name: string;
  /** Notion colour name, e.g. "blue". */
  color: string;
}

export interface DeadlineList {
  items: Deadline[];
  categories: Category[];
}

/** The fields the site can edit. */
export type DeadlineInput = Pick<Deadline, 'title' | 'rangeStart' | 'due' | 'category' | 'status' | 'pinned' | 'notes'>;

/** Notion accepts at most 2000 characters per text and 100 per select option. */
export const LIMITS = { title: 200, category: 100, notes: 2000 } as const;
