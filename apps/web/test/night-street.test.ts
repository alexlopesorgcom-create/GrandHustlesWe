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
  type Rect,
} from '../components/site/night-street';

/**
 * The hero's night street (night-street.ts). The pictures themselves are checked in a browser; these
 * tests hold the geometry and the light the shaders are written against.
 */
// The hero as it is laid out at 1440 × 900: the mark's slot (189 px wide) under the 64 px bar.
const desktop = { frame: { w: 1440, h: 900 }, mark: { x: 625.5, y: 259, w: 189, h: 226.8 }, words: { x: 600, y: 474.5, w: 239.9, h: 17.6 }, bar: 64 };
// A phone (iPhone 13): a tall hero, the slot 156 px wide.
const phone = { frame: { w: 390, h: 957.2 }, mark: { x: 117, y: 152, w: 156, h: 187.2 }, words: { x: 75, y: 329.8, w: 239.9, h: 17.6 }, bar: 64 };

describe('night street: the scene', () => {
  const l = nightLayout(desktop.frame, desktop.mark, desktop.bar, LOOK, desktop.words);
  const heads = headsOf(l);
  const near = heads.filter((h) => !h.far);
  const far = heads.filter((h) => h.far);

  it('has no far lamp without the words to stand it by', () => {
    expect(nightLayout(desktop.frame, desktop.mark, desktop.bar).far).toBeNull();
  });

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

  it('puts a smaller post farther down the street, level with the words under the mark and right of them', () => {
    expect(l.far).not.toBeNull();
    expect(far).toHaveLength(2);
    const nearPole = project(l, { x: l.near.x, y: 0, z: l.near.z }).x;
    const w = desktop.words;
    for (const h of far) {
      const p = project(l, h);
      const b = lensBox(l, h);
      expect(Math.abs(p.y - (w.y + w.h / 2))).toBeLessThan(w.h);
      expect(p.x - b.hw).toBeGreaterThan(Math.max(w.x + w.w, desktop.mark.x + desktop.mark.w));
      expect(p.x + b.hw).toBeLessThan(nearPole);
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
    const p = nightLayout(phone.frame, phone.mark, phone.bar, LOOK, phone.words);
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
    const l = nightLayout(desktop.frame, desktop.mark, desktop.bar, LOOK, desktop.words);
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
    const l = nightLayout(desktop.frame, desktop.mark, desktop.bar, LOOK, desktop.words);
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
  const screens: Array<[string, { w: number; h: number }, Rect, Rect]> = [
    ['1440 × 900', { w: 1440, h: 900 }, { x: 625.5, y: 259, w: 189, h: 226.8 }, { x: 600, y: 474.5, w: 239.9, h: 17.6 }],
    ['1280 × 720', { w: 1280, h: 720 }, { x: 564.4, y: 194.6, w: 151.2, h: 181.4 }, { x: 520, y: 366.9, w: 239.9, h: 17.6 }],
    ['1920 × 1080', { w: 1920, h: 1080 }, { x: 846.6, y: 323.4, w: 226.8, h: 272.2 }, { x: 840, y: 581.9, w: 239.9, h: 17.6 }],
    ['2560 × 1440', { w: 2560, h: 1440 }, { x: 1155, y: 482.4, w: 250, h: 300 }, { x: 1160, y: 767.4, w: 239.9, h: 17.6 }],
    ['768 × 1024', { w: 768, h: 1024 }, { x: 284, y: 182.9, w: 200, h: 240 }, { x: 264, y: 410.9, w: 239.9, h: 17.6 }],
    ['iPhone 13', { w: 390, h: 957.2 }, { x: 117, y: 152, w: 156, h: 187.2 }, { x: 75, y: 329.8, w: 239.9, h: 17.6 }],
    ['Pixel 7', { w: 412, h: 959.7 }, { x: 123.6, y: 156.4, w: 164.8, h: 197.8 }, { x: 86, y: 344.3, w: 239.9, h: 17.6 }],
    ['360 × 740', { w: 360, h: 936 }, { x: 108, y: 146, w: 144, h: 172.8 }, { x: 60, y: 310.2, w: 239.9, h: 17.6 }],
  ];
  const nearTop = (l: NightLayout) => project(l, { x: l.near.x, y: l.near.height - l.eye, z: l.near.z });

  it('has its files in public/', () => {
    for (const still of Object.values(NIGHT_STILLS)) expect(existsSync(join(__dirname, '../public', still.src))).toBe(true);
  });

  it('sits exactly on the layout it was rendered at', () => {
    for (const still of Object.values(NIGHT_STILLS)) {
      const p = stillPlacement(still, nightLayout(still.frame, still.mark, still.bar, LOOK, still.words));
      expect(p.scale).toBeCloseTo(1, 9);
      expect(p.x).toBeCloseTo(0, 6);
      expect(p.y).toBeCloseTo(0, 6);
    }
  });

  it('stands the far lamp by the words on every desktop and tablet screen, and leaves it out on phones', () => {
    for (const [name, frame, mark, words] of screens) {
      const l = nightLayout(frame, mark, 64, LOOK, words);
      expect([name, l.far !== null]).toEqual([name, frame.w >= 700]);
    }
  });

  it('uses the tall picture on phones and the wide one on wider screens', () => {
    for (const [name, frame, mark, words] of screens) {
      const kind = stillFor(nightLayout(frame, mark, 64, LOOK, words));
      expect([name, kind]).toEqual([name, frame.w < 700 ? 'tall' : 'wide']);
    }
  });

  it('puts the post where the live scene stands it, at its scale, and covers the hero', () => {
    for (const [name, frame, mark, words] of screens) {
      const l = nightLayout(frame, mark, 64, LOOK, words);
      const still = NIGHT_STILLS[stillFor(l)];
      const p = stillPlacement(still, l);
      const r = nightLayout(still.frame, still.mark, still.bar, LOOK, still.words);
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
