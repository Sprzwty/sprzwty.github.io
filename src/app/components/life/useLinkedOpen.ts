import { useState } from 'react';
import { useLocation } from 'react-router';

/**
 * Open state that a link can force: every navigation that points here opens it again.
 *
 * This happens while rendering and not in an effect, so that the content is already on
 * the page when the router scrolls to it (or back to where the reader left).
 */
export function useLinkedOpen(linked: boolean, defaultOpen = false) {
  const { key } = useLocation();
  const [open, setOpen] = useState(defaultOpen || linked);
  const [handledKey, setHandledKey] = useState(key);

  if (key !== handledKey) {
    setHandledKey(key);
    if (linked) setOpen(true);
  }

  return [open, setOpen] as const;
}
