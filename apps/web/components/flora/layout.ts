import type { FloraCatalogItem, FloraRole, FloraSpecies, FloraStemAttributes } from '@shinovare/core/client';

/**
 * Bouquet geometry. Each stem becomes a point on a spherical cap (the bouquet's "dome"):
 * focal flowers near the crown, fillers interleaved, greenery on the rim. The dome rotates
 * around its own axis (yaw) and is tilted toward the viewer, giving real depth ordering and
 * foreshortening without 3D models. Pure and deterministic: the same composition always
 * produces the same bouquet, and adding a flower only nudges its neighbours.
 */

export interface StemInstance {
  key: string;
  productId: string;
  species: FloraSpecies;
  role: FloraRole;
  palette: FloraStemAttributes['palette'];
  scale: number;
}

export interface PlacedStem extends StemInstance {
  /** Unit vector on the dome, before yaw/tilt. */
  lx: number;
  ly: number;
  lz: number;
  /** In-plane rotation jitter (radians). */
  spin: number;
}

export interface Projected {
  x: number;
  y: number;
  /** -1 (back) … 1 (facing the viewer). */
  facing: number;
  /** Screen-space angle of the outward normal (radians). */
  angle: number;
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const ROLE_RANK: Record<FloraRole, number> = { focal: 0, secondary: 1, filler: 2, greenery: 3 };
export const TALL_SPECIES: ReadonlySet<FloraSpecies> = new Set(['lavender', 'eucalyptus', 'fern']);

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Expand {productId, quantity} lines into individual stems, interleaving products within a role. */
export function expandStems(catalog: FloraCatalogItem[], stems: Array<{ productId: string; quantity: number }>): StemInstance[] {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const buckets = new Map<FloraRole, StemInstance[][]>();
  for (const line of stems) {
    const item = byId.get(line.productId);
    if (!item || item.kind !== 'stem') continue;
    const a = item.attributes as FloraStemAttributes;
    const list: StemInstance[] = [];
    for (let n = 0; n < line.quantity; n++)
      list.push({ key: `${item.id}#${n}`, productId: item.id, species: a.species, role: a.role, palette: a.palette, scale: a.scale || 1 });
    const b = buckets.get(a.role) ?? [];
    b.push(list);
    buckets.set(a.role, b);
  }
  const out: StemInstance[] = [];
  for (const role of ['focal', 'secondary', 'filler', 'greenery'] as FloraRole[]) {
    const lists = (buckets.get(role) ?? []).sort((x, y) => (y[0]?.scale ?? 1) - (x[0]?.scale ?? 1));
    // round-robin so identical flowers do not clump together
    for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) out.push(l[i]!);
  }
  return out;
}

export function domeRadius(count: number): number {
  return Math.min(205, 78 + Math.sqrt(Math.max(count, 1)) * 17);
}

export function layoutBouquet(stems: StemInstance[]): PlacedStem[] {
  const main = stems.filter((s) => s.role === 'focal' || s.role === 'secondary');
  const fillers = stems.filter((s) => s.role === 'filler');
  const greens = stems.filter((s) => s.role === 'greenery');
  // Interleave fillers evenly through the spiral.
  const order: StemInstance[] = [...main];
  fillers.forEach((f, i) => {
    const at = Math.round(((i + 1) * (order.length + 1)) / (fillers.length + 1));
    order.splice(Math.min(at + i, order.length), 0, f);
  });
  const n = order.length;
  const maxPolar = Math.min(1.2, 0.5 + Math.sqrt(Math.max(n, 1)) * 0.12);
  const placed: PlacedStem[] = order.map((s, i) => {
    const t = (i + 0.5) / Math.max(n, 1);
    const polar = Math.acos(1 - t * (1 - Math.cos(maxPolar)));
    const az = i * GOLDEN + hash(s.key) * 0.35;
    return { ...s, lx: Math.sin(polar) * Math.cos(az), ly: Math.cos(polar), lz: Math.sin(polar) * Math.sin(az), spin: (hash(`${s.key}spin`) - 0.5) * 1.2 };
  });
  const rim = Math.min(1.45, maxPolar + 0.18);
  greens.forEach((s, i) => {
    const az = (i / Math.max(greens.length, 1)) * Math.PI * 2 + 0.4 + hash(s.key) * 0.5;
    const polar = rim - hash(`${s.key}p`) * 0.15;
    placed.push({ ...s, lx: Math.sin(polar) * Math.cos(az), ly: Math.cos(polar), lz: Math.sin(polar) * Math.sin(az), spin: (hash(`${s.key}spin`) - 0.5) * 0.6 });
  });
  return placed;
}

/** Rotate around the dome axis (yaw), tilt toward the viewer, project orthographically. */
export function project(p: Pick<PlacedStem, 'lx' | 'ly' | 'lz'>, yaw: number, tilt: number, radius: number): Projected {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = p.lx * cy + p.lz * sy;
  const z1 = -p.lx * sy + p.lz * cy;
  const y1 = p.ly;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const y2 = y1 * ct - z1 * st;
  const z2 = y1 * st + z1 * ct;
  return { x: x1 * radius, y: -y2 * radius * 0.92, facing: z2, angle: Math.atan2(-y2, x1) };
}

/**
 * Paper of a wrapped bouquet: two fanned back sheets rising behind the flowers, and two front flaps
 * that cross over the stems and gather at the binding (the way a florist wraps). Shared by the live
 * stage and the static poster on the home page.
 */
export function paperPaths(cx: number, cy: number, R: number, B: number) {
  // A tenth of a unit is below a device pixel at any size the paper is drawn; full doubles only
  // add bytes to the page.
  const x = (k: number, dx = 0) => +(cx + R * k + dx).toFixed(1);
  const y = (k: number) => +(cy + R * k).toFixed(1);
  const b = +B.toFixed(1);
  return {
    backOuter: `M${x(0, -12)} ${b} L${x(-1.24)} ${y(-0.32)} Q${x(-0.78)} ${y(-1.5)} ${x(-0.04)} ${y(-1.26)} Q${x(0.58)} ${y(-1.52)} ${x(1.12)} ${y(-0.56)} L${x(0, 12)} ${b}Z`,
    backInner: `M${x(0, -10)} ${b} L${x(-1.06)} ${y(-0.5)} Q${x(-0.42)} ${y(-1.36)} ${x(0.22)} ${y(-1.18)} Q${x(0.86)} ${y(-1.12)} ${x(1.2)} ${y(-0.22)} L${x(0, 10)} ${b}Z`,
    flapLeft: `M${x(0, 10)} ${b} L${x(-1.14)} ${y(0.1)} C${x(-0.84)} ${y(0.42)} ${x(-0.2)} ${y(0.52)} ${x(0.44)} ${y(0.4)}Z`,
    flapRight: `M${x(0, -10)} ${b} L${x(1.14)} ${y(0.08)} C${x(0.82)} ${y(0.38)} ${x(0.22)} ${y(0.5)} ${x(-0.4)} ${y(0.34)}Z`,
    flapLeftEdge: `M${x(-1.14)} ${y(0.1)} C${x(-0.84)} ${y(0.42)} ${x(-0.2)} ${y(0.52)} ${x(0.44)} ${y(0.4)}`,
    flapRightEdge: `M${x(1.14)} ${y(0.08)} C${x(0.82)} ${y(0.38)} ${x(0.22)} ${y(0.5)} ${x(-0.4)} ${y(0.34)}`,
  };
}

/** SVG transform of one flower head at its projected position (`size` already includes its scale). */
export function headTransform(pr: Projected, x: number, y: number, size: number, tall: boolean, spin: number): string {
  if (tall) {
    const out = (pr.angle * 180) / Math.PI;
    const blended = out + (-90 - out) * 0.35;
    return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(blended + 90).toFixed(1)}) scale(${(size * 0.95).toFixed(3)})`;
  }
  const ang = (pr.angle * 180) / Math.PI;
  const ratio = 0.5 + 0.5 * Math.max(0, pr.facing);
  return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${ratio.toFixed(3)} 1) rotate(${(-ang + (spin * 180) / Math.PI).toFixed(1)}) scale(${size.toFixed(3)})`;
}

/** Stem curve from a head down to the binding. */
export function stemPathD(cx: number, x: number, y: number, prx: number, B: number): string {
  return `M${x.toFixed(1)} ${y.toFixed(1)}Q${(cx + prx * 0.35).toFixed(1)} ${(B - 60).toFixed(1)} ${(cx + prx * 0.04).toFixed(1)} ${B.toFixed(1)}`;
}
