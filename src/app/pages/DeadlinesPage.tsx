import { useCallback, useEffect, useState } from 'react';
import { ChartNoAxesColumn, ChartNoAxesGantt, Lock, Plus, RefreshCw, SquareKanban } from 'lucide-react';
import { toast } from 'sonner';
import { BoardView, type Grouping } from '../components/deadlines/BoardView';
import { DeadlineDialog } from '../components/deadlines/DeadlineDialog';
import { InsightsView } from '../components/deadlines/InsightsView';
import { StatTiles } from '../components/deadlines/StatTiles';
import { TimelineView, type Scale } from '../components/deadlines/TimelineView';
import { categoryColor } from '../components/deadlines/theme';
import { useDeadlineText } from '../components/deadlines/useDeadlineText';
import { Chips } from '../components/fitness/Chips';
import { PasswordGate } from '../components/fitness/PasswordGate';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { useI18n } from '../context/i18n';
import { ACCESS_PUBLIC_PATH, decryptAccess, loadSession, saveSession, type NotionAccess } from '../lib/deadlines/access';
import type { Deadline, DeadlineInput, Period } from '../lib/deadlines/model';
import { useCurrentMinute, useDeadlines } from '../lib/deadlines/useDeadlines';
import type { EncryptedPayload } from '../lib/fitness/crypto';
import { fetchEncryptedDataset } from '../lib/fitness/dataset';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import '../../styles/deadlines.css';

const ALL = '*';
const UNCATEGORIZED = '';

/** Only the fields that differ, so an edit here does not overwrite other fields changed in Notion meanwhile. */
function changedFields(item: Deadline, input: DeadlineInput): Partial<DeadlineInput> {
  return Object.fromEntries(Object.entries(input).filter(([key, value]) => item[key as keyof DeadlineInput] !== value));
}

function Board({ access, onLock, onUnauthorized }: { access: NotionAccess; onLock: () => void; onUnauthorized: () => void }) {
  const { t } = useI18n();
  const d = t.deadlines;
  const text = useDeadlineText();
  const now = useCurrentMinute();
  const { items, categories, syncedAt, loading, error, refresh, create, update, remove } = useDeadlines(access, onUnauthorized);
  const [filter, setFilter] = useState(ALL);
  // Kept here because a view is unmounted while another tab is open.
  const [scale, setScale] = useState<Scale>('month');
  const [grouping, setGrouping] = useState<Grouping>('status');
  /** The open dialog: an existing item, or null for a new one, which can start with a period. */
  const [editing, setEditing] = useState<{ item: Deadline | null; period?: Period } | null>(null);

  const attempt = async (action: Promise<void>): Promise<boolean> => {
    try {
      await action;
      return true;
    } catch (err) {
      toast.error(d.saveFailed, { description: err instanceof Error ? err.message : String(err) });
      return false;
    }
  };
  const change = (item: Deadline, changes: Partial<DeadlineInput>) => attempt(update(item, changes));
  const save = (item: Deadline | null, input: DeadlineInput) => {
    if (!item) return attempt(create(input));
    const changes = changedFields(item, input);
    return Object.keys(changes).length > 0 ? change(item, changes) : Promise.resolve(true);
  };

  const options = [
    { value: ALL, label: d.allCategories },
    ...categories.map((c) => ({ value: c.name, label: c.name, color: categoryColor(c.name, categories) })),
    ...(items.some((it) => it.category === null) ? [{ value: UNCATEGORIZED, label: d.uncategorized, color: categoryColor(null, categories) }] : []),
  ];
  // The chosen category can disappear when it is renamed in Notion.
  const active = options.some((o) => o.value === filter) ? filter : ALL;
  const shown = active === ALL ? items : items.filter((it) => (it.category ?? UNCATEGORIZED) === active);
  const open = (item: Deadline) => setEditing({ item });
  const view = { items: shown, categories, now, onOpen: open };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setEditing({ item: null })}><Plus className="size-4" />{d.add}</Button>
        <Button variant="outline" size="sm" disabled={loading} onClick={() => void refresh()}>
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />{d.refresh}
        </Button>
        <Button variant="ghost" size="sm" onClick={onLock}><Lock className="size-4" />{d.lock}</Button>
        {syncedAt && <span className="text-xs tabular-nums" style={{ color: 'var(--muted-foreground)' }}>{d.synced(text.format(syncedAt, { hour: '2-digit', minute: '2-digit' }))}</span>}
      </div>

      {error && <p role="alert" className="mb-6 rounded-lg border px-4 py-3 text-sm" style={{ color: 'var(--deadline-overdue)' }}>{d.loadFailed} {error}</p>}
      {!syncedAt && !error && <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>{d.loading}</p>}

      {syncedAt && (
        <div className="flex flex-col gap-6">
          <Chips options={options} selected={active} onToggle={setFilter} />
          <StatTiles items={shown} now={now} />
          <Tabs defaultValue="timeline" className="gap-4">
            <TabsList>
              <TabsTrigger value="timeline" className="px-3"><ChartNoAxesGantt />{d.views.timeline}</TabsTrigger>
              <TabsTrigger value="board" className="px-3"><SquareKanban />{d.views.board}</TabsTrigger>
              <TabsTrigger value="insights" className="px-3"><ChartNoAxesColumn />{d.views.insights}</TabsTrigger>
            </TabsList>
            <TabsContent value="timeline"><TimelineView {...view} scale={scale} onScaleChange={setScale} onCreate={(period) => setEditing({ item: null, period })} /></TabsContent>
            <TabsContent value="board"><BoardView {...view} grouping={grouping} onGroupingChange={setGrouping} onChange={change} /></TabsContent>
            <TabsContent value="insights"><InsightsView {...view} /></TabsContent>
          </Tabs>
        </div>
      )}

      {editing && (
        <DeadlineDialog
          // What was typed for one item must never end up in another.
          key={editing.item?.id ?? 'new'}
          item={editing.item}
          period={editing.period}
          // Otherwise a new item would not show up while its category is filtered out.
          defaultCategory={active === ALL || active === UNCATEGORIZED ? null : active}
          categories={categories}
          // A slow save must not close a dialog that was opened after it.
          onClose={() => setEditing((current) => (current === editing ? null : current))}
          onSave={(input) => save(editing.item, input)}
          onDelete={() => {
            if (editing.item) void attempt(remove(editing.item));
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

export function DeadlinesPage() {
  const { t } = useI18n();
  const d = t.deadlines;
  useDocumentTitle(d.title);
  const [access, setAccess] = useState<NotionAccess | null>(loadSession);
  /** Undefined while loading, null when the site was built without deadline access. */
  const [payload, setPayload] = useState<EncryptedPayload | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchEncryptedDataset(ACCESS_PUBLIC_PATH).then(setPayload, (err) => setLoadError(String(err)));
  }, []);

  const changeAccess = useCallback((next: NotionAccess | null, message: string | null = null) => {
    saveSession(next);
    setAccess(next);
    setNotice(message);
  }, []);
  const unlock = async (passcode: string) => {
    // The file changes when the token or passcode is replaced while this tab stays open.
    const latest = await fetchEncryptedDataset(ACCESS_PUBLIC_PATH).catch(() => null);
    changeAccess(await decryptAccess((latest ?? payload)!, passcode));
  };
  const expire = useCallback(() => changeAccess(null, d.sessionExpired), [changeAccess, d.sessionExpired]);

  return (
    <div className="site-container py-12 sm:py-16">
      <h1 className="text-3xl sm:text-4xl tracking-tight" style={{ color: 'var(--foreground)' }}>{d.title}</h1>
      <p className="mt-2 mb-6" style={{ color: 'var(--muted-foreground)', lineHeight: '1.75' }}>{d.subtitle}</p>

      {access ? (
        <Board access={access} onLock={() => changeAccess(null)} onUnauthorized={expire} />
      ) : (
        <>
          {notice && <p role="alert" className="mb-6 rounded-lg border px-4 py-3 text-sm" style={{ color: 'var(--foreground)' }}>{notice}</p>}
          {loadError && <p role="alert" className="text-sm" style={{ color: 'var(--deadline-overdue)' }}>{loadError}</p>}
          {payload === null && <p className="text-sm" style={{ color: 'var(--muted-foreground)', lineHeight: '1.75' }}>{d.notConfigured}</p>}
          {payload && <PasswordGate account="deadlines" copy={d.gate} wrongPassword={d.wrongPasscode} onUnlock={unlock} />}
        </>
      )}
    </div>
  );
}
