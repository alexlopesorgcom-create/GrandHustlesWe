import { describe, expect, it } from 'vitest';
import {
  criticalDamping, cubicBezier, CURVES, damp, decideTier, ease, isSoftwareRendererName, explodeOffset, hashString, interpolatePoints, mapRange,
  pointInPolygon, polygonPerimeter, resampleOutline, samplePolygonArea, seeded, Spring, SPRINGS, viewportProgress, type Point,
} from '../src/index';

describe('easing', () => {
  it('matches endpoints and linear identity', () => {
    const linear = cubicBezier(0, 0, 1, 1);
    for (const t of [0, 0.1, 0.5, 0.9, 1]) expect(linear(t)).toBeCloseTo(t, 5);
    for (const curve of Object.values(ease)) {
      expect(curve(0)).toBe(0);
      expect(curve(1)).toBe(1);
    }
  });
  it('glide decelerates (front-loaded progress) and is monotonic', () => {
    expect(ease.glide(0.25)).toBeGreaterThan(0.5);
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const v = ease.glide(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
    expect(CURVES.seam).toHaveLength(4);
  });
});

describe('spring physics', () => {
  it('converges to the target and reports rest', () => {
    const s = new Spring(0, SPRINGS.gentle).set(100);
    let t = 0;
    while (!s.step(1 / 60) && t < 10) t += 1 / 60;
    expect(s.value).toBe(100);
    expect(t).toBeLessThan(3);
  });
  it('critically damped springs do not overshoot', () => {
    const k = 200;
    const s = new Spring(0, { stiffness: k, damping: criticalDamping(k, 1), mass: 1 }).set(1);
    let max = 0;
    for (let i = 0; i < 600; i++) {
      s.step(1 / 60);
      max = Math.max(max, s.value);
    }
    expect(max).toBeLessThanOrEqual(1.0005);
  });
  it('is frame-rate independent', () => {
    const a = new Spring(0, SPRINGS.snappy).set(1);
    const b = new Spring(0, SPRINGS.snappy).set(1);
    for (let i = 0; i < 30; i++) a.step(1 / 30);
    for (let i = 0; i < 120; i++) b.step(1 / 120);
    expect(a.value).toBeCloseTo(b.value, 3);
  });
  it('bouncy springs overshoot (intentional confirmation feel)', () => {
    const s = new Spring(0, SPRINGS.bouncy).set(1);
    let max = 0;
    for (let i = 0; i < 120; i++) {
      s.step(1 / 60);
      max = Math.max(max, s.value);
    }
    expect(max).toBeGreaterThan(1.05);
  });
});

describe('math', () => {
  it('maps ranges with clamping and damps frame-independently', () => {
    expect(mapRange(5, 0, 10, 0, 100)).toBe(50);
    expect(mapRange(15, 0, 10, 0, 100)).toBe(100);
    const one = damp(0, 1, 8, 1 / 30);
    const two = damp(damp(0, 1, 8, 1 / 60), 1, 8, 1 / 60);
    expect(one).toBeCloseTo(two, 10);
  });
  it('seeded PRNG is deterministic', () => {
    const a = seeded(hashString('bouquet'));
    const b = seeded(hashString('bouquet'));
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('geometry', () => {
  const square: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  it('point in polygon and perimeter', () => {
    expect(pointInPolygon([5, 5], square)).toBe(true);
    expect(pointInPolygon([15, 5], square)).toBe(false);
    expect(polygonPerimeter(square)).toBe(40);
  });
  it('resamples outlines evenly so different shapes can morph', () => {
    const pts = resampleOutline(square, 8);
    expect(pts).toHaveLength(8);
    expect(pts[1]).toEqual([5, 0]);
    expect(pts[2]).toEqual([10, 0]);
    const tri = resampleOutline([[0, 0], [10, 0], [5, 8]], 8);
    const mid = interpolatePoints(pts, tri, 0.5);
    expect(mid).toHaveLength(8);
    expect(() => interpolatePoints(pts, tri.slice(1), 0.5)).toThrow();
  });
  it('samples points strictly inside the polygon', () => {
    const rand = seeded(7);
    const pts = samplePolygonArea([[0, 0], [10, 0], [0, 10]], 200, rand);
    expect(pts).toHaveLength(200);
    expect(pts.every(([x, y]) => x + y <= 10)).toBe(true);
  });
  it('exploded views stagger parts and end at the full offset', () => {
    expect(explodeOffset({ offset: [0, 10, 0] }, 0)).toEqual([0, 0, 0]);
    expect(explodeOffset({ offset: [0, 10, 0] }, 1)).toEqual([0, 10, 0]);
    expect(explodeOffset({ offset: [0, 10, 0], delay: 0.5 }, 0.4)).toEqual([0, 0, 0]);
    expect(explodeOffset({ offset: [0, 10, 0], delay: 0.5 }, 0.75)[1]).toBeCloseTo(5);
  });
});

describe('scroll and device tiers', () => {
  it('viewport progress runs 0→1 as an element crosses the viewport', () => {
    expect(viewportProgress({ top: 1000, height: 500 }, 1000)).toBe(0);
    expect(viewportProgress({ top: -500, height: 500 }, 1000)).toBe(1);
    expect(viewportProgress({ top: 250, height: 500 }, 1000)).toBeCloseTo(0.5);
  });
  it('picks conservative tiers for weak devices and respects user preferences', () => {
    const base = { webgl: 2 as const, reducedMotion: false, coarsePointer: false, screenArea: 1_300_000, hardwareConcurrency: 8, deviceMemory: 8 };
    expect(decideTier(base)).toBe('high');
    expect(decideTier({ ...base, reducedMotion: true })).toBe('low');
    expect(decideTier({ ...base, saveData: true })).toBe('low');
    expect(decideTier({ ...base, webgl: 0 })).toBe('low');
    // WebGL only through a software rasterizer: static fallback, like no WebGL at all.
    expect(decideTier({ ...base, softwareRenderer: true })).toBe('low');
    expect(decideTier({ ...base, hardwareConcurrency: 2 })).toBe('low');
    expect(decideTier({ ...base, coarsePointer: true, hardwareConcurrency: 4, deviceMemory: 4 })).toBe('medium');
    expect(decideTier({ ...base, webgl: 1 })).toBe('medium');
  });

  it('recognises software rasterizers by their renderer string', () => {
    expect(isSoftwareRendererName('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)')).toBe(true);
    expect(isSoftwareRendererName('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
    expect(isSoftwareRendererName('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)')).toBe(true);
    expect(isSoftwareRendererName('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)')).toBe(false);
    expect(isSoftwareRendererName('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(false);
    expect(isSoftwareRendererName('Adreno (TM) 740')).toBe(false);
  });
});
