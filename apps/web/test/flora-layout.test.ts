import { describe, expect, it } from 'vitest';
import { headTransform, layoutBouquet, paperPaths, project, stemPathD, type StemInstance } from '../components/flora/layout';

/**
 * Geometry shared by the live bouquet builder (/lab/flora) and the static poster on the home page.
 * Both draw from these helpers, so the poster can never show a bouquet the builder would not make.
 */

const stem = (key: string, role: StemInstance['role'], species: StemInstance['species'] = 'rose'): StemInstance => ({
  key,
  productId: key.split('#')[0]!,
  species,
  role,
  palette: { petal: '#e8b4b8', shade: '#c98a91', center: '#f3d9a4' },
  scale: 1,
});

const bouquet = (focal: number, fillers = 2, greens = 2): StemInstance[] => [
  ...Array.from({ length: focal }, (_, i) => stem(`rose#${i}`, 'focal')),
  ...Array.from({ length: fillers }, (_, i) => stem(`gyp#${i}`, 'filler', 'gypsophila')),
  ...Array.from({ length: greens }, (_, i) => stem(`euc#${i}`, 'greenery', 'eucalyptus')),
];

const angle = (a: { lx: number; ly: number; lz: number }, b: { lx: number; ly: number; lz: number }) =>
  Math.acos(Math.min(1, a.lx * b.lx + a.ly * b.ly + a.lz * b.lz));

describe('bouquet layout', () => {
  it('is deterministic and places every stem on the unit dome', () => {
    const a = layoutBouquet(bouquet(7));
    const b = layoutBouquet(bouquet(7));
    expect(a).toEqual(b);
    expect(a).toHaveLength(11);
    for (const s of a) expect(Math.hypot(s.lx, s.ly, s.lz)).toBeCloseTo(1, 9);
  });

  it('keeps greenery on the rim, below the flowers', () => {
    const placed = layoutBouquet(bouquet(9));
    const lowestFlower = Math.min(...placed.filter((s) => s.role !== 'greenery').map((s) => s.ly));
    for (const g of placed.filter((s) => s.role === 'greenery')) expect(g.ly).toBeLessThan(lowestFlower);
  });

  it('only nudges the stems that keep their turn in the spiral when one flower is added', () => {
    const before = layoutBouquet(bouquet(8));
    const after = layoutBouquet(bouquet(9));
    let kept = 0;
    before.forEach((s, i) => {
      const j = after.findIndex((t) => t.key === s.key);
      if (s.role !== 'greenery' && j !== i) return; // a filler that moved one turn along the spiral
      kept++;
      expect(angle(s, after[j]!), s.key).toBeLessThan(0.3);
    });
    expect(kept).toBeGreaterThanOrEqual(before.length - 2);
  });
});

describe('poster and builder drawing helpers', () => {
  it('draws each stem from its head down to the binding', () => {
    const d = stemPathD(300, 250, 180, -40, 520);
    expect(d.startsWith('M250.0 180.0Q')).toBe(true);
    expect(d.endsWith(' 298.4 520.0')).toBe(true);
  });

  it('foreshortens heads that turn away and leaves tall stems unsquashed', () => {
    const facing = project({ lx: 0, ly: 0, lz: 1 }, 0, 0, 100);
    const away = project({ lx: 0, ly: 0, lz: -1 }, 0, 0, 100);
    expect(headTransform(facing, 0, 0, 1, false, 0)).toContain('scale(1.000 1)');
    expect(headTransform(away, 0, 0, 1, false, 0)).toContain('scale(0.500 1)');
    expect(headTransform(facing, 0, 0, 1, true, 0)).not.toMatch(/scale\([\d.]+ 1\)/);
  });

  it('wraps the paper from the binding: back sheets rise above the dome, flaps gather at the binding', () => {
    const cx = 300;
    const cy = 260;
    const R = 140;
    const B = 560;
    const p = paperPaths(cx, cy, R, B);
    const ys = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)? (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys(p.backOuter))).toBeLessThan(cy - R);
    expect(Math.min(...ys(p.backInner))).toBeLessThan(cy - R);
    for (const flap of [p.flapLeft, p.flapRight, p.backOuter, p.backInner]) expect(flap.startsWith('M') && flap.includes(` ${B} `)).toBe(true);
    expect(p.flapLeftEdge.startsWith('M') && p.flapRightEdge.startsWith('M')).toBe(true);
  });
});
