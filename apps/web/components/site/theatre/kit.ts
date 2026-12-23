import * as THREE from 'three';
import { carbonFiberTexture } from '@shinovare/three-engine';

/**
 * The pieces every act of the division theatre is built from: SIGNATURE's chamfered boxes, a few
 * light materials (no transmission pass: glass is faked with reflections, so phones draw one pass),
 * screens drawn on a canvas with the site's own fonts, and the lamp each act stands under (a light
 * cone in the fog and the dust that floats in it).
 */

export const COLOR = {
  night: 0x05070a,
  fog: 0x070a0f,
  platinum: 0xe6e9ef,
  titanium: 0x9aa1ab,
  graphite: 0x24272c,
  obsidian: 0x0b0c0f,
  accent: 0x3b6cff,
  success: 0x2fbf71,
  warning: 0xe0a43a,
  danger: 0xe5484d,
  lamp: 0xfff1dc,
} as const;

/** CSS colours for the canvas screens. */
export const INK = {
  bg: '#07090d',
  panel: '#0e1117',
  line: 'rgba(230,233,239,0.12)',
  ink: '#e6e9ef',
  muted: 'rgba(230,233,239,0.62)',
  faint: 'rgba(230,233,239,0.38)',
  accent: '#3b6cff',
  accentSoft: 'rgba(59,108,255,0.22)',
  success: '#2fbf71',
  warning: '#e0a43a',
  danger: '#e5484d',
};

/** The site's fonts (next/font variables), for text drawn on canvases. */
export function fonts() {
  const css = getComputedStyle(document.documentElement);
  const pick = (v: string, fallback: string) => css.getPropertyValue(v).trim() || fallback;
  return {
    sans: pick('--font-archivo', 'system-ui, sans-serif'),
    serif: pick('--font-instrument', 'Georgia, serif'),
    mono: pick('--font-plex-mono', 'ui-monospace, monospace'),
  };
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeInOut = (x: number) => {
  const u = clamp01(x);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** A seeded random generator, so every visit builds the same scene. */
export function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1e6) / 1e6;
  };
}

// ─────────────────────────────── Geometry ───────────────────────────────

const geoCache = new Map<string, THREE.BufferGeometry>();

/** A rectangle whose top-left and bottom-right corners are cut along the seam's diagonal. */
export function chamferShape(w: number, h: number, c: number): THREE.Shape {
  const x = w / 2;
  const y = h / 2;
  const s = new THREE.Shape();
  if (c < 0.001) {
    s.moveTo(-x, -y);
    s.lineTo(x, -y);
    s.lineTo(x, y);
    s.lineTo(-x, y);
    s.closePath();
    return s;
  }
  s.moveTo(-x, -y);
  s.lineTo(x - c, -y);
  s.lineTo(x, -y + c);
  s.lineTo(x, y);
  s.lineTo(-x + c, y);
  s.lineTo(-x, y - c);
  s.closePath();
  return s;
}

/**
 * A SIGNATURE box: its front face chamfered at two opposite corners, its edges bevelled by a hair
 * so they catch the light. Width along x, height along y, depth along z, centred. Shared by size.
 */
export function chamferBox(w: number, h: number, d: number, c = Math.min(w, h) * 0.16): THREE.BufferGeometry {
  const key = `cb:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${c.toFixed(3)}`;
  let g = geoCache.get(key);
  if (!g) {
    const edge = Math.min(0.02, d * 0.2, w * 0.05, h * 0.05);
    g = new THREE.ExtrudeGeometry(chamferShape(w - 2 * edge, h - 2 * edge, Math.max(0, c - edge)), {
      depth: Math.max(0.001, d - 2 * edge),
      bevelEnabled: edge > 0.0005,
      bevelThickness: edge,
      bevelSize: edge,
      bevelSegments: 1,
      curveSegments: 1,
    });
    g.center();
    g.computeVertexNormals();
    geoCache.set(key, g);
  }
  return g;
}

/** The same box lying flat (its face up): a slab, a plinth, a card on a table. */
export function chamferSlab(w: number, d: number, h: number, c?: number): THREE.BufferGeometry {
  const key = `cs:${w}:${d}:${h}:${c ?? 'a'}`;
  let g = geoCache.get(key);
  if (!g) {
    g = chamferBox(w, d, h, c).clone();
    g.rotateX(-Math.PI / 2);
    geoCache.set(key, g);
  }
  return g;
}

export function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

export function disposeGeometries() {
  for (const g of geoCache.values()) g.dispose();
  geoCache.clear();
}

// ─────────────────────────────── Materials ───────────────────────────────

export type Materials = ReturnType<typeof createMaterials>;

/** One set of materials for the whole theatre: few programs to compile, none with a second pass. */
export function createMaterials() {
  const carbonMap = carbonFiberTexture();
  carbonMap.repeat.set(3, 3);
  const m = {
    polished: new THREE.MeshStandardMaterial({ color: 0xdfe2e7, metalness: 1, roughness: 0.12 }),
    brushed: new THREE.MeshStandardMaterial({ color: COLOR.titanium, metalness: 1, roughness: 0.34 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0xf2efe9, metalness: 0, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    carbon: new THREE.MeshStandardMaterial({ map: carbonMap, color: 0x9da3ad, metalness: 0.35, roughness: 0.38 }),
    matte: new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.05, roughness: 0.92 }),
    matteLight: new THREE.MeshStandardMaterial({ color: 0x8c929c, metalness: 0.05, roughness: 0.9 }),
    obsidian: new THREE.MeshStandardMaterial({ color: COLOR.obsidian, metalness: 0.25, roughness: 0.3 }),
    // Glass without a transmission pass: only its reflections are added to what is behind it, so it
    // stays clear where nothing is reflected and its edges and faces catch the studio's lights.
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x0a0d12,
      metalness: 0,
      roughness: 0.05,
      transparent: true,
      blending: THREE.AdditiveBlending,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    accent: new THREE.MeshStandardMaterial({ color: COLOR.accent, metalness: 0.2, roughness: 0.35, emissive: COLOR.accent, emissiveIntensity: 0.55 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.accent).multiplyScalar(2.2) }),
    glowWhite: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.97, 0.92).multiplyScalar(3) }),
    glowAmber: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.warning).multiplyScalar(2) }),
    glowGreen: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.success).multiplyScalar(1.8) }),
    glowRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.danger).multiplyScalar(2) }),
    floor: new THREE.MeshStandardMaterial({ color: 0x0a0b0e, metalness: 0.1, roughness: 0.32 }),
  };
  return m;
}

/** A product finish that can change colour (Commerce, the Lab). */
export function paint(color: number) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
}

// ─────────────────────────────── Screens ───────────────────────────────

export type Screen = {
  texture: THREE.CanvasTexture;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Redraws now (the caller decides how often). */
  draw: () => void;
};

/** A canvas a scene draws on: a laptop's screen, a phone's, a label floating in the air. */
export function screen(w: number, h: number, paintFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): Screen {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  const s: Screen = {
    texture,
    ctx,
    w,
    h,
    draw: () => {
      paintFn(ctx, w, h);
      texture.needsUpdate = true;
    },
  };
  s.draw();
  return s;
}

/** An unlit plane showing a screen, true to its colours. */
export function screenMesh(s: Screen, width: number, height: number, opts: { transparent?: boolean; opacity?: number } = {}): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ map: s.texture, toneMapped: false, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
}

/** A path with the site's chamfer, for panels drawn on a screen. */
export function chamferPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

// ─────────────────────────────── Light ───────────────────────────────

const CONE_VS = /* glsl */ `
uniform float uHeight;
varying float vH;
varying vec3 vN;
varying vec3 vV;
void main() {
  vH = position.y / uHeight + 0.5;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const CONE_FS = /* glsl */ `
uniform vec3 uColor;
uniform float uK;
varying float vH;
varying vec3 vN;
varying vec3 vV;
void main() {
  // Thick in the middle of the beam, thin at its silhouette; brighter near the lamp, and gone
  // before the floor so the beam never ends on a hard line.
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
  float along = pow(vH, 1.3) * smoothstep(0.0, 0.35, vH) * (1.0 - smoothstep(0.93, 1.0, vH));
  gl_FragColor = vec4(uColor * uK * edge * along, 1.0);
}`;

/** The beam of a lamp in the foggy air: an open cone, added to the light. */
export function lightCone(height: number, top: number, bottom: number, color = COLOR.lamp, k = 0.16): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(top, bottom, height, 40, 1, true);
  const mat = new THREE.ShaderMaterial({
    vertexShader: CONE_VS,
    fragmentShader: CONE_FS,
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: k }, uHeight: { value: height } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

const DUST_VS = /* glsl */ `
uniform float uTime;
uniform float uHeight;
uniform float uRadius;
uniform float uSize;
uniform float uPixel;
attribute vec4 aSeed;
varying float vA;
void main() {
  // Each mote drifts down slowly and sways; it wraps round inside the beam, which narrows towards
  // the lamp above.
  float y = mod(aSeed.y * uHeight - uTime * (0.05 + 0.08 * aSeed.w), uHeight);
  float r = uRadius * sqrt(aSeed.x) * (1.0 - 0.7 * y / uHeight);
  float a = aSeed.z * 6.2831853 + uTime * 0.05 * (aSeed.w - 0.5);
  vec3 p = vec3(cos(a) * r + 0.06 * sin(uTime * 0.7 + aSeed.z * 9.0), y, sin(a) * r);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPixel * (0.6 + aSeed.w) / -mv.z;
  vA = smoothstep(0.0, 0.25, y / uHeight) * (1.0 - smoothstep(0.85, 1.0, y / uHeight)) * (0.35 + 0.65 * aSeed.w);
}`;

const DUST_FS = /* glsl */ `
uniform vec3 uColor;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor * a * a * vA, 1.0);
}`;

export type Dust = { points: THREE.Points; update: (t: number, k: number) => void };

/** Motes floating in a lamp's beam: one draw call, all motion on the GPU. */
export function dust(count: number, height: number, radius: number, seed = 3, size = 15): Dust {
  const r = rand(seed);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = r();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), Math.max(height, radius * 2));
  const mat = new THREE.ShaderMaterial({
    vertexShader: DUST_VS,
    fragmentShader: DUST_FS,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: height },
      uRadius: { value: radius },
      uSize: { value: size },
      uPixel: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(COLOR.lamp).multiplyScalar(0.55) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = 3;
  const base = new THREE.Color(COLOR.lamp).multiplyScalar(0.55);
  return {
    points,
    update: (t, k) => {
      mat.uniforms.uTime!.value = t;
      (mat.uniforms.uColor!.value as THREE.Color).copy(base).multiplyScalar(k);
    },
  };
}

/** A soft round shadow under an object (a radial gradient on the floor). */
export function contactShadow(w: number, d: number, opacity = 0.6): THREE.Mesh {
  const tex = cachedShadowTexture();
  const mesh = new THREE.Mesh(
    cached(`shadow:${w}:${d}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, color: 0x000000 }),
  );
  mesh.renderOrder = 1;
  return mesh;
}

let shadowTex: THREE.CanvasTexture | null = null;
function cachedShadowTexture() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

/** Rings that spread from a point and fade (a tap, a pin landing, a blocked probe). */
export function ripple(material: THREE.Material, radius = 0.5, tube = 0.008): THREE.Mesh {
  const geo = cached(`ring:${radius}:${tube}`, () => new THREE.TorusGeometry(radius, tube, 6, 64));
  return new THREE.Mesh(geo, material);
}
