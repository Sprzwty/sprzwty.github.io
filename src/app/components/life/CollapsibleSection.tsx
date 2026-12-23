import type { ReactNode } from 'react';
import { Collapse } from './Collapse';
import { useLinkedOpen } from './useLinkedOpen';

interface CollapsibleSectionProps {
  defaultOpen: boolean;
  /** Opens the section when a link points inside it. */
  forceOpen: boolean;
  /** Header is a render-prop so each view (Impact / Timeline) can keep its own header styling. It sits inside a button: text only. */
  header: (state: { open: boolean }) => ReactNode;
  children: ReactNode;
}

/**
 * A year group that expands/collapses. The header itself is the toggle button
 * (large hit area, no separate icon-only control) — callers render their own
 * year label + chevron inside `header`, this just owns the open state.
 */
export function CollapsibleSection({ defaultOpen, forceOpen, header, children }: CollapsibleSectionProps) {
  const [open, setOpen] = useLinkedOpen(forceOpen, defaultOpen);

  return (
    <section>
      <h2>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="block w-full text-left cursor-pointer"
        >
          {header({ open })}
        </button>
      </h2>
      <Collapse open={open} instant={forceOpen}>{children}</Collapse>
    </section>
  );
}
