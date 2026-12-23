import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Dumbbell, Eye, HeartPulse, Lock } from 'lucide-react';
import { ActivityCalendar } from '../components/fitness/ActivityCalendar';
import { ExerciseHistory } from '../components/fitness/ExerciseHistory';
import { HeartRateChart } from '../components/fitness/HeartRateChart';
import { MonthCalendar } from '../components/fitness/MonthCalendar';
import { MuscleChart } from '../components/fitness/MuscleChart';
import { PasswordGate } from '../components/fitness/PasswordGate';
import { PeriodSelector } from '../components/fitness/PeriodSelector';
import { Section } from '../components/fitness/Section';
import { StatCards } from '../components/fitness/StatCards';
import { TrendChart } from '../components/fitness/TrendChart';
import { TypeChart } from '../components/fitness/TypeChart';
import { WorkoutList } from '../components/fitness/WorkoutList';
import { HealthView } from '../components/health/HealthView';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group';
import { useI18n } from '../context/i18n';
import type { EncryptedPayload } from '../lib/fitness/crypto';
import { decryptDataset, fetchEncryptedDataset, readWorkoutsFromXlsx } from '../lib/fitness/dataset';
import { mergeWorkouts, type Workout } from '../lib/fitness/motra';
import { HEALTH_PUBLIC_PATH, decryptHealth } from '../lib/health/dataset';
import type { HealthReport } from '../lib/health/model';
import { inPeriod, periodOf, type Period } from '../lib/fitness/period';
import { addDays, dayKey, formatDay, parseDay } from '../lib/fitness/stats';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import '../../styles/fitness.css';

type Load =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; workouts: EncryptedPayload | null; health: EncryptedPayload | null };
type View = 'workouts' | 'health';
interface Unlocked { workouts: Workout[]; reports: HealthReport[] }

const HEATMAP_MAX_DAYS = 7 * 53;
const PANEL_CLASS = 'rounded-xl border bg-card p-4 sm:p-6';

function minDay(a: string, b: string): string {
  return a < b ? a : b;
}

function Overview({ workouts }: { workouts: Workout[] }) {
  const { t } = useI18n();
  const [period, setPeriod] = useState<Period>(() => periodOf(workouts[workouts.length - 1].start, 'all'));
  const ws = useMemo(() => workouts.filter((w) => inPeriod(w, period)), [workouts, period]);

  const today = formatDay(new Date());
  const lastDay = dayKey(workouts[workouts.length - 1]);
  let from: string;
  let to: string;
  if (period.granularity === 'month') {
    from = formatDay(new Date(period.year, period.month - 1, 1));
    to = formatDay(new Date(period.year, period.month, 0));
  } else if (period.granularity === 'year') {
    from = `${period.year}-01-01`;
    to = minDay(`${period.year}-12-31`, lastDay);
  } else {
    from = dayKey(workouts[0]);
    to = lastDay;
  }
  const heatmapEnd = minDay(period.granularity === 'year' ? `${period.year}-12-31` : today, today);
  const heatmapStart = period.granularity === 'year'
    ? from
    : formatDay(new Date(Math.max(parseDay(from).getTime(), addDays(parseDay(heatmapEnd), -HEATMAP_MAX_DAYS).getTime())));

  return (
    <div className="flex flex-col gap-6">
      <PeriodSelector period={period} onChange={setPeriod} workouts={workouts} />
      <StatCards workouts={ws} />
      {period.granularity !== 'month' && (
        <Section title={t.fitness.sections.heatmap}>
          <ActivityCalendar workouts={ws} start={parseDay(heatmapStart)} end={parseDay(heatmapEnd)} />
        </Section>
      )}
      <Section title={t.fitness.sections.trend}>
        <TrendChart workouts={ws} bucket={period.granularity === 'month' ? 'day' : 'week'} from={from} to={to} />
      </Section>
      <div className="grid gap-6 md:grid-cols-2">
        <Section title={t.fitness.sections.types}><TypeChart workouts={ws} /></Section>
        {ws.some((w) => w.hrZonesSec) && <Section title={t.fitness.sections.hr}><HeartRateChart workouts={ws} /></Section>}
      </div>
      {ws.some((w) => w.sets.length > 0) && (
        <Section title={t.fitness.sections.muscles}><MuscleChart workouts={ws} /></Section>
      )}
    </div>
  );
}

export function FitnessPage() {
  const { t } = useI18n();
  useDocumentTitle(t.fitness.title);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(1);
  const [data, setData] = useState<Unlocked | null>(null);
  const [view, setView] = useState<View>('workouts');
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoad({ state: 'loading' });
    Promise.all([fetchEncryptedDataset(), fetchEncryptedDataset(HEALTH_PUBLIC_PATH)])
      .then(([workouts, health]) => setLoad({ state: 'ready', workouts, health }))
      .catch((err) => {
        console.error(err);
        setLoad({ state: 'error' });
      });
  }, [attempt]);

  const unlock = async (password: string) => {
    if (load.state !== 'ready') return;
    const [ws, reports] = await Promise.all([
      load.workouts ? decryptDataset(load.workouts, password).then((d) => d.workouts) : [],
      load.health ? decryptHealth(load.health, password).then((d) => d.reports) : [],
    ]);
    setData({ workouts: mergeWorkouts([], ws), reports });
    if (ws.length === 0 && reports.length > 0) setView('health');
  };

  const handlePreview = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const base = data?.workouts ?? [];
      const merged = mergeWorkouts(base, await readWorkoutsFromXlsx(file));
      setData({ workouts: merged, reports: data?.reports ?? [] });
      setView('workouts');
      setNotice(`${t.fitness.preview.result(merged.length - base.length, merged.length)} ${t.fitness.preview.hint}`);
    } catch (err) {
      console.error(err);
      setNotice(t.fitness.preview.failed);
    }
  };

  const unlocked = data !== null;
  const noData = load.state === 'ready' && load.workouts === null && load.health === null && !unlocked;
  const workouts = data?.workouts ?? [];

  return (
    <div className="site-container py-12 sm:py-16 lg:py-20">
      <div className="flex items-end justify-between gap-4 mb-8 flex-wrap">
        <div>
          <h1 className="text-3xl sm:text-4xl tracking-tight" style={{ color: 'var(--foreground)' }}>{t.fitness.title}</h1>
          <p className="mt-2" style={{ color: 'var(--muted-foreground)', lineHeight: '1.75' }}>{t.fitness.subtitle}</p>
        </div>
        {(unlocked || noData) && (
          <div className="flex gap-2 flex-wrap">
            <input ref={fileInput} type="file" accept=".xlsx" hidden onChange={handlePreview} />
            {view === 'workouts' && (
              <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <Eye className="size-4" />{t.fitness.preview.button}
              </Button>
            )}
            {unlocked && (
              <Button variant="ghost" size="sm" onClick={() => { setData(null); setNotice(null); }}>
                <Lock className="size-4" />{t.fitness.lock}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Always there, so that screen readers notice when a message comes in. */}
      <div role="status">
        {notice && <p className="rounded-lg border bg-muted px-4 py-3 text-sm mb-6 text-foreground">{notice}</p>}
      </div>
      {load.state === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-4">
          <p className="text-destructive">{t.loadError.desc}</p>
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>{t.loadError.retry}</Button>
        </div>
      )}
      {noData && <p className="text-sm" style={{ color: 'var(--muted-foreground)', lineHeight: '1.75' }}>{t.fitness.noData}</p>}
      {load.state === 'ready' && (load.workouts || load.health) && !unlocked && <PasswordGate account="fitness" copy={t.fitness} wrongPassword={t.fitness.wrongPassword} onUnlock={unlock} />}

      {unlocked && (
        <ToggleGroup type="single" variant="outline" aria-label={t.life.view} value={view} onValueChange={(v) => v && setView(v as View)} className="mb-6">
          <ToggleGroupItem value="workouts" className="px-4"><Dumbbell className="size-4" />{t.fitness.views.workouts}</ToggleGroupItem>
          <ToggleGroupItem value="health" className="px-4"><HeartPulse className="size-4" />{t.fitness.views.health}</ToggleGroupItem>
        </ToggleGroup>
      )}

      {unlocked && view === 'workouts' && workouts.length === 0 && (
        <p className="text-sm" style={{ color: 'var(--muted-foreground)', lineHeight: '1.75' }}>{t.fitness.noData}</p>
      )}
      {unlocked && view === 'health' && (data.reports.length > 0
        ? <HealthView reports={data.reports} />
        : <p className="text-sm" style={{ color: 'var(--muted-foreground)', lineHeight: '1.75' }}>{t.fitness.health.noData}</p>)}

      {unlocked && view === 'workouts' && workouts.length > 0 && (
        <Tabs defaultValue="overview" className="gap-6">
          <TabsList>
            <TabsTrigger value="overview">{t.fitness.tabs.overview}</TabsTrigger>
            <TabsTrigger value="calendar">{t.fitness.tabs.calendar}</TabsTrigger>
            <TabsTrigger value="exercises">{t.fitness.tabs.exercises}</TabsTrigger>
            <TabsTrigger value="log">{t.fitness.tabs.log}</TabsTrigger>
          </TabsList>
          <TabsContent value="overview"><Overview workouts={workouts} /></TabsContent>
          <TabsContent value="calendar"><div className={PANEL_CLASS}><MonthCalendar workouts={workouts} /></div></TabsContent>
          <TabsContent value="exercises"><div className={PANEL_CLASS}><ExerciseHistory workouts={workouts} /></div></TabsContent>
          <TabsContent value="log"><div className={PANEL_CLASS}><WorkoutList workouts={workouts} /></div></TabsContent>
        </Tabs>
      )}
    </div>
  );
}
