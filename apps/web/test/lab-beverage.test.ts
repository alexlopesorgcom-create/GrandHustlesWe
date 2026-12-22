import { describe, expect, it } from 'vitest';
import {
  BASES,
  BEVERAGE_COPY,
  BOTANICALS,
  BOTTLE_PRICE,
  CASE_SIZES,
  DEFAULT_TONIC,
  FIZZ,
  LABEL_MAX,
  MAX_BOTANICALS,
  SWEETNESS,
  bottlePrice,
  casePrice,
  hexToRgb,
  mixOklab,
  oklabToRgb,
  orderTotal,
  parseTonic,
  rgbToHex,
  rgbToOklab,
  sanitizeLabel,
  toggleBotanical,
  tonicCode,
  tonicColour,
  tonicQuery,
  type BotanicalId,
  type TonicConfig,
} from '../lib/lab/beverage';

/** Every subset of botanicals of size 0 to 3, in canonical order. */
function subsets(): BotanicalId[][] {
  const out: BotanicalId[][] = [];
  const n = BOTANICALS.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const s = BOTANICALS.filter((_, i) => mask & (1 << i));
    if (s.length <= MAX_BOTANICALS) out.push(s);
  }
  return out;
}

describe('Brote tonics (Experience Lab, fictional brand)', () => {
  it('converts sRGB to OKLab and back', () => {
    for (const hex of ['#000000', '#ffffff', '#a3173c', '#9bd16b', '#0f1a12', '#d6ecef']) {
      expect(rgbToHex(oklabToRgb(rgbToOklab(hexToRgb(hex))))).toBe(hex);
    }
    // White has lightness 1 and no chroma.
    const [L, a, b] = rgbToOklab(hexToRgb('#ffffff'));
    expect(L).toBeCloseTo(1, 4);
    expect(Math.abs(a) + Math.abs(b)).toBeLessThan(1e-4);
  });

  it('mixes colours in OKLab: a colour with itself is itself, weights pull the mix', () => {
    expect(mixOklab([{ hex: '#a3173c', weight: 1 }, { hex: '#a3173c', weight: 3 }])).toBe('#a3173c');
    const toRed = mixOklab([{ hex: '#a3173c', weight: 3 }, { hex: '#d6ecef', weight: 1 }]);
    const toPale = mixOklab([{ hex: '#a3173c', weight: 1 }, { hex: '#d6ecef', weight: 3 }]);
    expect(rgbToOklab(hexToRgb(toRed))[0]).toBeLessThan(rgbToOklab(hexToRgb(toPale))[0]);
    // Opposite hues average towards grey; keepChroma gives the colour back without changing lightness.
    const parts = [
      { hex: '#ef8c78', weight: 1 },
      { hex: '#6fb7a8', weight: 1 },
    ];
    const chroma = (h: string) => Math.hypot(rgbToOklab(hexToRgb(h))[1], rgbToOklab(hexToRgb(h))[2]);
    expect(chroma(mixOklab(parts, 1))).toBeGreaterThan(chroma(mixOklab(parts)) * 1.5);
    expect(Math.abs(rgbToOklab(hexToRgb(mixOklab(parts, 1)))[0] - rgbToOklab(hexToRgb(mixOklab(parts)))[0])).toBeLessThan(0.02);
  });

  it('colours the drink from its recipe, whatever the order of the botanicals', () => {
    const a = tonicColour({ base: 'spring', botanicals: ['lime', 'grapefruit'], sweet: 0 });
    const b = tonicColour({ base: 'spring', botanicals: ['grapefruit', 'lime'], sweet: 0 });
    expect(a).toEqual(b);
    for (const c of [a, tonicColour(DEFAULT_TONIC)]) {
      for (const hex of [c.hex, c.deep, c.light]) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.opacity).toBeGreaterThan(0);
      expect(c.opacity).toBeLessThanOrEqual(0.94);
      // The deep tone is darker than the drink, the surface lighter.
      const L = (h: string) => rgbToOklab(hexToRgb(h))[0];
      expect(L(c.deep)).toBeLessThan(L(c.hex));
      expect(L(c.light)).toBeGreaterThan(L(c.hex));
    }
    // Hibiscus is far less transparent than mineral water.
    expect(tonicColour({ base: 'hibiscus', botanicals: [], sweet: 0 }).opacity).toBeGreaterThan(tonicColour({ base: 'spring', botanicals: [], sweet: 0 }).opacity);
  });

  it('prices bottles, cases and the order', () => {
    expect(bottlePrice({ base: 'hibiscus', botanicals: ['lime', 'ginger'] })).toBe(BOTTLE_PRICE.hibiscus + 80);
    expect(casePrice({ base: 'spring', botanicals: [], size: 12 })).toBe(380 * 12);
    // 24 bottles at 8% less each, rounded to the cent.
    expect(casePrice({ base: 'hibiscus', botanicals: ['lime', 'ginger'], size: 24 })).toBe(Math.round(520 * 24 * 0.92));
    expect(orderTotal({ ...DEFAULT_TONIC, cases: 3 })).toBe(casePrice(DEFAULT_TONIC) * 3);
    for (const base of BASES) expect(casePrice({ base, botanicals: [], size: 24 })).toBeLessThan(2 * casePrice({ base, botanicals: [], size: 12 }));
  });

  it('gives every recipe its own code', () => {
    const codes = BASES.flatMap((base) => subsets().flatMap((botanicals) => SWEETNESS.flatMap((sweet) => FIZZ.map((fizz) => tonicCode({ base, botanicals, sweet, fizz })))));
    expect(new Set(codes).size).toBe(codes.length);
    expect(tonicCode(DEFAULT_TONIC)).toBe('BR-JM-LIJE-D1G2');
    expect(tonicCode({ base: 'spring', botanicals: [], sweet: 0, fizz: 0 })).toBe('BR-AM-SOLO-D0G0');
  });

  it('keeps at most three botanicals, in a stable order', () => {
    let list: BotanicalId[] = [];
    for (const b of ['lavender', 'lime', 'ginger', 'rosemary'] as const) list = toggleBotanical(list, b);
    expect(list).toEqual(['lime', 'ginger', 'lavender']);
    expect(toggleBotanical(list, 'lime')).toEqual(['ginger', 'lavender']);
  });

  it('reads back every order from its link', () => {
    const orders: TonicConfig[] = BASES.flatMap((base) =>
      subsets().map((botanicals, i) => ({
        base,
        botanicals,
        sweet: SWEETNESS[i % 3]!,
        fizz: FIZZ[(i + 1) % 3]!,
        label: i % 2 ? 'Edición verano' : '',
        size: CASE_SIZES[i % 2]!,
        cases: 1 + (i % 20),
      })),
    );
    for (const c of orders) expect(parseTonic(new URLSearchParams(tonicQuery(c)))).toEqual(c);
  });

  it('falls back to the defaults for missing or unknown values', () => {
    expect(parseTonic(new URLSearchParams())).toEqual(DEFAULT_TONIC);
    expect(parseTonic(new URLSearchParams('base=cola&bot=mint.basil&sweet=9&fizz=-1&size=6&cases=0'))).toEqual(DEFAULT_TONIC);
    expect(parseTonic(new URLSearchParams('bot=none')).botanicals).toEqual([]);
    expect(parseTonic(new URLSearchParams('bot=lime.lime.cucumber.ginger.rosemary')).botanicals).toEqual(['lime', 'cucumber', 'ginger']);
    expect(parseTonic(new URLSearchParams('cases=2.5')).cases).toBe(DEFAULT_TONIC.cases);
    expect(parseTonic(new URLSearchParams('cases=21')).cases).toBe(DEFAULT_TONIC.cases);
    expect(parseTonic(new URLSearchParams('base=constructor')).base).toBe(DEFAULT_TONIC.base);
  });

  it('cleans the label text: no markup, limited length', () => {
    const hostile = sanitizeLabel('<img src=x onerror=alert(1)>');
    expect(hostile).not.toMatch(/[<>=()"/]/);
    expect(hostile).toBe('img srcx onerroral');
    expect(sanitizeLabel('  Café   del  Sur ')).toBe('Café del Sur ');
    expect(Array.from(sanitizeLabel('a'.repeat(40)))).toHaveLength(LABEL_MAX);
    expect(sanitizeLabel('Ñandú & Co. ¡Sí!')).toBe('Ñandú & Co. Sí!');
    expect(parseTonic(new URLSearchParams(`label=${encodeURIComponent('  Terraza "Norte"  ')}`)).label).toBe('Terraza Norte');
  });

  it('names every option and says the brand is fictional, in both languages', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = BEVERAGE_COPY[lang];
      for (const b of BASES) {
        expect(t.bases[b]).toBeTruthy();
        expect(t.baseNotes[b].length).toBeGreaterThan(10);
      }
      for (const b of BOTANICALS) expect(t.botanicalNames[b]).toBeTruthy();
      expect(t.sweets).toHaveLength(3);
      expect(t.fizzes).toHaveLength(3);
      expect(t.priceNote).toMatch(lang === 'es' ? /ficticios/ : /fictional/i);
      expect(t.prepared(24)).toMatch(lang === 'es' ? /No se ha enviado/ : /Nothing was sent/);
      const said = t.describe({ ...DEFAULT_TONIC, botanicals: ['lime', 'ginger', 'lavender'] });
      expect(said.toLowerCase()).toContain(t.botanicalNames.lavender.toLowerCase());
      expect(said.toLowerCase()).toContain(t.bases.hibiscus.toLowerCase());
      // Reads as a sentence: no label repeated as its own value ("fizz: still fizz").
      expect(t.describe({ ...DEFAULT_TONIC, fizz: 0 })).not.toMatch(/gas sin gas|fizz still/i);
    }
  });
});
