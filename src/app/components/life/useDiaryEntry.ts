import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

/**
 * Open state of one diary entry. A link to the entry (`/life#<id>`, from search or
 * the home page) opens it and scrolls to it. The entry does this itself once it is
 * on the page, because the year around it may have been folded until then.
 */
export function useDiaryEntry(id: string) {
  const { hash, key } = useLocation();
  const linked = hash === `#${id}`;
  const [open, setOpen] = useState(linked);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // `key` is new for every navigation, so following the same link twice works too.
  useEffect(() => {
    if (!linked) return;
    setOpen(true);
    document.getElementById(id)?.scrollIntoView();
  }, [linked, id, key]);

  return {
    linked,
    open,
    toggleRef,
    toggle: () => setOpen((value) => !value),
    /** For the button below the text: goes back to the top of the entry instead of losing the place. */
    closeFromBelow: () => {
      setOpen(false);
      toggleRef.current?.focus();
    },
  };
}
