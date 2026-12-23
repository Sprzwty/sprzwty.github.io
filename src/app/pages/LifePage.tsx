import { useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Sparkles, List } from 'lucide-react';
import { ImpactView } from '../components/life/ImpactView';
import { Timeline } from '../components/life/Timeline';
import { DiaryHeatmap } from '../components/life/DiaryHeatmap';
import { Segmented } from '../components/shared/Segmented';
import { lifeEvents } from '../data/life-events';
import { lifeBodies } from '../data/life-bodies';
import { useI18n } from '../context/i18n';
import { useDocumentTitle } from '../lib/useDocumentTitle';

type ViewMode = 'impact' | 'normal';

const VIEW_STORAGE_KEY = 'life-view';

function getInitialView(): ViewMode {
  if (typeof window === 'undefined') return 'impact';
  return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'normal' ? 'normal' : 'impact';
}

export function LifePage() {
  const { t } = useI18n();
  const [view, setViewState] = useState<ViewMode>(getInitialView);
  const entries = useMemo(
    () => lifeEvents.map((event) => ({ ...event, description: lifeBodies[event.id] })),
    [],
  );

  useDocumentTitle(t.life.title, t.life.subtitle);

  const setView = (v: ViewMode) => {
    setViewState(v);
    if (typeof window !== 'undefined') window.localStorage.setItem(VIEW_STORAGE_KEY, v);
  };

  const sorted = useMemo(
    () =>
      [...entries].sort(
        (a, b) =>
          new Date(b.year, b.month - 1, b.day).getTime() -
          new Date(a.year, a.month - 1, a.day).getTime()
      ),
    [entries]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="site-container-editorial py-12 sm:py-16 lg:py-20">
        <div className="flex items-end justify-between gap-4 mb-10 sm:mb-14 flex-wrap">
          <div>
            <h1 className="text-3xl sm:text-4xl tracking-tight text-foreground">{t.life.title}</h1>
            <p className="mt-2 text-muted-foreground leading-[1.75]">
              {t.life.subtitle}
            </p>
          </div>

          <Segmented
            label={t.life.view}
            value={view}
            onChange={setView}
            options={[
              { value: 'impact', label: t.life.views.impact, icon: Sparkles },
              { value: 'normal', label: t.life.views.normal, icon: List },
            ]}
            className="shrink-0"
          />
        </div>

        <DiaryHeatmap events={sorted} />

        {sorted.length === 0 ? (
          <div className="text-center py-24 text-muted-foreground">
            <p>{t.diary.empty}</p>
          </div>
        ) : view === 'impact' ? (
          <ImpactView events={sorted} />
        ) : (
          <Timeline events={sorted} />
        )}
      </div>
    </MotionConfig>
  );
}
