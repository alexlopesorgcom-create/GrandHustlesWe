import * as THREE from 'three';
import { createContactShadow, createStage, createStudioEnvironment } from '@shinovare/three-engine';
import { Spring, SPRINGS, clamp, damp, smoothstep, type PerformanceTier } from '@shinovare/motion-engine';
import { PARTS, type CaseId, type DialId, type PartId, type StrapId, type WatchConfig } from '@/lib/lab/luxury';
import { studioLight } from '../light';

/*
 * Maison Oblique · Calibre 33, built from code: lathe profiles for the case, bezel and crystal, a
 * sunray dial with an open heart at half past seven, faceted hands, a gear train, a beating balance
 * and a rotor. Nothing is downloaded. Units are centimetres-ish: the case is about 4.2 across.
 *
 * The dial faces +Y. Twelve o'clock points to -Z, three o'clock to +X. Exploding moves each part
 * along +Y by its own distance, with a short stagger, while the camera pulls back to keep the whole
 * stack in frame.
 */

const TAU = Math.PI * 2;

export interface WatchSceneOptions {
  tier: PerformanceTier;
  reduced: boolean;
  config: WatchConfig;
  explode: number;
  /** A fixed pose and time for the still images (posters): 10:09:30, no idle turn. */
  still?: boolean;
}

export interface WatchScene {
  setExplode(v: number): void;
  setConfig(c: WatchConfig): void;
  /** Turns the studio light around the watch, in degrees. */
  setLight(deg: number): void;
  /** One slow turn of the light (not with reduced motion). */
  sweepLight(): void;
  select(p: PartId | null): void;
  setReduced(r: boolean): void;
  /** Pointer drag, in CSS pixels. */
  drag(dx: number, dy: number): void;
  release(): void;
  /** Keyboard turn: one step left (-1) or right (1). */
  nudge(dir: -1 | 1): void;
  reset(): void;
  /** Where the selected part's label should point, in CSS px relative to the canvas. */
  anchor(p: PartId): { x: number; y: number } | null;
  onFrame(cb: (() => void) | null): void;
  ready: Promise<void>;
  dispose(): void;
}

/* ── Materials ─────────────────────────────────────────────────────────────────────────────── */

type Finish = { color: number; metalness: number; roughness: number; clearcoat?: number };
const CASE_FINISH: Record<CaseId, Finish> = {
  steel: { color: 0xd5d8dd, metalness: 1, roughness: 0.2 },
  titanium: { color: 0x9a9fa5, metalness: 1, roughness: 0.36 },
  ceramic: { color: 0x0b0c0e, metalness: 0, roughness: 0.16, clearcoat: 1 },
  rose: { color: 0xe4ab8c, metalness: 1, roughness: 0.18 },
};
/** Polished trim (indices, hands, bezel edge) that goes with each case. */
const TRIM_FINISH: Record<CaseId, Finish> = {
  steel: { color: 0xeef0f3, metalness: 1, roughness: 0.07 },
  titanium: { color: 0xe3e6ea, metalness: 1, roughness: 0.1 },
  ceramic: { color: 0xe9ebef, metalness: 1, roughness: 0.08 },
  rose: { color: 0xeeb79a, metalness: 1, roughness: 0.08 },
};
const DIAL_COLORS: Record<DialId, { base: string; centre: string; print: string; seconds: number }> = {
  midnight: { base: '#142a52', centre: '#2b528f', print: '#f1ede4', seconds: 0xc9a96b },
  onyx: { base: '#0b0c0f', centre: '#24262c', print: '#efe9dd', seconds: 0xc9a96b },
  forest: { base: '#163a2d', centre: '#2f6650', print: '#f1ede4', seconds: 0xe7d6a8 },
  silver: { base: '#b9bec5', centre: '#e8ebee', print: '#1a1c21', seconds: 0x1f3fae },
};
const STRAP_FINISH: Record<StrapId, { color: number; roughness: number; sheen: number; stitch: number }> = {
  cognac: { color: 0x7d4626, roughness: 0.62, sheen: 0.5, stitch: 0xe9dcc4 },
  black: { color: 0x161413, roughness: 0.58, sheen: 0.45, stitch: 0x8d8579 },
  rubber: { color: 0x1d1f22, roughness: 0.82, sheen: 0, stitch: 0x1d1f22 },
};

function physical(f: Finish & { env?: number }): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: f.color,
    metalness: f.metalness,
    roughness: f.roughness,
    clearcoat: f.clearcoat ?? 0,
    clearcoatRoughness: 0.04,
    envMapIntensity: f.env ?? 1.25,
  });
}
function applyFinish(m: THREE.MeshPhysicalMaterial, f: Finish) {
  m.color.setHex(f.color);
  m.metalness = f.metalness;
  m.roughness = f.roughness;
  m.clearcoat = f.clearcoat ?? 0;
}

/* ── Textures drawn on canvases ────────────────────────────────────────────────────────────── */

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

/** Perlage: overlapping circular grains, the classic finish of a main plate. */
function perlageTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512);
  g.fillStyle = '#c3c7cc';
  g.fillRect(0, 0, 512, 512);
  const step = 34;
  for (let y = -step; y < 512 + step; y += step * 0.8) {
    for (let x = -step; x < 512 + step; x += step * 0.8) {
      const gr = g.createRadialGradient(x, y, 1, x, y, step * 0.75);
      gr.addColorStop(0, 'rgba(255,255,255,0.0)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.22)');
      gr.addColorStop(0.75, 'rgba(90,95,102,0.28)');
      gr.addColorStop(1, 'rgba(90,95,102,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, step * 0.75, 0, TAU);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.4, 1.4);
  t.anisotropy = 4;
  return t;
}

/** Côtes de Genève: soft parallel waves, for bridges and the rotor. */
function genevaTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256);
  for (let x = 0; x < 256; x++) {
    const k = 0.5 + 0.5 * Math.sin((x / 256) * TAU * 6);
    const v = Math.round(168 + k * 52);
    g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    g.fillRect(x, 0, 1, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.9, 0.9);
  t.rotation = 0.6;
  t.anisotropy = 4;
  return t;
}

/** Tangent directions around the centre: drives the anisotropic "sunray" highlight of the dial. */
function sunrayAnisotropy(): THREE.DataTexture {
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x / (n - 1) - 0.5;
      const dy = y / (n - 1) - 0.5;
      const l = Math.hypot(dx, dy) || 1;
      const i = (y * n + x) * 4;
      // Tangential direction: perpendicular to the radial grooves.
      data[i] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((dx / l) * 0.5 + 0.5) * 255);
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function editorialFont(): string {
  const probe = document.createElement('span');
  probe.style.fontFamily = 'var(--shv-font-editorial)';
  document.body.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily || 'Georgia, serif';
  probe.remove();
  return family;
}

/** The dial face: sunray base, minute track and print. `hole` is the open-heart aperture (uv). */
function drawDial(g: CanvasRenderingContext2D, size: number, dial: DialId, font: string) {
  const col = DIAL_COLORS[dial];
  const c = size / 2;
  g.clearRect(0, 0, size, size);
  const base = g.createRadialGradient(c, c, size * 0.02, c, c, c);
  base.addColorStop(0, col.centre);
  base.addColorStop(1, col.base);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  // Fine sunray grooves.
  g.save();
  g.translate(c, c);
  for (let i = 0; i < 900; i++) {
    const a = (i / 900) * TAU;
    g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(Math.cos(a) * size * 0.02, Math.sin(a) * size * 0.02);
    g.lineTo(Math.cos(a) * c, Math.sin(a) * c);
    g.stroke();
  }
  // Minute track.
  g.strokeStyle = col.print;
  g.fillStyle = col.print;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2;
    const major = i % 5 === 0;
    const r0 = c * (major ? 0.905 : 0.925);
    const r1 = c * 0.965;
    g.globalAlpha = major ? 0.95 : 0.6;
    g.lineWidth = major ? size * 0.004 : size * 0.0022;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    g.stroke();
  }
  g.globalAlpha = 0.55;
  g.lineWidth = size * 0.0015;
  g.beginPath();
  g.arc(0, 0, c * 0.97, 0, TAU);
  g.stroke();
  // Print: the house name under twelve, the calibre above six.
  g.globalAlpha = 0.96;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.round(size * 0.05)}px ${font}`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(size * 0.012)}px`;
  g.fillText('MAISON OBLIQUE', 0, -c * 0.44);
  g.font = `${Math.round(size * 0.022)}px ui-monospace, monospace`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(size * 0.006)}px`;
  g.globalAlpha = 0.75;
  g.fillText('CALIBRE 33 · AUTOMATIQUE', 0, -c * 0.33);
  g.globalAlpha = 0.6;
  g.fillText('33.69°', c * 0.42, c * 0.5);
  g.restore();
  g.globalAlpha = 1;
}

/* ── Geometry helpers ──────────────────────────────────────────────────────────────────────── */

function lathe(points: Array<[number, number]>, segments: number): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

/** Averages the normals of a lathe's first and last columns, which coincide, so no seam shows. */
function weldLatheSeam(geo: THREE.LatheGeometry, rows: number) {
  const n = geo.attributes.normal as THREE.BufferAttribute;
  const cols = n.count / rows;
  const v = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    const a = j;
    const b = (cols - 1) * rows + j;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}

/** A flat gear lying in the XZ plane (extruded up +Y): teeth, rim, spokes and hub. */
function gearGeometry(o: { teeth: number; r: number; depth: number; spokes: number; hub: number; rim: number; thick: number; escape?: boolean }): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w = TAU / o.teeth;
  for (let i = 0; i < o.teeth; i++) {
    const a = i * w;
    const pts: Array<[number, number]> = o.escape
      ? [
          [a, o.r - o.depth],
          [a + w * 0.62, o.r],
          [a + w * 0.7, o.r - o.depth * 0.25],
        ]
      : [
          [a, o.r - o.depth],
          [a + w * 0.18, o.r - o.depth * 0.1],
          [a + w * 0.28, o.r],
          [a + w * 0.42, o.r],
          [a + w * 0.52, o.r - o.depth * 0.1],
          [a + w * 0.7, o.r - o.depth],
        ];
    pts.forEach(([ang, rad], k) => {
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  const inner = o.r - o.depth - o.rim;
  if (o.spokes > 0 && inner > o.hub + 0.02) {
    const gap = TAU / o.spokes;
    const spokeHalf = Math.min(0.045 / inner, gap * 0.18);
    for (let k = 0; k < o.spokes; k++) {
      const a0 = k * gap + spokeHalf + Math.atan2(0.03, o.hub);
      const a1 = (k + 1) * gap - spokeHalf - Math.atan2(0.03, o.hub);
      const h = new THREE.Path();
      h.absarc(0, 0, inner, a0, a1, false);
      h.absarc(0, 0, o.hub, a1 - 0.02, a0 + 0.02, true);
      h.closePath();
      s.holes.push(h);
    }
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.min(0.03, o.hub * 0.5), 0, TAU, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: o.thick, bevelEnabled: false, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Faceted dauphine hand pointing to -Z from the centre, with a short tail. */
function dauphineGeometry(length: number, width: number, tail: number, ridge: number): THREE.BufferGeometry {
  const at = -length * 0.16;
  const tip = new THREE.Vector3(0, 0, -length);
  const back = new THREE.Vector3(0, 0, tail);
  const left = new THREE.Vector3(-width / 2, 0, at);
  const right = new THREE.Vector3(width / 2, 0, at);
  const top = new THREE.Vector3(0, ridge, at);
  const ridgeTip = new THREE.Vector3(0, ridge * 0.35, -length * 0.94);
  const tris = [
    [back, left, top],
    [left, ridgeTip, top],
    [left, tip, ridgeTip],
    [top, ridgeTip, right],
    [ridgeTip, tip, right],
    [top, right, back],
    // underside
    [back, right, left],
    [left, right, tip],
  ];
  const pos: number[] = [];
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  tris.forEach((t, i) => {
    // The first six faces look up, the last two down: fix each winding to match.
    const up = i < 6;
    let [a, b, c] = t as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    if (up !== n.y > 0) [b, c] = [c, b];
    for (const v of [a, b, c]) pos.push(v.x, v.y, v.z);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A flat Archimedean spiral (the hairspring) as a thin tube in the XZ plane. */
function hairspringGeometry(r0: number, r1: number, turns: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const n = turns * 48;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * TAU;
    const r = r0 + (r1 - r0) * t;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.0055, 4, false);
}

/** A strap: a rounded band swept along a curve in the YZ plane, leaving the lugs at ±Z. */
function strapGeometry(dir: 1 | -1, width: number, thick: number): { geo: THREE.BufferGeometry; curve: THREE.CatmullRomCurve3 } {
  const z0 = 2.62;
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, -0.06, z0 * dir),
      new THREE.Vector3(0, -0.2, (z0 + 0.65) * dir),
      new THREE.Vector3(0, -0.72, (z0 + 1.25) * dir),
      new THREE.Vector3(0, -1.55, (z0 + 1.58) * dir),
      new THREE.Vector3(0, -2.5, (z0 + 1.62) * dir),
    ],
    false,
    'centripetal',
  );
  // Cross-section. For a curve in the YZ plane, three's Frenet frames put the normal along world X
  // and the binormal in the plane: shape x is the width (X), shape y the thickness.
  const s = new THREE.Shape();
  const hw = width / 2;
  const ht = thick / 2;
  const c = Math.min(ht * 0.9, 0.06);
  s.moveTo(-hw + c, -ht);
  s.lineTo(hw - c, -ht);
  s.quadraticCurveTo(hw, -ht, hw, -ht + c);
  s.lineTo(hw, ht - c);
  s.quadraticCurveTo(hw, ht, hw - c, ht);
  s.lineTo(-hw + c, ht);
  s.quadraticCurveTo(-hw, ht, -hw, ht - c);
  s.lineTo(-hw, -ht + c);
  s.quadraticCurveTo(-hw, -ht, -hw + c, -ht);
  const geo = new THREE.ExtrudeGeometry(s, { steps: 64, bevelEnabled: false, extrudePath: curve, curveSegments: 3 });
  return { geo, curve };
}

/* ── The scene ─────────────────────────────────────────────────────────────────────────────── */

/** Exploded rise of each part (+Y), in stack order. */
/** Where each part's label points, in the part's frame: radius from the axis and height. */
const ANCHOR: Record<Exclude<PartId, 'balance' | 'strap'>, [number, number]> = {
  crystal: [1.6, 0.76],
  bezel: [2.02, 0.68],
  hands: [0, 0.68],
  dial: [1.5, 0.5],
  movement: [1.6, 0.3],
  case: [2.12, 0.05],
  back: [1.9, -0.47],
  rotor: [1.45, 0.08],
};

const RISE: Record<PartId, number> = {
  crystal: 4.75,
  bezel: 3.85,
  hands: 2.85,
  dial: 1.95,
  balance: 1.25,
  movement: 0.62,
  case: 0,
  strap: 0,
  rotor: -1.25,
  back: -2.05,
};

export function createWatchScene(canvasEl: HTMLCanvasElement, opts: WatchSceneOptions): WatchScene {
  const stage = createStage(canvasEl, { tier: opts.tier, fov: 24, alpha: true });
  const { scene, camera, renderer } = stage;
  renderer.toneMappingExposure = 1.18;
  scene.environment = createStudioEnvironment(renderer, { accent: 0xc9a96b, warmth: 0.35 });
  scene.environmentIntensity = 1;
  const light = studioLight(scene);

  let reduced = opts.reduced;
  let config = opts.config;
  const font = editorialFont();

  const root = new THREE.Group();
  scene.add(root);
  const parts = {} as Record<PartId, THREE.Group>;
  for (const id of PARTS) {
    const g = new THREE.Group();
    g.name = id;
    parts[id] = g;
    root.add(g);
  }
  /** Materials per part, so a part can be lit while the others dim. */
  const partMaterials = {} as Record<PartId, Array<{ m: THREE.MeshPhysicalMaterial; env: number }>>;
  for (const id of PARTS) partMaterials[id] = [];
  const own = (id: PartId, m: THREE.MeshPhysicalMaterial) => {
    partMaterials[id].push({ m, env: m.envMapIntensity });
    return m;
  };
  const mesh = (id: PartId, geo: THREE.BufferGeometry, m: THREE.Material) => {
    const x = new THREE.Mesh(geo, m);
    parts[id].add(x);
    return x;
  };

  // Case, lugs and crown.
  const caseMat = own('case', physical(CASE_FINISH[config.case]));
  mesh(
    'case',
    lathe(
      [
        [1.84, -0.4],
        [1.98, -0.4],
        [2.07, -0.33],
        [2.12, -0.16],
        [2.135, 0.06],
        [2.115, 0.28],
        [2.06, 0.42],
        [1.98, 0.47],
        [1.84, 0.47],
        [1.84, -0.4],
      ],
      160,
    ),
    caseMat,
  );
  const lugShape = new THREE.Shape();
  lugShape.moveTo(1.7, 0.36);
  lugShape.bezierCurveTo(2.25, 0.36, 2.6, 0.26, 2.86, 0.1);
  lugShape.quadraticCurveTo(2.95, 0.03, 2.9, -0.08);
  lugShape.quadraticCurveTo(2.75, -0.22, 2.45, -0.24);
  lugShape.bezierCurveTo(2.2, -0.26, 1.95, -0.3, 1.7, -0.3);
  lugShape.closePath();
  const lugGeo = new THREE.ExtrudeGeometry(lugShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 });
  // Shape x → world Z (outwards), shape y → world Y, extrusion → world X.
  lugGeo.rotateY(-Math.PI / 2);
  for (const zSign of [1, -1]) {
    for (const xSide of [-1, 1]) {
      const lug = mesh('case', lugGeo, caseMat);
      lug.position.x = xSide > 0 ? 1.0 + 0.26 : -1.0;
      lug.scale.z = zSign;
    }
  }
  const crownGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.3, 64, 1);
  {
    const p = crownGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.06 * Math.sign(Math.sin(a * 22));
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    crownGeo.computeVertexNormals();
    crownGeo.rotateZ(Math.PI / 2);
  }
  const crown = mesh('case', crownGeo, caseMat);
  crown.position.set(2.36, 0.03, 0);
  const tube = mesh('case', new THREE.CylinderGeometry(0.13, 0.13, 0.22, 32).rotateZ(Math.PI / 2), caseMat);
  tube.position.set(2.17, 0.03, 0);

  // Bezel: a fluted, polished ring.
  const bezelMat = own('bezel', physical(CASE_FINISH[config.case]));
  const bezelGeo = lathe(
    [
      [1.79, 0.47],
      [2.07, 0.47],
      [2.075, 0.55],
      [1.98, 0.7],
      [1.84, 0.73],
      [1.79, 0.72],
      [1.79, 0.47],
    ],
    360,
  );
  {
    const p = bezelGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      const r = Math.hypot(x, z);
      if (r < 1.9 || y < 0.5) continue;
      const a = Math.atan2(z, x);
      const k = 1 - (0.012 * (0.5 + 0.5 * Math.cos(a * 90))) / r;
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    bezelGeo.computeVertexNormals();
    weldLatheSeam(bezelGeo, 7);
  }
  mesh('bezel', bezelGeo, bezelMat);

  // Crystal: a shallow dome.
  const glassMat = own(
    'crystal',
    new THREE.MeshPhysicalMaterial({ color: 0xf4f7ff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.9, depthWrite: false, side: THREE.DoubleSide }),
  );
  const crystal = mesh(
    'crystal',
    lathe(
      [
        [1.8, 0.7],
        [1.8, 0.73],
        [1.6, 0.755],
        [1.2, 0.79],
        [0.6, 0.82],
        [0.0001, 0.83],
      ],
      96,
    ),
    glassMat,
  );
  crystal.renderOrder = 10;
  const rim = mesh('crystal', new THREE.TorusGeometry(1.79, 0.018, 8, 128).rotateX(Math.PI / 2), own('crystal', new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0.05, envMapIntensity: 2.2, depthWrite: false })));
  rim.position.y = 0.72;
  rim.renderOrder = 11;

  // Dial: sunray face with an open heart at half past seven.
  const R = 1.8;
  const heart = { x: -0.76, y: -0.76, r: 0.42 };
  const dialShape = new THREE.Shape();
  dialShape.absarc(0, 0, R, 0, TAU, false);
  const heartPath = new THREE.Path();
  heartPath.absarc(heart.x, heart.y, heart.r, 0, TAU, true);
  dialShape.holes.push(heartPath);
  const dialGeo = new THREE.ShapeGeometry(dialShape, 96);
  {
    const uv = dialGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * R) + 0.5, uv.getY(i) / (2 * R) + 0.5);
  }
  dialGeo.rotateX(-Math.PI / 2);
  const dialSize = opts.tier === 'high' ? 1024 : 768;
  const [dialCanvas, dialCtx] = canvas(dialSize);
  drawDial(dialCtx, dialSize, config.dial, font);
  const dialTex = new THREE.CanvasTexture(dialCanvas);
  dialTex.colorSpace = THREE.SRGBColorSpace;
  dialTex.anisotropy = 8;
  // The canvas is drawn with y down; the shape's v runs towards twelve o'clock.
  dialTex.flipY = true;
  const dialMat = own(
    'dial',
    new THREE.MeshPhysicalMaterial({ map: dialTex, metalness: 0.55, roughness: 0.34, anisotropy: 0.9, anisotropyMap: sunrayAnisotropy(), clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 1.15 }),
  );
  const dial = mesh('dial', dialGeo, dialMat);
  dial.position.y = 0.5;
  // Rim of the aperture and applied indices.
  const indexMat = own('dial', physical(TRIM_FINISH[config.case]));
  const heartRing = mesh('dial', new THREE.TorusGeometry(heart.r + 0.012, 0.022, 10, 64).rotateX(Math.PI / 2), indexMat);
  heartRing.position.set(heart.x, 0.515, -heart.y);
  const indexGeo = new THREE.BoxGeometry(0.075, 0.035, 0.3);
  for (let h = 0; h < 12; h++) {
    if (h === 7 || h === 8) continue; // the open heart takes their place
    const a = (h / 12) * TAU;
    const doubles = h === 0 ? [-0.06, 0.06] : [0];
    for (const off of doubles) {
      const ix = mesh('dial', indexGeo, indexMat);
      const r = 1.38;
      ix.position.set(Math.sin(a) * r + Math.cos(a) * off, 0.535, -Math.cos(a) * r + Math.sin(a) * off);
      ix.rotation.y = -a;
    }
  }

  // Hands.
  const handMat = own('hands', physical(TRIM_FINISH[config.case]));
  const secondsMat = own('hands', new THREE.MeshPhysicalMaterial({ color: DIAL_COLORS[config.dial].seconds, metalness: 1, roughness: 0.22, envMapIntensity: 1.2 }));
  const lumeMat = own('hands', new THREE.MeshPhysicalMaterial({ color: 0xf3f0e6, emissive: 0x6d6a60, metalness: 0, roughness: 0.55, envMapIntensity: 0.6 }));
  const hourHand = mesh('hands', dauphineGeometry(0.95, 0.19, 0.16, 0.05), handMat);
  hourHand.position.y = 0.58;
  const minuteHand = mesh('hands', dauphineGeometry(1.5, 0.15, 0.2, 0.045), handMat);
  minuteHand.position.y = 0.62;
  // Luminescent inlay along each hand, so the hands read against any dial.
  for (const [hand, len] of [
    [hourHand, 0.95],
    [minuteHand, 1.5],
  ] as Array<[THREE.Mesh, number]>) {
    const lume = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.01, len * 0.52), lumeMat);
    lume.position.set(0, 0.052, -len * 0.5);
    hand.add(lume);
  }
  const secondsHand = new THREE.Group();
  secondsHand.position.y = 0.665;
  parts.hands.add(secondsHand);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 1.95), secondsMat);
  needle.position.z = -1.6 / 2 + 0.18;
  secondsHand.add(needle);
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.014, 24), secondsMat);
  weight.position.z = 0.32;
  secondsHand.add(weight);
  const cap = mesh('hands', new THREE.CylinderGeometry(0.075, 0.075, 0.05, 32), handMat);
  cap.position.y = 0.68;

  // Movement: perlaged main plate, gold train, bridges with Côtes de Genève, rubies, blued screws.
  const plateMat = own('movement', new THREE.MeshPhysicalMaterial({ map: perlageTexture(), color: 0xffffff, metalness: 1, roughness: 0.38, envMapIntensity: 1.1 }));
  const plate = mesh('movement', new THREE.CylinderGeometry(1.78, 1.78, 0.14, 96), plateMat);
  plate.position.y = 0.22;
  const goldMat = own('movement', new THREE.MeshPhysicalMaterial({ color: 0xd8b46c, metalness: 1, roughness: 0.24, envMapIntensity: 1.3 }));
  const bridgeMat = own('movement', new THREE.MeshPhysicalMaterial({ map: genevaTexture(), color: 0xffffff, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 }));
  const rubyMat = own('movement', new THREE.MeshPhysicalMaterial({ color: 0x9a0d1f, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x3a0208, envMapIntensity: 1.4 }));
  const screwMat = own('movement', new THREE.MeshPhysicalMaterial({ color: 0x2445b8, metalness: 1, roughness: 0.3, envMapIntensity: 1.2 }));
  const wheels: Array<{ m: THREE.Mesh; speed: number }> = [];
  const wheel = (x: number, z: number, o: Parameters<typeof gearGeometry>[0], speed: number, y = 0.295) => {
    const w = mesh('movement', gearGeometry(o), goldMat);
    w.position.set(x, y, z);
    wheels.push({ m: w, speed });
    const jewel = mesh('movement', new THREE.CylinderGeometry(0.045, 0.045, 0.05, 20), rubyMat);
    jewel.position.set(x, y + o.thick + 0.02, z);
    return w;
  };
  wheel(0.62, -0.6, { teeth: 72, r: 0.62, depth: 0.04, spokes: 5, hub: 0.12, rim: 0.08, thick: 0.05 }, 0.02);
  wheel(0, 0, { teeth: 64, r: 0.5, depth: 0.035, spokes: 4, hub: 0.08, rim: 0.06, thick: 0.04 }, 0.1, 0.31);
  wheel(-0.62, -0.3, { teeth: 56, r: 0.4, depth: 0.03, spokes: 4, hub: 0.07, rim: 0.05, thick: 0.035 }, -0.6);
  wheel(-0.92, 0.32, { teeth: 48, r: 0.3, depth: 0.026, spokes: 4, hub: 0.06, rim: 0.045, thick: 0.03 }, 1.0);
  wheel(-0.25, 0.9, { teeth: 20, r: 0.2, depth: 0.05, spokes: 3, hub: 0.05, rim: 0.03, thick: 0.03, escape: true }, -2.4);
  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-1.65, -0.35);
  bridgeShape.bezierCurveTo(-0.9, -0.6, -0.2, -0.1, 0.5, 0.05);
  bridgeShape.bezierCurveTo(1.0, 0.15, 1.4, 0.55, 1.55, 0.75);
  bridgeShape.lineTo(1.3, 1.02);
  bridgeShape.bezierCurveTo(1.1, 0.75, 0.7, 0.5, 0.35, 0.42);
  bridgeShape.bezierCurveTo(-0.3, 0.3, -1.0, 0.0, -1.72, 0.08);
  bridgeShape.closePath();
  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.025, bevelSegments: 2, curveSegments: 24 });
  bridgeGeo.rotateX(-Math.PI / 2);
  const bridge = mesh('movement', bridgeGeo, bridgeMat);
  bridge.position.y = 0.36;
  for (const [x, z] of [
    [-1.5, 0.12],
    [1.36, -0.86],
    [0.35, -0.22],
  ] as Array<[number, number]>) {
    const screw = mesh('movement', new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), screwMat);
    screw.position.set(x, 0.465, z);
  }

  // Balance under the open heart: rim, arms, timing screws, hairspring, cock.
  const balance = new THREE.Group();
  balance.position.set(heart.x, 0.33, -heart.y);
  parts.balance.add(balance);
  const balanceGold = own('balance', new THREE.MeshPhysicalMaterial({ color: 0xdcb871, metalness: 1, roughness: 0.2, envMapIntensity: 1.35 }));
  const balanceSteel = own('balance', physical({ color: 0xc8ccd2, metalness: 1, roughness: 0.22 }));
  const balanceRuby = own('balance', rubyMat.clone());
  const balanceWheel = new THREE.Group();
  balance.add(balanceWheel);
  balanceWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.028, 10, 64).rotateX(Math.PI / 2), balanceGold));
  for (let k = 0; k < 3; k++) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.018, 0.035), balanceGold);
    arm.rotation.y = (k / 3) * Math.PI;
    balanceWheel.add(arm);
  }
  for (let k = 0; k < 8; k++) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.035, 10), balanceGold);
    const a = (k / 8) * TAU;
    sc.position.set(Math.cos(a) * 0.365, 0, Math.sin(a) * 0.365);
    balanceWheel.add(sc);
  }
  const spring = new THREE.Mesh(hairspringGeometry(0.04, 0.24, 9), balanceSteel);
  spring.position.y = 0.04;
  balance.add(spring);
  const cockShape = new THREE.Shape();
  cockShape.moveTo(-0.07, 0);
  cockShape.lineTo(0.07, 0);
  cockShape.lineTo(0.16, 0.62);
  cockShape.quadraticCurveTo(0, 0.74, -0.16, 0.62);
  cockShape.closePath();
  const cockGeo = new THREE.ExtrudeGeometry(cockShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
  cockGeo.rotateX(-Math.PI / 2);
  const cock = new THREE.Mesh(cockGeo, balanceSteel);
  cock.position.set(0, 0.09, 0);
  cock.rotation.y = Math.PI * 0.75;
  balance.add(cock);
  const cockJewel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 16), balanceRuby);
  cockJewel.position.y = 0.14;
  balance.add(cockJewel);

  // Rotor: a half-disc with a gold weight on its edge.
  const rotor = new THREE.Group();
  rotor.position.y = 0.04;
  parts.rotor.add(rotor);
  const rotorMat = own('rotor', new THREE.MeshPhysicalMaterial({ map: genevaTexture(), color: 0xffffff, metalness: 1, roughness: 0.26, envMapIntensity: 1.2 }));
  const rotorGold = own('rotor', new THREE.MeshPhysicalMaterial({ color: 0xd6b067, metalness: 1, roughness: 0.2, envMapIntensity: 1.3 }));
  const rotorShape = new THREE.Shape();
  rotorShape.absarc(0, 0, 1.55, Math.PI * 0.02, Math.PI * 0.98, false);
  rotorShape.absarc(0, 0, 0.22, Math.PI * 0.98, Math.PI * 0.02, true);
  rotorShape.closePath();
  const rotorGeo = new THREE.ExtrudeGeometry(rotorShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 48 });
  rotorGeo.rotateX(-Math.PI / 2);
  rotor.add(new THREE.Mesh(rotorGeo, rotorMat));
  const weightShape = new THREE.Shape();
  weightShape.absarc(0, 0, 1.62, Math.PI * 0.04, Math.PI * 0.96, false);
  weightShape.absarc(0, 0, 1.34, Math.PI * 0.96, Math.PI * 0.04, true);
  weightShape.closePath();
  const weightGeo = new THREE.ExtrudeGeometry(weightShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 48 });
  weightGeo.rotateX(-Math.PI / 2);
  const rotorWeight = new THREE.Mesh(weightGeo, rotorGold);
  rotorWeight.position.y = -0.02;
  rotor.add(rotorWeight);
  const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.09, 48), rotorGold);
  bearing.position.y = 0.03;
  rotor.add(bearing);

  // Case back: ring, crystal window and six screws.
  const backMat = own('back', physical(CASE_FINISH[config.case]));
  mesh(
    'back',
    lathe(
      [
        [1.42, -0.4],
        [1.42, -0.56],
        [1.9, -0.56],
        [2.0, -0.46],
        [1.98, -0.4],
        [1.42, -0.4],
      ],
      128,
    ),
    backMat,
  );
  const backGlass = own('back', glassMat.clone());
  const backWindow = mesh('back', new THREE.CylinderGeometry(1.42, 1.42, 0.04, 96), backGlass);
  backWindow.position.y = -0.46;
  backWindow.renderOrder = 9;
  const screwBackMat = own('back', physical(TRIM_FINISH[config.case]));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6;
    const screw = mesh('back', new THREE.CylinderGeometry(0.07, 0.07, 0.04, 20), screwBackMat);
    screw.position.set(Math.cos(a) * 1.7, -0.38, Math.sin(a) * 1.7);
  }

  // Straps, with a stitched edge for leather.
  const strapMat = own('strap', new THREE.MeshPhysicalMaterial({ color: STRAP_FINISH[config.strap].color, metalness: 0, roughness: STRAP_FINISH[config.strap].roughness, sheen: STRAP_FINISH[config.strap].sheen, sheenRoughness: 0.6, sheenColor: 0xffffff, envMapIntensity: 0.8 }));
  const stitchMat = own('strap', new THREE.MeshPhysicalMaterial({ color: STRAP_FINISH[config.strap].stitch, metalness: 0, roughness: 0.7, envMapIntensity: 0.6 }));
  const straps: THREE.Group[] = [];
  const stitches: THREE.InstancedMesh[] = [];
  for (const dir of [1, -1] as const) {
    const g = new THREE.Group();
    parts.strap.add(g);
    straps.push(g);
    const { geo, curve } = strapGeometry(dir, 1.94, 0.17);
    g.add(new THREE.Mesh(geo, strapMat));
    const n = 34;
    const st = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.012, 0.075), stitchMat, n * 2);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const t = 0.04 + (i / n) * 0.9;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      // The strap's outer face normal: perpendicular to the tangent in the YZ plane, away from the wrist.
      up.set(0, tan.z * dir, -tan.y * dir).normalize();
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      for (const side of [-1, 1]) {
        m4.compose(new THREE.Vector3(side * 0.84, p.y, p.z).addScaledVector(up, 0.088), q, new THREE.Vector3(1, 1, 1));
        st.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
      }
    }
    st.instanceMatrix.needsUpdate = true;
    st.visible = config.strap !== 'rubber';
    g.add(st);
    stitches.push(st);
  }

  const shadow = createContactShadow(9, 9, 0.38);
  scene.add(shadow);

  /* ── State and motion ────────────────────────────────────────────────────────────────── */

  const explode = new Spring(clamp(opts.explode), SPRINGS.heavy);
  const yaw0 = -0.55;
  const pitch0 = 0;
  let yaw = yaw0;
  let pitch = pitch0;
  let yawVel = 0;
  let dragging = false;
  let idle = 0;
  let selected: PartId | null = null;
  const dim = {} as Record<PartId, Spring>;
  for (const id of PARTS) dim[id] = new Spring(1, SPRINGS.gentle);
  let frameCb: (() => void) | null = null;
  const anchorDir = new THREE.Vector3();
  const anchorBack = new THREE.Vector3();
  const anchorQ = new THREE.Quaternion();
  const toScreen = (v: THREE.Vector3) => ({ x: (v.x * 0.5 + 0.5) * canvasEl.clientWidth, y: (-v.y * 0.5 + 0.5) * canvasEl.clientHeight });
  let disposed = false;

  const ease = (x: number) => 1 - Math.pow(1 - x, 3);
  const camTarget = new THREE.Vector3();

  function layout(e: number) {
    PARTS.forEach((id, i) => {
      const delay = Math.abs(RISE[id]) > 0 ? (i / PARTS.length) * 0.22 : 0;
      const local = clamp((e - delay) / (1 - delay));
      parts[id].position.y = RISE[id] * ease(local);
    });
    // Straps step out of the way so the stack stays readable.
    straps[0]!.position.set(0, -0.35 * e, 1.05 * e);
    straps[1]!.position.set(0, -0.35 * e, -1.05 * e);
    const dist = THREE.MathUtils.lerp(19.5, 27, e);
    const elev = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(38, 24, e));
    camTarget.set(0, THREE.MathUtils.lerp(-0.45, 0.95, e), 0);
    camera.position.set(0, camTarget.y + Math.sin(elev) * dist, Math.cos(elev) * dist);
    camera.lookAt(camTarget);
    shadow.position.y = THREE.MathUtils.lerp(-2.7, -3.1, e);
    (shadow.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.lerp(0.38, 0.24, e);
  }

  function setHands(date: Date) {
    const s = date.getSeconds() + date.getMilliseconds() / 1000;
    const m = date.getMinutes() + s / 60;
    const h = (date.getHours() % 12) + m / 60;
    hourHand.rotation.y = -(h / 12) * TAU;
    minuteHand.rotation.y = -(m / 60) * TAU;
    // 28 800 vibrations per hour: the seconds hand moves in eight steps a second.
    secondsHand.rotation.y = -((Math.floor(s * 8) / 8) / 60) * TAU;
  }
  const stillTime = new Date(2026, 0, 1, 10, 9, 30);
  setHands(opts.still ? stillTime : new Date());

  function applyDim(dt: number, instant: boolean) {
    let moving = false;
    for (const id of PARTS) {
      const target = selected === null || selected === id ? 1 : 0.2;
      if (instant) dim[id].jump(target);
      else {
        dim[id].set(target);
        dim[id].step(dt);
      }
      if (!dim[id].settled) moving = true;
      const f = dim[id].value;
      for (const { m, env } of partMaterials[id]) {
        m.envMapIntensity = env * (0.12 + 0.88 * f);
        (m.userData.base as THREE.Color | undefined) ?? (m.userData.base = m.color.clone());
        m.color.copy(m.userData.base as THREE.Color).multiplyScalar(0.18 + 0.82 * f);
      }
    }
    return moving;
  }
  const rebaseColors = () => {
    for (const id of PARTS) for (const { m } of partMaterials[id]) m.userData.base = m.color.clone();
  };

  function applyConfig(c: WatchConfig) {
    // Reset dimmed colours before changing finishes, then record the new bases.
    for (const id of PARTS) for (const { m } of partMaterials[id]) if (m.userData.base) m.color.copy(m.userData.base as THREE.Color);
    for (const m of [caseMat, bezelMat, backMat]) applyFinish(m, CASE_FINISH[c.case]);
    for (const m of [indexMat, handMat, screwBackMat]) applyFinish(m, TRIM_FINISH[c.case]);
    secondsMat.color.setHex(DIAL_COLORS[c.dial].seconds);
    if (c.dial !== config.dial || !dialMat.userData.drawn) {
      drawDial(dialCtx, dialSize, c.dial, font);
      dialTex.needsUpdate = true;
      dialMat.userData.drawn = true;
    }
    const sf = STRAP_FINISH[c.strap];
    strapMat.color.setHex(sf.color);
    strapMat.roughness = sf.roughness;
    strapMat.sheen = sf.sheen;
    stitchMat.color.setHex(sf.stitch);
    for (const st of stitches) st.visible = c.strap !== 'rubber';
    config = c;
    rebaseColors();
    applyDim(0, true);
  }

  let t0 = performance.now();
  function animate(dt: number) {
    const now = performance.now();
    const t = (now - t0) / 1000;
    if (!reduced && !opts.still) {
      setHands(new Date());
      // 4 Hz balance: a fast, short swing; the escape and the train step with it.
      balanceWheel.rotation.y = Math.sin(t * TAU * 4) * 1.1;
      for (const w of wheels) w.m.rotation.y += w.speed * dt;
      rotor.rotation.y = Math.sin(t * 0.35) * 0.9;
    }
  }

  function update(dt: number) {
    if (disposed) return;
    if (reduced || opts.still) {
      explode.jump(explode.target);
      light.snap();
    } else {
      explode.step(dt);
      light.step(dt);
    }
    if (!dragging) {
      yaw += yawVel * dt;
      yawVel = damp(yawVel, 0, 3.2, dt);
      idle += dt;
      if (!reduced && !opts.still && idle > 4 && Math.abs(yawVel) < 0.05) yaw += 0.06 * dt * smoothstep(4, 6, idle);
      pitch = damp(pitch, pitch0, 1.5, dt);
    }
    root.rotation.set(pitch, yaw, 0);
    layout(explode.value);
    animate(dt);
    applyDim(dt, reduced || !!opts.still);
  }

  const draw = () => {
    renderer.render(scene, camera);
    frameCb?.();
  };

  // Reduced motion and stills: render on demand only.
  let pending = false;
  const invalidate = () => {
    if (pending || disposed) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (disposed) return;
      update(0);
      draw();
    });
  };
  const ro = new ResizeObserver(() => (reduced || opts.still ? invalidate() : undefined));
  ro.observe(canvasEl);

  const run = () => {
    if (reduced || opts.still) {
      stage.stop();
      invalidate();
    } else {
      t0 = performance.now();
      stage.start(update, draw);
    }
  };

  applyConfig(config);
  layout(explode.value);
  root.rotation.set(pitch, yaw, 0);
  const ready = (async () => {
    try {
      await renderer.compileAsync(scene, camera);
    } catch {
      /* compile on first render instead */
    }
    if (disposed) return;
    run();
  })();

  return {
    ready,
    setExplode(v) {
      explode.set(clamp(v));
      idle = 0;
      if (reduced || opts.still) invalidate();
    },
    setConfig(c) {
      applyConfig(c);
      if (reduced || opts.still) invalidate();
    },
    setLight(deg) {
      light.set(deg);
      if (reduced || opts.still) invalidate();
    },
    sweepLight() {
      if (!reduced && !opts.still) light.sweep();
    },
    select(p) {
      selected = p;
      if (reduced || opts.still) invalidate();
    },
    setReduced(r) {
      reduced = r;
      run();
    },
    drag(dx, dy) {
      dragging = true;
      idle = 0;
      yaw += dx * 0.0085;
      yawVel = dx * 0.5;
      pitch = clamp(pitch + dy * 0.004, -0.32, 0.38);
      if (reduced || opts.still) invalidate();
    },
    release() {
      dragging = false;
      if (reduced) yawVel = 0;
    },
    nudge(dir) {
      idle = 0;
      if (reduced) {
        yaw += dir * 0.35;
        invalidate();
      } else yawVel += dir * 1.6;
    },
    reset() {
      idle = 0;
      yawVel = 0;
      yaw = yaw0 + Math.round((yaw - yaw0) / TAU) * TAU;
      pitch = pitch0;
      if (reduced || opts.still) invalidate();
    },
    anchor(p) {
      const g = parts[p];
      if (!g) return null;
      const point = new THREE.Vector3();
      if (p === 'balance') point.set(heart.x, 0.4, -heart.y);
      else if (p === 'strap') {
        // The end of whichever strap is nearer the camera.
        const near = straps[0]!.localToWorld(new THREE.Vector3(0, -0.72, 3.87));
        const far = straps[1]!.localToWorld(new THREE.Vector3(0, -0.72, -3.87));
        const v = (near.distanceToSquared(camera.position) < far.distanceToSquared(camera.position) ? near : far).project(camera);
        return toScreen(v);
      } else {
        // A point on the part's edge, on the side that faces the camera's right.
        const [r, y] = ANCHOR[p];
        anchorDir.setFromMatrixColumn(camera.matrixWorld, 0).addScaledVector(anchorBack.setFromMatrixColumn(camera.matrixWorld, 2), 0.55);
        anchorDir.applyQuaternion(g.getWorldQuaternion(anchorQ).invert());
        anchorDir.y = 0;
        if (anchorDir.lengthSq() < 1e-6) anchorDir.set(1, 0, 0);
        anchorDir.normalize();
        point.set(anchorDir.x * r, y, anchorDir.z * r);
      }
      return toScreen(g.localToWorld(point).project(camera));
    },
    onFrame(cb) {
      frameCb = cb;
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      dialTex.dispose();
      scene.environment?.dispose();
      stage.dispose();
    },
  };
}
