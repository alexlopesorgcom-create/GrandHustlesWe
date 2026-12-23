import { describe, expect, it } from 'vitest';
import { beamBounds, beamsFor, lightAt, streetFor, type Beam } from '../components/site/studio-light';
import { Words } from '../components/site/Emph';

/**
 * The studio light over the mark: the dust is drawn only where the beams are, so the geometry the
 * beams are painted with and the light the dust reads must agree.
 */
const mark = { x: 800, y: 150, w: 470, h: 564 };

describe('studio light', () => {
  it('hangs two lamps above the mark, one on each side, and lands both beams at its foot', () => {
    const [left, right] = beamsFor(mark);
    expect(left!.ax).toBeLessThan(mark.x + mark.w / 2);
    expect(right!.ax).toBeGreaterThan(mark.x + mark.w / 2);
    for (const b of [left!, right!]) {
      expect(b.ay).toBeLessThan(mark.y);
      expect(b.by).toBeCloseTo(mark.y + mark.h * 0.93);
    }
    // A slot whose mark stands higher (the evolution scene) moves the landing point with it.
    expect(beamsFor(mark, 0.81)[0]!.by).toBeCloseTo(mark.y + mark.h * 0.81);
  });

  it('lights the mark and leaves the space beside it, above the lamps and under the floor dark', () => {
    const beams = beamsFor(mark);
    const cx = mark.x + mark.w / 2;
    expect(lightAt(beams, cx, mark.y + mark.h * 0.5)).toBeGreaterThan(0.2);
    expect(lightAt(beams, mark.x - mark.w, mark.y + mark.h * 0.5)).toBe(0);
    expect(lightAt(beams, cx, beams[0]!.ay - 10)).toBe(0);
    expect(lightAt(beams, cx, mark.y + mark.h * 0.93 + 10)).toBe(0);
  });

  it('is brightest on a beam axis and fades towards its edges', () => {
    const [b] = beamsFor(mark);
    const y = (b!.ay + b!.by) / 2;
    const axisX = (b!.ax + b!.bx) / 2;
    const onAxis = lightAt([b!], axisX, y);
    const offAxis = lightAt([b!], axisX + (b!.aw + b!.bw) / 4, y);
    expect(onAxis).toBeGreaterThan(offAxis);
    expect(offAxis).toBeGreaterThan(0);
  });

  it('keeps the dust box inside the frame it fills', () => {
    const box = beamBounds(beamsFor(mark), 1440, 900);
    expect(box.x0).toBeGreaterThanOrEqual(0);
    expect(box.y0).toBe(0); // the lamps hang above the top of the hero
    expect(box.x1).toBeLessThanOrEqual(1440);
    expect(box.y1).toBeCloseTo(mark.y + mark.h * 0.93);
  });
});

describe('street light (the hero)', () => {
  // The hero's slot, centred in a 1440-wide window.
  const slot = { x: 555, y: 180, w: 330, h: 396 };
  const cx = slot.x + slot.w / 2;

  it('stands a lamp post beside the mark, its heads above it and its near light on it', () => {
    const { beams, posts } = streetFor(slot, 1440);
    const post = posts[0]!;
    expect(post.x).toBeGreaterThan(slot.x + slot.w);
    expect(post.top).toBeLessThan(slot.y);
    expect(post.floor).toBeCloseTo(slot.y + slot.h * 0.93);
    expect(lightAt(beams, cx, slot.y + slot.h * 0.5)).toBeGreaterThan(0.2);
    // Above the heads and under the street there is no beam light.
    expect(lightAt(beams, cx, post.top - 10)).toBe(0);
    expect(lightAt(beams, cx, post.floor + 10)).toBe(0);
  });

  it('puts a smaller, dimmer post farther down the street when there is room for it', () => {
    const { beams, posts } = streetFor(slot, 1440);
    expect(posts).toHaveLength(2);
    const [near, far] = posts;
    expect(far!.x).toBeLessThan(slot.x);
    expect(far!.head).toBeLessThan(near!.head);
    expect(far!.floor).toBeLessThan(near!.floor); // farther away: its foot is higher in the frame
    // The same distance into each beam: the far lamp gives less light.
    const into = (b: Beam, s: number) => lightAt([b], b.ax + (b.bx - b.ax) * s, b.ay + (b.by - b.ay) * s);
    expect(into(beams[2]!, 0.4)).toBeLessThan(into(beams[0]!, 0.4));
  });

  it('keeps the near head inside a phone-sized frame and leaves the far post out', () => {
    const phone = { x: 74, y: 150, w: 242, h: 290 };
    const { posts } = streetFor(phone, 390);
    expect(posts).toHaveLength(1);
    const post = posts[0]!;
    expect(post.x).toBeLessThanOrEqual(390 - 0.1 * phone.w + 1e-9);
    expect(post.x - post.arm).toBeGreaterThan(0);
    expect(post.x - post.arm).toBeLessThan(390);
  });

  it('is dark past a beam’s reach, where the drawn beam has faded out', () => {
    const b: Beam = { ax: 0, ay: 0, bx: 600, by: 400, aw: 5, bw: 200 };
    // A direction inside the beam that stays above its floor line for a long way.
    const angle = Math.atan2(400, 600) - 0.5 * Math.atan2(200, Math.hypot(600, 400));
    const at = (r: number) => lightAt([b], r * Math.cos(angle), r * Math.sin(angle));
    expect(at(700)).toBeGreaterThan(0);
    expect(at(760)).toBe(0);
  });
});

describe('Words', () => {
  it('splits a title into indexed words and keeps the starred phrase in italic', () => {
    const el = Words({ text: 'The ordinary was *only the starting point.*' });
    const parts = (el.props as { children: Array<{ type: unknown; props: { children: unknown } }> }).children;
    // Two chunks: the plain words, then the emphasis.
    expect(parts).toHaveLength(2);
    expect(parts[1]!.type).toBe('em');
    const words = JSON.stringify(parts);
    for (const [i, w] of ['The', 'ordinary', 'was', 'only', 'the', 'starting', 'point.'].entries()) {
      expect(words).toContain(`"--i":${i}`);
      expect(words).toContain(`"children":"${w}"`);
    }
  });
});
