/**
 * Cubic-bezier easing solved numerically (Newton–Raphson with bisection fallback),
 * identical in behaviour to CSS cubic-bezier().
 */
export type Easing = (t: number) => number;

export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  const solveX = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return t;
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    while (lo < hi) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-6) return t;
      if (x > v) lo = t;
      else hi = t;
      t = (hi - lo) / 2 + lo;
      if (hi - lo < 1e-7) break;
    }
    return t;
  };
  return (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : sampleY(solveX(t)));
}

/** SIGNATURE curves. Values mirrored as CSS custom properties in the design system. */
export const CURVES = {
  /** Long, confident deceleration — default for entrances and camera moves. */
  glide: [0.16, 1, 0.3, 1],
  /** Symmetric and exact — for state changes and UI controls. */
  precise: [0.65, 0, 0.35, 1],
  /** Entrances of content blocks. */
  enter: [0.22, 1, 0.36, 1],
  /** Exits: accelerate away, never linger. */
  exit: [0.55, 0, 1, 0.45],
  /** The seam: slow-fast-slow for the diagonal transitions of the isotipo. */
  seam: [0.83, 0, 0.17, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type CurveName = keyof typeof CURVES;

export const ease: Record<CurveName, Easing> = Object.fromEntries(
  Object.entries(CURVES).map(([k, v]) => [k, cubicBezier(v[0], v[1], v[2], v[3])]),
) as Record<CurveName, Easing>;

export const cssCurve = (name: CurveName) => `cubic-bezier(${CURVES[name].join(', ')})`;

export const easeOutCubic: Easing = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic: Easing = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
