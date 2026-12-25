import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface CollapseProps {
  open: boolean;
  /** Skips the opening animation, for content that a link jumps to. */
  instant?: boolean;
  children: ReactNode;
}

/**
 * Opens and closes with a height animation. Closed content is not in the page at
 * all, so it loads no images, takes no keyboard focus and is not read out.
 */
export function Collapse({ open, instant = false, children }: CollapseProps) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={instant ? false : { height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          // Like overflow: hidden, but with room for the outline of focused content at the edges.
          style={{ overflow: 'clip', overflowClipMargin: 4, display: 'flow-root' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
