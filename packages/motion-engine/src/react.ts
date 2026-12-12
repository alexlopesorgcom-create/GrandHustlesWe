import { useEffect, useRef, useState, type RefObject } from 'react';
import { onReducedMotionChange, prefersReducedMotion } from './preferences';
import { observeScrollProgress, revealOnView } from './dom';
import { ticker, type TickCallback } from './ticker';

/** React bindings. Values that change every frame are delivered by callback, not state, to avoid re-renders. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(prefersReducedMotion());
    return onReducedMotionChange(setReduced);
  }, []);
  return reduced;
}

export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '0px'): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

export function useScrollProgress<T extends Element>(ref: RefObject<T | null>, cb: (p: number) => void) {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return observeScrollProgress(el, (p) => cbRef.current(p));
  }, [ref]);
}

export function useReveal<T extends Element>(ref: RefObject<T | null>, selector = '[data-reveal]') {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    return revealOnView(root.querySelectorAll(selector));
  }, [ref, selector]);
}

/** Run a callback every frame while `active`. Return false from the callback to stop. */
export function useFrame(cb: TickCallback, active = true) {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    if (!active) return;
    return ticker.add((dt, t) => cbRef.current(dt, t));
  }, [active]);
}
