import type { Status } from './model.ts';

/** Columns of the Notion "Deadlines" database. Shared by the site and scripts/setup-deadlines-notion.mjs. */
export const PROPS = {
  title: 'Title',
  due: 'Due',
  category: 'Category',
  status: 'Status',
  pinned: 'Pin',
  notes: 'Notes',
  completed: 'Completed',
} as const;

export const STATUS_NAMES: Record<Status, string> = { todo: 'To do', doing: 'In progress', done: 'Done' };

const options = (colors: Record<string, string>) => ({
  select: { options: Object.entries(colors).map(([name, color]) => ({ name, color })) },
});

export const DEADLINES_SCHEMA = {
  [PROPS.title]: { title: {} },
  [PROPS.due]: { date: {} },
  [PROPS.category]: options({ Work: 'orange', Study: 'green', Travel: 'blue', Life: 'purple' }),
  [PROPS.status]: options({ [STATUS_NAMES.todo]: 'gray', [STATUS_NAMES.doing]: 'blue', [STATUS_NAMES.done]: 'green' }),
  [PROPS.pinned]: { checkbox: {} },
  [PROPS.notes]: { rich_text: {} },
  [PROPS.completed]: { date: {} },
};
