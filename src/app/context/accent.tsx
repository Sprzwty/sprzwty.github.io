import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';

export type AccentMode = 'auto' | 'default' | 'custom';

/** One brand hue. Dark mode only raises the lightness so it stays readable. */
export const DEFAULT_LIGHT_ACCENT = '#660874';
export const DEFAULT_DARK_ACCENT = '#E4B8EF';

export const PRESET_HUES = {
  tsinghua: 292,
  hermes: 23,
} as const;

const STORAGE_MODE_KEY = 'accent-mode';
const STORAGE_HUE_KEY = 'accent-hue';

/** Generic browser default blues returned by Chromium/Firefox when no OS accent is exposed. */
const GENERIC_BROWSER_ACCENTS = new Set([
  'rgb(0, 117, 255)',
  'rgb(0, 95, 204)',
  'rgb(59, 153, 252)',
  'rgb(0, 120, 215)',
]);

function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

/**
 * Probes the browser for a real chromatic OS system accent color via the CSS Color 4
 * `AccentColor` keyword (macOS/iOS System Accent Color, etc.).
 * Filters out generic browser fallback blues on non-Apple platforms so we cleanly fall back
 * to our curated defaults (Tsinghua Purple on light, Hermès Orange on dark).
 */
function detectSystemAccentColor(): string | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (typeof CSS === 'undefined' || !CSS.supports('color', 'AccentColor')) return null;

  const probe = document.createElement('span');
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.color = 'AccentColor';
  document.body.appendChild(probe);

  let resolved: string | null = null;
  try {
    const computed = window.getComputedStyle(probe).color;
    const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(computed);
    if (match) {
      const r = Number(match[1]);
      const g = Number(match[2]);
      const b = Number(match[3]);
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const normalized = `rgb(${r}, ${g}, ${b})`;
      // Require noticeable chroma, and on non-Apple platforms ignore generic browser default blue.
      if (chroma >= 14 && (isApplePlatform() || !GENERIC_BROWSER_ACCENTS.has(normalized))) {
        resolved = normalized;
      }
    }
  } finally {
    probe.remove();
  }
  return resolved;
}

export function hueToAccentColor(hue: number, isDark: boolean): string {
  const normalized = ((Math.round(hue) % 360) + 360) % 360;
  return isDark ? `hsl(${normalized} 88% 58%)` : `hsl(${normalized} 74% 38%)`;
}

function getInitialMode(): AccentMode {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(STORAGE_MODE_KEY);
  return stored === 'auto' || stored === 'default' || stored === 'custom' ? stored : 'auto';
}

function getInitialHue(): number {
  if (typeof window === 'undefined') return PRESET_HUES.tsinghua;
  const raw = Number(window.localStorage.getItem(STORAGE_HUE_KEY));
  return Number.isFinite(raw) ? ((Math.round(raw) % 360) + 360) % 360 : PRESET_HUES.tsinghua;
}

interface AccentContextValue {
  mode: AccentMode;
  setMode: (mode: AccentMode) => void;
  hue: number;
  setHue: (hue: number) => void;
  activeColor: string;
  systemColor: string | null;
  isUsingSystem: boolean;
  isDark: boolean;
  applyPreset: (preset: 'tsinghua' | 'hermes') => void;
}

const AccentContext = createContext<AccentContextValue | null>(null);

export function AccentColorProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [mode, setModeState] = useState<AccentMode>(getInitialMode);
  const [hue, setHueState] = useState<number>(getInitialHue);
  const [systemColor, setSystemColor] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setSystemColor(detectSystemAccentColor());
    refresh();

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', refresh);
    return () => mq?.removeEventListener?.('change', refresh);
  }, []);

  const setMode = (next: AccentMode) => {
    setModeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_MODE_KEY, next);
    }
  };

  const setHue = (next: number) => {
    const normalized = ((Math.round(next) % 360) + 360) % 360;
    setHueState(normalized);
    setModeState('custom');
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_HUE_KEY, String(normalized));
      window.localStorage.setItem(STORAGE_MODE_KEY, 'custom');
    }
  };

  const applyPreset = (preset: 'tsinghua' | 'hermes') => {
    setHue(PRESET_HUES[preset]);
  };

  const isUsingSystem = mode === 'auto' && systemColor !== null;

  const activeColor = useMemo(() => {
    if (mode === 'auto' && systemColor) {
      return systemColor;
    }
    if (mode === 'custom') {
      return hueToAccentColor(hue, isDark);
    }
    return isDark ? DEFAULT_DARK_ACCENT : DEFAULT_LIGHT_ACCENT;
  }, [mode, systemColor, hue, isDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand', activeColor);
    root.style.setProperty('--primary', activeColor);
    root.style.setProperty('--primary-foreground', isDark ? '#1A1020' : '#FFFFFF');
  }, [activeColor, isDark]);

  return (
    <AccentContext.Provider
      value={{
        mode,
        setMode,
        hue,
        setHue,
        activeColor,
        systemColor,
        isUsingSystem,
        isDark,
        applyPreset,
      }}
    >
      {children}
    </AccentContext.Provider>
  );
}

export function useAccentColor() {
  const ctx = useContext(AccentContext);
  if (!ctx) throw new Error('useAccentColor must be used inside AccentColorProvider');
  return ctx;
}
