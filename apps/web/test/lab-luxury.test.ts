import { describe, expect, it } from 'vitest';
import {
  BASE_PRICE,
  CASES,
  DEFAULT_WATCH,
  DIALS,
  LUXURY_COPY,
  PARTS,
  STRAPS,
  parseWatch,
  watchPrice,
  watchQuery,
  watchReference,
  type WatchConfig,
} from '../lib/lab/luxury';

const all = (): WatchConfig[] => CASES.flatMap((c) => DIALS.flatMap((d) => STRAPS.map((s) => ({ case: c, dial: d, strap: s }))));

describe('Maison Oblique · Calibre 33 (Experience Lab, fictional brand)', () => {
  it('prices the base watch and adds only the case and strap supplements', () => {
    expect(watchPrice(DEFAULT_WATCH)).toBe(BASE_PRICE);
    expect(watchPrice({ case: 'rose', dial: 'silver', strap: 'rubber' })).toBe(BASE_PRICE + 1_480_000 + 18_000);
    // The dial never changes the price.
    for (const d of DIALS) expect(watchPrice({ ...DEFAULT_WATCH, dial: d })).toBe(BASE_PRICE);
  });

  it('gives every configuration its own reference', () => {
    const refs = all().map(watchReference);
    expect(new Set(refs).size).toBe(CASES.length * DIALS.length * STRAPS.length);
    expect(watchReference(DEFAULT_WATCH)).toBe('OB33-ST-MN-CG');
    for (const r of refs) expect(r).toMatch(/^OB33-[A-Z]{2}-[A-Z]{2}-[A-Z]{2}$/);
  });

  it('reads back every configuration from its link', () => {
    for (const c of all()) expect(parseWatch(new URLSearchParams(watchQuery(c)))).toEqual(c);
  });

  it('falls back to the default for missing or unknown values', () => {
    expect(parseWatch(new URLSearchParams())).toEqual(DEFAULT_WATCH);
    expect(parseWatch(new URLSearchParams('case=gold&dial=<script>&strap=') )).toEqual(DEFAULT_WATCH);
    expect(parseWatch(new URLSearchParams('case=titanium&dial=nope'))).toEqual({ ...DEFAULT_WATCH, case: 'titanium' });
    // Inherited object keys are not options.
    expect(parseWatch(new URLSearchParams('case=constructor&strap=toString'))).toEqual(DEFAULT_WATCH);
  });

  it('has a name and an explanation for every part and option, in both languages', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = LUXURY_COPY[lang];
      for (const p of PARTS) {
        expect(t.part[p].name.length).toBeGreaterThan(1);
        expect(t.part[p].text.length).toBeGreaterThan(20);
      }
      for (const c of CASES) expect(t.cases[c]).toBeTruthy();
      for (const d of DIALS) expect(t.dials[d]).toBeTruthy();
      for (const s of STRAPS) expect(t.straps[s]).toBeTruthy();
      expect(t.priceNote).toMatch(lang === 'es' ? /ficticios/ : /fictional/i);
      expect(t.explodedAt(0)).not.toBe(t.explodedAt(100));
    }
  });
});
