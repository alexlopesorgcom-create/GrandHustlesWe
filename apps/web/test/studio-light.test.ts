import { describe, expect, it } from 'vitest';
import { beamBounds, beamsFor, lightAt, type Beam } from '../components/site/studio-light';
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
