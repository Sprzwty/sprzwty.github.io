import { Monitor, RotateCcw, Sparkles } from 'lucide-react';
import { Segmented } from '../shared/Segmented';
import { hueToAccentColor, useAccentColor } from '../../context/accent';
import { useI18n } from '../../context/i18n';

const RAIL_STEPS = 24;

/** The colours that the slider really sets, which are adjusted to be readable. */
function railGradient(isDark: boolean): string {
  const stops = Array.from({ length: RAIL_STEPS + 1 }, (_, i) => hueToAccentColor((i * 360) / RAIL_STEPS, isDark));
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

export function AccentColorPicker() {
  const { mode, setMode, hue, setHue, isUsingSystem, isDark } = useAccentColor();
  const { t } = useI18n();
  const HintIcon = isUsingSystem ? Monitor : Sparkles;

  return (
    <div>
      <div className="flex min-h-6 items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-brand" style={{ boxShadow: '0 0 8px var(--brand)' }} />
          <span className="text-sm font-medium text-foreground">{t.accent.label}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {mode === 'custom' && (
            <span className="rounded bg-brand-soft px-1.5 py-0.5 text-xs font-mono text-brand">{hue}°</span>
          )}
          {mode !== 'auto' && (
            <button
              type="button"
              onClick={() => setMode('auto')}
              title={t.accent.auto}
              aria-label={t.accent.auto}
              className="p-1 rounded-full text-muted-foreground transition-colors hover:bg-accent cursor-pointer"
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      <Segmented
        size="sm"
        label={t.accent.label}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'auto', label: t.accent.auto },
          { value: 'default', label: t.accent.preset },
          { value: 'custom', label: t.accent.custom },
        ]}
        className="mb-4"
      />

      <div
        className="relative flex items-center h-3 rounded-full"
        style={{
          background: railGradient(isDark),
          boxShadow: '0 2px 14px color-mix(in srgb, var(--brand) 38%, transparent), inset 0 0 0 1px rgba(255,255,255,0.16)',
        }}
      >
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          value={hue}
          aria-label={t.accent.hueSlider}
          onChange={(e) => setHue(Number(e.target.value))}
          className="light-rail-slider"
        />
      </div>

      {mode === 'auto' && (
        <p className="mt-3 flex items-center gap-1.5 text-xs leading-snug text-muted-foreground">
          <HintIcon className="size-3 shrink-0 text-brand" />
          <span>{isUsingSystem ? t.accent.systemDetected : t.accent.systemFallback}</span>
        </p>
      )}
    </div>
  );
}
