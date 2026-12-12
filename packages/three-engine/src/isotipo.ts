import * as THREE from 'three';
import { samplePolygonArea, resampleOutline, seeded, type Point } from '@shinovare/motion-engine';
import { ISOTIPO_LOWER, ISOTIPO_UPPER, ISOTIPO_BOX } from '@shinovare/design-system';

/** Isotipo coordinates → world units: centred, y up, 2 units wide. */
const S = 2 / ISOTIPO_BOX.width;
const toWorld = ([x, y]: Point): Point => [(x - ISOTIPO_BOX.width / 2) * S, -(y - ISOTIPO_BOX.height / 2) * S];

/** Unit vector perpendicular to the seam, pointing from the upper facet toward the lower one. */
export const SEAM_NORMAL = new THREE.Vector2(18, -12).normalize();

export interface IsotipoModel {
  group: THREE.Group;
  upper: THREE.Mesh;
  lower: THREE.Mesh;
  seam: THREE.Mesh;
  /** Separate the facets along the seam (0 = closed, 1 = fully exploded). */
  setSeparation(t: number): void;
}

function facetGeometry(poly: Point[], depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(...toWorld(p))));
  const bevel = 0.045;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel * 1.2,
    bevelSize: bevel,
    bevelOffset: -bevel, // keep the silhouette exact so the seam gap stays open
    bevelSegments: 6,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createIsotipo(material: THREE.Material, opts: { depth?: number; seamColor?: number } = {}): IsotipoModel {
  const depth = opts.depth ?? 0.34;
  const group = new THREE.Group();
  const upper = new THREE.Mesh(facetGeometry(ISOTIPO_UPPER, depth), material);
  const lower = new THREE.Mesh(facetGeometry(ISOTIPO_LOWER, depth), material);
  group.add(upper, lower);

  // Seam light: a thin emissive blade living inside the gap.
  const [a, b] = [toWorld([56, 51]), toWorld([44, 69])];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const seam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.03, len * 1.02),
    new THREE.MeshBasicMaterial({ color: opts.seamColor ?? 0x6b8fff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  seam.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
  seam.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
  group.add(seam);

  return {
    group,
    upper,
    lower,
    seam,
    setSeparation(t: number) {
      const d = t * 0.55;
      upper.position.set(-SEAM_NORMAL.x * d, -SEAM_NORMAL.y * d, t * 0.35);
      lower.position.set(SEAM_NORMAL.x * d, SEAM_NORMAL.y * d, -t * 0.35);
      upper.rotation.z = t * 0.06;
      lower.rotation.z = t * 0.06;
    },
  };
}

/** Particle targets on/inside the isotipo (70 % area fill, 30 % crisp outline). */
export function isotipoParticleTargets(count: number, depth = 0.34, seed = 7): Float32Array {
  const rand = seeded(seed);
  const out = new Float32Array(count * 3);
  const outlineCount = Math.floor(count * 0.3);
  const areaCount = count - outlineCount;
  const pts: Point[] = [
    ...samplePolygonArea(ISOTIPO_UPPER, Math.ceil(areaCount / 2), rand),
    ...samplePolygonArea(ISOTIPO_LOWER, Math.floor(areaCount / 2), rand),
    ...resampleOutline(ISOTIPO_UPPER, Math.ceil(outlineCount / 2)),
    ...resampleOutline(ISOTIPO_LOWER, Math.floor(outlineCount / 2)),
  ];
  for (let i = 0; i < count; i++) {
    const [x, y] = toWorld(pts[i % pts.length]!);
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = (rand() - 0.5) * depth;
  }
  return out;
}
