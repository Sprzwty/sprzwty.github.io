/**
 * Giscus renders in a cross-origin iframe, so the site's stylesheet cannot reach it. Instead, the site's
 * current design tokens are resolved into a small stylesheet handed to giscus as a `data:` URL theme.
 * Its own (GitHub Primer) variables are mapped to our tokens, then the few GitHub-shaped parts restyled.
 */

const LAYOUT_CSS = `
main .gsc-reactions-count{text-align:start}
main .gsc-reactions>div{justify-content:flex-start!important}
main .gsc-reactions-count,main .gsc-comments-count{font-size:1.125rem;font-weight:500;line-height:1.5}
main .gsc-comments-count a{text-decoration:none!important}
main .gsc-comments-count a:hover{color:var(--color-accent-fg)!important}
main .gsc-loading-image{display:none}
main .gsc-left-header em{font-style:normal;font-size:.75rem}
main .gsc-social-reaction-summary-item{height:32px;padding-inline:10px}
main .gsc-reactions-button{width:32px;padding-inline:0;background:transparent}
main .gsc-reactions-popover{border-radius:var(--r)}
main .btn{border-radius:calc(var(--r) - 2px);padding-block:7px;font-weight:500}
main .btn-primary .octicon{color:inherit}
main .gsc-comment-box:not(.gsc-comment-box-is-reply),main .gsc-comment>div{border-radius:var(--r);overflow:clip}
main .gsc-comment>div:has(details[open]){overflow:visible}
main .gsc-comment-box-tabs{background:transparent;border:0;padding:8px 4px 0}
main .gsc-comment-box-tabs>div:first-child{margin-block:0}
main .gsc-comment-box-tabs button{border:0;border-radius:calc(var(--r) - 4px)}
main .gsc-comment-box-tabs>div:first-child button{padding:5px 12px;font-weight:500}
main .gsc-comment-box-tabs .color-bg-canvas{background:var(--color-canvas-subtle)}
main .gsc-comment-box-tabs>div:first-child button:hover{color:var(--color-fg-default)}
main .gsc-comment-box-md-toolbar{margin-top:0}
main .gsc-comment-box-main{margin:8px 12px}
main .gsc-comment-box-bottom{margin:8px 12px 12px}
main .gsc-comment-box-write{border:1px solid var(--color-border-default);border-radius:calc(var(--r) - 2px);background:var(--color-canvas-inset);overflow:hidden}
main .gsc-comment-box-write:focus-within{box-shadow:0 0 0 3px var(--color-accent-muted)}
main .gsc-comment-box-textarea,main .gsc-comment-box-textarea-extras{border:0;background:transparent}
main .gsc-comment-box-textarea{padding:10px 12px}
main .gsc-comment-box-textarea::placeholder{color:var(--color-fg-muted)}
main .gsc-comment-box-preview{border-bottom-width:0}
`.replace(/\n/g, '');

/** Builds the theme from the tokens currently applied to `<html>` (light/dark mode and accent colour). */
export function buildGiscusTheme(fontFamily: string): string {
  const root = getComputedStyle(document.documentElement);
  const token = (name: string) => root.getPropertyValue(name).trim();
  const isDark = document.documentElement.classList.contains('dark');

  const fg = token('--foreground');
  const mutedFg = token('--muted-foreground');
  const card = token('--card');
  const muted = token('--muted');
  const border = token('--border');
  const brand = token('--brand');
  const brandSoft = token('--brand-soft');
  const brandHover = `color-mix(in srgb,${brand} 90%,${token('--background')})`;
  const danger = isDark ? token('--destructive-foreground') : token('--destructive');

  const vars: Record<string, string> = {
    'fg-default': fg,
    'fg-muted': mutedFg,
    'fg-subtle': mutedFg,
    'canvas-default': card,
    'canvas-overlay': token('--popover'),
    'canvas-inset': token('--background'),
    'canvas-subtle': muted,
    'border-default': border,
    'border-muted': border,
    'neutral-muted': muted,
    'accent-fg': brand,
    'accent-emphasis': brand,
    'accent-muted': token('--brand-selection'),
    'accent-subtle': brandSoft,
    'success-fg': brand,
    'attention-fg': brand,
    'attention-muted': brandSoft,
    'attention-subtle': brandSoft,
    'danger-fg': danger,
    'danger-muted': danger,
    'danger-subtle': 'transparent',
    'btn-text': fg,
    'btn-bg': 'transparent',
    'btn-border': border,
    'btn-hover-bg': muted,
    'btn-hover-border': border,
    'btn-active-bg': muted,
    'btn-active-border': border,
    'btn-selected-bg': muted,
    'btn-primary-text': token('--primary-foreground'),
    'btn-primary-bg': brand,
    'btn-primary-border': 'transparent',
    'btn-primary-hover-bg': brandHover,
    'btn-primary-hover-border': 'transparent',
    'btn-primary-selected-bg': brandHover,
    'btn-primary-disabled-text': mutedFg,
    'btn-primary-disabled-bg': muted,
    'btn-primary-disabled-border': 'transparent',
    'action-list-item-default-hover-bg': muted,
    'segmented-control-bg': muted,
    'segmented-control-button-bg': card,
    'segmented-control-button-selected-border': border,
    'social-reaction-bg-hover': muted,
    'social-reaction-bg-reacted-hover': brandSoft,
    // Code inside comments, matching the hues of code-highlight.css closely enough in both modes.
    'prettylights-syntax-comment': mutedFg,
    'prettylights-syntax-keyword': isDark ? '#ff7b72' : '#cf222e',
    'prettylights-syntax-string': isDark ? '#a5d6ff' : '#0a3069',
    'prettylights-syntax-constant': isDark ? '#79c0ff' : '#0550ae',
    'prettylights-syntax-entity': isDark ? '#d2a8ff' : '#8250df',
    'prettylights-syntax-entity-tag': isDark ? '#7ee787' : '#116329',
    'prettylights-syntax-variable': isDark ? '#ffa657' : '#953800',
  };

  const declarations = Object.entries(vars).map(([name, value]) => `--color-${name}:${value}`);
  const css = `main{--r:${token('--radius')};font-family:${fontFamily};${declarations.join(';')}}${LAYOUT_CSS}`;
  return `data:text/css;base64,${btoa(css)}`;
}
