import { facetStills, heroStill, materialStills } from './mark';
import { coverStills } from './props';
import type { Still } from './types';

/** Every still of the site, by id (node scripts/render-stills.mjs <id>…). */
export const STILLS: Record<string, Still> = {
  hero: { widths: [1280, 1000, 760, 480], run: heroStill },
  facets: { widths: [960, 560], run: facetStills },
  covers: { widths: [720, 400], opaque: true, run: coverStills },
  materials: { widths: [640, 360], opaque: true, run: (ctx) => materialStills(ctx, { bench: '#0e1115', pool: '#1b2029' }) },
};
