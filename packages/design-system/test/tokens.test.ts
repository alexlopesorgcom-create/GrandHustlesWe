import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { color, tokensToCss, ISOTIPO_LOWER, ISOTIPO_UPPER, ISOTIPO_BOX } from '../src/index';

/** WCAG 2.x relative luminance / contrast ratio. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
};

describe('design tokens', () => {
  it('tokens.css is generated from tokens.ts (run `npm run tokens` if this fails)', () => {
    const css = readFileSync(new URL('../src/css/tokens.css', import.meta.url), 'utf8');
    expect(css).toBe(tokensToCss());
  });

  it('text colours meet WCAG AA on their intended backgrounds', () => {
    const bg = color.obsidian[950];
    expect(contrast(color.platinum[100], bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(color.titanium[400], bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color.electric[400], bg)).toBeGreaterThanOrEqual(4.5);
    // Primary button: white label on electric-600 and on the hover colour electric-700.
    expect(contrast(color.porcelain[0], color.electric[600])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color.porcelain[0], color.electric[700])).toBeGreaterThanOrEqual(4.5);
    // Light theme body text.
    expect(contrast('#545b66', color.porcelain[50])).toBeGreaterThanOrEqual(4.5);
  });

  it('isotipo facets are closed, inside the box and 180° rotationally symmetric', () => {
    for (const p of [...ISOTIPO_UPPER, ...ISOTIPO_LOWER]) {
      expect(p[0]).toBeGreaterThanOrEqual(0);
      expect(p[0]).toBeLessThanOrEqual(ISOTIPO_BOX.width);
      expect(p[1]).toBeGreaterThanOrEqual(0);
      expect(p[1]).toBeLessThanOrEqual(ISOTIPO_BOX.height);
    }
    const rotated = ISOTIPO_UPPER.map(([x, y]) => `${ISOTIPO_BOX.width - x},${ISOTIPO_BOX.height - y}`).sort();
    expect(rotated).toEqual(ISOTIPO_LOWER.map(([x, y]) => `${x},${y}`).sort());
  });
});
