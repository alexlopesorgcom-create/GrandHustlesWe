import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISOTIPO_SEAM, ISOTIPO_SEAM_NORMAL, MATERIAL_IDS, MATERIALS, type MaterialId } from '../../design-system/src/index';
import { createMaterial, MATERIAL_LABELS, type MaterialName } from '../src/materials';
import { SEAM_NORMAL } from '../src/isotipo';

/**
 * The material specimen on the home page prints "the real finish parameters" of each material.
 * These tests hold the captions to the materials the 3D mark is rendered with, so a change of
 * roughness or anisotropy cannot leave the page saying something else.
 */

// The 3D twin of each specimen material.
const RENDERED_AS: Record<MaterialId, MaterialName> = {
  polished: 'polishedTitanium',
  brushed: 'brushedPlatinum',
  glass: 'opticalGlass',
  carbon: 'carbonFiber',
  ceramic: 'ceramic',
  matte: 'matteGraphite',
};

// Parameter names as a caption writes them (Spanish or English) → the material property.
const PARAMETERS: Array<[RegExp, 'metalness' | 'roughness' | 'anisotropy' | 'ior' | 'dispersion' | 'clearcoat' | 'sheen' | 'transmission']> = [
  [/metalness (\d+(?:\.\d+)?)/, 'metalness'],
  [/roughness (\d+(?:\.\d+)?)/, 'roughness'],
  [/(?:anisotropía|anisotropy) (\d+(?:\.\d+)?)/, 'anisotropy'],
  [/IOR (\d+(?:\.\d+)?)/, 'ior'],
  [/(?:dispersión|dispersion) (\d+(?:\.\d+)?)/, 'dispersion'],
  [/clearcoat (\d+(?:\.\d+)?)/, 'clearcoat'],
  [/sheen (\d+(?:\.\d+)?)/, 'sheen'],
  [/(?:transmisión|transmission) (\d+(?:\.\d+)?)/, 'transmission'],
];

function statedParameters(caption: string) {
  const out: Array<[(typeof PARAMETERS)[number][1], number]> = [];
  for (const [re, key] of PARAMETERS) {
    const m = caption.match(re);
    if (m) out.push([key, Number(m[1])]);
  }
  return out;
}

// Brushed platinum and carbon fibre draw their maps on a 2D canvas. Node has no DOM, so the
// test gives them a canvas whose context accepts any call (gradients included) and draws nothing.
const realDocument = (globalThis as { document?: unknown }).document;
beforeAll(() => {
  const ctx: object = new Proxy(function () {}, { get: () => ctx, set: () => true, apply: () => ctx });
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  };
});
afterAll(() => {
  (globalThis as { document?: unknown }).document = realDocument;
});

describe('material specimen captions', () => {
  it('lists six distinct materials, each with a name and a finish in both languages', () => {
    expect(new Set(MATERIAL_IDS).size).toBe(6);
    for (const id of MATERIAL_IDS) {
      const spec = MATERIALS[id];
      expect(spec.id).toBe(id);
      for (const lang of ['es', 'en'] as const) {
        expect(spec.name[lang].length).toBeGreaterThan(2);
        expect(spec.finish[lang].length).toBeGreaterThan(2);
      }
    }
  });

  it('states numbers that are the real render parameters of the 3D material', () => {
    for (const id of MATERIAL_IDS) {
      const material = createMaterial(RENDERED_AS[id]);
      for (const lang of ['es', 'en'] as const) {
        const stated = statedParameters(MATERIALS[id].finish[lang]);
        expect(stated.length, `${id} (${lang}) states at least one parameter`).toBeGreaterThan(0);
        for (const [key, value] of stated) {
          expect(material[key], `${id} (${lang}): ${key}`).toBeCloseTo(value, 5);
        }
      }
      material.dispose();
    }
  });

  it('keeps the 3D engine labels in step with the materials too', () => {
    for (const name of Object.keys(MATERIAL_LABELS) as MaterialName[]) {
      const material = createMaterial(name);
      for (const [key, value] of statedParameters(MATERIAL_LABELS[name].note)) {
        expect(material[key], `${name}: ${key}`).toBeCloseTo(value, 5);
      }
      material.dispose();
    }
  });
});

describe('isotipo seam', () => {
  it('separates the 3D facets along the same seam the SVG uses (y flips between SVG and world)', () => {
    expect(SEAM_NORMAL.x).toBeCloseTo(ISOTIPO_SEAM_NORMAL[0], 6);
    expect(SEAM_NORMAL.y).toBeCloseTo(-ISOTIPO_SEAM_NORMAL[1], 6);
    // The normal is perpendicular to the seam line.
    const [[x1, y1], [x2, y2]] = ISOTIPO_SEAM;
    expect((x2 - x1) * ISOTIPO_SEAM_NORMAL[0] + (y2 - y1) * ISOTIPO_SEAM_NORMAL[1]).toBeCloseTo(0, 6);
  });
});
