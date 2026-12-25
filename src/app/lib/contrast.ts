export type Rgb = [red: number, green: number, blue: number];

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** WCAG 2.2 AA for text. */
const MIN_CONTRAST = 4.5;

/** Where text is hardest to read: on cards and menus, and on grey areas (`--popover` and `--accent` in theme.css). */
const SURFACES: Record<'light' | 'dark', { panel: Rgb; grey: Rgb; tint: number }> = {
  light: { panel: WHITE, grey: [233, 235, 239], tint: 0.14 },
  dark: { panel: [19, 20, 22], grey: [38, 38, 38], tint: 0.18 },
};

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, from 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const mix = (a: Rgb, b: Rgb, share: number) => a.map((value, i) => Math.round(value * (1 - share) + b[i] * share)) as Rgb;

/** Whether text in this colour can be read on panels, on grey areas and on its own tint (`--brand-soft`). */
export function isReadable(color: Rgb, theme: 'light' | 'dark'): boolean {
  const { panel, grey, tint } = SURFACES[theme];
  return [panel, grey, mix(panel, color, tint)].every((surface) => contrast(color, surface) >= MIN_CONTRAST);
}

/** The same colour, darkened in the light theme or lightened in the dark one just enough to be readable. */
export function makeReadable(color: Rgb, theme: 'light' | 'dark'): Rgb {
  const end = theme === 'light' ? BLACK : WHITE;
  let share = 0;
  while (share < 1 && !isReadable(mix(color, end, share), theme)) share += 0.02;
  return mix(color, end, share);
}

export function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((offset) => {
    const step = (offset + hue / 30) % 12;
    return Math.round(255 * (lightness - reach * Math.max(-1, Math.min(step - 3, 9 - step, 1))));
  }) as Rgb;
}
