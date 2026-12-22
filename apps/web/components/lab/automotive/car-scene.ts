import * as THREE from 'three';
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
    put(ys + (yt - ys) * Math.pow(s, 2 / SUPER), w * Math.pow(c, 2 / SUPER));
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

/** Canopy half section: from the roof centre down to the belt, where it stands on the body. */
const CANOPY_N = 26;
function canopySection(x: number, out: Float32Array) {
  const w = bodyWidth(x);
  const ys = shoulder(x);
  const yt = bodyTop(x);
  // The canopy narrows towards both ends, more at the back.
  const u = (x - CANOPY.rear) / (CANOPY.front - CANOPY.rear);
  const taper = 0.8 + 0.12 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) - 0.07 * Math.pow(THREE.MathUtils.smoothstep(u, 0.72, 1), 2);
  const wc = w * 0.86 * taper;
  // Height of the body surface under the canopy's edge (same superellipse as the body).
  const base = ys + (yt - ys) * Math.pow(Math.max(0, 1 - Math.pow(wc / w, SUPER)), 1 / SUPER) - 0.012;
  const top = Math.max(base, yt - 0.006) + roofLine(x);
  for (let i = 0; i < CANOPY_N; i++) {
    const p = (1 - i / (CANOPY_N - 1)) * (Math.PI / 2);
    out[i * 2] = base + (top - base) * Math.pow(Math.sin(p), 2 / 2.3);
    out[i * 2 + 1] = wc * Math.pow(Math.cos(p), 2 / 2.3);
  }
}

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
function lightRibbon(y: number, h: number, dir: 1 | -1, zMax: number, glowScale = 2.2, lift = 0.004) {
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
      const z = -zMax + (2 * zMax * i) / N;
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
  return { bar: build(h / 2, lift), glow: build(h * glowScale, 0.01) };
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

/** Stations along the car, finer at the rounded ends and through the arches. */
function stations(from: number, to: number, step: number, fine: Array<[number, number, number]> = []): number[] {
  const xs: number[] = [];
  for (let x = from; x < to; x += step) xs.push(x);
  for (const [a, b, s] of fine) for (let x = a; x < b; x += s) xs.push(x);
  xs.push(to);
  xs.sort((a, b) => a - b);
  return xs.filter((x, i) => i === 0 || x - xs[i - 1]! > 1e-4);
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

/** Aero cover: a silver disc with five turbine slots, drawn on a canvas. */
function aeroTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(s / 2, s / 2, s * 0.05, s / 2, s / 2, s / 2);
  grd.addColorStop(0, '#d9dde2');
  grd.addColorStop(0.75, '#aeb3ba');
  grd.addColorStop(1, '#8d939b');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  g.fillStyle = '#16181b';
  for (let k = 0; k < 5; k++) {
    g.save();
    g.rotate((k / 5) * TAU);
    g.beginPath();
    g.moveTo(s * 0.13, -s * 0.02);
    g.bezierCurveTo(s * 0.22, -s * 0.1, s * 0.33, -s * 0.12, s * 0.43, -s * 0.06);
    g.lineTo(s * 0.43, s * 0.03);
    g.bezierCurveTo(s * 0.33, -s * 0.03, s * 0.22, -s * 0.0, s * 0.14, s * 0.05);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.fillStyle = '#2a2d31';
  g.beginPath();
  g.arc(0, 0, s * 0.07, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, s * 0.475, 0, TAU);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

interface WheelSet {
  group: THREE.Group;
  spin: THREE.Group;
  faces: Record<WheelId, THREE.Group>;
  caliper: THREE.Mesh;
}

/* Studio light for paint: long soft strips overhead and along the sides, a dark room, a grey floor. */
function carStudio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(30, 64, 32),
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
          vec3 c = mix(vec3(0.018, 0.02, 0.024), vec3(0.05, 0.055, 0.062), smoothstep(-10.0, 70.0, el));
          // Overhead: a long softbox along the car with crisp edges, and two thin strips beside it,
          // the highlights that run down the hood and the roof.
          float up = step(0.0, d.y);
          float over = band(d.x, -0.7, 0.7, 0.015) * band(d.z, -0.16, 0.16, 0.012) * up;
          float side = band(d.x, -0.75, 0.75, 0.015) * (band(d.z, 0.3, 0.36, 0.008) + band(d.z, -0.36, -0.3, 0.008)) * up;
          c += vec3(3.2, 3.15, 3.05) * over + vec3(2.2) * side;
          // Two horizontal strips on each side: the lines that trace the shoulder.
          float strips = band(el, 7.0, 10.5, 1.2) + 0.7 * band(el, 22.0, 24.5, 1.0);
          c += vec3(2.2) * strips * (band(az, 25.0, 155.0, 10.0) + band(az, -155.0, -25.0, 10.0));
          // A warm kicker behind, low, for the rear three-quarter.
          c += vec3(1.6, 1.15, 0.8) * band(abs(az), 160.0, 181.0, 6.0) * band(el, 2.0, 16.0, 3.0);
          // Rim light high behind: a bright edge along the roof and the deck.
          c += vec3(1.4) * band(abs(az), 150.0, 181.0, 8.0) * band(el, 32.0, 50.0, 4.0);
          // The studio wall at the horizon: a soft band the flanks reflect.
          c += vec3(0.3, 0.31, 0.33) * band(el, -9.0, 3.0, 5.0);
          // Floor: grey, brighter near the car.
          c += vec3(0.11, 0.115, 0.12) * smoothstep(-2.0, -40.0, el) * (1.0 - smoothstep(-40.0, -85.0, el) * 0.5);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  env.add(room);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.015);
  pmrem.dispose();
  room.geometry.dispose();
  (room.material as THREE.Material).dispose();
  return rt.texture;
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
  renderer.toneMappingExposure = 1.1;
  const env = carStudio(renderer);
  scene.environment = env;

  let reduced = opts.reduced;
  let disposed = false;
  const car = new THREE.Group();
  scene.add(car);

  // Materials
  const paint = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x06080b, metalness: 0.25, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.15 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: 0.4, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
  const under = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.7, metalness: 0, envMapIntensity: 0.5 });

  // Body
  const xs = stations(REAR, FRONT, 0.022, [
    [REAR, REAR + 0.2, 0.006],
    [FRONT - 0.26, FRONT, 0.006],
    [AXLE.front - ARCH_R - 0.03, AXLE.front + ARCH_R + 0.03, 0.009],
    [AXLE.rear - ARCH_R - 0.03, AXLE.rear + ARCH_R + 0.03, 0.009],
  ]);
  // Groups: 0 paint, 1 black trim, 2 underbody
  const bodyGeo = loft(xs, HALF, bodySection, true, 3, (c, n, h) => {
    // The floor wraps up the rounded ends: there it is bumper, painted, unless it faces the ground.
    if (h >= UNDER_FROM) return (c.x > FRONT - 0.26 || c.x < REAR + 0.19) && n.y > -0.55 ? 0 : 2;
    if (Math.abs(n.z) > 0.55 && c.y < bodyBottom(c.x) + 0.075) return 1;
    return 0;
  });
  softenEndCorners(bodyGeo, xs);
  const body = new THREE.Mesh(bodyGeo, [paint, trim, under]);
  car.add(body);

  // Canopy: glass, with the roof panel as its own group (glass or body colour).
  const cxs = stations(CANOPY.rear, CANOPY.front, 0.02, [
    [CANOPY.rear, CANOPY.rear + 0.15, 0.007],
    [CANOPY.front - 0.12, CANOPY.front, 0.007],
  ]);
  const canopyGeo = loft(cxs, CANOPY_N, canopySection, false, 2, (c, n) => (c.x < 0.08 && c.x > -1.22 && n.y > 0.8 ? 1 : 0));
  const canopy = new THREE.Mesh(canopyGeo, [glass, glass]);
  car.add(canopy);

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
  const gf = new THREE.Mesh(frontBar.glow, glowFront);
  const gr = new THREE.Mesh(rearBar.glow, glowRear);
  gf.renderOrder = gr.renderOrder = 5;
  car.add(gf, gr);

  // The intake under the nose and the diffuser under the tail: satin black bands on the surface.
  const intake = lightRibbon(0.37, 0.07, 1, 0.6, 0.5).bar;
  const diffuser = lightRibbon(0.44, 0.07, -1, 0.74, 0.5).bar;
  car.add(new THREE.Mesh(intake, trim), new THREE.Mesh(diffuser, trim));

  // A thin polished line where the glass meets the body.
  const belt = new THREE.MeshPhysicalMaterial({ color: 0xd9dce0, metalness: 1, roughness: 0.15 });
  for (const side of [1, -1]) {
    const pts: THREE.Vector3[] = [];
    const sec = new Float32Array(CANOPY_N * 2);
    for (let x = 0.6; x >= -1.5; x -= 0.05) {
      canopySection(x, sec);
      pts.push(new THREE.Vector3(x, sec[(CANOPY_N - 1) * 2]! + 0.018, sec[(CANOPY_N - 1) * 2 + 1]! * side * 1.004));
    }
    car.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0055, 6, false), belt));
  }

  // Mirror pods on short black stalks.
  for (const side of [1, -1]) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), paint);
    pod.scale.set(0.1, 0.042, 0.06);
    pod.position.set(0.52, 0.945, side * 0.93);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.22), trim);
    stalk.position.set(0.53, 0.925, side * 0.79);
    car.add(pod, stalk);
  }

  // Wheels
  const rubber = new THREE.MeshPhysicalMaterial({ color: 0x131416, roughness: 0.82, metalness: 0, envMapIntensity: 0.55, sheen: 0.3, sheenRoughness: 0.8, sheenColor: 0x444444 });
  const barrel = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0.9, roughness: 0.4 });
  const disc = new THREE.MeshPhysicalMaterial({ color: 0x8b8e93, metalness: 0.95, roughness: 0.42 });
  const caliperMat = new THREE.MeshPhysicalMaterial({ color: CALIPER[opts.config.caliper], metalness: 0.2, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const aeroMat = new THREE.MeshPhysicalMaterial({ map: aeroTexture(), metalness: 0.75, roughness: 0.3, clearcoat: 0.6 });
  const machined = new THREE.MeshPhysicalMaterial({ color: 0xd4d7db, metalness: 1, roughness: 0.22 });
  const gloss = new THREE.MeshPhysicalMaterial({ color: 0x101113, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const lip = new THREE.MeshPhysicalMaterial({ color: 0xe9ebee, metalness: 1, roughness: 0.12 });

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
  const discGeo = new THREE.CylinderGeometry(0.212, 0.212, 0.03, 64);
  const hatGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 32);
  const lipGeo = new THREE.TorusGeometry(TYRE.rim - 0.004, 0.008, 8, 96);
  const aeroGeo = new THREE.CircleGeometry(TYRE.rim - 0.008, 64);
  const spokeGeo = (len: number, w0: number, w1: number, depth: number) => {
    const s = new THREE.Shape();
    const r0 = 0.055;
    s.moveTo(r0, -w0 / 2);
    s.lineTo(r0 + len, -w1 / 2);
    s.lineTo(r0 + len, w1 / 2);
    s.lineTo(r0, w0 / 2);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  const bladeSpoke = spokeGeo(0.2, 0.034, 0.02, 0.028);
  const forgedSpoke = spokeGeo(0.205, 0.05, 0.026, 0.036);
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
    const tyre = new THREE.Mesh(tyreGeo, rubber);
    tyre.rotation.x = Math.PI / 2;
    spin.add(tyre);
    const br = new THREE.Mesh(barrelGeo, barrel);
    br.rotation.x = Math.PI / 2;
    spin.add(br);
    const d = new THREE.Mesh(discGeo, disc);
    d.rotation.x = Math.PI / 2;
    d.position.z = -0.03;
    spin.add(d);
    const hat = new THREE.Mesh(hatGeo, barrel);
    hat.rotation.x = Math.PI / 2;
    hat.position.z = 0.0;
    spin.add(hat);
    const l = new THREE.Mesh(lipGeo, lip);
    l.position.z = 0.1;
    spin.add(l);
    const faces = {} as Record<WheelId, THREE.Group>;
    // Aero: a covered disc.
    faces.aero = new THREE.Group();
    const cover = new THREE.Mesh(aeroGeo, aeroMat);
    cover.position.z = 0.095;
    faces.aero.add(cover);
    // Blade: ten thin spokes from a machined hub.
    faces.blade = new THREE.Group();
    for (let k = 0; k < 10; k++) {
      const s = new THREE.Mesh(bladeSpoke, machined);
      s.rotation.z = (k / 10) * TAU;
      s.position.z = 0.08;
      faces.blade.add(s);
    }
    const bhub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.04, 32), machined);
    bhub.rotation.x = Math.PI / 2;
    bhub.position.z = 0.085;
    faces.blade.add(bhub);
    // Forged: five double spokes in gloss black.
    faces.forged = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      for (const off of [-0.09, 0.09]) {
        const s = new THREE.Mesh(forgedSpoke, gloss);
        s.rotation.z = (k / 5) * TAU + off;
        s.position.z = 0.082;
        faces.forged.add(s);
      }
    }
    const fhub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.045, 32), gloss);
    fhub.rotation.x = Math.PI / 2;
    fhub.position.z = 0.085;
    faces.forged.add(fhub);
    for (const f of Object.values(faces)) spin.add(f);
    // Centre cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 32), lip);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.11;
    spin.add(cap);
    // Caliper: fixed, behind the spokes at the top rear of the disc.
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.z = -0.03;
    caliper.rotation.z = Math.PI * 0.62;
    group.add(caliper);
    car.add(group);
    return { group, spin, faces, caliper };
  }
  const wheels = [
    makeWheel(AXLE.front, 1, TRACK.front),
    makeWheel(AXLE.front, -1, TRACK.front),
    makeWheel(AXLE.rear, 1, TRACK.rear),
    makeWheel(AXLE.rear, -1, TRACK.rear),
  ];

  // Shadows: one soft shadow for the car and a darker one under each tyre.
  const shadow = createContactShadow(5.6, 2.7, 0.62);
  shadow.position.y = 0.002;
  car.add(shadow);
  for (const w of wheels) {
    const s = createContactShadow(0.7, 0.42, 0.85);
    s.position.set(w.group.position.x, 0.004, w.group.position.z);
    car.add(s);
  }

  // Configuration
  let config = opts.config;
  const paintColor = new THREE.Color(PAINT[config.paint].color);
  const paintTarget = new THREE.Color().copy(paintColor);
  let paintMix = 1;
  const applyPaint = (id: PaintId, instant: boolean) => {
    const p = PAINT[id];
    paint.metalness = p.metalness;
    paint.roughness = p.roughness;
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
    (canopy.material as THREE.Material[])[1] = id === 'body' ? paint : glass;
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
  const ro = new ResizeObserver(() => invalidate());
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
      aeroMat.map?.dispose();
      stage.dispose();
    },
  };
}
