import { useI18n } from '../../context/i18n';
import { atRisk, categoryRows, timeUsed, workload, type Punctuality } from '../../lib/deadlines/insights';
import type { Category, Deadline } from '../../lib/deadlines/model';
import { startOfDay } from '../../lib/deadlines/time';
import { Section } from '../fitness/Section';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { OVERDUE_COLOR, categoryColor } from './theme';
import { useDeadlineText } from './useDeadlineText';

const WORKLOAD_DAYS = 14;
const CELL = 'py-2 pr-4 last:pr-0';

interface InsightsViewProps {
  items: Deadline[];
  categories: Category[];
  now: number;
  onOpen: (item: Deadline) => void;
}

function Hint({ children }: { children: string }) {
  return <p className="mb-4 text-xs" style={{ color: 'var(--muted-foreground)' }}>{children}</p>;
}

function AtRisk({ items, categories, now, onOpen }: InsightsViewProps) {
  const { insights } = useI18n().t.deadlines;
  const text = useDeadlineText();
  const risky = atRisk(items, now);
  if (risky.length === 0) return <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>{insights.atRiskEmpty}</p>;
  return (
    <ul className="flex flex-col gap-4">
      {risky.map((item) => {
        const used = timeUsed(item, now)! * 100;
        return (
          <li key={item.id}>
            <button type="button" onClick={() => onOpen(item)} className="block w-full text-left">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate" style={{ color: 'var(--foreground)' }}>{text.title(item)}</span>
                <span className="shrink-0 tabular-nums" style={{ color: 'var(--foreground)' }}>{text.remaining(item, now)}</span>
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--deadline-bar)' }}>
                <span className="block h-full rounded-full" style={{ width: `${used}%`, background: categoryColor(item.category, categories) }} />
              </span>
              <span className="mt-1 block text-xs font-normal" style={{ color: 'var(--muted-foreground)' }}>
                {text.category(item.category)} · {insights.timeUsed(Math.floor(used))}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Workload({ items, categories, now, onOpen }: InsightsViewProps) {
  const { insights } = useI18n().t.deadlines;
  const text = useDeadlineText();
  const days = workload(items, now, WORKLOAD_DAYS);
  const busiest = days.reduce((best, day) => (day.items.length > best.items.length ? day : best));
  const today = startOfDay(now);

  return (
    <>
      <div className="flex items-end gap-1 sm:gap-2">
        {days.map(({ day, items: due }) => (
          <div key={day} className="flex min-w-0 flex-1 flex-col gap-1" aria-label={`${text.format(day, { month: 'long', day: 'numeric' })}: ${insights.count(due.length)}`} role="group">
            {due.length > 0 && <span className="text-center text-xs tabular-nums" style={{ color: 'var(--foreground)' }}>{due.length}</span>}
            {due.map((item) => (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`${text.title(item)}, ${text.category(item.category)}, ${text.remaining(item, now)}`}
                    onClick={() => onOpen(item)}
                    className="h-6 w-full rounded"
                    style={{ background: categoryColor(item.category, categories) }}
                  />
                </TooltipTrigger>
                <TooltipContent>{text.title(item)} · {text.category(item.category)} · {text.remaining(item, now)}</TooltipContent>
              </Tooltip>
            ))}
            <span
              className="border-t pt-1 text-center text-xs tabular-nums"
              style={{ color: day === today ? 'var(--brand)' : 'var(--muted-foreground)', fontWeight: day === today ? 'var(--font-weight-medium)' : undefined }}
            >
              <span className="block truncate">{text.format(day, { weekday: 'narrow' })}</span>
              {new Date(day).getDate()}
            </span>
          </div>
        ))}
      </div>
      {busiest.items.length > 1 && (
        <p className="mt-4 text-sm" style={{ color: 'var(--foreground)' }}>
          {insights.busiest(text.format(busiest.day, { month: 'long', day: 'numeric', weekday: 'long' }), busiest.items.length)}
        </p>
      )}
    </>
  );
}

function Categories({ items, categories, now }: InsightsViewProps) {
  const { insights } = useI18n().t.deadlines;
  const text = useDeadlineText();
  const margin = ({ averageMargin }: Punctuality) =>
    (averageMargin >= 0 ? insights.early : insights.late)(text.duration(averageMargin));

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm tabular-nums" style={{ color: 'var(--foreground)' }}>
        <thead>
          <tr className="border-b text-xs" style={{ color: 'var(--muted-foreground)' }}>
            {[insights.category, insights.open, insights.overdue, insights.next, insights.onTime].map((label) => (
              <th key={label} className={`${CELL} font-normal whitespace-nowrap`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categoryRows(items, now).map((row) => (
            <tr key={row.category ?? ''} className="border-b last:border-0">
              <td className={CELL}>
                <span className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(row.category, categories) }} />
                  {text.category(row.category)}
                </span>
              </td>
              <td className={CELL}>{row.open}</td>
              <td className={CELL} style={row.overdue > 0 ? { color: OVERDUE_COLOR } : undefined}>{row.overdue}</td>
              <td className={`${CELL} whitespace-nowrap`}>{row.next ? text.remaining(row.next, now) : '–'}</td>
              <td className={CELL}>
                {row.punctuality ? (
                  <>
                    {row.punctuality.onTime}/{row.punctuality.finished}
                    <span className="ml-2 text-xs" style={{ color: 'var(--muted-foreground)' }}>{margin(row.punctuality)}</span>
                  </>
                ) : '–'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function InsightsView(props: InsightsViewProps) {
  const { insights } = useI18n().t.deadlines;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Section title={insights.workload}>
        <Hint>{insights.workloadHint(WORKLOAD_DAYS)}</Hint>
        <Workload {...props} />
      </Section>
      <Section title={insights.atRisk}>
        <Hint>{insights.atRiskHint}</Hint>
        <AtRisk {...props} />
      </Section>
      <div className="lg:col-span-2">
        <Section title={insights.categories}><Categories {...props} /></Section>
      </div>
    </div>
  );
}
