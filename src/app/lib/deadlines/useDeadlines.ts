import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NotionAccess } from './access';
import type { Category, Deadline, DeadlineInput } from './model';
import { NotionError, createDeadline, loadDeadlines, trashDeadline, updateDeadline } from './notion';
import { MINUTE, currentMinute } from './time';

const POLL_MS = MINUTE;
/** Notion queries can lag behind a write. Until then the local version of a changed item wins. */
const SETTLE_MS = 15_000;

const UNAUTHORIZED = 401;

/** A local change on top of the last loaded list; `item: null` means deleted. */
interface LocalChange {
  item: Deadline | null;
  expiresAt: number;
}

function applyChanges(items: Deadline[], changes: ReadonlyMap<string, LocalChange>): Deadline[] {
  const kept = items.filter((d) => !changes.has(d.id));
  return [...kept, ...[...changes.values()].flatMap((c) => c.item ?? [])];
}

export interface DeadlineStore {
  items: Deadline[];
  categories: Category[];
  /** Null until the first successful load. */
  syncedAt: number | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: DeadlineInput) => Promise<void>;
  update: (item: Deadline, changes: Partial<DeadlineInput>) => Promise<void>;
  remove: (item: Deadline) => Promise<void>;
}

/** Loads the board, polls Notion while the tab is visible, and shows edits before Notion confirms them. */
export function useDeadlines(access: NotionAccess, onUnauthorized: () => void): DeadlineStore {
  const [loaded, setLoaded] = useState<Deadline[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [changes, setChanges] = useState<ReadonlyMap<string, LocalChange>>(new Map());
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestLoad = useRef(0);
  const writes = useRef(new Map<string, Promise<unknown>>());

  const setChange = useCallback((id: string, change: LocalChange | null) => {
    setChanges((prev) => {
      const next = new Map(prev);
      if (change) next.set(id, change);
      else next.delete(id);
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    const load = ++latestLoad.current;
    setLoading(true);
    try {
      const list = await loadDeadlines(access);
      if (load !== latestLoad.current) return;
      setLoaded(list.items);
      setCategories(list.categories);
      setChanges((prev) => new Map([...prev].filter(([, c]) => c.expiresAt > Date.now())));
      setSyncedAt(Date.now());
      setError(null);
    } catch (err) {
      if (load !== latestLoad.current) return;
      if (err instanceof NotionError && err.status === UNAUTHORIZED) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (load === latestLoad.current) setLoading(false);
    }
  }, [access, onUnauthorized]);

  useEffect(() => {
    void refresh();
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const timer = setInterval(refreshIfVisible, POLL_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      latestLoad.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [refresh]);

  /** Takes over Notion's answer to a write as the last confirmed version. */
  const confirm = useCallback((id: string, item: Deadline | null) => {
    setLoaded((prev) => [...prev.filter((d) => d.id !== id), ...(item ? [item] : [])]);
  }, []);
  const settle = useCallback((id: string, item: Deadline | null) => {
    setChange(id, { item, expiresAt: Date.now() + SETTLE_MS });
  }, [setChange]);

  /** Shows a change at once and sends it. Writes to one item run in order, and only the newest decides what is shown. */
  const write = useCallback(async (id: string, local: Deadline | null, send: () => Promise<Deadline | null>) => {
    setChange(id, { item: local, expiresAt: Infinity });
    const run = (writes.current.get(id) ?? Promise.resolve()).then(send, send);
    writes.current.set(id, run);
    const isNewest = () => writes.current.get(id) === run;
    try {
      const saved = await run;
      confirm(id, saved);
      if (isNewest()) settle(id, saved);
    } catch (err) {
      if (isNewest()) setChange(id, null);
      void refresh();
      throw err;
    }
  }, [confirm, refresh, setChange, settle]);

  const create = useCallback(async (input: DeadlineInput) => {
    const item = await createDeadline(access, input);
    confirm(item.id, item);
    settle(item.id, item);
    void refresh();
  }, [access, confirm, refresh, settle]);

  const update = useCallback(async (item: Deadline, input: Partial<DeadlineInput>) => {
    const completedAt = (input.status ?? item.status) !== 'done' ? null : item.completedAt ?? new Date().toISOString();
    await write(item.id, { ...item, ...input, completedAt }, () => updateDeadline(access, item, input));
    // A new category gets its colour from Notion.
    if (input.category) void refresh();
  }, [access, refresh, write]);

  const remove = useCallback((item: Deadline) => write(item.id, null, async () => {
    await trashDeadline(access, item.id);
    return null;
  }), [access, write]);

  const items = useMemo(() => applyChanges(loaded, changes), [loaded, changes]);
  return { items, categories, syncedAt, loading, error, refresh, create, update, remove };
}

/** Current time to the minute; re-renders exactly when the minute changes. */
export function useCurrentMinute(): number {
  const [now, setNow] = useState(currentMinute);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(currentMinute());
      clearTimeout(timer);
      timer = setTimeout(tick, MINUTE - (Date.now() % MINUTE));
    };
    tick();
    // Background tabs throttle timers, so catch up as soon as the tab is shown.
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}
