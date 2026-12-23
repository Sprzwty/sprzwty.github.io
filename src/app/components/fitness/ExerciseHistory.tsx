import { useMemo, useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts';
import { useI18n } from '../../context/i18n';
import type { Workout, WorkoutSet } from '../../lib/fitness/motra';
import { exerciseName, muscleName } from '../../lib/fitness/names';
import { exerciseHistory, exerciseNames, muscleSetCounts } from '../../lib/fitness/stats';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '../ui/chart';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Pager } from './Pager';
import { ACTIVITY_COLORS, HR_ZONE_COLORS, dateFormatter, formatVolume } from './theme';

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;
const PAGE_SIZE_STORAGE_KEY = 'fitness-exercise-page-size';
const ALL = 'all';

function getInitialPageSize(): number {
  if (typeof window === 'undefined') return 10;
  const stored = Number(window.localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(stored) ? stored : 10;
}

interface WeightGroup {
  weightKg: number;
  reps: number[];
}

/**
 * Collapses consecutive sets at the same weight into a single visual pill.
 * Keeps order intact so warmup → working → drop-set structure stays visible.
 */
function groupConsecutiveByWeight(sets: WorkoutSet[]): WeightGroup[] {
  const groups: WeightGroup[] = [];
  for (const s of sets) {
    const prev = groups[groups.length - 1];
    if (prev && prev.weightKg === s.weightKg) {
      prev.reps.push(s.reps);
    } else {
      groups.push({ weightKg: s.weightKg, reps: [s.reps] });
    }
  }
  return groups;
}

function formatGroupReps(reps: number[], locale: 'en' | 'zh' | 'ja'): string {
  if (reps.length === 1) return `× ${reps[0]}`;
  const allSame = reps.every((r) => r === reps[0]);
  if (allSame) {
    const unit = locale === 'zh' ? `${reps.length}组` : locale === 'ja' ? `${reps.length}セット` : `${reps.length} sets`;
    return `× ${reps[0]} (${unit})`;
  }
  return `× ${reps.join(' / ')}`;
}

export function ExerciseHistory({ workouts }: { workouts: Workout[] }) {
  const { t, locale } = useI18n();
  const e = t.fitness.exercise;
  const [muscle, setMuscle] = useState<string>(ALL);
  const [picked, setPicked] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState<number>(getInitialPageSize);

  const setPageSize = (next: number) => {
    setPageSizeState(next);
    setPage(1);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(next));
    }
  };

  const muscles = useMemo(() => muscleSetCounts(workouts).map((x) => x.muscle), [workouts]);
  const names = useMemo(() => {
    const all = exerciseNames(workouts);
    if (muscle === ALL) return all;
    const withMuscle = new Set(workouts.flatMap((w) => w.sets).filter((s) => s.muscles.includes(muscle)).map((s) => s.exercise));
    return all.filter((n) => withMuscle.has(n));
  }, [workouts, muscle]);
  const exercise = picked && names.includes(picked) ? picked : names[0];
  const sessions = useMemo(() => (exercise ? exerciseHistory(workouts, exercise) : []), [workouts, exercise]);
  const chartData = useMemo(() => [...sessions].reverse().map((s) => ({ ...s, est1rm: Math.round(s.est1rm) })), [sessions]);

  if (!exercise) return null;

  const pr = sessions.reduce((best, s) => (s.maxWeight > best.maxWeight ? s : best), sessions[0]);
  const fmtDate = (d: string) => dateFormatter(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(`${d}T00:00`));
  const summary = [
    [e.sessions, String(sessions.length)],
    [e.totalSets, String(sessions.reduce((n, s) => n + s.sets.length, 0))],
    [e.totalVolume, formatVolume(sessions.reduce((n, s) => n + s.volume, 0))],
    [e.maxWeight, `${pr.maxWeight} kg · ${fmtDate(pr.date)}`],
    [e.best1rm, `${Math.round(Math.max(...sessions.map((s) => s.est1rm)))} kg`],
    [e.lastDone, fmtDate(sessions[0].date)],
  ];
  const config: ChartConfig = {
    maxWeight: { label: t.fitness.chart.maxWeight, color: ACTIVITY_COLORS.strength },
    est1rm: { label: t.fitness.chart.est1rm, color: HR_ZONE_COLORS[3] },
    volume: { label: t.fitness.chart.volume, color: ACTIVITY_COLORS.stairs },
  };
  const pageCount = Math.max(1, Math.ceil(sessions.length / pageSize));
  const current = Math.min(page, pageCount);
  const visibleSessions = sessions.slice((current - 1) * pageSize, current * pageSize);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row gap-2">
        <Select value={muscle} onValueChange={(m) => { setMuscle(m); setPage(1); }}>
          <SelectTrigger aria-label={t.fitness.columns.muscles} className="sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{e.allMuscles}</SelectItem>
            {muscles.map((m) => <SelectItem key={m} value={m}>{muscleName(m, locale)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={exercise} onValueChange={(x) => { setPicked(x); setPage(1); }}>
          <SelectTrigger aria-label={t.fitness.columns.exercise} className="sm:w-80"><SelectValue /></SelectTrigger>
          <SelectContent>
            {names.map((n) => <SelectItem key={n} value={n}>{exerciseName(n, locale)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {summary.map(([label, value]) => (
          <div key={label} className="rounded-lg border px-3 py-2">
            <dt className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{label}</dt>
            <dd className="text-sm font-medium tabular-nums mt-0.5" style={{ color: 'var(--foreground)' }}>{value}</dd>
          </div>
        ))}
      </dl>

      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <ComposedChart data={chartData} margin={{ left: -8, right: -8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={(v: string) => v.slice(5)} minTickGap={16} />
          <YAxis yAxisId="vol" orientation="right" tickLine={false} axisLine={false} width={48} />
          <YAxis yAxisId="kg" tickLine={false} axisLine={false} width={40} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar yAxisId="vol" dataKey="volume" fill="var(--color-volume)" fillOpacity={0.45} radius={[4, 4, 0, 0]} />
          <Line yAxisId="kg" dataKey="maxWeight" type="monotone" stroke="var(--color-maxWeight)" strokeWidth={2} dot={{ r: 3 }} />
          <Line yAxisId="kg" dataKey="est1rm" type="monotone" stroke="var(--color-est1rm)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
        </ComposedChart>
      </ChartContainer>

      <div className="flex flex-col gap-2.5">
        {visibleSessions.map((s) => {
          const top = s.sets.reduce((a, b) => (b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a));
          const groups = groupConsecutiveByWeight(s.sets);

          return (
            <div
              key={s.workoutId}
              className="rounded-xl border px-3.5 py-3 flex flex-col gap-2.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            >
              {/* Top row: Date + summary metrics */}
              <div className="flex items-center justify-between gap-x-4 gap-y-1 flex-wrap">
                <span className="text-sm font-medium tabular-nums" style={{ color: 'var(--foreground)' }}>
                  {fmtDate(s.date)}
                </span>
                <div className="flex items-center gap-x-4 gap-y-1 flex-wrap text-xs tabular-nums">
                  <span>
                    <span style={{ color: 'var(--muted-foreground)' }}>{e.topSet} </span>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>
                      {top.weightKg} kg × {top.reps}
                    </span>
                  </span>
                  <span>
                    <span style={{ color: 'var(--muted-foreground)' }}>{t.fitness.chart.volume} </span>
                    <span style={{ color: 'var(--foreground)' }}>{Math.round(s.volume).toLocaleString()}</span>
                  </span>
                  <span>
                    <span style={{ color: 'var(--muted-foreground)' }}>{t.fitness.chart.est1rm} </span>
                    <span style={{ color: 'var(--foreground)' }}>{Math.round(s.est1rm)}</span>
                  </span>
                </div>
              </div>

              {/* Bottom row: Weight-grouped pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {groups.map((g, idx) => {
                  const isTopWeight = g.weightKg === top.weightKg;
                  return (
                    <span
                      key={`${g.weightKg}-${idx}`}
                      className="inline-flex items-baseline gap-1.5 rounded-md border px-2 py-0.5 text-xs tabular-nums"
                      style={{
                        borderColor: isTopWeight ? 'color-mix(in srgb, var(--brand) 35%, var(--border))' : 'var(--border)',
                        backgroundColor: isTopWeight ? 'var(--brand-soft)' : 'color-mix(in srgb, var(--muted) 50%, transparent)',
                      }}
                    >
                      <span
                        className="font-medium"
                        style={{ color: isTopWeight ? 'var(--brand)' : 'var(--foreground)' }}
                      >
                        {g.weightKg} kg
                      </span>
                      <span style={{ color: isTopWeight ? 'var(--foreground)' : 'var(--muted-foreground)' }}>
                        {formatGroupReps(g.reps, locale)}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <Pager
        page={current}
        pageCount={pageCount}
        onChange={setPage}
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onPageSizeChange={setPageSize}
        totalItems={sessions.length}
      />
    </div>
  );
}
