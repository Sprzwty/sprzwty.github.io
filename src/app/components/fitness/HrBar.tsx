import { Heart } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { HR_ZONE_COLORS, formatDuration } from './theme';

function formatZoneTime(sec: number): string {
  if (sec <= 0) return '—';
  if (sec < 60) return `${sec}s`;
  return formatDuration(sec);
}

/** Proportional 5-segment strip of time spent in each heart-rate zone (compact calendar cells). */
export function HrBar({ zonesSec, className = 'h-1.5' }: { zonesSec: number[]; className?: string }) {
  const { t } = useI18n();
  const total = zonesSec.reduce((a, b) => a + b, 0);
  if (total === 0) return null;

  return (
    <div className={`flex w-full overflow-hidden rounded-full ${className}`}>
      {zonesSec.map((s, i) =>
        s > 0 ? (
          <div
            key={i}
            style={{ width: `${(s / total) * 100}%`, background: HR_ZONE_COLORS[i] }}
            title={`${t.fitness.zone(i + 1)} · ${formatZoneTime(s)}`}
          />
        ) : null,
      )}
    </div>
  );
}

/** Apple Fitness-style 5-zone heart-rate breakdown card with per-zone bars, durations, and percentages. */
export function HrZoneBreakdown({ zonesSec }: { zonesSec: number[] }) {
  const { t } = useI18n();
  const total = zonesSec.reduce((a, b) => a + b, 0);
  if (total === 0) return null;

  return (
    <div
      className="rounded-xl border p-3.5 sm:p-4 max-w-lg flex flex-col gap-2.5"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'color-mix(in srgb, var(--muted) 35%, transparent)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--foreground)' }}>
          <Heart className="size-3.5" style={{ color: HR_ZONE_COLORS[4] }} />
          <span>{t.fitness.fields.hr}</span>
        </span>
        <span className="text-xs tabular-nums" style={{ color: 'var(--muted-foreground)' }}>
          {formatDuration(total)}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {zonesSec.map((sec, i) => {
          const pct = (sec / total) * 100;
          const hasTime = sec > 0;
          const color = HR_ZONE_COLORS[i];

          return (
            <div
              key={i}
              className="grid grid-cols-[3.5rem_1fr_5.25rem] items-center gap-3 text-xs"
              style={{ opacity: hasTime ? 1 : 0.42 }}
            >
              <span className="inline-flex items-center gap-1.5 font-medium truncate" style={{ color: 'var(--foreground)' }}>
                <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span>{t.fitness.zone(i + 1)}</span>
              </span>

              <div
                className="h-2.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'color-mix(in srgb, var(--foreground) 8%, transparent)' }}
              >
                {hasTime && (
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${pct}%`,
                      minWidth: '6px',
                      backgroundColor: color,
                    }}
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 tabular-nums">
                <span style={{ color: 'var(--foreground)' }}>{formatZoneTime(sec)}</span>
                <span className="w-8 text-right" style={{ color: 'var(--muted-foreground)' }}>
                  {hasTime ? `${Math.round(pct)}%` : ''}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
