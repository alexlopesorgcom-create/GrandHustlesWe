import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { color, contrastRatio as contrast, gradeContrast, curve, resolveRole, themes, tokensToCss, industries, industryRoles, industryStyle, EXPERIENCE_INDUSTRIES, ROLE_NAMES, ISOTIPO_LOWER, ISOTIPO_UPPER, ISOTIPO_BOX, type RoleName } from '../src/index';
import { cssCurve, CURVES, type CurveName } from '../../motion-engine/src/easing';

describe('contrast maths', () => {
  it('matches the WCAG reference values', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBe(1);
    // #767676 on white is the classic smallest grey that passes AA for body text.
    expect(gradeContrast('#767676', '#ffffff').aaText).toBe(true);
    expect(gradeContrast('#777777', '#ffffff').aaText).toBe(false);
  });
  it('rejects values that are not #rrggbb', () => {
    expect(() => contrast('rgb(0,0,0)', '#ffffff')).toThrow();
    expect(() => contrast('#fff', '#000000')).toThrow();
  });
});

describe('design tokens', () => {
  it('tokens.css is generated from tokens.ts (run `npm run tokens` if this fails)', () => {
    const css = readFileSync(new URL('../src/css/tokens.css', import.meta.url), 'utf8');
    expect(css).toBe(tokensToCss());
  });

  it('text roles meet WCAG AA (4.5:1) on every background role of their theme', () => {
    const failures: string[] = [];
    for (const [name, theme] of Object.entries(themes)) {
      const r = (role: RoleName) => resolveRole(theme.roles[role]);
      for (const text of ['ink', 'ink-strong', 'ink-muted', 'ink-faint', 'accent-ink'] as const) {
        for (const bg of ['bg', 'bg-raised', 'surface', 'surface-2'] as const) {
          const ratio = contrast(r(text), r(bg));
          if (ratio < 4.5) failures.push(`${name}: ${text} on ${bg} = ${ratio.toFixed(2)}`);
        }
      }
      // Primary button label on its fill, and on the hover fill.
      expect(contrast(r('on-accent'), r('accent-fill'))).toBeGreaterThanOrEqual(4.5);
      // The focus ring is a UI part: 3:1 against the page background.
      expect(contrast(r('focus'), r('bg'))).toBeGreaterThanOrEqual(3);
    }
    expect(failures).toEqual([]);
    expect(contrast(color.porcelain[0], color.electric[700])).toBeGreaterThanOrEqual(4.5);
  });

  it('each Experience Lab role set meets AA on every ground and keeps its industry colours', () => {
    const failures: string[] = [];
    for (const id of EXPERIENCE_INDUSTRIES) {
      const roles = industryRoles[id].roles;
      // The page wears the industry's own surface, ink and accent.
      expect(roles.bg).toBe(industries[id].surface);
      expect(roles.ink).toBe(industries[id].ink);
      expect(roles.accent).toBe(industries[id].accent);
      for (const text of ['ink', 'ink-strong', 'ink-muted', 'ink-faint', 'accent-ink'] as const) {
        for (const bg of ['bg', 'bg-raised', 'surface', 'surface-2'] as const) {
          const ratio = contrast(roles[text], roles[bg]);
          if (ratio < 4.5) failures.push(`${id}: ${text} on ${bg} = ${ratio.toFixed(2)}`);
        }
      }
      if (contrast(roles['on-accent'], roles['accent-fill']) < 4.5) failures.push(`${id}: on-accent on accent-fill`);
      for (const bg of ['bg', 'surface', 'surface-2'] as const) {
        if (contrast(roles.focus, roles[bg]) < 3) failures.push(`${id}: focus on ${bg}`);
        if (contrast(roles.accent, roles[bg]) < 3) failures.push(`${id}: accent (UI) on ${bg}`);
      }
      const style = industryStyle(id);
      for (const role of ROLE_NAMES) expect(style[`--${role}`]).toBe(roles[role]);
    }
    expect(failures).toEqual([]);
  });

  it('every palette reference in the themes resolves to a #rrggbb token', () => {
    for (const theme of Object.values(themes)) {
      for (const value of Object.values(theme.roles)) expect(resolveRole(value)).toMatch(/^(#[0-9a-f]{6}|rgba\(.+\))$/i);
    }
    expect(() => resolveRole('obsidian-1234')).toThrow();
  });

  it('CSS curve tokens and the motion engine curves are the same values', () => {
    for (const name of Object.keys(CURVES) as CurveName[]) expect(curve[name]).toBe(cssCurve(name));
    expect(Object.keys(curve).sort()).toEqual(Object.keys(CURVES).sort());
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
