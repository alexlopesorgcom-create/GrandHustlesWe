/**
 * What the hero's three layers share: the night street (its own WebGL canvas), the 3D mark (the
 * page's mark canvas) and the words (the DOM). One plain object, written by whoever directs the shot
 * (the intro, then the scroll) and read by each layer in its own frame, so the street, the mark and
 * the words move as one camera and are lit by one lamp.
 *
 * - The camera: a zoom about the mark's centre plus a vertical lens shift, in CSS pixels. For a
 *   pinhole camera a zoom is a change of focal length and a shift is a lens shift: both move the
 *   whole picture as one, so the street applies them to its finished image and the mark to its
 *   place in the slot, and the two stay locked together.
 * - The lamp: when the near lamp starts to come on (`lampAt`, a `performance.now()` time; NaN when
 *   no intro directs it) and how bright it is (`lamp`), so the mark is lit by the same flicker.
 * - The exit: how far the hero has scrolled away, and how dark the street has gone with it.
 */
export type HeroState = {
  /** Zoom of the hero camera (1: the hero's own framing). */
  zoom: number;
  /** The point the zoom keeps in place: the mark's centre, in CSS px from the hero's top left. */
  ox: number;
  oy: number;
  /** Vertical lens shift after the zoom, in CSS px (positive: the picture moves down). */
  dy: number;
  /** When the intro started (performance.now() ms); NaN when no intro is running. */
  introAt: number;
  /** When the near lamp starts its flicker (performance.now() ms); NaN: the street decides. */
  lampAt: number;
  /** The near lamp's light while the intro directs it, 0 to 1. */
  lamp: number;
  /** How far the hero has scrolled away, 0 (in place) to 1 (gone). */
  exit: number;
  /** How much darker the street is, 0 to 1 (the push into the night as the hero leaves). */
  fade: number;
};

const DEFAULTS: HeroState = { zoom: 1, ox: 0, oy: 0, dy: 0, introAt: Number.NaN, lampAt: Number.NaN, lamp: 1, exit: 0, fade: 0 };

export const hero: HeroState = { ...DEFAULTS };

const listeners = new Set<() => void>();

/** Changes the shared state and wakes the layers that sleep while nothing moves. */
export function setHero(patch: Partial<HeroState>): void {
  let changed = false;
  for (const [k, v] of Object.entries(patch) as Array<[keyof HeroState, number]>) {
    if (!Object.is(hero[k], v)) {
      hero[k] = v;
      changed = true;
    }
  }
  if (changed) for (const fn of listeners) fn();
}

/** Calls `fn` after every change; returns the function that stops it. */
export function onHero(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Back to the hero's own framing (when the page that directed it goes away, and in tests). */
export function resetHero(): void {
  Object.assign(hero, DEFAULTS);
  for (const fn of listeners) fn();
}

/** Where a point of the frame lands through the hero camera (CSS px). */
export function viewPoint(x: number, y: number, s: HeroState = hero): { x: number; y: number } {
  return { x: s.ox + (x - s.ox) * s.zoom, y: s.oy + (y - s.oy) * s.zoom + s.dy };
}

/**
 * The intro's shot, in seconds from its start. In the dark the mark gathers from points of light
 * while the far lamp glows in the fog; the near lamp flickers on at `lampAt`, lighting the mark and
 * the falling snow; the camera pulls back from a close shot of the mark to the hero's framing while
 * it does; then the words come up in the lamp's light and the bar fades in.
 */
export const INTRO = {
  /** Total length (s). */
  length: 4.2,
  /** The mark has gathered (s): the particles have reached the mark's shape. */
  formed: 2.6,
  /** The near lamp starts to come on (s). */
  lampAt: 1.75,
  /** The words begin to light up (s). */
  wordsAt: 2.55,
  /** The camera's first zoom, eased to 1 by `settle` (s). */
  zoom: 1.24,
  settle: 3.9,
} as const;

const smoother = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** The camera's zoom at a time of the intro: held close in the dark, then one long pull back. */
export function introZoom(t: number): number {
  const u = smoother((t - 0.35) / (INTRO.settle - 0.35));
  return INTRO.zoom + (1 - INTRO.zoom) * u;
}
