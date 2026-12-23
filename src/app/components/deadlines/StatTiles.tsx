import type { ReactNode } from 'react';
import { useI18n } from '../../context/i18n';
import { punctuality, summarize } from '../../lib/deadlines/insights';
import type { Deadline } from '../../lib/deadlines/model';
import { HISTORY_DAYS } from '../../lib/deadlines/notion';
import { OVERDUE_COLOR } from './theme';
import { useDeadlineText } from './useDeadlineText';

function Tile({ label, value, hint, color, className = '' }: { label: string; value: ReactNode; hint?: string; color?: string; className?: string }) {
  return (
    <div className={`rounded-xl border bg-card px-4 py-3 min-w-0 ${className}`}>
      <div className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{label}</div>
      <div className="mt-1 text-2xl font-medium tabular-nums truncate" style={{ color: color ?? 'var(--foreground)' }}>{value}</div>
      {hint && <div className="mt-0.5 text-xs truncate" style={{ color: 'var(--muted-foreground)' }}>{hint}</div>}
    </div>
  );
}

export function StatTiles({ items, now }: { items: Deadline[]; now: number }) {
  const { stats } = useI18n().t.deadlines;
  const text = useDeadlineText();
  const s = summarize(items, now);
  const p = punctuality(items);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
      <Tile
        className="col-span-2"
        label={stats.next}
        value={s.next ? text.remaining(s.next, now) : '–'}
        hint={s.next ? `${text.title(s.next)} · ${text.dueAt(s.next)}` : stats.nothingNext}
      />
      <Tile label={stats.overdue} value={s.overdue} color={s.overdue > 0 ? OVERDUE_COLOR : undefined} />
      <Tile label={stats.day} value={s.day} />
      <Tile label={stats.week} value={s.week} />
      <Tile
        label={stats.onTime}
        value={p ? `${Math.round((p.onTime / p.finished) * 100)}%` : '–'}
        hint={p ? `${p.onTime}/${p.finished} · ${stats.onTimeHint(HISTORY_DAYS)}` : stats.onTimeHint(HISTORY_DAYS)}
      />
    </div>
  );
}
