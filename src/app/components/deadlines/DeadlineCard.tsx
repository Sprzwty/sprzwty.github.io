import { Check, ExternalLink, MoreHorizontal, Pin } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { isOpen, timeUsed } from '../../lib/deadlines/insights';
import { STATUSES, type Deadline, type DeadlineInput } from '../../lib/deadlines/model';
import { dueMs } from '../../lib/deadlines/time';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { OVERDUE_COLOR } from './theme';
import { useDeadlineText } from './useDeadlineText';

interface DeadlineCardProps {
  item: Deadline;
  color: string;
  now: number;
  onOpen: () => void;
  onChange: (changes: Partial<DeadlineInput>) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

export function DeadlineCard({ item, color, now, onOpen, onChange, onDragStart, onDragEnd }: DeadlineCardProps) {
  const { t } = useI18n();
  const d = t.deadlines;
  const text = useDeadlineText();
  const due = dueMs(item);
  const overdue = isOpen(item) && due !== null && due < now;
  const used = isOpen(item) ? timeUsed(item, now) : null;

  return (
    <article
      draggable
      onDragStart={(e) => {
        // Firefox only starts a drag that carries data.
        e.dataTransfer.setData('text/plain', item.title);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className="relative shrink-0 cursor-grab rounded-lg border bg-card p-3 active:cursor-grabbing"
    >
      <div className="flex items-start gap-2">
        {/* The title button covers the whole card, so a click anywhere opens it. */}
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left text-sm break-words after:absolute after:inset-0" style={{ color: 'var(--foreground)' }}>
          {item.pinned && <Pin className="mr-1 inline size-3.5" style={{ color: 'var(--muted-foreground)' }} />}
          {text.title(item)}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={d.board.moveTo} className="relative z-10 -m-1 rounded-md p-1 hover:bg-accent" style={{ color: 'var(--muted-foreground)' }}>
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="text-xs">{d.board.moveTo}</DropdownMenuLabel>
            {STATUSES.map((status) => (
              <DropdownMenuItem key={status} disabled={status === item.status} onSelect={() => onChange({ status })}>
                <Check className={status === item.status ? '' : 'invisible'} />{d.status[status]}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={item.pinned} onCheckedChange={(pinned) => onChange({ pinned })}>{d.form.pinned}</DropdownMenuCheckboxItem>
            <DropdownMenuItem asChild>
              <a href={item.url} target="_blank" rel="noreferrer"><ExternalLink />{d.form.openInNotion}</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-2 text-sm font-medium tabular-nums" style={{ color: overdue ? OVERDUE_COLOR : 'var(--foreground)' }}>{text.remaining(item, now)}</div>
      <div className="mt-0.5 flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted-foreground)' }}>
        <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
        <span className="truncate">{[text.category(item.category), text.dueAt(item)].filter(Boolean).join(' · ')}</span>
      </div>
      {used !== null && (
        <div className="mt-2 h-1 overflow-hidden rounded-full" style={{ background: 'var(--deadline-bar)' }} title={d.insights.timeUsed(Math.round(used * 100))}>
          <div className="h-full rounded-full" style={{ width: `${used * 100}%`, background: overdue ? OVERDUE_COLOR : color }} />
        </div>
      )}
    </article>
  );
}
