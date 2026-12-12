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
