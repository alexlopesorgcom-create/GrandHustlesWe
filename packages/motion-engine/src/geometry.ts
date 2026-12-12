/**
 * 2D geometry for morphing and particle formations.
 */
export type Point = [number, number];

export function pointInPolygon([x, y]: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polygonPerimeter(poly: Point[]): number {
  let len = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return len;
}

/** Evenly resample a closed polygon's outline into `count` points (shape morphing). */
export function resampleOutline(poly: Point[], count: number): Point[] {
  const total = polygonPerimeter(poly);
  const out: Point[] = [];
  let seg = 0;
  let segStart = 0;
  for (let k = 0; k < count; k++) {
    const d = (k / count) * total;
    for (;;) {
      const a = poly[seg % poly.length]!;
      const b = poly[(seg + 1) % poly.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= segStart + len || seg >= poly.length - 1) {
        const t = len ? (d - segStart) / len : 0;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        break;
      }
      segStart += len;
      seg++;
    }
  }
  return out;
}

export function interpolatePoints(a: Point[], b: Point[], t: number): Point[] {
  if (a.length !== b.length) throw new Error('interpolatePoints: point counts differ — resample first');
  return a.map((p, i) => [p[0] + (b[i]![0] - p[0]) * t, p[1] + (b[i]![1] - p[1]) * t]);
}

export function pointsToPath(points: Point[], close = true): string {
  if (!points.length) return '';
  const [first, ...rest] = points;
  return `M${first![0].toFixed(2)} ${first![1].toFixed(2)}` + rest.map((p) => `L${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('') + (close ? 'Z' : '');
}

/** Uniform random points inside a polygon (rejection sampling) — used for particle formations. */
export function samplePolygonArea(poly: Point[], count: number, rand: () => number = Math.random): Point[] {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out: Point[] = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 200) {
    const p: Point = [minX + rand() * (maxX - minX), minY + rand() * (maxY - minY)];
    if (pointInPolygon(p, poly)) out.push(p);
  }
  return out;
}

export type Vec3 = [number, number, number];

export interface ExplodePart {
  /** Direction × distance of the part when fully exploded. */
  offset: Vec3;
  /** 0..1 portion of the timeline before this part starts moving (stagger). */
  delay?: number;
}

/** Position offset of one part of an exploded view for a global progress t ∈ [0,1]. */
export function explodeOffset(part: ExplodePart, t: number, easing: (x: number) => number = (x) => x): Vec3 {
  const d = Math.min(Math.max(part.delay ?? 0, 0), 0.95);
  const local = Math.min(Math.max((t - d) / (1 - d), 0), 1);
  const e = easing(local);
  return [part.offset[0] * e, part.offset[1] * e, part.offset[2] * e];
}
