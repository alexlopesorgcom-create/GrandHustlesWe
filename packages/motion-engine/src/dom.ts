import { clamp } from './math';
import { Spring, SPRINGS } from './spring';
import { ticker } from './ticker';
import { prefersReducedMotion } from './preferences';
import { cssCurve, type CurveName } from './easing';

/**
 * DOM helpers. All are no-ops on the server and respect prefers-reduced-motion.
 */

/** Progress of an element through the viewport: 0 when its top meets the viewport bottom, 1 when its bottom leaves the top. */
export function viewportProgress(rect: { top: number; height: number }, viewportHeight: number): number {
  return clamp((viewportHeight - rect.top) / (viewportHeight + rect.height));
}

/**
 * Calls `cb(progress)` on scroll while the element is near the viewport. Computation is
 * batched into the shared ticker and fully detached while the element is off-screen.
 */
export function observeScrollProgress(el: Element, cb: (progress: number) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  let visible = false;
  let dirty = true;
  let unsubscribe: (() => void) | null = null;
  const measure = () => {
    if (!dirty) return;
    dirty = false;
    cb(viewportProgress(el.getBoundingClientRect(), window.innerHeight));
  };
  const onScroll = () => {
    dirty = true;
  };
  const start = () => {
    if (unsubscribe) return;
    unsubscribe = ticker.add(() => {
      measure();
      return visible ? undefined : false;
    });
  };
  const io = new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      dirty = true;
      if (visible) start();
      else {
        measure();
        unsubscribe?.();
        unsubscribe = null;
      }
    },
    { rootMargin: '20% 0px' },
  );
  io.observe(el);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  return () => {
    io.disconnect();
    unsubscribe?.();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  };
}

/** Adds `data-inview` once elements enter the viewport; CSS does the actual transition. */
export function revealOnView(elements: Iterable<Element>, opts: { rootMargin?: string; once?: boolean } = {}): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.setAttribute('data-inview', 'true');
          if (opts.once !== false) io.unobserve(e.target);
        } else if (opts.once === false) e.target.removeAttribute('data-inview');
      }
    },
    { rootMargin: opts.rootMargin ?? '0px 0px -12% 0px' },
  );
  for (const el of elements) io.observe(el);
  return () => io.disconnect();
}

/**
 * Split text into word or character spans for staggered animation, without hurting
 * accessibility: the container keeps an aria-label with the original text and every
 * generated span is aria-hidden. Uses textContent only (no HTML injection).
 */
export function splitText(el: HTMLElement, by: 'words' | 'chars' = 'words'): HTMLElement[] {
  const text = el.textContent ?? '';
  if (el.dataset.split === by) return Array.from(el.querySelectorAll<HTMLElement>('[data-split-item]'));
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const items: HTMLElement[] = [];
  const words = text.split(/(\s+)/);
  let index = 0;
  for (const w of words) {
    if (/^\s+$/.test(w)) {
      el.appendChild(document.createTextNode(' '));
      continue;
    }
    const wordSpan = document.createElement('span');
    wordSpan.setAttribute('aria-hidden', 'true');
    wordSpan.className = 'shv-split-word';
    if (by === 'chars') {
      for (const ch of Array.from(w)) {
        const c = document.createElement('span');
        c.textContent = ch;
        c.className = 'shv-split-char';
        c.dataset.splitItem = '';
        c.style.setProperty('--i', String(index++));
        wordSpan.appendChild(c);
        items.push(c);
      }
    } else {
      wordSpan.textContent = w;
      wordSpan.dataset.splitItem = '';
      wordSpan.style.setProperty('--i', String(index++));
      items.push(wordSpan);
    }
    el.appendChild(wordSpan);
  }
  el.dataset.split = by;
  return items;
}

/** Normalised pointer position (-1..1) relative to an element, for mouse, pen and touch. */
export function trackPointer(target: HTMLElement, cb: (x: number, y: number, e: PointerEvent) => void): () => void {
  const h = (e: PointerEvent) => {
    const r = target.getBoundingClientRect();
    cb(clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1), clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1), e);
  };
  target.addEventListener('pointermove', h, { passive: true });
  return () => target.removeEventListener('pointermove', h);
}

/** Magnetic micro-interaction: the element leans toward the pointer and springs back. */
export function magnetic(el: HTMLElement, strength = 0.25): () => void {
  if (prefersReducedMotion() || typeof window === 'undefined') return () => undefined;
  const sx = new Spring(0, SPRINGS.snappy);
  const sy = new Spring(0, SPRINGS.snappy);
  let running: (() => void) | null = null;
  const run = () => {
    running ??= ticker.add((dt) => {
      const a = sx.step(dt);
      const b = sy.step(dt);
      el.style.transform = `translate3d(${sx.value.toFixed(2)}px, ${sy.value.toFixed(2)}px, 0)`;
      if (a && b) {
        running = null;
        return false;
      }
    });
  };
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    sx.set((e.clientX - (r.left + r.width / 2)) * strength);
    sy.set((e.clientY - (r.top + r.height / 2)) * strength);
    run();
  };
  const leave = () => {
    sx.set(0);
    sy.set(0);
    run();
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    el.style.transform = '';
  };
}

/** FLIP: animate an element from its old layout to its new one after `mutate()` runs. */
export function flip(el: HTMLElement, mutate: () => void, opts: { duration?: number; curve?: CurveName } = {}): Animation | null {
  const first = el.getBoundingClientRect();
  mutate();
  if (prefersReducedMotion() || typeof el.animate !== 'function') return null;
  const last = el.getBoundingClientRect();
  const dx = first.left - last.left;
  const dy = first.top - last.top;
  const sx = last.width ? first.width / last.width : 1;
  const sy = last.height ? first.height / last.height : 1;
  if (!dx && !dy && sx === 1 && sy === 1) return null;
  return el.animate(
    [{ transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transformOrigin: 'top left', transform: 'none' }],
    { duration: opts.duration ?? 520, easing: cssCurve(opts.curve ?? 'glide') },
  );
}

/** Use the View Transitions API for app-to-app transitions when available. */
export async function withViewTransition(update: () => void | Promise<void>): Promise<void> {
  const doc = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: (cb: () => void | Promise<void>) => { finished: Promise<void> } }) : null;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    await update();
    return;
  }
  await doc.startViewTransition(update).finished.catch(() => undefined);
}

/** Haptic feedback where the platform supports it (Android Chrome); silently ignored elsewhere. */
export function haptic(kind: 'tick' | 'select' | 'success' | 'warning' = 'tick'): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
  const patterns = { tick: 8, select: 14, success: [12, 40, 18], warning: [30, 50, 30] } as const;
  try {
    return navigator.vibrate(patterns[kind] as number | number[]);
  } catch {
    return false;
  }
}
