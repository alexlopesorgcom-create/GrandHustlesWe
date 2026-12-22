import { describe, expect, it } from 'vitest';
import {
  AUTOMOTIVE_COPY,
  CALIPERS,
  CAR_BASE_PRICE,
  DEFAULT_CAR,
  PAINTS,
  ROOFS,
  VIEWS,
  WHEELS,
  carCode,
  carPrice,
  carQuery,
  parseCar,
  parseView,
  type CarConfig,
} from '../lib/lab/automotive';

const all = (): CarConfig[] =>
  PAINTS.flatMap((paint) => WHEELS.flatMap((wheels) => CALIPERS.flatMap((caliper) => ROOFS.map((roof) => ({ paint, wheels, caliper, roof })))));

describe('Boreal GT configurator (Experience Lab, fictional brand)', () => {
  it('adds each option to the base price, and the roof is free', () => {
    expect(carPrice({ paint: 'graphite', wheels: 'aero', caliper: 'graphite', roof: 'glass' })).toBe(CAR_BASE_PRICE);
    expect(carPrice(DEFAULT_CAR)).toBe(CAR_BASE_PRICE + 120_000);
    expect(carPrice({ paint: 'pearl', wheels: 'forged', caliper: 'copper', roof: 'body' })).toBe(CAR_BASE_PRICE + 240_000 + 450_000 + 90_000);
    for (const roof of ROOFS) expect(carPrice({ ...DEFAULT_CAR, roof })).toBe(carPrice(DEFAULT_CAR));
  });

  it('gives every configuration its own code', () => {
    const codes = all().map(carCode);
    expect(new Set(codes).size).toBe(PAINTS.length * WHEELS.length * CALIPERS.length * ROOFS.length);
    expect(carCode(DEFAULT_CAR)).toBe('BGT-FJ-A21-GV');
    for (const c of codes) expect(c).toMatch(/^BGT-[A-Z]{2}-[A-Z]\d{2}-[A-Z]{2}$/);
  });

  it('reads back every configuration from its link', () => {
    for (const c of all()) expect(parseCar(new URLSearchParams(carQuery(c)))).toEqual(c);
  });

  it('falls back to the defaults for missing or unknown values', () => {
    expect(parseCar(new URLSearchParams())).toEqual(DEFAULT_CAR);
    expect(parseCar(new URLSearchParams('paint=gold&wheels=<img>&caliper=&roof=none'))).toEqual(DEFAULT_CAR);
    expect(parseCar(new URLSearchParams('paint=copper&wheels=forged'))).toEqual({ ...DEFAULT_CAR, paint: 'copper', wheels: 'forged' });
    expect(parseCar(new URLSearchParams('paint=constructor&roof=__proto__'))).toEqual(DEFAULT_CAR);
    expect(parseView(new URLSearchParams('view=side'))).toBe('side');
    expect(parseView(new URLSearchParams('view=inside'))).toBe('front');
    expect(parseView(new URLSearchParams('view=toString'))).toBe('front');
  });

  it('names every option and view, and says the car is fictional, in both languages', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = AUTOMOTIVE_COPY[lang];
      for (const p of PAINTS) {
        expect(t.paints[p]).toBeTruthy();
        expect(t.paintNotes[p].length).toBeGreaterThan(10);
      }
      for (const w of WHEELS) expect(t.wheelNames[w]).toBeTruthy();
      for (const c of CALIPERS) expect(t.calipers[c]).toBeTruthy();
      for (const r of ROOFS) expect(t.roofs[r]).toBeTruthy();
      for (const v of VIEWS) expect(t.views[v]).toBeTruthy();
      expect(t.priceNote).toMatch(lang === 'es' ? /ficticios/ : /fictional/i);
      // The text alternative to the 3D names the choices and the view.
      const said = t.describe({ paint: 'copper', wheels: 'forged', caliper: 'ice', roof: 'body' }, 'rear');
      expect(said).toContain(t.paints.copper);
      expect(said.toLowerCase()).toContain(t.views.rear.toLowerCase());
    }
  });
});
