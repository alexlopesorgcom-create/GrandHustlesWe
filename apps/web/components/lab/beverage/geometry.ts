/**
 * The glass and the bottle, in drawing units (a page of 800 × 640). The SVG drawing and the bubbles
 * canvas share these numbers so the bubbles stay inside the drink.
 */

/**
 * What the stage frames: the glass, the bottle and the garnish, with a margin. The stage fits this
 * box (like preserveAspectRatio "meet"); the floor and the light extend past it to fill any shape.
 */
export const FRAME = { x: 140, y: 40, w: 540, h: 600 } as const;

export const GLASS = {
  viewW: 800,
  viewH: 640,
  cx: 300,
  rimY: 150,
  baseY: 600,
  rimHalf: 118,
  baseHalf: 104,
  wall: 7,
  /** Top of the solid glass base. */
  innerBottom: 566,
  /** Liquid surface with no botanicals; each one raises it a little. */
  surface: 226,
  rise: 5,
  rimRy: 14,
  baseRy: 12,
} as const;

export const BOTTLE = { cx: 572, baseY: 600, half: 64, shoulderY: 336, neckY: 246, neckHalf: 19, lipY: 164, fill: 232 } as const;

export function glassOuterHalfWidth(y: number): number {
  return GLASS.rimHalf + ((GLASS.baseHalf - GLASS.rimHalf) * (y - GLASS.rimY)) / (GLASS.baseY - GLASS.rimY);
}

export function glassInnerHalfWidth(y: number): number {
  return glassOuterHalfWidth(y) - GLASS.wall;
}

/** Vertical radius of a horizontal circle of the glass seen from slightly above, at height y. */
export function ellipseRy(y: number): number {
  return GLASS.rimRy + ((GLASS.baseRy - GLASS.rimRy) * (y - GLASS.rimY)) / (GLASS.baseY - GLASS.rimY);
}

const f = (n: number) => Math.round(n * 10) / 10;

/**
 * The liquid as two paths: the body (walls, bottom and the front edge of the surface) and the
 * surface ellipse, tilted by `slope` (dy/dx) when the drink sloshes.
 */
export function liquidPaths(surfaceY: number, slope: number): { body: string; surface: string; meniscus: string } {
  const cx = GLASS.cx;
  const hw = glassInnerHalfWidth(surfaceY);
  const ry = ellipseRy(surfaceY) - 1;
  const bottom = GLASS.innerBottom;
  const hb = glassInnerHalfWidth(bottom);
  const rb = ellipseRy(bottom) - 1;
  const N = 24;
  const point = (t: number) => {
    // t from 0 (left) through π (right) along the front of the ellipse, then the back.
    const px = cx - hw * Math.cos(t);
    const py = surfaceY + ry * Math.sin(t) + (px - cx) * slope;
    return [px, py] as const;
  };
  const front: string[] = [];
  const back: string[] = [];
  for (let i = 0; i <= N; i++) {
    const [px, py] = point((Math.PI * i) / N);
    front.push(`${f(px)} ${f(py)}`);
    const [qx, qy] = point(Math.PI + (Math.PI * i) / N);
    back.push(`${f(qx)} ${f(qy)}`);
  }
  const left = point(0);
  const right = point(Math.PI);
  const body =
    `M${f(left[0])} ${f(left[1])}` +
    `L${f(cx - hb)} ${bottom}` +
    `A${f(hb)} ${f(rb)} 0 0 0 ${f(cx + hb)} ${bottom}` +
    `L${f(right[0])} ${f(right[1])}` +
    `L${front.slice().reverse().join(' L')}Z`;
  const surface = `M${front.join(' L')} L${back.join(' L')}Z`;
  const meniscus = `M${front.join(' L')}`;
  return { body, surface, meniscus };
}
