/** Reads and writes the Notion "Deadlines" database from the browser. */

import type { NotionAccess } from './access.ts';
import { STATUSES, type Deadline, type DeadlineInput, type DeadlineList } from './model.ts';
import { PROPS, STATUS_NAMES } from './notion-schema.ts';
import { DAY, isDateOnly, withOffsetOf } from './time.ts';

const API = 'https://api.notion.com/v1';
const API_VERSION = '2022-06-28';
const PAGE_SIZE = 100;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;

/** Finished items older than this are not loaded. */
export const HISTORY_DAYS = 90;

export class NotionError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface RichText { plain_text: string }
interface NotionPage {
  id: string;
  url: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, {
    title?: RichText[];
    rich_text?: RichText[];
    date?: { start: string; end: string | null } | null;
    select?: { name: string } | null;
    checkbox?: boolean;
  } | undefined>;
}
interface QueryResult { results: NotionPage[]; has_more: boolean; next_cursor: string | null }
interface NotionDatabase { properties: Record<string, { select?: { options: { name: string; color: string }[] } } | undefined> }

async function request<T>(access: NotionAccess, method: string, path: string, body?: unknown): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${access.token}`,
        'Notion-Version': API_VERSION,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.ok) return (await res.json()) as T;
    // 429 means Notion did not process the request, so repeating it cannot create a duplicate.
    if (res.status === 429 && attempt < MAX_ATTEMPTS) {
      const wait = Number(res.headers.get('Retry-After')) * 1000 || RETRY_DELAY_MS * attempt;
      await new Promise((resolve) => setTimeout(resolve, wait));
      continue;
    }
    const error = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new NotionError(res.status, error?.message ?? `HTTP ${res.status}`);
  }
}

const plain = (text: RichText[] | undefined) => (text ?? []).map((t) => t.plain_text).join('');
const richText = (content: string) => (content ? [{ text: { content } }] : []);

function toDeadline(page: NotionPage): Deadline {
  const p = page.properties;
  const date = p[PROPS.due]?.date;
  const statusName = p[PROPS.status]?.select?.name;
  const status = STATUSES.find((s) => STATUS_NAMES[s] === statusName) ?? 'todo';
  return {
    id: page.id,
    title: plain(p[PROPS.title]?.title),
    due: date?.end ?? date?.start ?? null,
    rangeStart: date?.end ? date.start : null,
    createdAt: page.created_time,
    category: p[PROPS.category]?.select?.name ?? null,
    status,
    pinned: p[PROPS.pinned]?.checkbox ?? false,
    notes: plain(p[PROPS.notes]?.rich_text),
    // Items marked as done inside Notion have no Completed date; the last edit is the closest known time.
    completedAt: status === 'done' ? p[PROPS.completed]?.date?.start ?? page.last_edited_time : null,
    url: page.url,
  };
}

/** Notion keeps the start and the due date in one property, and has no start without a due date. */
function dueProperty(due: string | null, rangeStart: string | null) {
  if (!due) return { date: null };
  if (!rangeStart) return { date: { start: due } };
  // Notion wants both ends of a range with a time, or both without.
  const start = isDateOnly(due) ? rangeStart : withOffsetOf(due, new Date(isDateOnly(rangeStart) ? `${rangeStart}T00:00` : rangeStart));
  return { date: Date.parse(start) < Date.parse(due) || (isDateOnly(due) && start === due) ? { start, end: due } : { start: due } };
}

function toProperties(input: Partial<DeadlineInput>, current: Deadline | null) {
  const props: Record<string, unknown> = {};
  if (input.title !== undefined) props[PROPS.title] = { title: richText(input.title) };
  if (input.due !== undefined || input.rangeStart !== undefined) {
    const { due, rangeStart } = { due: null, rangeStart: null, ...current, ...input };
    props[PROPS.due] = dueProperty(due, rangeStart);
  }
  if (input.category !== undefined) props[PROPS.category] = { select: input.category ? { name: input.category } : null };
  if (input.pinned !== undefined) props[PROPS.pinned] = { checkbox: input.pinned };
  if (input.notes !== undefined) props[PROPS.notes] = { rich_text: richText(input.notes) };
  if (input.status !== undefined) props[PROPS.status] = { select: { name: STATUS_NAMES[input.status] } };
  if ((input.status ?? current?.status) === 'done') {
    // Sent with every edit of a finished item: the edit changes the last-edited time that stands in for an empty Completed.
    props[PROPS.completed] = { date: { start: current?.completedAt ?? new Date().toISOString() } };
  } else if (input.status !== undefined) {
    props[PROPS.completed] = { date: null };
  }
  return props;
}

/** Everything that is open, plus items finished in the last HISTORY_DAYS. */
export async function loadDeadlines(access: NotionAccess): Promise<DeadlineList> {
  const since = new Date(Date.now() - HISTORY_DAYS * DAY).toISOString();
  const filter = {
    or: [
      { property: PROPS.status, select: { does_not_equal: STATUS_NAMES.done } },
      { property: PROPS.status, select: { is_empty: true } },
      { property: PROPS.completed, date: { on_or_after: since } },
      {
        and: [
          { property: PROPS.completed, date: { is_empty: true } },
          { timestamp: 'last_edited_time', last_edited_time: { on_or_after: since } },
        ],
      },
    ],
  };
  const loadItems = async () => {
    const items: Deadline[] = [];
    let cursor: string | null = null;
    do {
      const page: QueryResult = await request(access, 'POST', `/databases/${access.databaseId}/query`, {
        filter,
        page_size: PAGE_SIZE,
        ...(cursor && { start_cursor: cursor }),
      });
      items.push(...page.results.map(toDeadline));
      cursor = page.has_more ? page.next_cursor : null;
    } while (cursor);
    return items;
  };
  const [database, items] = await Promise.all([
    request<NotionDatabase>(access, 'GET', `/databases/${access.databaseId}`),
    loadItems(),
  ]);
  const options = database.properties[PROPS.category]?.select?.options ?? [];
  return { items, categories: options.map(({ name, color }) => ({ name, color })) };
}

export async function createDeadline(access: NotionAccess, input: DeadlineInput): Promise<Deadline> {
  return toDeadline(await request<NotionPage>(access, 'POST', '/pages', {
    parent: { database_id: access.databaseId },
    properties: toProperties(input, null),
  }));
}

export async function updateDeadline(access: NotionAccess, current: Deadline, changes: Partial<DeadlineInput>): Promise<Deadline> {
  const path = `/pages/${current.id}`;
  let base = current;
  if ((changes.due === undefined) !== (changes.rangeStart === undefined)) {
    // Both dates share one property, so writing one of them alone would undo a change made to the other in Notion.
    const { due, rangeStart } = toDeadline(await request<NotionPage>(access, 'GET', path));
    base = { ...current, due, rangeStart };
  }
  return toDeadline(await request<NotionPage>(access, 'PATCH', path, { properties: toProperties(changes, base) }));
}

/** Moves the page to the Notion trash, where it can still be restored. */
export async function trashDeadline(access: NotionAccess, id: string): Promise<void> {
  await request(access, 'PATCH', `/pages/${id}`, { archived: true });
}
