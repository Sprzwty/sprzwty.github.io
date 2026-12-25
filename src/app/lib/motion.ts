/** Smooth scrolling, unless the visitor has asked their system for less motion. */
export function smoothScroll(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
