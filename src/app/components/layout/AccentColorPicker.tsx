import { Monitor, RotateCcw, Sparkles } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { useAccentColor, type AccentMode } from '../../context/accent';
import { useI18n } from '../../context/i18n';

function buildLightRailGradient(isDark: boolean): string {
  const s = isDark ? '88%' : '74%';
  const l = isDark ? '58%' : '38%';
  return `linear-gradient(90deg, hsl(0 ${s} ${l}), hsl(35 ${s} ${l}), hsl(65 ${s} ${l}), hsl(120 ${s} ${l}), hsl(180 ${s} ${l}), hsl(220 ${s} ${l}), hsl(275 ${s} ${l}), hsl(315 ${s} ${l}), hsl(360 ${s} ${l}))`;
}

export function AccentColorPicker() {
  const { mode, setMode, hue, setHue, systemColor, isUsingSystem, isDark } = useAccentColor();
  const { t } = useI18n();

  const modes: Array<{ id: AccentMode; label: string }> = [
    { id: 'auto', label: t.accent.auto },
    { id: 'default', label: t.accent.preset },
    { id: 'custom', label: t.accent.custom },
  ];

  const railGradient = buildLightRailGradient(isDark);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t.accent.label}
          title={t.accent.label}
          className="inline-flex items-center justify-center size-9 rounded-md transition-colors hover:bg-accent cursor-pointer relative outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className="size-4 rounded-full transition-transform duration-200 hover:scale-110"
            style={{
              backgroundColor: 'var(--brand)',
              boxShadow:
                '0 0 0 2px var(--background), 0 0 0 3.5px color-mix(in srgb, var(--brand) 40%, transparent), 0 0 10px color-mix(in srgb, var(--brand) 45%, transparent)',
            }}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={10} className="z-[70] w-[19rem] rounded-xl p-4 shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{
                backgroundColor: 'var(--brand)',
                boxShadow: '0 0 8px var(--brand)',
              }}
            />
            <span className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {t.accent.label}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {mode === 'custom' && (
              <span
                className="text-xs font-mono px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand)',
                }}
              >
                {hue}°
              </span>
            )}
            {mode !== 'auto' && (
              <button
                type="button"
                onClick={() => setMode('auto')}
                title={t.accent.auto}
                aria-label={t.accent.auto}
                className="p-1 rounded-full transition-colors hover:bg-accent cursor-pointer"
                style={{ color: 'var(--muted-foreground)' }}
              >
                <RotateCcw className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Mode selector */}
        <div
          className="grid grid-cols-3 gap-1 rounded-lg p-1 mb-4"
          style={{ backgroundColor: 'var(--muted)' }}
        >
          {modes.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className="rounded-md px-2 py-1 text-xs transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--background)' : 'transparent',
                  color: active ? 'var(--foreground)' : 'var(--muted-foreground)',
                  fontWeight: active ? 'var(--font-weight-medium)' : 'var(--font-weight-normal)',
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Light-rail spectrum slider */}
        <div
          className="relative flex items-center h-3 rounded-full"
          style={{
            background: railGradient,
            boxShadow:
              '0 2px 14px color-mix(in srgb, var(--brand) 38%, transparent), inset 0 0 0 1px rgba(255,255,255,0.16)',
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

        {/* System status hint */}
        {mode === 'auto' && (
          <p className="mt-3 flex items-center gap-1.5 text-[11px] leading-snug" style={{ color: 'var(--muted-foreground)' }}>
            {isUsingSystem ? (
              <>
                <Monitor className="size-3 shrink-0" style={{ color: systemColor ?? 'var(--brand)' }} />
                <span>{t.accent.systemDetected}</span>
              </>
            ) : (
              <>
                <Sparkles className="size-3 shrink-0" style={{ color: 'var(--brand)' }} />
                <span>{t.accent.systemFallback}</span>
              </>
            )}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
