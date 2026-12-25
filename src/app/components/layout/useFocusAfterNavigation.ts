import { useEffect, useRef, type RefObject } from 'react';
import { useLocation } from 'react-router';

/** The element that a `#…` address points to. */
function linkedElement(hash: string): HTMLElement | null {
  try {
    return hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  } catch {
    return null; // not a valid address
  }
}

/**
 * Moves the keyboard focus along with the page, as browsers do on a full page change:
 * to the linked section, or else to the start of the new page. Otherwise keyboard and
 * screen reader users stay on the link they pressed, or lose their place entirely.
 */
export function useFocusAfterNavigation(main: RefObject<HTMLElement | null>) {
  const { key, pathname, hash } = useLocation();
  const last = useRef({ key, pathname });

  useEffect(() => {
    const before = last.current;
    last.current = { key, pathname };
    if (key === before.key) return; // first load: the browser takes care of it

    const target = linkedElement(hash) ?? (pathname === before.pathname ? null : main.current);
    if (!target) return; // the same page, e.g. with another filter
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, [key, pathname, hash, main]);
}
