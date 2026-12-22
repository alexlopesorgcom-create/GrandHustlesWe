/**
 * PROVISIONAL SHINOVARE isotipo — an "S" built from two interlocking facets separated by a
 * diagonal seam (33.69°). Designed for this project because the official vector was not
 * available (the previous deployment was unreachable). Replace with the official mark by
 * editing these two polygons; every SVG, CSS mask and 3D extrusion derives from them.
 *
 * Coordinate box: 100 × 120 units, stroke 18, outer chamfer 14, inner chamfer 6.
 */
export type Pt = [number, number];

export const ISOTIPO_BOX = { width: 100, height: 120 } as const;

export const ISOTIPO_UPPER: Pt[] = [
  [100, 0], [100, 18], [24, 18], [18, 24], [18, 45], [24, 51], [54, 51], [42, 69], [14, 69], [0, 55], [0, 14], [14, 0],
];

export const ISOTIPO_LOWER: Pt[] = [
  [58, 51], [86, 51], [100, 65], [100, 106], [86, 120], [0, 120], [0, 102], [76, 102], [82, 96], [82, 75], [76, 69], [46, 69],
];

/** The seam gap line, centred between the two facets (for light sweeps). */
export const ISOTIPO_SEAM: [Pt, Pt] = [
  [56, 51],
  [44, 69],
];

/**
 * Unit normal of the seam (isotipo coordinates, y down), pointing from the upper facet to the
 * lower one. Separations, sweeps and light lines all travel along it, in 2D and in 3D.
 */
export const ISOTIPO_SEAM_NORMAL: Pt = [18 / Math.hypot(18, 12), 12 / Math.hypot(18, 12)];

export const polygonToPath = (poly: Pt[]) => `M${poly.map(([x, y]) => `${x} ${y}`).join('L')}Z`;

export const ISOTIPO_PATHS = { upper: polygonToPath(ISOTIPO_UPPER), lower: polygonToPath(ISOTIPO_LOWER) };
