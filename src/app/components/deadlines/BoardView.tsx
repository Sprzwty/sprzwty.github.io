import { useState, type DragEvent } from 'react';
import { useI18n } from '../../context/i18n';
import { URGENCIES, byPriority, isOpen, urgencyOf } from '../../lib/deadlines/insights';
import { STATUSES, type Category, type Deadline, type DeadlineInput } from '../../lib/deadlines/model';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { DeadlineCard } from './DeadlineCard';
import { categoryColor } from './theme';
import { useDeadlineText } from './useDeadlineText';

const GROUPINGS = ['status', 'urgency', 'category'] as const;
export type Grouping = (typeof GROUPINGS)[number];

interface Column {
  key: string;
  label: string;
  color?: string;
  items: Deadline[];
  /** What dropping a card here changes; columns without it do not accept cards. */
  change?: Partial<DeadlineInput>;
}

const byCompletion = (a: Deadline, b: Deadline) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!);

interface BoardViewProps {
  items: Deadline[];
  categories: Category[];
  now: number;
  grouping: Grouping;
  onGroupingChange: (grouping: Grouping) => void;
  onOpen: (item: Deadline) => void;
  onChange: (item: Deadline, changes: Partial<DeadlineInput>) => void;
}

export function BoardView({ items, categories, now, grouping, onGroupingChange, onOpen, onChange }: BoardViewProps) {
  const { t } = useI18n();
  const d = t.deadlines;
  const text = useDeadlineText();
  const [dragged, setDragged] = useState<Deadline | null>(null);
  const [target, setTarget] = useState<string | null>(null);

  const open = items.filter(isOpen).sort(byPriority);
  const columnsBy: Record<Grouping, () => Column[]> = {
    status: () => STATUSES.map((status) => ({
      key: status,
      label: d.status[status],
      items: status === 'done' ? items.filter((it) => !isOpen(it)).sort(byCompletion) : open.filter((it) => it.status === status),
      change: { status },
    })),
    urgency: () => URGENCIES.map((urgency) => ({
      key: urgency,
      label: d.urgency[urgency],
      items: open.filter((it) => urgencyOf(it, now) === urgency),
    })),
    category: () => [...categories.map((c) => c.name), null].map((category) => ({
      key: category ?? '',
      label: text.category(category),
      color: categoryColor(category, categories),
      items: open.filter((it) => it.category === category),
      change: { category },
    })),
  };

  const dropHandlers = (column: Column) => column.change && {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setTarget(column.key); },
    onDragLeave: (e: DragEvent<HTMLElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(null); },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setTarget(null);
      // The card moves at once, so its dragend event may never arrive.
      setDragged(null);
      if (dragged && !column.items.some((it) => it.id === dragged.id)) onChange(dragged, column.change!);
    },
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup type="single" variant="outline" size="sm" aria-label={d.board.groupBy} value={grouping} onValueChange={(v) => v && onGroupingChange(v as Grouping)}>
          {GROUPINGS.map((g) => <ToggleGroupItem key={g} value={g} className="flex-none px-3">{d.board[g]}</ToggleGroupItem>)}
        </ToggleGroup>
        {grouping !== 'urgency' && <span className="hidden text-xs sm:inline" style={{ color: 'var(--muted-foreground)' }}>{d.board.dragHint}</span>}
      </div>

      <div className="grid auto-cols-[minmax(15rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
        {columnsBy[grouping]().map((column) => (
          <section
            key={column.key}
            aria-label={column.label}
            {...dropHandlers(column)}
            className="flex min-h-40 flex-col gap-2 rounded-xl p-2 transition-shadow"
            style={{ background: 'var(--deadline-bar)', boxShadow: target === column.key ? 'inset 0 0 0 2px var(--brand)' : undefined }}
          >
            <h3 className="flex items-center gap-2 px-1 pt-1 text-sm">
              {column.color && <span className="size-2 rounded-full" style={{ background: column.color }} />}
              <span className="truncate">{column.label}</span>
              <span className="ml-auto text-xs tabular-nums" style={{ color: 'var(--muted-foreground)' }}>{column.items.length}</span>
            </h3>
            <div className="flex max-h-[65vh] flex-col gap-2 overflow-y-auto">
              {column.items.map((item) => (
                <DeadlineCard
                  key={item.id}
                  item={item}
                  color={categoryColor(item.category, categories)}
                  now={now}
                  onOpen={() => onOpen(item)}
                  onChange={(changes) => onChange(item, changes)}
                  onDragStart={() => setDragged(item)}
                  onDragEnd={() => { setDragged(null); setTarget(null); }}
                />
              ))}
              {column.items.length === 0 && <p className="px-1 py-4 text-center text-xs" style={{ color: 'var(--muted-foreground)' }}>{d.board.empty}</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
