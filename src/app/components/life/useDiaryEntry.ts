import { useRef } from 'react';
import { useLocation } from 'react-router';
import { useLinkedOpen } from './useLinkedOpen';

/** Open state of one diary entry. A link to it (`/life#<id>`, from search or the home page) opens it. */
export function useDiaryEntry(id: string) {
  const linked = useLocation().hash === `#${id}`;
  const [open, setOpen] = useLinkedOpen(linked);
  const toggleRef = useRef<HTMLButtonElement>(null);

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
