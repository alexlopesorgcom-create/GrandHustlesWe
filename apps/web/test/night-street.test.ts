import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  emission,
  flakeCount,
  headsOf,
  lampOn,
  lensBox,
  lightAt,
  LOOK,
  NIGHT_STILLS,
  nightLayout,
  postGeometry,
  project,
  snowSeeds,
  stillFor,
  stillPlacement,
  type NightLayout,
} from '../components/site/night-street';

/**
 * The hero's night street (night-street.ts). The pictures themselves are checked in a browser; these
 * tests hold the geometry and the light the shaders are written against.
 */
// The hero as it is laid out at 1440 × 900: the mark's slot (297 px wide) under the 72 px bar.
const desktop = { frame: { w: 1440, h: 900 }, mark: { x: 571.5, y: 178, w: 297, h: 356.4 }, bar: 72 };
// A phone: a tall hero, the slot 242 px wide.
const phone = { frame: { w: 390, h: 1086 }, mark: { x: 74, y: 148, w: 242, h: 290.4 }, bar: 64 };

describe('night street: the scene', () => {
  const l = nightLayout(desktop.frame, desktop.mark, desktop.bar);
  const heads = headsOf(l);
  const near = heads.filter((h) => !h.far);
  const far = heads.filter((h) => h.far);

  it('stands the near post right of the mark, its heads under the bar and above the mark', () => {
    const pole = project(l, { x: l.near.x, y: 0, z: l.near.z });
    expect(pole.x).toBeGreaterThan(desktop.mark.x + desktop.mark.w);
    expect(pole.x).toBeLessThan(desktop.frame.w);
    expect(near).toHaveLength(2);
    for (const h of near) {
      const p = project(l, h);
      expect(p.y).toBeGreaterThan(desktop.bar);
      expect(p.y).toBeLessThan(desktop.mark.y);
    }
  });

  it('puts a smaller post farther down the street, between the mark and the near post', () => {
    expect(l.far).not.toBeNull();
    expect(far).toHaveLength(2);
    const nearPole = project(l, { x: l.near.x, y: 0, z: l.near.z }).x;
    for (const h of far) {
      const p = project(l, h);
      expect(p.x).toBeGreaterThan(desktop.mark.x + desktop.mark.w);
      expect(p.x).toBeLessThan(nearPole);
      // Farther away: lower in the frame and smaller than the near heads.
      expect(p.y).toBeGreaterThan(project(l, near[0]!).y);
      expect(lensBox(l, h).hw).toBeLessThan(lensBox(l, near[0]!).hw);
    }
  });

  it('sees the lenses from below, almost edge on, as the footage does', () => {
    for (const h of near) {
      const b = lensBox(l, h);
      expect(b.hh).toBeLessThan(b.hw / 3);
    }
  });

  it('aims each head down and a little out over the street', () => {
    const [left, right] = near;
    for (const h of heads) {
      expect(Math.hypot(...h.aim)).toBeCloseTo(1, 6);
      expect(h.aim[1]).toBeLessThan(-0.9);
    }
    expect(left!.aim[0]).toBeLessThan(0);
    expect(right!.aim[0]).toBeGreaterThan(0);
  });

  it('on a phone makes the post taller rather than the lamp and the snow bigger, and leaves the far post out', () => {
    const p = nightLayout(phone.frame, phone.mark, phone.bar);
    expect(p.near.height).toBeGreaterThan(LOOK.height);
    // Pixels per metre at the near post stay in proportion to the width.
    expect(p.f / p.near.z).toBeCloseTo(phone.frame.w * LOOK.scaleMax, 6);
    expect(p.far).toBeNull();
    // The post still reaches from under the bar to the foot of the frame.
    const top = project(p, { x: p.near.x, y: p.near.height - p.eye, z: p.near.z });
    const foot = project(p, { x: p.near.x, y: -p.eye, z: p.near.z });
    expect(top.y).toBeGreaterThan(phone.bar);
    expect(foot.y).toBeGreaterThan(phone.frame.h);
  });
});

describe('night street: the light', () => {
  it('shines down from the lens with a defined edge, and never above it', () => {
    expect(emission(1)).toBeGreaterThan(1);
    expect(emission(LOOK.cone[1])).toBeGreaterThan(0.75);
    expect(emission(LOOK.cone[0])).toBeLessThan(0.05);
    expect(emission(0)).toBe(0);
    expect(emission(-0.6)).toBe(0);
    let prev = -1;
    for (let c = -1; c <= 1.0001; c += 0.02) {
      const e = emission(c);
      expect(e).toBeGreaterThanOrEqual(prev - 1e-12);
      prev = e;
    }
  });

  it('lights the street under the lamp and leaves the air above it and far from it dark', () => {
    const l = nightLayout(desktop.frame, desktop.mark, desktop.bar);
    const heads = headsOf(l);
    const under = lightAt(heads, { x: l.near.x, y: -l.eye + 0.5, z: l.near.z });
    const aside = lightAt(heads, { x: l.near.x - 20, y: -l.eye + 0.5, z: l.near.z });
    const above = lightAt(heads, { x: l.near.x, y: l.near.height - l.eye + 2, z: l.near.z });
    expect(under).toBeGreaterThan(aside * 5);
    expect(under).toBeGreaterThan(above * 5);
  });

  it('comes on the way lamps do: one flash, a dip, then full', () => {
    expect(lampOn(0)).toBe(0);
    expect(lampOn(0.2)).toBeCloseTo(0.85, 6);
    expect(lampOn(0.33)).toBeLessThan(lampOn(0.2));
    expect(lampOn(0.66)).toBe(1);
    expect(lampOn(5)).toBe(1);
    for (let s = 0; s < 1; s += 0.01) {
      expect(lampOn(s)).toBeGreaterThanOrEqual(0);
      expect(lampOn(s)).toBeLessThanOrEqual(1);
    }
  });
});

describe('night street: the snow and the posts', () => {
  it('draws fewer flakes on phones and on mid-range devices', () => {
    expect(flakeCount('high', 390)).toBeLessThan(flakeCount('high', 1440));
    expect(flakeCount('medium', 1440)).toBeLessThan(flakeCount('high', 1440));
    expect(flakeCount('medium', 390)).toBeLessThan(flakeCount('medium', 1440));
  });

  it('seeds the same flakes on every visit, eight numbers each in [0, 1)', () => {
    const a = snowSeeds(500);
    const b = snowSeeds(500);
    expect(a).toHaveLength(4000);
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...a)).toBeLessThan(1);
    expect(Array.from(snowSeeds(8, 2))).not.toEqual(Array.from(snowSeeds(8, 3)));
  });

  it('builds both posts in front of the camera, with lenses that face the street', () => {
    const l = nightLayout(desktop.frame, desktop.mark, desktop.bar);
    const v = postGeometry(l);
    expect(v.length % 7).toBe(0);
    const materials = new Set<number>();
    let lensDown = 0;
    for (let i = 0; i < v.length; i += 7) {
      expect(v[i + 2]).toBeGreaterThan(0);
      const m = v[i + 6]!;
      materials.add(m);
      if (m >= 2 && v[i + 4] === -1) lensDown++;
    }
    expect([...materials].sort()).toEqual([0, 1, 2, 3]);
    // Two triangles per lens, three vertices each, four heads.
    expect(lensDown).toBe(4 * 2 * 3);
  });
});

describe('night street: the picture (no WebGL)', () => {
  // The hero as measured in a browser at these sizes (frame, mark slot, bar).
  const screens: Array<[string, { w: number; h: number }, { x: number; y: number; w: number; h: number }]> = [
    ['1440 × 900', { w: 1440, h: 900 }, { x: 571.5, y: 178.4, w: 297, h: 356.4 }],
    ['1280 × 720', { w: 1280, h: 754 }, { x: 521.2, y: 147.3, w: 237.6, h: 285.1 }],
    ['1920 × 1080', { w: 1920, h: 1080 }, { x: 781.8, y: 226.8, w: 356.4, h: 427.7 }],
    ['2560 × 1440', { w: 2560, h: 1440 }, { x: 1090, y: 381.2, w: 380, h: 456 }],
    ['iPhone 13', { w: 390, h: 1074 }, { x: 74.1, y: 146.5, w: 241.8, h: 290.2 }],
    ['Pixel 7', { w: 412, h: 1083 }, { x: 78.3, y: 150.6, w: 255.4, h: 306.5 }],
    ['360 × 740', { w: 360, h: 1044 }, { x: 68.4, y: 141, w: 223.2, h: 267.8 }],
  ];
  const nearTop = (l: NightLayout) => project(l, { x: l.near.x, y: l.near.height - l.eye, z: l.near.z });

  it('has its files in public/', () => {
    for (const still of Object.values(NIGHT_STILLS)) expect(existsSync(join(__dirname, '../public', still.src))).toBe(true);
  });

  it('sits exactly on the layout it was rendered at', () => {
    for (const still of Object.values(NIGHT_STILLS)) {
      const p = stillPlacement(still, nightLayout(still.frame, still.mark, still.bar));
      expect(p.scale).toBeCloseTo(1, 9);
      expect(p.x).toBeCloseTo(0, 6);
      expect(p.y).toBeCloseTo(0, 6);
    }
  });

  it('uses the tall picture on phones and the wide one on wider screens', () => {
    for (const [name, frame, mark] of screens) {
      const kind = stillFor(nightLayout(frame, mark, 64));
      expect([name, kind]).toEqual([name, frame.w < 700 ? 'tall' : 'wide']);
    }
  });

  it('puts the post where the live scene stands it, at its scale, and covers the hero', () => {
    for (const [name, frame, mark] of screens) {
      const l = nightLayout(frame, mark, 64);
      const still = NIGHT_STILLS[stillFor(l)];
      const p = stillPlacement(still, l);
      const r = nightLayout(still.frame, still.mark, still.bar);
      // A metre at the near post is as many pixels, and its top lands on the live one (within the
      // few pixels the picture may move to cover the hero).
      expect((p.scale * r.f) / r.near.z).toBeCloseTo(l.f / l.near.z, 6);
      const a = nearTop(l);
      const b = nearTop(r);
      expect([name, Math.abs(p.x + b.x * p.scale - a.x) < 8, Math.abs(p.y + b.y * p.scale - a.y) < 8]).toEqual([name, true, true]);
      // The picture covers the whole hero.
      const right = p.x + still.frame.w * p.scale;
      const bottom = p.y + still.frame.h * p.scale;
      expect([name, p.x <= 0, right >= frame.w, p.y <= 0, bottom >= frame.h]).toEqual([name, true, true, true, true]);
    }
  });
});
