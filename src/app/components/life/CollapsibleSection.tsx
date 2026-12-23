import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { Collapse } from './Collapse';

interface CollapsibleSectionProps {
  defaultOpen: boolean;
  /** Opens the section when a link points inside it. */
  forceOpen: boolean;
  /** Header is a render-prop so each view (Impact / Timeline) can keep its own header styling. */
  header: (state: { open: boolean }) => ReactNode;
  children: ReactNode;
}

/**
 * A year group that expands/collapses. The header itself is the toggle button
 * (large hit area, no separate icon-only control) — callers render their own
 * year label + chevron inside `header`, this just owns the open state.
 */
export function CollapsibleSection({ defaultOpen, forceOpen, header, children }: CollapsibleSectionProps) {
  const { key } = useLocation();
  const [open, setOpen] = useState(defaultOpen || forceOpen);

  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen, key]);

  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="block w-full text-left cursor-pointer"
      >
        {header({ open })}
      </button>
      <Collapse open={open} instant={forceOpen}>{children}</Collapse>
    </section>
  );
}
