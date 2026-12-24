import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { hslToRgb, makeReadable, type Rgb } from '../lib/contrast';

export type AccentMode = 'auto' | 'default' | 'custom';

/** One brand hue. Dark mode only raises the lightness so it stays readable. */
const DEFAULT_LIGHT_ACCENT = '#660874';
const DEFAULT_DARK_ACCENT = '#E4B8EF';
/** The hue of the default colour, where the slider starts. */
const DEFAULT_HUE = 292;

const STORAGE_MODE_KEY = 'accent-mode';
const STORAGE_HUE_KEY = 'accent-hue';

/** Generic browser default blues returned by Chromium/Firefox when no OS accent is exposed. */
const GENERIC_BROWSER_ACCENTS = new Set(['0,117,255', '0,95,204', '59,153,252', '0,120,215']);

function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

/**
 * Probes the browser for a real chromatic OS system accent color via the CSS Color 4
 * `AccentColor` keyword (macOS/iOS System Accent Color, etc.).
 * Filters out generic browser fallback blues on non-Apple platforms so we cleanly fall back
 * to the default colours above.
 */
function detectSystemAccentColor(): Rgb | null {
  if (typeof CSS === 'undefined' || !CSS.supports('color', 'AccentColor')) return null;

  const probe = document.createElement('span');
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.color = 'AccentColor';
  document.body.appendChild(probe);

  try {
    const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(window.getComputedStyle(probe).color);
    if (!match) return null;
    const color: Rgb = [Number(match[1]), Number(match[2]), Number(match[3])];
    const chroma = Math.max(...color) - Math.min(...color);
    // Require noticeable chroma, and on non-Apple platforms ignore generic browser default blue.
    const isRealChoice = chroma >= 14 && (isApplePlatform() || !GENERIC_BROWSER_ACCENTS.has(color.join()));
    return isRealChoice ? color : null;
  } finally {
    probe.remove();
  }
}

const normalizeHue = (hue: number) => ((Math.round(hue) % 360) + 360) % 360;

/** Links and buttons use the accent colour, so whatever is chosen is made readable first. */
function toCss(color: Rgb, isDark: boolean): string {
  return `rgb(${makeReadable(color, isDark ? 'dark' : 'light').join(' ')})`;
}

export function hueToAccentColor(hue: number, isDark: boolean): string {
  return toCss(isDark ? hslToRgb(normalizeHue(hue), 0.88, 0.58) : hslToRgb(normalizeHue(hue), 0.74, 0.38), isDark);
}

function getInitialMode(): AccentMode {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(STORAGE_MODE_KEY);
  return stored === 'auto' || stored === 'default' || stored === 'custom' ? stored : 'auto';
}

function getInitialHue(): number {
  if (typeof window === 'undefined') return DEFAULT_HUE;
  const stored = window.localStorage.getItem(STORAGE_HUE_KEY);
  const hue = stored === null ? NaN : Number(stored);
  return Number.isFinite(hue) ? normalizeHue(hue) : DEFAULT_HUE;
}

interface AccentContextValue {
  mode: AccentMode;
  setMode: (mode: AccentMode) => void;
  hue: number;
  setHue: (hue: number) => void;
  isUsingSystem: boolean;
  isDark: boolean;
}

const AccentContext = createContext<AccentContextValue | null>(null);

export function AccentColorProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [mode, setModeState] = useState<AccentMode>(getInitialMode);
  const [hue, setHueState] = useState<number>(getInitialHue);
  const [systemColor, setSystemColor] = useState<Rgb | null>(null);

  useEffect(() => {
    const refresh = () => setSystemColor(detectSystemAccentColor());
    refresh();

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', refresh);
    return () => mq?.removeEventListener?.('change', refresh);
  }, []);

  const setMode = (next: AccentMode) => {
    setModeState(next);
    window.localStorage.setItem(STORAGE_MODE_KEY, next);
  };

  const setHue = (next: number) => {
    const normalized = normalizeHue(next);
    setHueState(normalized);
    window.localStorage.setItem(STORAGE_HUE_KEY, String(normalized));
    setMode('custom');
  };

  const isUsingSystem = mode === 'auto' && systemColor !== null;

  const color = useMemo(() => {
    if (mode === 'auto' && systemColor) return toCss(systemColor, isDark);
    if (mode === 'custom') return hueToAccentColor(hue, isDark);
    return isDark ? DEFAULT_DARK_ACCENT : DEFAULT_LIGHT_ACCENT;
  }, [mode, systemColor, hue, isDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand', color);
    root.style.setProperty('--primary', color);
    root.style.setProperty('--primary-foreground', isDark ? '#1A1020' : '#FFFFFF');
    // The background of the page as in index.html, for the bars of the phone browser.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0d0e10' : '#ffffff');
  }, [color, isDark]);

  return (
    <AccentContext.Provider value={{ mode, setMode, hue, setHue, isUsingSystem, isDark }}>
      {children}
    </AccentContext.Provider>
  );
}

export function useAccentColor() {
  const ctx = useContext(AccentContext);
  if (!ctx) throw new Error('useAccentColor must be used inside AccentColorProvider');
  return ctx;
}
