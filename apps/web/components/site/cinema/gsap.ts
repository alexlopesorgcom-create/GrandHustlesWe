import type { gsap as Gsap } from 'gsap';
import type { ScrollTrigger as ScrollTriggerType } from 'gsap/ScrollTrigger';
import { CURVES, ease, type CurveName } from '@shinovare/motion-engine';

/**
 * GSAP and ScrollTrigger for the public pages (docs/DECISIONS.md, D-25), loaded on demand: never
 * before the first paint, and only where a scene asks for them.
 *
 * - The SIGNATURE curves are registered as eases: `shv.glide`, `shv.precise`, `shv.enter`,
 *   `shv.exit`, `shv.seam`.
 * - Scrolling stays the browser's own: no smooth-scroll layer, no scroll hijacking, and nothing is
 *   pinned by ScrollTrigger (the sticky stages are CSS `position: sticky`). ScrollTrigger only maps
 *   the scroll to progress.
 * - The sections below the hero are laid out after load (Reveal.tsx, `data-cv`), and web fonts can
 *   change heights: every change of the page's height recomputes the triggers once it settles.
 * - Never in SHINOVARE Control's page editor: GSAP's standard license excludes tools that compete
 *   with visual website builders.
 */
export type Cinema = { gsap: typeof Gsap; ScrollTrigger: typeof ScrollTriggerType };

let loading: Promise<Cinema> | null = null;

export function loadCinema(): Promise<Cinema> {
  loading ??= Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([g, s]) => {
    const gsap = g.gsap;
    const ScrollTrigger = s.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);
    // Phones show and hide their toolbars while scrolling: that is not a resize worth a refresh.
    ScrollTrigger.config({ ignoreMobileResize: true });
    for (const name of Object.keys(CURVES) as CurveName[]) gsap.registerEase(`shv.${name}`, ease[name]);
    followLayout(ScrollTrigger);
    return { gsap, ScrollTrigger };
  });
  return loading;
}

function followLayout(ST: typeof ScrollTriggerType) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = document.documentElement.scrollHeight;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const h = document.documentElement.scrollHeight;
      if (h === last) return;
      last = h;
      ST.refresh();
    }, 160);
  };
  const main = document.querySelector('main') ?? document.body;
  new ResizeObserver(refresh).observe(main);
  void document.fonts?.ready.then(() => ST.refresh());
}

/** When the page is idle (or at once if it already is), so the scenes never compete with loading. */
export function whenIdle(fn: () => void, timeout = 2000): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(fn, { timeout });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 400);
  return () => clearTimeout(id);
}
