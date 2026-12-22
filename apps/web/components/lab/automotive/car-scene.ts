import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createContactShadow, createStage } from '@shinovare/three-engine';
import { Spring, SPRINGS, clamp, damp, type PerformanceTier } from '@shinovare/motion-engine';
import type { CaliperId, CarConfig, PaintId, RoofId, ViewId, WheelId } from '@/lib/lab/automotive';

/*
 * Boreal GT, built from code. The body is lofted from cross-sections along the car: each section
 * runs from the bottom centre up the side to the top centre, with a notch that opens the wheel
 * arch where a wheel sits. Faces are then sorted into materials by where they are (light bars,
 * black trim, underbody), so the lights and trim sit exactly on the surface. The glass canopy is a
 * second loft standing on the body. Nothing is downloaded.
 *
 * Units are metres. +X is the front, +Y up, +Z the car's right side. The tyres touch y = 0.
 */

const TAU = Math.PI * 2;
const FRONT = 2.32;
const REAR = -2.3;
const AXLE = { front: 1.43, rear: -1.47, y: 0.355 };
const TRACK = { front: 0.8, rear: 0.83 };
const TYRE = { r: 0.355, rim: 0.268, width: 0.255 };
const ARCH_R = 0.392;

export interface CarSceneOptions {
  tier: PerformanceTier;
  reduced: boolean;
  config: CarConfig;
  view: ViewId;
  /** A fixed pose for the still image: no intro. */
  still?: boolean;
}

export interface CarScene {
  ready: Promise<void>;
  setConfig(c: CarConfig): void;
  setView(v: ViewId): void;
  setReduced(r: boolean): void;
  drag(dx: number, dy: number): void;
  release(): void;
  nudge(dir: -1 | 1): void;
  reset(): void;
  dispose(): void;
}

/* Profiles: side view and plan view, as smooth curves through hand-placed points. */

function profile(points: Array<[number, number]>): (x: number) => number {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const n = points.length;
  const m = ys.map((_, i) => {
    if (i === 0) return (ys[1]! - ys[0]!) / (xs[1]! - xs[0]!);
    if (i === n - 1) return (ys[n - 1]! - ys[n - 2]!) / (xs[n - 1]! - xs[n - 2]!);
    return (ys[i + 1]! - ys[i - 1]!) / (xs[i + 1]! - xs[i - 1]!);
  });
  return (x: number) => {
    if (x <= xs[0]!) return ys[0]!;
    if (x >= xs[n - 1]!) return ys[n - 1]!;
    let i = 0;
    while (x > xs[i + 1]!) i++;
    const h = xs[i + 1]! - xs[i]!;
    const t = (x - xs[i]!) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * ys[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}

/** Top of the body: nose, hood, beltline, rear deck and the lip of the tail. */
const bodyTop = profile([
  [REAR, 0.86],
  [-2.2, 0.975],
  [-2.0, 1.005],
  [-1.7, 1.01],
  [-1.4, 0.985],
  [-0.8, 0.952],
  [0.0, 0.936],
  [0.75, 0.928],
  [1.1, 0.912],
  [1.45, 0.886],
  [1.8, 0.848],
  [2.05, 0.785],
  [2.2, 0.73],
  [FRONT, 0.64],
]);
/** Bottom of the body: sills, with the bumpers sweeping up at both ends. */
const bodyBottom = profile([
  [REAR, 0.35],
  [-2.05, 0.27],
  [-1.7, 0.225],
  [0.0, 0.19],
  [1.75, 0.215],
  [2.1, 0.275],
  [FRONT, 0.34],
]);
/** Half width at the shoulder, with haunches over the rear wheels. */
const bodyWidth = profile([
  [REAR, 0.86],
  [-2.05, 0.94],
  [-1.5, 0.99],
  [-0.9, 0.958],
  [0.0, 0.94],
  [0.8, 0.94],
  [1.43, 0.958],
  [1.9, 0.925],
  [FRONT, 0.82],
]);
/** Roof line of the glass canopy, from the base of the windscreen to the end of the rear glass. */
const CANOPY = { front: 0.74, rear: -1.8 };
const roofLine = profile([
  [CANOPY.rear, 0],
  [-1.62, 0.08],
  [-1.42, 0.18],
  [-1.1, 0.32],
  [-0.7, 0.405],
  [-0.3, 0.42],
  [0.0, 0.375],
  [0.25, 0.28],
  [0.5, 0.145],
  [CANOPY.front, 0],
]);

/** Height of the wheel arch at the side of the body, or the sill where there is no wheel. */
function archHeight(x: number): number {
  let y = bodyBottom(x);
  for (const ax of [AXLE.front, AXLE.rear]) {
    const d = x - ax;
    if (Math.abs(d) < ARCH_R) y = Math.max(y, AXLE.y + Math.sqrt(ARCH_R * ARCH_R - d * d));
  }
  return y;
}

/** Shoulder (widest point, the character line), kept above the arches. */
function shoulder(x: number): number {
  const yb = bodyBottom(x);
  const yt = bodyTop(x);
  return Math.max(yb + 0.6 * (yt - yb), archHeight(x) + 0.035);
}

/** Depth of the door scoop: zero at the arches, deepest just behind the front wheel. */
function scoop(x: number): number {
  const a = AXLE.rear + ARCH_R + 0.12;
  const b = AXLE.front - ARCH_R - 0.06;
  if (x <= a || x >= b) return 0;
  const u = (x - a) / (b - a);
  return 0.022 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 1.5);
}

/** The ends round off: sections shrink toward their centre in the last centimetres. */
function endScale(x: number): number {
  const f0 = FRONT - 0.24;
  const r0 = REAR + 0.17;
  if (x > f0) return Math.pow(Math.max(0, 1 - Math.pow((x - f0) / (FRONT - f0), 2.6)), 1 / 2.6);
  if (x < r0) return Math.pow(Math.max(0, 1 - Math.pow((r0 - x) / (r0 - REAR), 3)), 1 / 3);
  return 1;
}

/**
 * Height added to the top of the body: crowns over the front wings, smaller ones over the rear
 * haunches, with the bonnet lower between them. `u` runs from the centre (0) to the shoulder (1).
 */
function crown(x: number, u: number): number {
  const a = 0.042 * Math.exp(-Math.pow((x - 1.42) / 0.5, 2)) + 0.02 * Math.exp(-Math.pow((x + 1.98) / 0.3, 2));
  if (a < 1e-4) return 0;
  const ridge = Math.exp(-Math.pow((u - 0.76) / 0.17, 2)) * (1 - Math.pow(u, 12));
  const valley = 0.45 * (1 - THREE.MathUtils.smoothstep(u, 0.15, 0.62));
  return a * (ridge - valley);
}

const SUPER = 4.2;
const UPPER = 30;
const LOWER = 12;
const UNDER = { lip: 4, wall: 3, floor: 6 };
/** Points in one half section: upper quarter, lower side, then (duplicated corner) lip, wall, floor. */
const HALF = UPPER + LOWER + 1 + UNDER.lip + UNDER.wall + UNDER.floor;
/** First half-section index that belongs to the underside (dark). */
const UNDER_FROM = UPPER + LOWER + 1;

/** Fills `out` with [y, z] pairs from the top centre down the right side to the bottom centre. */
function bodySection(x: number, out: Float32Array) {
  const yt = bodyTop(x);
  const yb = bodyBottom(x);
  const ys = shoulder(x);
  const ya = archHeight(x);
  const w = bodyWidth(x);
  const zWell = w - 0.33;
  let k = 0;
  const put = (y: number, z: number) => {
    out[k++] = y;
    out[k++] = z;
  };
  // Upper quarter: a superellipse from the top centre to the shoulder.
  for (let i = 0; i < UPPER; i++) {
    const p = (1 - i / (UPPER - 1)) * (Math.PI / 2);
    const s = Math.sin(p);
    const c = Math.cos(p);
    const u = Math.pow(c, 2 / SUPER);
    put(ys + (yt - ys) * Math.pow(s, 2 / SUPER) + crown(x, u), w * u);
  }
  // Lower side, tucking in slightly towards the sill or the arch, with a shallow scoop between
  // the wheels that catches the light differently from the shoulder above it.
  const sc = scoop(x);
  for (let i = 1; i <= LOWER; i++) {
    const t = i / LOWER;
    put(ys - t * (ys - ya), w * (1 - 0.035 * t * t * t) - sc * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 2));
  }
  // Duplicate the corner so the lip edge stays crisp.
  put(ya, w * 0.965);
  for (let i = 1; i <= UNDER.lip; i++) put(ya, THREE.MathUtils.lerp(w * 0.965, zWell, i / UNDER.lip));
  for (let i = 1; i <= UNDER.wall; i++) put(THREE.MathUtils.lerp(ya, yb, i / UNDER.wall), zWell);
  for (let i = 1; i <= UNDER.floor; i++) put(yb, zWell * (1 - i / UNDER.floor));
  // Round the ends: shrink toward a point low on the end, so the bumper's lower edge stays nearly
  // level instead of folding up to the middle.
  const s = endScale(x);
  if (s < 1) {
    const yc = yb + 0.3 * (yt - yb);
    for (let i = 0; i < HALF; i++) {
      out[i * 2] = yc + (out[i * 2]! - yc) * s;
      out[i * 2 + 1]! *= s;
    }
  }
}

/** Half width of the canopy where it stands on the body; it narrows towards both ends, more at the back. */
function canopyHalf(x: number): number {
  const u = (x - CANOPY.rear) / (CANOPY.front - CANOPY.rear);
  const taper = 0.8 + 0.12 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) - 0.07 * Math.pow(THREE.MathUtils.smoothstep(u, 0.72, 1), 2);
  return bodyWidth(x) * 0.86 * taper;
}

/** Canopy half section: from the roof centre down to the belt, where it stands on the body. */
const CANOPY_N = 26;
function canopySection(x: number, out: Float32Array) {
  const w = bodyWidth(x);
  const ys = shoulder(x);
  const yt = bodyTop(x);
  const wc = canopyHalf(x);
  // Height of the body surface under the canopy's edge (same superellipse as the body).
  const base = ys + (yt - ys) * Math.pow(Math.max(0, 1 - Math.pow(wc / w, SUPER)), 1 / SUPER) + crown(x, wc / w) - 0.012;
  const top = Math.max(base, yt - 0.006) + roofLine(x);
  const H = top - base;
  for (let i = 0; i < CANOPY_N; i++) {
    const p = (1 - i / (CANOPY_N - 1)) * (Math.PI / 2);
    const e = Math.pow(Math.sin(p), 2 / 4);
    out[i * 2] = base + H * e;
    out[i * 2 + 1] = (wc - 0.25 * H * e) * Math.pow(Math.cos(p), 2 / 4);
  }
}

/**
 * What each point of the canopy is: windscreen with its black frit border, A pillars and roof
 * rails, roof (glass or body colour), rear glass, frameless side glass with a chrome edge, a slim
 * black B pillar and a C pillar in body colour. Returns the clearcoat weight.
 */
const CANOPY_GLSL = /* glsl */ `
  uniform vec3 uPaint;
  uniform vec2 uPaintMR;
  uniform float uRoofPaint;
  varying vec2 vCan;
  float cIn(float d) { float f = fwidth(d) + 1e-5; return smoothstep(-f, f, d); }
  float canopyLook(vec2 c, inout vec4 dc, inout float rough, inout float metal) {
    float x = c.x;
    float v = c.y;
    float xa = v < 0.42 ? 0.04 : mix(0.04, 0.69, (v - 0.42) / 0.58);
    float dA = x - xa;
    float xc = mix(-1.06, -1.44, clamp((v - 0.49) / 0.51, 0.0, 1.0));
    float xb = -0.6 + 0.05 * (1.0 - v);
    vec3 black = vec3(0.004);
    vec3 frameCol = mix(black, uPaint, uRoofPaint);
    float frameR = mix(0.14, uPaintMR.y, uRoofPaint);
    float frameM = mix(0.0, uPaintMR.x, uRoofPaint);
    // Privacy glass to begin with.
    vec3 col = vec3(0.006, 0.007, 0.009);
    float a = 0.88;
    float r = 0.02;
    float m = 0.0;
    float cc = 0.0;
    // Windscreen: lighter tint, black frit along its edges and its foot.
    float wind = cIn(dA);
    a = mix(a, 0.72, wind);
    float fr = wind * clamp(1.0 - cIn(dA - 0.05) + cIn(x - 0.67), 0.0, 1.0);
    col = mix(col, black, fr); a = mix(a, 1.0, fr); r = mix(r, 0.5, fr); cc = mix(cc, 1.0, fr);
    // A pillars and header.
    float ap = cIn(dA + 0.1) * (1.0 - wind);
    float rest = 1.0 - cIn(dA + 0.1);
    // Behind them: roof, rails, side.
    float roof = rest * (1.0 - cIn(v - 0.42));
    float rail = rest * cIn(v - 0.42) * (1.0 - cIn(v - 0.49));
    float side = rest * cIn(v - 0.49);
    float bar = roof * (1.0 - cIn(abs(x + 1.2) - 0.028));
    float panel = roof * cIn(x + 1.2) * (1.0 - bar);
    a = mix(a, 0.95, panel);
    float frame = clamp(ap + rail + bar, 0.0, 1.0);
    col = mix(col, frameCol, frame); a = mix(a, 1.0, frame); r = mix(r, frameR, frame); m = mix(m, frameM, frame); cc = mix(cc, 1.0, frame);
    float cp = side * (1.0 - cIn(x - xc));
    float paintW = clamp(panel * uRoofPaint + cp, 0.0, 1.0);
    col = mix(col, uPaint, paintW); a = mix(a, 1.0, paintW); r = mix(r, uPaintMR.y, paintW); m = mix(m, uPaintMR.x, paintW); cc = mix(cc, 1.0, paintW);
    float glassSide = side * (1.0 - cp);
    float bp = glassSide * (1.0 - cIn(abs(x - xb) - 0.026));
    col = mix(col, black, bp); a = mix(a, 1.0, bp); r = mix(r, 0.14, bp); cc = mix(cc, 1.0, bp);
    float chrome = glassSide * (1.0 - bp) * clamp(1.0 - cIn(v - 0.505) + 1.0 - cIn(x - xc - 0.012) + cIn(dA + 0.112), 0.0, 1.0);
    col = mix(col, vec3(0.62, 0.63, 0.66), chrome); a = mix(a, 1.0, chrome); r = mix(r, 0.1, chrome); m = mix(m, 1.0, chrome); cc = mix(cc, 0.0, chrome);
    dc = vec4(col, a);
    rough = r;
    metal = m;
    return cc;
  }
`;

/** Half width of the body at height y in the section at x (0 where the section does not reach). */
const secScratch = new Float32Array(HALF * 2);
function halfWidthAt(x: number, y: number): number {
  bodySection(x, secScratch);
  let best = 0;
  for (let i = 0; i < UPPER + LOWER - 1; i++) {
    const y0 = secScratch[i * 2]!;
    const y1 = secScratch[i * 2 + 2]!;
    if (y0 === y1 || (y0 - y) * (y1 - y) > 0) continue;
    const t = (y - y0) / (y1 - y0);
    best = Math.max(best, secScratch[i * 2 + 1]! + (secScratch[i * 2 + 3]! - secScratch[i * 2 + 1]!) * t);
  }
  return best;
}

/** The frontmost (dir 1) or rearmost (dir -1) point of the body at height y and lateral z. */
function endSurface(y: number, z: number, dir: 1 | -1): number {
  let lo = dir > 0 ? FRONT - 0.7 : REAR + 0.7;
  let hi = dir > 0 ? FRONT : REAR;
  for (let k = 0; k < 28; k++) {
    const mid = (lo + hi) / 2;
    if (halfWidthAt(mid, y) > Math.max(Math.abs(z), 0.004)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** A light bar across the nose or the tail: the bar itself and a wider glow ribbon. */
function lightRibbon(y: number, h: number, dir: 1 | -1, zMax: number, glowScale = 2.2, lift = 0.004, zFrom = -zMax) {
  const N = 72;
  // Several rows across the height, each on the surface, so a tall band follows the curve of the
  // nose instead of cutting through it.
  const build = (half: number, lift: number) => {
    const rows = Math.max(2, Math.ceil((half * 2) / 0.012) + 1);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const out = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const z = zFrom + ((zMax - zFrom) * i) / N;
      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        const yy = y - half + 2 * half * v;
        const x = endSurface(yy, z, dir);
        // Push off the surface along the local outward direction (mostly along the car).
        out.set(dir, 0, z * 0.35).normalize().multiplyScalar(lift);
        pos.push(x + out.x, yy, z + out.z);
        uv.push(i / N, v);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r;
        const b = a + rows;
        // Facing out of the car: +X at the nose, -X at the tail.
        if (dir > 0) idx.push(a, a + 1, b, a + 1, b + 1, b);
        else idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  return { bar: build(h / 2, lift), glow: glowScale > 0 ? build(h * glowScale, 0.01) : null };
}

/** Vertical soft falloff for the glow ribbons. */
function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, '#000');
  grd.addColorStop(0.5, '#fff');
  grd.addColorStop(1, '#000');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

/**
 * Stations along the car, finer at the rounded ends and through the arches. The spacing changes
 * gradually: strips of very different widths side by side bend the smoothed normals unevenly, and
 * a glossy panel shows that as a saw-toothed reflection.
 */
function stations(from: number, to: number, step: number, fine: Array<[number, number, number]> = []): number[] {
  const BLEND = 0.08;
  const spacing = (x: number) => {
    let d = step;
    for (const [a, b, s] of fine) {
      const w = THREE.MathUtils.smoothstep(x, a - BLEND, a) * (1 - THREE.MathUtils.smoothstep(x, b, b + BLEND));
      d = Math.min(d, step + (s - step) * w);
    }
    return d;
  };
  const xs: number[] = [];
  for (let x = from; x < to - 1e-6; x += spacing(x)) xs.push(x);
  // End exactly on `to`, without a sliver strip before it.
  if (xs.length > 1 && to - xs[xs.length - 1]! < 0.5 * spacing(to)) xs.pop();
  xs.push(to);
  return xs;
}

type Classify = (c: THREE.Vector3, n: THREE.Vector3, half: number) => number;

/**
 * Lofts a half section along the stations, mirrored to the other side. `closed` joins the two
 * halves at both ends of the section (the body); otherwise the strip is open (the canopy).
 * Faces are sorted into material groups by `classify`.
 */
function loft(xs: number[], half: number, section: (x: number, out: Float32Array) => void, closed: boolean, groups: number, classify: Classify): THREE.BufferGeometry {
  const ring = closed ? half * 2 - 2 : half * 2 - 1;
  const pos = new Float32Array(xs.length * ring * 3);
  const sec = new Float32Array(half * 2);
  // Ring index → [half-section index, side]
  const halfOf = (k: number): [number, 1 | -1] => {
    if (closed) return k < half ? [k, 1] : [half * 2 - 2 - k, -1];
    // Open: left edge … centre … right edge. Half index 0 is the centre.
    return k < half ? [half - 1 - k, -1] : [k - half + 1, 1];
  };
  xs.forEach((x, i) => {
    section(x, sec);
    for (let k = 0; k < ring; k++) {
      const [h, side] = halfOf(k);
      const o = (i * ring + k) * 3;
      pos[o] = x;
      pos[o + 1] = sec[h * 2]!;
      pos[o + 2] = sec[h * 2 + 1]! * side;
    }
  });
  const buckets: number[][] = Array.from({ length: groups }, () => []);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const segs = closed ? ring : ring - 1;
  for (let i = 0; i < xs.length - 1; i++) {
    for (let k = 0; k < segs; k++) {
      const k2 = (k + 1) % ring;
      const i0 = i * ring + k;
      const i1 = i * ring + k2;
      const i2 = (i + 1) * ring + k;
      const i3 = (i + 1) * ring + k2;
      a.fromArray(pos, i0 * 3);
      b.fromArray(pos, i1 * 3);
      c.fromArray(pos, i2 * 3);
      d.fromArray(pos, i3 * 3);
      centre.copy(a).add(b).add(c).add(d).multiplyScalar(0.25);
      // Ring direction × station direction points out of the car with this winding.
      n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      if (n.lengthSq() < 1e-14) n.crossVectors(e1.subVectors(d, c), e2.subVectors(c, a));
      if (n.lengthSq() < 1e-14) n.set(Math.sign(centre.x) || 1, 0, 0);
      n.normalize();
      const [h] = halfOf(k);
      const [h2] = halfOf(k2);
      const g = classify(centre, n, Math.max(h, h2));
      buckets[g]!.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const index: number[] = [];
  buckets.forEach((list, g) => {
    geo.addGroup(index.length, list.length, g);
    for (const v of list) index.push(v);
  });
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/**
 * The sill corner is two vertices in one place, so the lip stays crisp along the sides and arches.
 * On the rounded ends that edge would fold across the bumper: there both share one normal.
 */
function softenEndCorners(geo: THREE.BufferGeometry, xs: number[]) {
  const ring = HALF * 2 - 2;
  const normal = geo.getAttribute('normal') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const cornerA = UPPER + LOWER - 1;
  const cornerB = UPPER + LOWER;
  xs.forEach((x, i) => {
    if (x < FRONT - 0.3 && x > REAR + 0.22) return;
    for (const [ka, kb] of [
      [cornerA, cornerB],
      [ring - cornerA, ring - cornerB],
    ] as Array<[number, number]>) {
      const ia = i * ring + (ka % ring);
      const ib = i * ring + (kb % ring);
      v.fromBufferAttribute(normal, ia);
      w.fromBufferAttribute(normal, ib);
      v.add(w).normalize();
      normal.setXYZ(ia, v.x, v.y, v.z);
      normal.setXYZ(ib, v.x, v.y, v.z);
    }
  });
  normal.needsUpdate = true;
}

/* Wheels */

function lathe(points: Array<[number, number]>, segments: number): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

/** Tyre: a rounded section revolved about the axle (Y here; the wheel group turns it to Z). */
function tyreGeometry(): THREE.BufferGeometry {
  const { r, rim, width } = TYRE;
  const hw = width / 2;
  const q = 0.034;
  const pts: Array<[number, number]> = [];
  pts.push([rim, -hw + 0.02]);
  // Inner sidewall, bulging a little, out to the shoulder.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push([rim + (r - q - rim) * t, -hw - 0.012 * Math.sin(t * Math.PI)]);
  }
  // Shoulder, tread, shoulder: walked with y increasing so the faces point outward.
  for (let i = 1; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push([r - q + q * Math.cos(a), -hw + q + q * Math.sin(a)]);
  }
  for (let i = 1; i < 4; i++) pts.push([r + 0.002 * Math.sin((i / 4) * Math.PI), THREE.MathUtils.lerp(-hw + q, hw - q, i / 4)]);
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push([r - q + q * Math.cos(a), hw - q + q * Math.sin(a)]);
  }
  for (let i = 1; i <= 8; i++) {
    const t = 1 - i / 8;
    pts.push([rim + (r - q - rim) * t, hw + 0.012 * Math.sin(t * Math.PI)]);
  }
  pts.push([rim, hw - 0.02]);
  return lathe(pts, 96);
}

/** Brake disc: machined friction ring with three staggered rows of drilled holes, and the bell. */
function discTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = '#76797e';
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  for (let r = s * 0.24, k = 0; r < s * 0.5; r += 1.5, k++) {
    g.strokeStyle = k % 3 ? `rgba(255,255,255,${0.03 + ((k * 37) % 5) * 0.012})` : 'rgba(0,0,0,0.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  g.fillStyle = '#16171a';
  for (let row = 0; row < 3; row++) {
    const rr = s * (0.3 + row * 0.058);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU + row * 0.105;
      g.beginPath();
      g.arc(Math.cos(a) * rr, Math.sin(a) * rr, s * 0.0115, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = '#2e3034';
  g.beginPath();
  g.arc(0, 0, s * 0.235, 0, TAU);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The wordmark on the tail, set in the page's own display face (already loaded: nothing is downloaded). */
function badgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1040;
  c.height = 78;
  const g = c.getContext('2d')!;
  const family = getComputedStyle(document.documentElement).getPropertyValue('--shv-font-display').trim() || 'sans-serif';
  g.font = `600 60px ${family}`;
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  const word = 'BOREAL';
  const gap = 46;
  const widths = [...word].map((ch) => g.measureText(ch).width);
  let x = (c.width - (widths.reduce((a, b) => a + b, 0) + gap * (word.length - 1))) / 2;
  [...word].forEach((ch, i) => {
    g.fillText(ch, x, c.height / 2 + 2);
    x += widths[i]! + gap;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A rounded opening, as an alpha mask: intakes are cut into the bumper, not stuck on it. */
function openingMask(w: number, h: number, r: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(1, 1, w - 2, h - 2, r);
  g.fill();
  return new THREE.CanvasTexture(c);
}

/** Hexagonal mesh for the intakes: one tile of two rows, repeated. */
function meshTexture(): THREE.CanvasTexture {
  const R = 15;
  const w = 52;
  const h = 45;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#030304';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#4a4d53';
  g.lineWidth = 3.2;
  for (const [cx, cy] of [
    [0, 0],
    [26, 0],
    [52, 0],
    [13, 22.5],
    [39, 22.5],
    [0, 45],
    [26, 45],
    [52, 45],
  ] as Array<[number, number]>) {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (k * Math.PI) / 3;
      const px = cx + Math.cos(a) * R;
      const py = cy + Math.sin(a) * R;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

interface SpokeSpec {
  count: number;
  /** Angle of the first spoke; `pair` splits each spoke into two, this far either side. */
  phase?: number;
  pair?: number;
  /** Radius, width and face height at the hub (0) and at the rim (1): the face is dished. */
  r0: number;
  r1: number;
  w0: number;
  w1: number;
  z0: number;
  z1: number;
  depth: number;
  chamfer: number;
  /** Angle the spoke turns through from hub to rim (directional spokes). */
  sweep?: number;
}

/**
 * Spokes as one geometry in the wheel's frame (axle along +Z, outward). Each spoke is lofted from
 * hub to rim with a chamfered top, so its edges catch the light. Group 0: face and sides; group 1:
 * the chamfers.
 */
function spokeGeometry(s: SpokeSpec): THREE.BufferGeometry {
  const S = 12;
  const pos: number[] = [];
  const groups: [number[], number[]] = [[], []];
  const angles: number[] = [];
  for (let k = 0; k < s.count; k++) {
    const a = (s.phase ?? 0) + (k / s.count) * TAU;
    if (s.pair) angles.push(a - s.pair, a + s.pair);
    else angles.push(a);
  }
  // Section corners from left to right: 0 lower side, 1 chamfer foot, 2 face, 3 face, 4 chamfer
  // foot, 5 lower side. Strips: [from, to, group].
  const strips: Array<[number, number, 0 | 1]> = [
    [0, 1, 0],
    [1, 2, 1],
    [2, 3, 0],
    [3, 4, 1],
    [4, 5, 0],
  ];
  for (const a0 of angles) {
    for (const [ca, cb, grp] of strips) {
      const start = pos.length / 3;
      for (let i = 0; i <= S; i++) {
        const t = i / S;
        const r = s.r0 + (s.r1 - s.r0) * t;
        const hw = (s.w0 + (s.w1 - s.w0) * t) / 2;
        const zf = s.z0 + (s.z1 - s.z0) * Math.pow(t, 1.5);
        const phi = a0 + (s.sweep ?? 0) * t * t;
        const cs = Math.cos(phi);
        const sn = Math.sin(phi);
        for (const corner of [ca, cb]) {
          const o = [-hw * 1.06, -hw, -hw + s.chamfer, hw - s.chamfer, hw, hw * 1.06][corner]!;
          const z = corner === 0 || corner === 5 ? zf - s.depth : corner === 1 || corner === 4 ? zf - s.chamfer : zf;
          pos.push(r * cs - o * sn, r * sn + o * cs, z);
        }
      }
      for (let i = 0; i < S; i++) {
        const a = start + i * 2;
        groups[grp].push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex([...groups[0], ...groups[1]]);
  geo.addGroup(0, groups[0].length, 0);
  geo.addGroup(groups[0].length, groups[1].length, 1);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shut lines, the flush door handle and the charge-port flap, drawn on the paint from the body's
 * own coordinates, so they stay crisp at any distance.
 */
const BODY_GLSL = /* glsl */ `
  varying vec3 vBodyP;
  varying vec3 vBodyN;
  varying float vTrimD;
  float gIn(float d) { float f = fwidth(d) + 1e-5; return smoothstep(-f, f, d); }
  float gLine(float d, float w) { float f = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - f, w + f, abs(d)); }
  float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float bodyGap(vec3 p, vec3 n) {
    const float W = 0.0028;
    float side = smoothstep(0.4, 0.65, abs(n.z));
    float top = smoothstep(0.3, 0.55, n.y);
    float g = 0.0;
    // Doors: front and rear shut lines, leaning back, from the sill to the belt.
    float door = side * gIn(p.y - 0.29) * (1.0 - gIn(p.y - 0.93));
    g = max(g, door * gLine(p.x - (0.96 - 0.08 * (p.y - 0.29)), W));
    g = max(g, door * gLine(p.x - (-0.62 + 0.06 * (p.y - 0.29)), W));
    // Flush handle and, on the left rear wing, the charge-port flap.
    g = max(g, side * gLine(sdBox(p.xy - vec2(-0.36, 0.8), vec2(0.085, 0.017), 0.015), W));
    g = max(g, side * step(p.z, 0.0) * gLine(sdBox(p.xy - vec2(-1.9, 0.83), vec2(0.07, 0.048), 0.012), W));
    // Front lid: along both wings, across the nose and at the cowl.
    float zh = 0.62 - 0.12 * smoothstep(1.6, 2.12, p.x);
    float inside = 1.0 - gIn(abs(p.z) - zh);
    g = max(g, top * gIn(p.x - 0.8) * (1.0 - gIn(p.x - 2.12)) * gLine(abs(p.z) - zh, W));
    g = max(g, top * inside * gLine(p.x - (2.12 - 0.1 * pow(clamp(abs(p.z) / 0.5, 0.0, 1.0), 2.0)), W));
    g = max(g, top * inside * gLine(p.x - 0.8, W));
    // Boot lid on the rear deck.
    float boot = top * gIn(-1.84 - p.x) * gIn(p.x + 2.2);
    g = max(g, boot * gLine(abs(p.z) - 0.56, W));
    g = max(g, top * (1.0 - gIn(abs(p.z) - 0.56)) * gLine(p.x + 2.2 - 0.06 * pow(abs(p.z) / 0.56, 2.0), W));
    return g;
  }
`;

interface WheelSet {
  group: THREE.Group;
  spin: THREE.Group;
  faces: Record<WheelId, THREE.Group>;
  caliper: THREE.Mesh;
}

/*
 * The studio, as the paint and glass see it: a large feathered softbox overhead, two hard strip
 * lights beside it, low strips along both walls for the flanks, a dim front fill, a rim and a warm
 * kicker behind, graphite walls and the bright line where the floor meets the wall. Rendered once
 * into a PMREM cube; nothing is downloaded.
 */
function carStudio(renderer: THREE.WebGLRenderer, size: number): THREE.Texture {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(30, 96, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vP;
        float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }
        void main() {
          vec3 d = normalize(vP);
          float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
          float az = degrees(atan(d.z, d.x));
          // Graphite walls, a little lighter towards the ceiling.
          vec3 c = mix(vec3(0.008, 0.009, 0.01), vec3(0.03, 0.032, 0.036), smoothstep(-5.0, 75.0, el));
          float up = step(0.0, d.y);
          // Where a direction meets the ceiling, so the panels are rectangles.
          vec2 p = d.xz / max(d.y, 0.04);
          // Overhead softbox with a feathered diffuser: the broad highlight on hood, roof and deck.
          c += vec3(3.6, 3.56, 3.48) * band(p.x, -1.05, 1.05, 0.3) * band(p.y, -0.36, 0.36, 0.16) * up;
          // Two hard strips beside it: the crisp lines along the shoulders.
          c += vec3(4.4) * band(p.x, -1.35, 1.35, 0.05) * (band(p.y, 0.6, 0.68, 0.012) + band(p.y, -0.68, -0.6, 0.012)) * up;
          // Low strips on both walls: the highlight that runs the length of the flanks.
          c += vec3(2.6) * band(el, 5.5, 8.5, 0.7) * (band(az, 22.0, 158.0, 7.0) + band(az, -158.0, -22.0, 7.0));
          // A tall, dim fill ahead, so the nose keeps its shape.
          c += vec3(0.5, 0.52, 0.56) * band(az, -38.0, 38.0, 14.0) * band(el, -2.0, 30.0, 9.0);
          // Rim high behind, warm kicker low behind.
          c += vec3(1.7) * band(abs(az), 138.0, 181.0, 10.0) * band(el, 22.0, 46.0, 5.0);
          c += vec3(1.3, 0.95, 0.7) * band(abs(az), 163.0, 181.0, 6.0) * band(el, 2.0, 12.0, 3.0);
          // The floor meeting the wall: the soft line the lower doors reflect.
          c += vec3(0.3, 0.31, 0.33) * band(el, -8.0, 1.5, 4.0);
          // The floor, dark grey with a pool of light under the softbox.
          vec2 q = d.xz / max(-d.y, 0.04);
          c += vec3(0.09, 0.095, 0.1) * step(d.y, 0.0) * exp(-dot(q, q) * 0.3);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  env.add(room);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.01, 0.1, 100, { size });
  pmrem.dispose();
  room.geometry.dispose();
  (room.material as THREE.Material).dispose();
  return rt.texture;
}

/*
 * The studio floor: dark, with a pool of light under the car, a soft-edged reflection of the car on
 * the tiers that can afford a second render, and a fade to the page at its edge.
 */
const FLOOR_R = 15;
const FLOOR_SHADER = {
  name: 'BorealFloor',
  uniforms: {
    color: { value: null as THREE.Color | null },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: null as THREE.Matrix4 | null },
    strength: { value: 0.42 },
    blur: { value: 0.0042 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vPos;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vPos = position.xy;
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float strength;
    uniform float blur;
    varying vec4 vUv;
    varying vec2 vPos;
    varying vec3 vWorld;
    vec3 tap(vec2 o, float lod) { return texture2DProjLodEXT(tDiffuse, vec4(vUv.xy + o * vUv.w, vUv.z, vUv.w), lod).rgb; }
    void main() {
      float d = length(vPos * vec2(0.82, 1.0));
      vec3 c = color * (0.55 + 1.1 * exp(-d * d / 14.0));
      #ifndef NO_REFLECTION
        // A polished floor, not a mirror: it reflects more at grazing angles (Fresnel) and the
        // reflection blurs and fades away from the car.
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = 0.04 + 0.96 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
        float away = length(max(abs(vPos) - vec2(1.9, 0.75), 0.0));
        float rad = blur * (1.0 + 3.0 * smoothstep(0.0, 2.5, away));
        // The reflection has mipmaps: sample the level whose texels match the blur, with four
        // offset taps to smooth the mip blocks.
        float lod = clamp(log2(max(rad * float(textureSize(tDiffuse, 0).x), 1.0)), 0.0, 6.0);
        vec3 r = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float a = float(i) * 1.5708 + 0.785;
          r += tap(vec2(cos(a), sin(a)) * rad * 0.5, lod) * 0.25;
        }
        c += r * strength * fres * (1.0 - smoothstep(1.5, 7.0, away));
      #endif
      gl_FragColor = vec4(c, 1.0 - smoothstep(FADE_FROM, FADE_TO, d));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/**
 * A contact shadow made from the car itself, once: the car seen from the floor with a depth
 * material (darker the closer to the floor), blurred twice, laid on the floor as a texture.
 */
function bakeContactShadow(renderer: THREE.WebGLRenderer, scene: THREE.Scene, hide: THREE.Object3D[]) {
  const W = 5.6;
  const D = 2.7;
  const H = 1.1;
  const rt = new THREE.WebGLRenderTarget(512, Math.round((512 * D) / W));
  const rtBlur = new THREE.WebGLRenderTarget(rt.width, rt.height);
  rt.texture.generateMipmaps = rtBlur.texture.generateMipmaps = false;
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 0, H);
  cam.rotation.x = Math.PI / 2;
  cam.updateMatrixWorld();
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.darkness = { value: 1.35 };
    shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 1.6 ) * darkness );')}`;
  };
  depth.depthTest = false;
  depth.depthWrite = false;
  const prevTarget = renderer.getRenderTarget();
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  for (const o of hide) o.visible = false;
  scene.overrideMaterial = depth;
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  scene.overrideMaterial = null;
  for (const o of hide) o.visible = true;
  const h = new THREE.ShaderMaterial({ ...HorizontalBlurShader, uniforms: THREE.UniformsUtils.clone(HorizontalBlurShader.uniforms), depthTest: false });
  const v = new THREE.ShaderMaterial({ ...VerticalBlurShader, uniforms: THREE.UniformsUtils.clone(VerticalBlurShader.uniforms), depthTest: false });
  const quad = new FullScreenQuad(h);
  for (const amount of [3.2, 1.4, 0.6]) {
    quad.material = h;
    h.uniforms.tDiffuse!.value = rt.texture;
    h.uniforms.h!.value = amount / 256;
    renderer.setRenderTarget(rtBlur);
    quad.render(renderer);
    quad.material = v;
    v.uniforms.tDiffuse!.value = rtBlur.texture;
    v.uniforms.v!.value = amount / 256;
    renderer.setRenderTarget(rt);
    quad.render(renderer);
  }
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClear, prevAlpha);
  quad.dispose();
  h.dispose();
  v.dispose();
  depth.dispose();
  rtBlur.dispose();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, depthWrite: false }));
  mesh.position.y = 0.0015;
  mesh.renderOrder = -1;
  return { mesh, dispose: () => rt.dispose() };
}

const PAINT: Record<PaintId, { color: number; metalness: number; roughness: number; iridescence?: number }> = {
  pearl: { color: 0xe7e6e1, metalness: 0.18, roughness: 0.3, iridescence: 0.5 },
  graphite: { color: 0x2b2e33, metalness: 0.85, roughness: 0.36 },
  fjord: { color: 0x12294a, metalness: 0.82, roughness: 0.32 },
  copper: { color: 0x7c3f22, metalness: 0.9, roughness: 0.3 },
  glacier: { color: 0x7d9b97, metalness: 0.72, roughness: 0.34 },
};
const CALIPER: Record<CaliperId, number> = { graphite: 0x34373c, copper: 0xc27a48, ice: 0xb9d6ea };

/**
 * Camera views: azimuth from the front (+X) towards the right side (+Z), elevation, and the half
 * width and half height (metres) the frame must hold, so the car fills any stage shape.
 */
const VIEW: Record<ViewId, { az: number; el: number; w: number; h: number; x: number }> = {
  front: { az: 38, el: 9, w: 2.5, h: 1.2, x: 0.3 },
  side: { az: 90, el: 3, w: 2.62, h: 0.95, x: 0 },
  rear: { az: 146, el: 11, w: 2.5, h: 1.2, x: -0.3 },
  top: { az: 90, el: 80, w: 2.62, h: 1.3, x: 0 },
};

export function createCarScene(canvasEl: HTMLCanvasElement, opts: CarSceneOptions): CarScene {
  const stage = createStage(canvasEl, { tier: opts.tier, fov: 24, alpha: true });
  const { scene, camera, renderer } = stage;
  // Filmic tone mapping: highlights on the clearcoat roll off like a photograph instead of clipping.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const env = carStudio(renderer, opts.tier === 'low' ? 256 : 512);
  scene.environment = env;

  let reduced = opts.reduced;
  let disposed = false;
  const car = new THREE.Group();
  scene.add(car);
  // Small details the floor reflection would not show: drawn for the camera only (layer 1).
  const mainOnly: THREE.Object3D[] = [];

  // Materials
  const paint = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.25 });
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float trimD;\nvarying vec3 vBodyP;\nvarying vec3 vBodyN;\nvarying float vTrimD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBodyP = position;\nvBodyN = objectNormal;\nvTrimD = trimD;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${BODY_GLSL}`)
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nfloat bodyTrimW = gIn(vTrimD) * smoothstep(0.5, 0.6, abs(normalize(vBodyN).z));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0034, 0.0037, 0.0044), bodyTrimW);\nmetalnessFactor = mix(metalnessFactor, 0.4, bodyTrimW);\nroughnessFactor = mix(roughnessFactor, 0.2, bodyTrimW);\nfloat bodyGapW = bodyGap(vBodyP, normalize(vBodyN)) * (1.0 - bodyTrimW);\ndiffuseColor.rgb *= 1.0 - 0.9 * bodyGapW;\nroughnessFactor = mix(roughnessFactor, 0.85, bodyGapW);',
      )
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - bodyGapW;');
  };
  // The canopy: tinted glass you can see into, its frames and pillars, all in one material. The
  // glass reflections stay at full strength (added, not faded) while the cabin behind is dimmed, as
  // with real privacy glass; the frames and pillars are opaque.
  const canopyUniforms = {
    uPaint: { value: paint.color },
    uPaintMR: { value: new THREE.Vector2(0.82, 0.32) },
    uRoofPaint: { value: 0 },
  };
  const glass = new THREE.MeshPhysicalMaterial({
    metalness: 0,
    roughness: 0.02,
    ior: 1.52,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.15,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, canopyUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 canopy;\nvarying vec2 vCan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCan = canopy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CANOPY_GLSL}`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat canopyCoat = canopyLook(vCan, diffuseColor, roughnessFactor, metalnessFactor);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= canopyCoat;');
  };
  // The cabin: dark carpet and trim, leather seats, a glossy screen.
  const cabin = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.85, metalness: 0, envMapIntensity: 0.28 });
  const leather = new THREE.MeshPhysicalMaterial({ color: 0x171513, roughness: 0.5, sheen: 0.35, sheenRoughness: 0.55, sheenColor: 0x3a3632, envMapIntensity: 0.4 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: 0x030405, roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: 0x0b1a2e, emissiveIntensity: 0.9 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: 0.4, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
  const under = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.7, metalness: 0, envMapIntensity: 0.5 });

  // Body
  const xs = stations(REAR, FRONT, 0.022, [
    [REAR, REAR + 0.2, 0.006],
    [FRONT - 0.26, FRONT, 0.006],
    [AXLE.front - ARCH_R - 0.03, AXLE.front + ARCH_R + 0.03, 0.009],
    [AXLE.rear - ARCH_R - 0.03, AXLE.rear + ARCH_R + 0.03, 0.009],
  ]);
  // Groups: 0 paint, 1 black trim, 2 underbody, 3 cabin (the body's top under the glass)
  const bodyGeo = loft(xs, HALF, bodySection, true, 4, (c, n, h) => {
    // The floor wraps up the rounded ends: there it is bumper, painted, unless it faces the ground.
    if (h >= UNDER_FROM) return (c.x > FRONT - 0.26 || c.x < REAR + 0.19) && n.y > -0.55 ? 0 : 2;
    if (h < UPPER && n.y > 0.35 && c.x > CANOPY.rear + 0.02 && c.x < CANOPY.front - 0.02 && Math.abs(c.z) < canopyHalf(c.x) - 0.012) return 3;
    return 0;
  });
  softenEndCorners(bodyGeo, xs);
  // The satin black sill trim is drawn by the paint shader from this height (positive below the
  // trim line), so its edge is a smooth line rather than a row of triangles.
  {
    const pos = bodyGeo.getAttribute('position');
    const d = new Float32Array(pos.count);
    for (let j = 0; j < pos.count; j++) d[j] = bodyBottom(pos.getX(j)) + 0.075 - pos.getY(j);
    bodyGeo.setAttribute('trimD', new THREE.BufferAttribute(d, 1));
  }
  const body = new THREE.Mesh(bodyGeo, [paint, trim, under, cabin]);
  car.add(body);

  // Canopy: one strip of glass; its frames and pillars are drawn by its material.
  const cxs = stations(CANOPY.rear, CANOPY.front, 0.02, [
    [CANOPY.rear, CANOPY.rear + 0.15, 0.007],
    [CANOPY.front - 0.12, CANOPY.front, 0.007],
  ]);
  const canopyGeo = loft(cxs, CANOPY_N, canopySection, false, 1, () => 0);
  {
    // Canopy coordinates: x along the car, and 0 at the roof centre to 1 at the belt.
    const ring = CANOPY_N * 2 - 1;
    const pos = canopyGeo.getAttribute('position');
    const can = new Float32Array(pos.count * 2);
    for (let j = 0; j < pos.count; j++) {
      const k = j % ring;
      const h = k < CANOPY_N ? CANOPY_N - 1 - k : k - CANOPY_N + 1;
      can[j * 2] = pos.getX(j);
      can[j * 2 + 1] = h / (CANOPY_N - 1);
    }
    canopyGeo.setAttribute('canopy', new THREE.BufferAttribute(can, 2));
  }
  const canopy = new THREE.Mesh(canopyGeo, glass);
  canopy.renderOrder = 2;
  car.add(canopy);

  // What you see through the glass: seat backs and headrests, the dashboard with its screen, the
  // steering wheel (left-hand drive) and the console. Only their tops rise above the belt.
  const cabinGroup = new THREE.Group();
  const seatBack = new RoundedBoxGeometry(0.13, 0.6, 0.5, 4, 0.055);
  const headrest = new RoundedBoxGeometry(0.11, 0.19, 0.27, 4, 0.05);
  for (const [sx, top, tilt, sz] of [
    [-0.4, 1.05, 0.3, 0.37],
    [-1.1, 1.0, 0.36, 0.35],
  ] as Array<[number, number, number, number]>) {
    for (const side of [1, -1]) {
      const back = new THREE.Mesh(seatBack, leather);
      back.position.set(sx, top - 0.3, side * sz);
      back.rotation.z = tilt;
      const rest = new THREE.Mesh(headrest, leather);
      rest.position.set(sx - 0.42 * Math.sin(tilt), top - 0.3 + 0.42 * Math.cos(tilt), side * sz);
      rest.rotation.z = tilt;
      cabinGroup.add(back, rest);
    }
  }
  const dash = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.1, 1.1, 4, 0.045), cabin);
  dash.position.set(0.36, 0.93, 0);
  const screen = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.12, 0.32, 2, 0.005), screenMat);
  screen.position.set(0.2, 1.0, 0);
  screen.rotation.z = 0.38;
  const tunnel = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.16, 0.2, 3, 0.04), cabin);
  tunnel.position.set(-0.05, 0.89, 0);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.017, 12, 48), leather);
  wheelRim.position.set(0.12, 0.96, -0.37);
  wheelRim.lookAt(0.12 - Math.cos(0.45), 0.96 + Math.sin(0.45), -0.37);
  cabinGroup.add(dash, screen, tunnel, wheelRim);
  car.add(cabinGroup);
  mainOnly.push(cabinGroup);

  // Light bars: ribbons laid on the body surface, with a soft glow around them.
  const frontBar = lightRibbon(0.665, 0.026, 1, 0.8);
  const rearBar = lightRibbon(0.872, 0.022, -1, 0.84);
  const lightFrontMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, side: THREE.DoubleSide });
  const lightRearMat = new THREE.MeshBasicMaterial({ color: 0xff2a1f, side: THREE.DoubleSide });
  const glow = glowTexture();
  const glowFront = new THREE.MeshBasicMaterial({ color: 0xcfe0ff, alphaMap: glow, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const glowRear = new THREE.MeshBasicMaterial({ color: 0xff3020, alphaMap: glow, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  car.add(new THREE.Mesh(frontBar.bar, lightFrontMat), new THREE.Mesh(rearBar.bar, lightRearMat));
  // Dark housings around the bars, so they read on light paint too.
  car.add(
    new THREE.Mesh(lightRibbon(0.665, 0.062, 1, 0.83, 0, 0.0025).bar, trim),
    new THREE.Mesh(lightRibbon(0.872, 0.054, -1, 0.87, 0, 0.0025).bar, trim),
  );
  // The wordmark on the tail, in polished metal.
  const badgeTex = badgeTexture();
  const badge = new THREE.MeshPhysicalMaterial({ map: badgeTex, color: 0xdfe2e6, metalness: 1, roughness: 0.22, alphaTest: 0.5 });
  const badgeMesh = new THREE.Mesh(lightRibbon(0.79, 0.03, -1, 0.2, 0, 0.003).bar, badge);
  car.add(badgeMesh);
  mainOnly.push(badgeMesh);
  const gf = new THREE.Mesh(frontBar.glow!, glowFront);
  const gr = new THREE.Mesh(rearBar.glow!, glowRear);
  gf.renderOrder = gr.renderOrder = 5;
  car.add(gf, gr);
  mainOnly.push(gf, gr);

  // Headlamps at both ends of the bar: a dark glass pod with two projector lenses in chrome bezels.
  const pods = [new THREE.Mesh(lightRibbon(0.645, 0.084, 1, 0.82, 0, 0.0028, 0.5).bar, trim), new THREE.Mesh(lightRibbon(0.645, 0.084, 1, -0.5, 0, 0.0028, -0.82).bar, trim)];
  car.add(...pods);
  mainOnly.push(...pods);
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0e12, metalness: 0.3, roughness: 0.05, clearcoat: 1, emissive: 0x9fc4ff, emissiveIntensity: 0.14 });
  const bezels: THREE.BufferGeometry[] = [];
  const lenses: THREE.BufferGeometry[] = [];
  const axisY = new THREE.Vector3(0, 1, 0);
  const axisZ = new THREE.Vector3(0, 0, 1);
  for (const z of [0.585, 0.695, -0.585, -0.695]) {
    const y = 0.626;
    const x0 = endSurface(y, z, 1);
    const n = new THREE.Vector3(1, 0, -(endSurface(y, z + 0.01, 1) - endSurface(y, z - 0.01, 1)) / 0.02).normalize();
    bezels.push(
      new THREE.CylinderGeometry(0.02, 0.02, 0.012, 28, 1, true)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axisY, n))
        .translate(x0 + n.x * 0.004, y, z + n.z * 0.004),
    );
    lenses.push(
      new THREE.CircleGeometry(0.0195, 28)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axisZ, n))
        .translate(x0 + n.x * 0.006, y, z + n.z * 0.006),
    );
  }
  const bezelGeo = mergeGeometries(bezels);
  const lensGeo = mergeGeometries(lenses);
  for (const g of [...bezels, ...lenses]) g.dispose();

  // Intakes: a wide one under the nose and air curtains at its corners, in a hexagonal mesh; the
  // diffuser under the tail in satin black.
  const meshTex = meshTexture();
  meshTex.repeat.set(20, 2);
  const curtainTex = meshTex.clone();
  curtainTex.repeat.set(2, 3);
  const intakeMask = openingMask(1024, 92, 40);
  const curtainMask = openingMask(64, 112, 26);
  const grille = new THREE.MeshStandardMaterial({ map: meshTex, bumpMap: meshTex, bumpScale: 1.2, alphaMap: intakeMask, alphaTest: 0.5, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.8 });
  const curtain = new THREE.MeshStandardMaterial({ map: curtainTex, bumpMap: curtainTex, bumpScale: 1.2, alphaMap: curtainMask, alphaTest: 0.5, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.8 });
  const intakes = [
    new THREE.Mesh(lightRibbon(0.385, 0.1, 1, 0.56, 0).bar, grille),
    new THREE.Mesh(lightRibbon(0.47, 0.115, 1, 0.74, 0, 0.004, 0.665).bar, curtain),
    new THREE.Mesh(lightRibbon(0.47, 0.115, 1, -0.665, 0, 0.004, -0.74).bar, curtain),
    new THREE.Mesh(lightRibbon(0.44, 0.07, -1, 0.74, 0).bar, trim),
  ];
  car.add(...intakes);
  mainOnly.push(...intakes);

  // A thin polished line where the glass meets the body.
  const belt = new THREE.MeshPhysicalMaterial({ color: 0xd9dce0, metalness: 1, roughness: 0.15 });
  const lensMeshes = [new THREE.Mesh(bezelGeo, belt), new THREE.Mesh(lensGeo, lensMat)];
  car.add(...lensMeshes);
  mainOnly.push(...lensMeshes);
  for (const side of [1, -1]) {
    const pts: THREE.Vector3[] = [];
    const sec = new Float32Array(CANOPY_N * 2);
    for (let x = 0.6; x >= -1.42; x -= 0.05) {
      canopySection(x, sec);
      pts.push(new THREE.Vector3(x, sec[(CANOPY_N - 1) * 2]! + 0.018, sec[(CANOPY_N - 1) * 2 + 1]! * side * 1.004));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0055, 6, false), belt);
    car.add(tube);
    mainOnly.push(tube);
  }

  // Mirror pods on short black stalks.
  for (const side of [1, -1]) {
    const podGeo = new THREE.SphereGeometry(1, 32, 16).scale(0.1, 0.042, 0.06).translate(0.52, 0.945, side * 0.93);
    podGeo.setAttribute('trimD', new THREE.BufferAttribute(new Float32Array(podGeo.getAttribute('position').count).fill(-1), 1));
    const pod = new THREE.Mesh(podGeo, paint);
    const stalk = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.016, 0.18, 2, 0.006), trim);
    stalk.position.set(0.535, 0.928, side * 0.8);
    car.add(pod, stalk);
  }

  // Wheels
  const rubber = new THREE.MeshPhysicalMaterial({ color: 0x17181a, roughness: 0.78, metalness: 0, envMapIntensity: 0.6, sheen: 0.35, sheenRoughness: 0.7, sheenColor: 0x4a4a4a });
  const barrel = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0.9, roughness: 0.4 });
  const discMat = new THREE.MeshPhysicalMaterial({ map: discTexture(), metalness: 0.85, roughness: 0.42 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x2c2e32, metalness: 0.7, roughness: 0.55 });
  const caliperMat = new THREE.MeshPhysicalMaterial({ color: CALIPER[opts.config.caliper], metalness: 0.2, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  // Painted silver alloy, diamond-cut faces, gloss black, polished lip, nuts.
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xaeb2b8, metalness: 1, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.08 });
  const machined = new THREE.MeshPhysicalMaterial({ color: 0xe2e4e7, metalness: 1, roughness: 0.16 });
  const gloss = new THREE.MeshPhysicalMaterial({ color: 0x0d0e10, metalness: 0.4, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04 });
  const lip = new THREE.MeshPhysicalMaterial({ color: 0xe9ebee, metalness: 1, roughness: 0.12 });
  const nutMat = new THREE.MeshPhysicalMaterial({ color: 0x9a9da2, metalness: 1, roughness: 0.25 });

  const tyreGeo = tyreGeometry();
  const barrelGeo = lathe(
    [
      [0.25, -0.1],
      [0.262, -0.1],
      [0.262, 0.1],
      [0.25, 0.1],
      [0.25, -0.1],
    ],
    64,
  );
  const discGeo = new THREE.CylinderGeometry(0.212, 0.212, 0.026, 72);
  const hatGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 40);
  const lipGeo = new THREE.TorusGeometry(TYRE.rim - 0.004, 0.008, 8, 96);
  // Hub with five nuts and a centre cap; the spokes grow out of it.
  const hubGeo = lathe(
    [
      [0.09, 0.028],
      [0.088, 0.05],
      [0.08, 0.06],
      [0.05, 0.064],
      [0, 0.066],
    ],
    48,
  ).rotateX(Math.PI / 2);
  const nutsGeo = mergeGeometries(
    Array.from({ length: 5 }, (_, k) => {
      const a = (k / 5) * TAU + TAU / 10;
      return new THREE.CylinderGeometry(0.0105, 0.0105, 0.018, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0.07);
    }),
  );
  const capGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.008, 40).rotateX(Math.PI / 2).translate(0, 0, 0.069);
  const capRingGeo = new THREE.TorusGeometry(0.028, 0.0022, 6, 40).translate(0, 0, 0.073);
  // The aero wheel's outer ring, which closes the face like a turbine.
  const flangeGeo = lathe(
    [
      [0.255, 0.091],
      [0.252, 0.097],
      [0.218, 0.095],
      [0.212, 0.086],
    ],
    96,
  ).rotateX(Math.PI / 2);
  const faceGeo = {
    aero: spokeGeometry({ count: 5, r0: 0.07, r1: 0.214, w0: 0.056, w1: 0.084, z0: 0.062, z1: 0.091, depth: 0.03, chamfer: 0.006, sweep: 0.26 }),
    aeroFins: spokeGeometry({ count: 5, phase: TAU / 10, r0: 0.09, r1: 0.214, w0: 0.012, w1: 0.05, z0: 0.056, z1: 0.087, depth: 0.012, chamfer: 0.003, sweep: 0.26 }),
    blade: spokeGeometry({ count: 10, r0: 0.07, r1: 0.252, w0: 0.024, w1: 0.03, z0: 0.06, z1: 0.096, depth: 0.034, chamfer: 0.004, sweep: 0.14 }),
    forged: spokeGeometry({ count: 5, pair: 0.105, r0: 0.07, r1: 0.252, w0: 0.034, w1: 0.03, z0: 0.058, z1: 0.096, depth: 0.03, chamfer: 0.005 }),
  };
  const caliperGeo = (() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.235, -0.62, 0.62, false);
    s.absarc(0, 0, 0.15, 0.62, -0.62, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -0.05);
    return g;
  })();

  function makeWheel(x: number, side: 1 | -1, track: number): WheelSet {
    const group = new THREE.Group();
    group.position.set(x, AXLE.y, side * track);
    // Wheel local frame: axle along +Z = outward. The left wheels are mirrored, so the calipers
    // sit behind the disc on both sides.
    if (side < 0) group.scale.z = -1;
    const spin = new THREE.Group();
    group.add(spin);
    const turned = (geo: THREE.BufferGeometry, mat: THREE.Material, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = Math.PI / 2;
      m.position.z = z;
      spin.add(m);
      return m;
    };
    turned(tyreGeo, rubber);
    turned(barrelGeo, barrel);
    turned(discGeo, discMat, -0.03);
    mainOnly.push(turned(hatGeo, hatMat, -0.005));
    const l = new THREE.Mesh(lipGeo, lip);
    l.position.z = 0.1;
    spin.add(l);
    const faces = {} as Record<WheelId, THREE.Group>;
    const face = (id: WheelId, parts: Array<[THREE.BufferGeometry, THREE.Material | THREE.Material[]]>) => {
      const g = new THREE.Group();
      for (const [geo, mat] of parts) g.add(new THREE.Mesh(geo, mat));
      faces[id] = g;
      spin.add(g);
    };
    face('aero', [
      [faceGeo.aero, [silver, machined]],
      [faceGeo.aeroFins, gloss],
      [flangeGeo, machined],
      [hubGeo, silver],
    ]);
    face('blade', [
      [faceGeo.blade, [silver, machined]],
      [hubGeo, silver],
    ]);
    face('forged', [
      [faceGeo.forged, [gloss, machined]],
      [hubGeo, gloss],
    ]);
    const centre = [new THREE.Mesh(nutsGeo, nutMat), new THREE.Mesh(capGeo, gloss), new THREE.Mesh(capRingGeo, lip)];
    spin.add(...centre);
    mainOnly.push(...centre);
    // Caliper: fixed, behind the spokes at the top rear of the disc.
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.z = -0.04;
    caliper.rotation.z = Math.PI * 0.62;
    group.add(caliper);
    mainOnly.push(caliper);
    car.add(group);
    return { group, spin, faces, caliper };
  }
  const wheels = [
    makeWheel(AXLE.front, 1, TRACK.front),
    makeWheel(AXLE.front, -1, TRACK.front),
    makeWheel(AXLE.rear, 1, TRACK.rear),
    makeWheel(AXLE.rear, -1, TRACK.rear),
  ];

  // Shadows: the car's own contact shadow, baked once, over a broad soft one.
  const contact = bakeContactShadow(renderer, scene, [gf, gr]);
  car.add(contact.mesh);
  const ambientShadow = createContactShadow(6.4, 3.3, 0.4);
  ambientShadow.position.y = 0.001;
  ambientShadow.renderOrder = -1;
  car.add(ambientShadow);
  mainOnly.push(contact.mesh, ambientShadow);

  // The floor: reflective where a second render is affordable.
  const reflective = opts.tier !== 'low';
  const floorGeo = new THREE.CircleGeometry(FLOOR_R, 96);
  const floorDefines = { FADE_FROM: (FLOOR_R * 0.42).toFixed(2), FADE_TO: (FLOOR_R * 0.98).toFixed(2), ...(reflective ? {} : { NO_REFLECTION: '' }) };
  let reflector: Reflector | null = null;
  let floor: THREE.Mesh;
  if (reflective) {
    reflector = new Reflector(floorGeo, { clipBias: 0.002, textureWidth: 512, textureHeight: 512, color: 0x0d0f12, multisample: 0, shader: FLOOR_SHADER });
    const rt = reflector.getRenderTarget().texture;
    rt.generateMipmaps = true;
    rt.minFilter = THREE.LinearMipmapLinearFilter;
    floor = reflector;
  } else {
    floor = new THREE.Mesh(
      floorGeo,
      new THREE.ShaderMaterial({ ...FLOOR_SHADER, uniforms: { ...THREE.UniformsUtils.clone(FLOOR_SHADER.uniforms), color: { value: new THREE.Color(0x0d0f12) }, textureMatrix: { value: new THREE.Matrix4() } } }),
    );
  }
  const floorMat = floor.material as THREE.ShaderMaterial;
  floorMat.defines = { ...floorMat.defines, ...floorDefines };
  floorMat.transparent = true;
  floorMat.needsUpdate = true;
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  scene.add(floor);
  // The reflection is drawn at half the canvas resolution: cheaper, and softer like a real floor.
  const sizeReflection = () => {
    if (!reflector) return;
    const pr = renderer.getPixelRatio();
    reflector.getRenderTarget().setSize(Math.max(256, Math.round(canvasEl.clientWidth * pr * 0.5)), Math.max(160, Math.round(canvasEl.clientHeight * pr * 0.5)));
  };
  sizeReflection();
  // The reflection camera is a copy of the camera made on first use: make it now, before the
  // camera also sees layer 1, so the reflection leaves the details out.
  reflector?.getReflectionCamera(camera);
  camera.layers.enable(1);
  for (const o of mainOnly) o.traverse((c) => c.layers.set(1));

  // Configuration
  let config = opts.config;
  const paintColor = new THREE.Color(PAINT[config.paint].color);
  const paintTarget = new THREE.Color().copy(paintColor);
  let paintMix = 1;
  const applyPaint = (id: PaintId, instant: boolean) => {
    const p = PAINT[id];
    paint.metalness = p.metalness;
    paint.roughness = p.roughness;
    canopyUniforms.uPaintMR.value.set(p.metalness, p.roughness);
    paint.iridescence = p.iridescence ?? 0;
    paint.iridescenceIOR = 1.5;
    paintTarget.setHex(p.color);
    if (instant) {
      paintColor.copy(paintTarget);
      paintMix = 1;
    } else paintMix = 0;
    paint.color.copy(paintColor);
  };
  const applyWheels = (id: WheelId) => {
    for (const w of wheels) for (const k of Object.keys(w.faces) as WheelId[]) w.faces[k].visible = k === id;
  };
  const applyRoof = (id: RoofId) => {
    canopyUniforms.uRoofPaint.value = id === 'body' ? 1 : 0;
  };
  const applyConfig = (c: CarConfig, instant: boolean) => {
    const prev = config;
    config = c;
    applyPaint(c.paint, instant);
    applyWheels(c.wheels);
    caliperMat.color.setHex(CALIPER[c.caliper]);
    applyRoof(c.roof);
    if (!instant && prev.wheels !== c.wheels) spinTarget += TAU;
  };

  // Camera: springs on azimuth, elevation and distance.
  const target = new THREE.Vector3(0.02, 0.6, 0);
  const deg = THREE.MathUtils.degToRad;
  const az = new Spring(deg(VIEW[opts.view].az), SPRINGS.heavy);
  const el = new Spring(deg(VIEW[opts.view].el), SPRINGS.heavy);
  const fitW = new Spring(VIEW[opts.view].w, SPRINGS.heavy);
  const fitH = new Spring(VIEW[opts.view].h, SPRINGS.heavy);
  const aimX = new Spring(VIEW[opts.view].x, SPRINGS.heavy);
  let azVel = 0;
  let dragging = false;
  let spin = 0;
  let spinTarget = 0;
  const intro = !reduced && !opts.still;
  if (intro) {
    // Arrive from further round and lower, then settle into the chosen view.
    az.jump(az.value - deg(32));
    el.jump(deg(2));
    fitW.jump(fitW.value * 1.35);
    fitH.jump(fitH.value * 1.35);
    az.set(deg(VIEW[opts.view].az));
    el.set(deg(VIEW[opts.view].el));
    fitW.set(VIEW[opts.view].w);
    fitH.set(VIEW[opts.view].h);
  }

  const placeCamera = () => {
    const vfov = deg(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = Math.max(fitW.value / Math.tan(hfov / 2), fitH.value / Math.tan(vfov / 2));
    const ce = Math.cos(el.value);
    target.x = aimX.value;
    camera.position.set(target.x + dist * ce * Math.cos(az.value), target.y + dist * Math.sin(el.value), target.z + dist * ce * Math.sin(az.value));
    camera.lookAt(target);
  };

  let sleeping = false;
  let view: ViewId = opts.view;
  function update(dt: number) {
    if (reduced || opts.still) {
      az.jump(az.target);
      el.jump(el.target);
      fitW.jump(fitW.target);
      fitH.jump(fitH.target);
      aimX.jump(aimX.target);
      spin = spinTarget;
      paintColor.copy(paintTarget);
      paintMix = 1;
    } else {
      if (!dragging) {
        az.target += azVel * dt;
        azVel = damp(azVel, 0, 3.4, dt);
      }
      az.step(dt);
      el.step(dt);
      fitW.step(dt);
      fitH.step(dt);
      aimX.step(dt);
      spin = damp(spin, spinTarget, 4.2, dt);
      if (paintMix < 1) {
        paintMix = Math.min(1, paintMix + dt / 0.45);
        paintColor.lerp(paintTarget, paintMix);
      }
    }
    paint.color.copy(paintColor);
    for (const w of wheels) w.spin.rotation.z = -spin;
    placeCamera();
    // Sleep when nothing moves: the loop stops until the next change.
    const still = az.settled && el.settled && fitW.settled && fitH.settled && aimX.settled && Math.abs(spin - spinTarget) < 1e-3 && paintMix >= 1 && Math.abs(azVel) < 1e-3 && !dragging;
    if (still && !reduced && !opts.still) {
      sleeping = true;
      stage.stop();
      invalidate();
    }
  }

  let pending = false;
  const invalidate = () => {
    if (pending || disposed) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (disposed) return;
      placeCamera();
      renderer.render(scene, camera);
    });
  };
  const wake = () => {
    if (disposed) return;
    if (reduced || opts.still) {
      update(0);
      invalidate();
      return;
    }
    if (sleeping) {
      sleeping = false;
      stage.start(update);
    }
  };
  function goTo(v: ViewId) {
    view = v;
    const a = deg(VIEW[v].az);
    // Take the short way round from wherever the camera is now.
    az.target = a + Math.round((az.value - a) / TAU) * TAU;
    el.set(deg(VIEW[v].el));
    fitW.set(VIEW[v].w);
    fitH.set(VIEW[v].h);
    aimX.set(VIEW[v].x);
    azVel = 0;
    wake();
  }
  const ro = new ResizeObserver(() => {
    sizeReflection();
    invalidate();
  });
  ro.observe(canvasEl);

  applyConfig(config, true);
  placeCamera();
  const ready = (async () => {
    try {
      await renderer.compileAsync(scene, camera);
    } catch {
      /* compile on first render */
    }
    if (disposed) return;
    if (reduced || opts.still) invalidate();
    else stage.start(update);
  })();

  return {
    ready,
    setConfig(c) {
      applyConfig(c, reduced || !!opts.still);
      wake();
    },
    setView: goTo,
    setReduced(r) {
      reduced = r;
      if (r) {
        stage.stop();
        sleeping = true;
        update(0);
        invalidate();
      } else wake();
    },
    drag(dx, dy) {
      dragging = true;
      az.target += dx * 0.0065;
      azVel = dx * 0.35;
      el.target = clamp(el.target + dy * 0.0035, deg(1), deg(82));
      if (reduced) {
        az.jump(az.target);
        el.jump(el.target);
      }
      wake();
    },
    release() {
      dragging = false;
      wake();
    },
    nudge(dir) {
      az.target += dir * deg(reduced ? 20 : 25);
      if (reduced) az.jump(az.target);
      wake();
    },
    reset() {
      // Back to the chosen view, wherever the camera was dragged.
      goTo(view);
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      env.dispose();
      discMat.map?.dispose();
      badgeTex.dispose();
      meshTex.dispose();
      curtainTex.dispose();
      intakeMask.dispose();
      curtainMask.dispose();
      contact.dispose();
      reflector?.dispose();
      stage.dispose();
    },
  };
}
