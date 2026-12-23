import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Span } from '../../lib/deadlines/time';

/** A mouse has to move this many pixels, so that a click selects nothing. */
const MOUSE_THRESHOLD = 4;
/** A finger has to rest this many milliseconds first, because moving it right away scrolls. It never rests quite still. */
const HOLD_TIME = 400;
const HOLD_TOLERANCE = 10;
/** The browser's touch, click and context menu events follow within this many milliseconds of the release. */
const TRAILING_TIME = 500;
/** Near an edge the timeline scrolls along, at most this many pixels per millisecond. */
const EDGE_WIDTH = 48;
const EDGE_SPEED = 0.6;

const TOUCH_EVENTS = ['touchmove', 'touchend'];

export interface SpanSelection extends Span {
  /** Where the drag began: height in the area and in the window. */
  y: number;
  clientY: number;
}

interface Press { pointerId: number; startX: number; startY: number; x: number; anchor: number; y: number; selecting: boolean; timer: number }

/**
 * Selects a span by dragging across `area`, which scrolls sideways inside `scroller`.
 * `toSpan` gets two positions in `area`. Returns the selection while it is being made.
 */
export function useSpanDrag(
  scroller: RefObject<HTMLElement | null>,
  area: RefObject<HTMLElement | null>,
  toSpan: (from: number, to: number) => Span,
  onSelect: (span: Span) => void,
): SpanSelection | null {
  const [selection, setSelection] = useState<SpanSelection | null>(null);
  const latest = useRef({ toSpan, onSelect });
  latest.current = { toSpan, onSelect };

  useEffect(() => {
    const box = scroller.current!;
    const content = area.current!;
    const listeners = new AbortController();
    const { signal } = listeners;
    let press: Press | null = null;
    let current: Span | null = null;
    /** Set from when a held finger or pen selects until a little after it is lifted, even if Escape cancels in between. */
    let blocking = false;
    let trailing = 0;
    let frame = 0;
    let lastFrame = 0;

    const position = (clientX: number) => clientX - content.getBoundingClientRect().left;
    const show = (next: Span | null) => {
      if (next?.start === current?.start && next?.end === current?.end) return;
      current = next;
      setSelection(next && { ...next, y: press!.y, clientY: press!.startY });
    };
    const update = () => show(latest.current.toSpan(press!.anchor, position(press!.x)));
    const unblock = () => {
      clearTimeout(trailing);
      blocking = false;
    };
    const stop = () => {
      clearTimeout(press?.timer);
      cancelAnimationFrame(frame);
      show(null);
      press = null;
    };
    const scrollAtEdge = (time: number) => {
      const { left, right } = box.getBoundingClientRect();
      const { x, startX } = press!;
      // Only towards the side the pointer clearly moved to, so a press close to an edge does not scroll by itself.
      const depth = x > startX + HOLD_TOLERANCE ? Math.max(0, x - right + EDGE_WIDTH)
        : x < startX - HOLD_TOLERANCE ? Math.min(0, x - left - EDGE_WIDTH) : 0;
      if (depth !== 0) {
        box.scrollLeft += Math.max(-1, Math.min(1, depth / EDGE_WIDTH)) * EDGE_SPEED * (time - lastFrame);
        update();
      }
      lastFrame = time;
      frame = requestAnimationFrame(scrollAtEdge);
    };
    const begin = () => {
      press!.selecting = true;
      lastFrame = performance.now();
      frame = requestAnimationFrame(scrollAtEdge);
      update();
    };

    const beginHeld = () => {
      blocking = true;
      begin();
    };

    const onDown = (e: PointerEvent) => {
      unblock();
      // A second finger means zooming.
      if (press) return stop();
      const mouse = e.pointerType === 'mouse';
      // A finger may start on a title: on a phone titles fill most of the area, and a tap still opens them.
      if (e.button !== 0 || (mouse && (e.target as Element).closest('button'))) return;
      // The title moves when its bar scrolls out of view. Touch events then still go to the removed button only.
      if (!mouse) for (const type of TOUCH_EVENTS) e.target!.addEventListener(type, onHeld, { signal, passive: false });
      press = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        anchor: position(e.clientX),
        y: e.clientY - content.getBoundingClientRect().top,
        selecting: false,
        timer: mouse ? 0 : window.setTimeout(beginHeld, HOLD_TIME),
      };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== press?.pointerId) return;
      const mouse = e.pointerType === 'mouse';
      // The button was released where the page could not see it.
      if (mouse && e.buttons === 0) return stop();
      press.x = e.clientX;
      const dx = e.clientX - press.startX;
      if (press.selecting) update();
      else if (mouse && Math.abs(dx) >= MOUSE_THRESHOLD) begin();
      else if (!mouse && Math.hypot(dx, e.clientY - press.startY) > HOLD_TOLERANCE) stop();
    };
    const unblockSoon = () => {
      clearTimeout(trailing);
      trailing = window.setTimeout(unblock, TRAILING_TIME);
    };
    const onUp = (e: PointerEvent) => {
      unblockSoon();
      if (e.pointerId !== press?.pointerId) return;
      const selected = current;
      stop();
      if (selected) latest.current.onSelect(selected);
    };
    const onCancel = (e: PointerEvent) => {
      unblockSoon();
      if (e.pointerId === press?.pointerId) stop();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    // Keeps a held finger or pen from scrolling, opening the context menu, or clicking the title it was held on.
    const onHeld = (e: Event) => {
      if (!blocking) return;
      if (e.cancelable) e.preventDefault();
      if (e.type === 'click') e.stopPropagation();
    };

    content.addEventListener('pointerdown', onDown, { signal });
    window.addEventListener('pointermove', onMove, { signal });
    window.addEventListener('pointerup', onUp, { signal });
    window.addEventListener('pointercancel', onCancel, { signal });
    window.addEventListener('keydown', onKey, { signal });
    for (const type of TOUCH_EVENTS) content.addEventListener(type, onHeld, { signal, passive: false });
    for (const type of ['contextmenu', 'click']) content.addEventListener(type, onHeld, { signal, capture: true });
    return () => {
      listeners.abort();
      stop();
      unblock();
    };
  }, []);

  return selection;
}
