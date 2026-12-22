/**
 * The six SIGNATURE materials, with the words a visitor reads and the finish parameters the 3D
 * mark is actually rendered with (packages/three-engine `createMaterial`). The 2D isotipo paints
 * the same six materials in SVG, so both versions tell the same story.
 */
export type MaterialId = 'polished' | 'brushed' | 'glass' | 'carbon' | 'ceramic' | 'matte';

export interface MaterialSpec {
  id: MaterialId;
  name: { es: string; en: string };
  /** Real render parameters, short enough for a specimen label. */
  finish: { es: string; en: string };
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  polished: { id: 'polished', name: { es: 'Titanio pulido', en: 'Polished titanium' }, finish: { es: 'metalness 1 · roughness 0.1', en: 'metalness 1 · roughness 0.1' } },
  brushed: { id: 'brushed', name: { es: 'Platino cepillado', en: 'Brushed platinum' }, finish: { es: 'anisotropía 0.6 · roughness 0.32', en: 'anisotropy 0.6 · roughness 0.32' } },
  glass: { id: 'glass', name: { es: 'Cristal óptico', en: 'Optical glass' }, finish: { es: 'IOR 1.52 · dispersión 0.4', en: 'IOR 1.52 · dispersion 0.4' } },
  carbon: { id: 'carbon', name: { es: 'Fibra de carbono', en: 'Carbon fibre' }, finish: { es: 'sarga 2×2 · clearcoat 1', en: '2×2 twill · clearcoat 1' } },
  ceramic: { id: 'ceramic', name: { es: 'Cerámica', en: 'Ceramic' }, finish: { es: 'clearcoat 1 · sheen 0.15', en: 'clearcoat 1 · sheen 0.15' } },
  matte: { id: 'matte', name: { es: 'Grafito mate', en: 'Matte graphite' }, finish: { es: 'roughness 0.85 · sin reflejos', en: 'roughness 0.85 · no reflections' } },
};

export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];
