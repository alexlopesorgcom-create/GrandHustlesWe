import { describe, expect, it } from 'vitest';
import {
  ACCENTS,
  COLOURS,
  COLOUR_HEX,
  DEFAULT_LOOK,
  FASHION_COPY,
  GARMENT,
  GARMENTS,
  LAYERS,
  accentsOf,
  garmentTones,
  isCompatible,
  lookCode,
  lookPrice,
  lookQuery,
  parseLook,
  pieceWith,
  randomLook,
  type GarmentId,
  type Look,
  type Piece,
} from '../lib/lab/fashion';

/** Deterministic numbers in [0, 1). */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const piecesOf = (layer: (typeof LAYERS)[number]): Piece[] =>
  (GARMENTS[layer] as readonly GarmentId[]).flatMap((g): Piece[] => (GARMENT[g].colours.length ? GARMENT[g].colours.map((colour) => ({ garment: g, colour })) : [{ garment: g, colour: null }]));

describe('Trazo looks (Experience Lab, fictional studio)', () => {
  it('only uses known colours, and every garment belongs to its layer', () => {
    for (const l of LAYERS) {
      for (const g of GARMENTS[l] as readonly GarmentId[]) {
        expect(GARMENT[g].layer).toBe(l);
        for (const c of GARMENT[g].colours) expect(COLOUR_HEX[c]).toMatch(/^#[0-9a-f]{6}$/);
      }
      // The default look is the first garment of each layer, so the first paint shows it.
      expect(DEFAULT_LOOK[l].garment).toBe(GARMENTS[l][0]);
    }
    expect(isCompatible(DEFAULT_LOOK)).toBe(true);
  });

  it('prices the look and gives every look its own code', () => {
    expect(lookPrice(DEFAULT_LOOK)).toBe(34000 + 12000 + 11000 + 16000);
    expect(lookPrice({ ...DEFAULT_LOOK, outer: { garment: 'none', colour: null } })).toBe(12000 + 11000 + 16000);
    expect(lookCode(DEFAULT_LOOK)).toBe('TRZ-TCA-KEC-PCH-LBK');
    const codes = new Set<string>();
    let n = 0;
    for (const outer of piecesOf('outer'))
      for (const top of piecesOf('top'))
        for (const bottom of piecesOf('bottom'))
          for (const shoes of piecesOf('shoes')) {
            codes.add(lookCode({ outer, top, bottom, shoes }));
            n++;
          }
    expect(codes.size).toBe(n);
    expect(n).toBeGreaterThan(30000);
  });

  it('keeps the colour when the new garment is made in it', () => {
    expect(pieceWith('blazer', 'navy')).toEqual({ garment: 'blazer', colour: 'navy' });
    // Jeans are not made in camel: they take their own default.
    expect(pieceWith('jeans', 'camel')).toEqual({ garment: 'jeans', colour: 'indigo' });
    expect(pieceWith('none', 'camel')).toEqual({ garment: 'none', colour: null });
  });

  it('allows one accent colour at most', () => {
    const olive: Look = { ...DEFAULT_LOOK, top: { garment: 'knit', colour: 'olive' } };
    expect(accentsOf(olive)).toEqual(['olive']);
    expect(isCompatible(olive)).toBe(true);
    // The same accent twice is still one accent.
    expect(isCompatible({ ...olive, bottom: { garment: 'skirt', colour: 'olive' } })).toBe(true);
    const clash: Look = { ...olive, bottom: { garment: 'skirt', colour: 'rust' } };
    expect(accentsOf(clash)).toEqual(['olive', 'rust']);
    expect(isCompatible(clash)).toBe(false);
  });

  it('makes random looks that keep the rule and change something', () => {
    const random = seeded(42);
    let current = DEFAULT_LOOK;
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const look = randomLook(random, current);
      expect(isCompatible(look)).toBe(true);
      expect(lookCode(look)).not.toBe(lookCode(current));
      expect(new Set(LAYERS.map((l) => look[l].colour).filter(Boolean)).size).toBeGreaterThanOrEqual(2);
      for (const l of LAYERS) {
        const spec = GARMENT[look[l].garment];
        expect(spec.layer).toBe(l);
        if (spec.colours.length) expect(spec.colours).toContain(look[l].colour);
      }
      seen.add(lookCode(look));
      current = look;
    }
    // Variety, not the same few looks.
    expect(seen.size).toBeGreaterThan(250);
    // The same seed gives the same look.
    expect(randomLook(seeded(7))).toEqual(randomLook(seeded(7)));
  });

  it('keeps a look in a link, and falls back for anything unknown', () => {
    const look: Look = { outer: { garment: 'none', colour: null }, top: { garment: 'tee', colour: 'sky' }, bottom: { garment: 'jeans', colour: 'black' }, shoes: { garment: 'sneaker', colour: 'white' } };
    expect(parseLook(new URLSearchParams(lookQuery(look)))).toEqual(look);
    expect(parseLook(new URLSearchParams(''))).toEqual(DEFAULT_LOOK);
    // Unknown garment: default piece. Colour it is not made in: its own default colour.
    const odd = parseLook(new URLSearchParams('outer=cape.red&top=shirt.olive&bottom=jeans&shoes=boot.sand'));
    expect(odd.outer).toEqual(DEFAULT_LOOK.outer);
    expect(odd.top).toEqual({ garment: 'shirt', colour: 'white' });
    expect(odd.bottom).toEqual({ garment: 'jeans', colour: 'indigo' });
    expect(odd.shoes).toEqual({ garment: 'boot', colour: 'sand' });
    // A garment from another layer is not accepted.
    expect(parseLook(new URLSearchParams('top=jeans.indigo')).top).toEqual(DEFAULT_LOOK.top);
  });

  it('draws seams darker on light cloth and lighter on dark cloth', () => {
    const lum = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
    const ecru = garmentTones(COLOUR_HEX.ecru);
    expect(lum(ecru.line)).toBeLessThan(lum(COLOUR_HEX.ecru));
    expect(lum(ecru.stitch)).toBeLessThan(lum(COLOUR_HEX.ecru));
    const black = garmentTones(COLOUR_HEX.black);
    expect(lum(black.stitch)).toBeGreaterThan(lum(COLOUR_HEX.black));
  });

  it('names every garment and colour in both languages', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = FASHION_COPY[lang];
      for (const c of COLOURS) expect(t.colours[c]).toBeTruthy();
      for (const l of LAYERS) for (const g of GARMENTS[l] as readonly GarmentId[]) expect(t.garments[g]).toBeTruthy();
      expect(t.summary(DEFAULT_LOOK)).toMatch(lang === 'es' ? /gabardina camel.*y mocasín negro/ : /camel trench coat.*and black loafers/);
      expect(t.advice('Oliva', 'Óxido')).toMatch(/oliva|óxido/);
      expect(t.priceNote).toMatch(/ficticios|Fictional/);
    }
    expect(ACCENTS).toHaveLength(3);
  });
});
