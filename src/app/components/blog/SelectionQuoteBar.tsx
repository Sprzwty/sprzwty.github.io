import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Quote } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n, type Locale } from '../../context/i18n';

interface SelectionQuoteBarProps {
  title: string;
  author: string;
  url: string;
  children: ReactNode;
}

interface ToolbarState {
  text: string;
  x: number;
  y: number;
  placement: 'top' | 'bottom';
}

const AUTO_CITATION_MIN_CHARS = 40;
const HEADER_CLEARANCE_PX = 88;

function formatCitation(text: string, title: string, author: string, url: string, locale: Locale): string {
  const clean = text.trim();
  if (locale === 'zh') {
    return `「${clean}」\n\n—— 摘自《${title}》 | ${author}\n${url}`;
  }
  if (locale === 'ja') {
    return `「${clean}」\n\n—— 『${title}』より抜粋 | ${author}\n${url}`;
  }
  return `"${clean}"\n\n— Excerpt from "${title}" by ${author}\n${url}`;
}

function isInsideIgnoredElement(node: Node | null): boolean {
  let el: HTMLElement | null = node instanceof HTMLElement ? node : node?.parentElement ?? null;
  while (el) {
    const tag = el.tagName;
    if (tag === 'PRE' || tag === 'CODE' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function SelectionQuoteBar({ title, author, url, children }: SelectionQuoteBarProps) {
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null);
  const [feedback, setFeedback] = useState<'quote' | 'copy' | null>(null);

  const dismiss = useCallback(() => {
    setToolbar(null);
    setFeedback(null);
  }, []);

  const updateFromSelection = useCallback(() => {
    const container = containerRef.current;
    const selection = window.getSelection();
    if (!container || !selection || selection.isCollapsed || selection.rangeCount === 0) {
      setToolbar(null);
      return;
    }

    const text = selection.toString().trim();
    if (text.length < 2) {
      setToolbar(null);
      return;
    }

    const range = selection.getRangeAt(0);
    if (
      !container.contains(range.commonAncestorContainer)
      || isInsideIgnoredElement(range.startContainer)
      || isInsideIgnoredElement(range.endContainer)
    ) {
      setToolbar(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setToolbar(null);
      return;
    }

    const placement: 'top' | 'bottom' = rect.top < HEADER_CLEARANCE_PX ? 'bottom' : 'top';
    const viewportWidth = window.innerWidth;
    const clampedX = Math.max(96, Math.min(viewportWidth - 96, rect.left + rect.width / 2));
    const y = placement === 'top' ? rect.top - 10 : rect.bottom + 10;

    setToolbar({ text, x: clampedX, y, placement });
    setFeedback(null);
  }, []);

  useEffect(() => {
    const handleMouseUp = () => {
      // Wait a tick so double-click / drag selection settles before measuring.
      window.requestAnimationFrame(updateFromSelection);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismiss();
        return;
      }
      if (e.shiftKey || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        updateFromSelection();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (toolbarRef.current?.contains(e.target as Node)) return;
      setToolbar(null);
    };

    const handleScroll = () => {
      setToolbar(null);
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('touchend', handleMouseUp);
    document.addEventListener('keyup', handleKeyUp);
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchend', handleMouseUp);
      document.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [updateFromSelection, dismiss]);

  // Enhance native Ctrl+C / Cmd+C for long prose excerpts inside the article body.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleCopy = (e: ClipboardEvent) => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      if (
        !container.contains(range.commonAncestorContainer)
        || isInsideIgnoredElement(range.startContainer)
        || isInsideIgnoredElement(range.endContainer)
      ) {
        return;
      }

      const selectedText = selection.toString().trim();
      if (selectedText.length < AUTO_CITATION_MIN_CHARS || !e.clipboardData) return;

      e.preventDefault();
      e.clipboardData.setData('text/plain', formatCitation(selectedText, title, author, url, locale));
      toast(t.excerpt.toastAutoCitation);
    };

    container.addEventListener('copy', handleCopy);
    return () => container.removeEventListener('copy', handleCopy);
  }, [title, author, url, locale, t.excerpt.toastAutoCitation]);

  const handleQuoteCopy = async () => {
    if (!toolbar) return;
    const formatted = formatCitation(toolbar.text, title, author, url, locale);
    try {
      await navigator.clipboard.writeText(formatted);
      setFeedback('quote');
      toast(t.excerpt.toastQuoted);
      window.setTimeout(() => {
        window.getSelection()?.removeAllRanges();
        dismiss();
      }, 950);
    } catch {
      // Clipboard unavailable (e.g. non-HTTPS context) — silently ignore.
    }
  };

  const handlePlainCopy = async () => {
    if (!toolbar) return;
    try {
      await navigator.clipboard.writeText(toolbar.text);
      setFeedback('copy');
      window.setTimeout(() => {
        window.getSelection()?.removeAllRanges();
        dismiss();
      }, 750);
    } catch {
      // Clipboard unavailable.
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {children}

      <AnimatePresence>
        {toolbar && (
          <div
            style={{
              position: 'fixed',
              left: toolbar.x,
              top: toolbar.y,
              transform: toolbar.placement === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
              zIndex: 60,
            }}
          >
            <motion.div
              ref={toolbarRef}
              role="toolbar"
              aria-label={t.excerpt.quote}
              initial={{ opacity: 0, scale: 0.92, y: toolbar.placement === 'top' ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: toolbar.placement === 'top' ? 4 : -4 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.7 }}
              style={{
                backgroundColor: 'color-mix(in srgb, var(--popover) 88%, transparent)',
                borderColor: 'color-mix(in srgb, var(--brand) 28%, var(--border))',
                boxShadow:
                  '0 10px 30px -8px rgba(0, 0, 0, 0.22), 0 0 0 1px color-mix(in srgb, var(--brand) 12%, transparent)',
              }}
              className="flex items-center gap-0.5 rounded-full border p-1 backdrop-blur-xl select-none"
              onMouseDown={(e) => e.preventDefault()}
            >
              <button
                type="button"
                onClick={handleQuoteCopy}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: feedback === 'quote' ? 'var(--brand)' : 'var(--brand-soft)',
                  color: feedback === 'quote' ? '#ffffff' : 'var(--brand)',
                }}
              >
                {feedback === 'quote' ? <Check className="size-3.5" /> : <Quote className="size-3.5" />}
                <span>{feedback === 'quote' ? t.excerpt.quoted : t.excerpt.quote}</span>
              </button>

              <span className="h-3.5 w-px mx-0.5" style={{ backgroundColor: 'var(--border)' }} />

              <button
                type="button"
                onClick={handlePlainCopy}
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition-colors hover:bg-accent cursor-pointer"
                style={{ color: 'var(--foreground)' }}
              >
                {feedback === 'copy' ? <Check className="size-3.5" style={{ color: 'var(--brand)' }} /> : <Copy className="size-3.5" />}
                <span>{feedback === 'copy' ? t.excerpt.copied : t.excerpt.copy}</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
