import * as THREE from 'three';
import { createStage, createStudioEnvironment } from '@shinovare/three-engine';
import type { PerformanceTier } from '@shinovare/motion-engine';
import type { Lang } from '@/lib/content/site';
import {
  COLOR,
  chamferBox,
  chamferSlab,
  clamp01,
  contactShadow,
  createMaterials,
  dust,
  easeInOut,
  fonts,
  lightCone,
  mix,
  ripple,
  screen,
  smooth,
  type Dust,
  type Materials,
  type Screen,
} from '../theatre/kit';
import { drawBoard, drawDashboard, drawPhone, drawTent, drawTicket, type PhoneState } from './screens';

/**
 * One order, in one continuous shot, at Casa Comal (the Lab's invented restaurant). The set is built
 * to scale, in metres: table 4 with its tag, the kitchen pass with the orders board and the ticket
 * printer, and the office with Control's summary, each under its own pendant lamp.
 *
 * The scroll is the camera: `progress()` gives the step in front of it (−1 the establishing shot,
 * 0 the tap … 6 the summary). The camera holds on each step while its text is read and travels to
 * the next one; everything in the scene (the phone, the screens, the paper, the light that carries
 * the order) is a function of that same number, so the shot runs backwards as well as forwards.
 */

export const FLOW_STEPS = 7;

export interface FlowOptions {
  tier: PerformanceTier;
  lang: Lang;
  progress: () => number;
  pointer?: () => { x: number; y: number };
  onReady?: () => void;
}

export interface Flow {
  dispose(): void;
}

const KX = 3.9; // the kitchen pass
const OX = 7.8; // the office
const TABLE_Y = 0.75;
const COUNTER_Y = 0.92;
const DESK_Y = 0.74;

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  return o;
}

/** A screen seen from far and near: mipmapped, so it does not shimmer when small. */
function sharp(s: Screen): Screen {
  s.texture.generateMipmaps = true;
  s.texture.minFilter = THREE.LinearMipmapLinearFilter;
  s.texture.needsUpdate = true;
  return s;
}

function glow(color: number, k: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(k),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

/** A pendant lamp: a brushed shade with its bulb, its beam in the air, and the dust in the beam. */
function pendant(m: Materials, shadeMat: THREE.Material, x: number, shadeY: number, z: number, floorY: number, seed: number, tier: PerformanceTier) {
  const g = new THREE.Group();
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.13, 0.15, 40, 1, true), shadeMat);
  shade.position.set(x, shadeY, z);
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.11, 40).rotateX(Math.PI / 2), m.glowWhite);
  bulb.position.set(x, shadeY - 0.06, z);
  g.add(bulb);
  const cord = mesh(new THREE.CylinderGeometry(0.003, 0.003, 3, 6), m.matte, x, shadeY + 1.57, z);
  g.add(cord);
  const h = shadeY - 0.07 - floorY;
  const cone = lightCone(h, 0.07, 0.5, COLOR.lamp, 0.11);
  cone.position.set(x, floorY + h / 2, z);
  g.add(cone);
  const d: Dust = dust(tier === 'high' ? 180 : 100, h, 0.42, seed, 3.2);
  d.points.position.set(x, floorY + 0.02, z);
  g.add(d.points);
  return { group: g, dust: d };
}

// The paper that leaves the printer: a strip of 24 segments, bent back a little more as it grows.
const SEG = 24;
const PAPER_W = 0.08;
const PAPER_L = 0.22;

function paperStrip(material: THREE.Material) {
  const geo = new THREE.BufferGeometry();
  const n = (SEG + 1) * 2;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const idx: number[] = [];
  for (let i = 0; i < SEG; i++) {
    const a = 2 * i;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setIndex(idx);
  const o = new THREE.Mesh(geo, material);
  o.frustumCulled = false;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  /** Lays the strip out with `len` metres of paper out of the slot. */
  const set = (len: number) => {
    let y = 0;
    let z = 0;
    const ds = len / SEG;
    for (let j = 0; j <= SEG; j++) {
      const s = ds * j;
      if (j > 0) {
        const sm = s - ds / 2;
        const tm = 0.14 + 0.95 * (sm / PAPER_L) ** 2;
        y += ds * Math.cos(tm);
        z -= ds * Math.sin(tm);
      }
      const th = 0.14 + 0.95 * (s / PAPER_L) ** 2;
      // The ticket's top (its header) leaves first: it is at the free end.
      const vv = 1 - (len - s) / PAPER_L;
      for (let side = 0; side < 2; side++) {
        const k = 2 * j + side;
        pos.setXYZ(k, side ? PAPER_W / 2 : -PAPER_W / 2, y, z);
        nor.setXYZ(k, 0, Math.sin(th), Math.cos(th));
        uv.setXY(k, side, vv);
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    uv.needsUpdate = true;
  };
  return { mesh: o, set };
}

const SIG_VS = /* glsl */ `
attribute float aK;
uniform float uSize;
uniform float uPixel;
varying float vK;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPixel * (0.25 + 0.75 * aK) / -mv.z;
  vK = aK;
}`;

const SIG_FS = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying float vK;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor * a * a * vK * vK * uAlpha, 1.0);
}`;

/** The light that carries the order from one station to the next: a head and its trail. */
function signal(curve: THREE.Curve<THREE.Vector3>) {
  const N = 30;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const k = new Float32Array(N);
  for (let j = 0; j < N; j++) k[j] = 1 - j / N;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aK', new THREE.BufferAttribute(k, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: SIG_VS,
    fragmentShader: SIG_FS,
    uniforms: {
      uSize: { value: 30 },
      uPixel: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(COLOR.accent).multiplyScalar(2.4) },
      uAlpha: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  const p = new THREE.Vector3();
  const attr = geo.attributes.position as THREE.BufferAttribute;
  return {
    points,
    /** `h`: where the head is along the way, 0…1. */
    set(h: number) {
      const on = h > 0 && h < 1;
      points.visible = on;
      if (!on) return;
      mat.uniforms.uAlpha!.value = smooth(0, 0.06, h) * (1 - smooth(0.9, 1, h));
      for (let j = 0; j < N; j++) {
        curve.getPointAt(clamp01(h - j * 0.014), p);
        attr.setXYZ(j, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
    },
  };
}

export async function createFlow(canvas: HTMLCanvasElement, o: FlowOptions): Promise<Flow> {
  const f = fonts();
  await Promise.all([`500 20px ${f.mono}`, `600 20px ${f.sans}`, `400 20px ${f.serif}`].map((s) => document.fonts.load(s).catch(() => [])));

  const stage = createStage(canvas, { tier: o.tier, fov: 30, alpha: false });
  const { renderer, scene, camera } = stage;
  camera.near = 0.02;
  camera.far = 40;
  camera.updateProjectionMatrix();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(COLOR.night, 1);
  scene.background = new THREE.Color(COLOR.night);
  const fog = new THREE.Fog(COLOR.fog, 2, 8);
  scene.fog = fog;
  const env = createStudioEnvironment(renderer, { warmth: 0.6 });
  scene.environment = env;
  scene.environmentIntensity = 0.38;

  const m = createMaterials();
  const shadeMat = m.brushed.clone();
  shadeMat.side = THREE.DoubleSide;
  const lang = o.lang;
  // What the screens show, set each frame from the scroll (declared before the screens draw).
  let boardK = 0;
  let dashK = 0;
  let blink = false;

  // ───────── the room ─────────
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), m.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = 4;
  scene.add(floor);
  const walnut = new THREE.MeshStandardMaterial({ color: 0x21180f, roughness: 0.72, metalness: 0 });
  const slats = 96;
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 2.9, 0.035), walnut, slats);
  const tmp = new THREE.Object3D();
  for (let i = 0; i < slats; i++) {
    tmp.position.set(-1.7 + i * 0.12, 1.45, -1.05);
    tmp.updateMatrix();
    wall.setMatrixAt(i, tmp.matrix);
  }
  scene.add(wall);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(13, 3), new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.9 }));
  back.position.set(4, 1.5, -1.09);
  scene.add(back);
  const rim = new THREE.DirectionalLight(0x9db2ff, 0.7);
  rim.position.set(-4, 5, -6);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff1dc, 0.22);
  fill.position.set(3, 2, 6);
  scene.add(fill);
  const spot = (x: number, y: number, z: number, tx: number, ty: number, tz: number, i: number) => {
    const s = new THREE.SpotLight(COLOR.lamp, i, 5, 0.52, 0.8, 2);
    s.position.set(x, y, z);
    s.target.position.set(tx, ty, tz);
    scene.add(s, s.target);
    return s;
  };

  // ───────── A · table 4 ─────────
  const A = new THREE.Group();
  scene.add(A);
  A.add(mesh(chamferSlab(0.92, 0.72, 0.035, 0.07), m.obsidian, 0, TABLE_Y - 0.0175, 0));
  A.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, TABLE_Y - 0.05, 20), m.brushed, 0, (TABLE_Y - 0.05) / 2 + 0.02, 0));
  A.add(mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.02, 40), m.brushed, 0, 0.01, 0));
  const tableShadow = contactShadow(1.1, 0.95, 0.75);
  tableShadow.position.y = 0.002;
  A.add(tableShadow);
  // A cup of coffee, for scale.
  const cup = new THREE.Group();
  cup.position.set(0.44, TABLE_Y, -0.26);
  cup.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.008, 32), m.ceramic, 0, 0.004, 0));
  cup.add(mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.075, 32), m.ceramic, 0, 0.0455, 0));
  const handle = mesh(new THREE.TorusGeometry(0.02, 0.005, 8, 20), m.ceramic, 0.045, 0.048, 0);
  cup.add(handle);
  cup.add(mesh(new THREE.CircleGeometry(0.036, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c0f08, roughness: 0.15 }), 0, 0.078, 0));
  A.add(cup);

  // The tag: a ceramic card folded in two, the contactless sign printed on its front.
  const tent = new THREE.Group();
  tent.position.set(0.17, TABLE_Y, -0.12);
  tent.rotation.y = -0.18;
  A.add(tent);
  const FACE_W = 0.105;
  const FACE_H = 0.145;
  const LEAN = 0.28;
  const tentScr = sharp(screen(300, 414, (c, w, h) => drawTent(c, w, h, lang, f)));
  const front = new THREE.Group();
  front.position.set(0, (FACE_H / 2) * Math.cos(LEAN), (FACE_H / 2) * Math.sin(LEAN));
  front.rotation.x = -LEAN;
  tent.add(front);
  front.add(mesh(chamferBox(FACE_W, FACE_H, 0.003, 0), m.ceramic));
  const print = new THREE.Mesh(new THREE.PlaneGeometry(FACE_W * 0.97, FACE_H * 0.97), new THREE.MeshStandardMaterial({ map: tentScr.texture, roughness: 0.42 }));
  print.position.z = 0.0017;
  front.add(print);
  const rear = mesh(chamferBox(FACE_W, FACE_H, 0.003, 0), m.ceramic, 0, (FACE_H / 2) * Math.cos(LEAN), -(FACE_H / 2) * Math.sin(LEAN));
  rear.rotation.x = LEAN;
  tent.add(rear);
  A.updateMatrixWorld(true);
  const icon = front.localToWorld(v3(0, (0.5 - 0.3) * FACE_H, 0.0035));
  const faceQ = front.getWorldQuaternion(new THREE.Quaternion());
  const faceN = v3(0, 0, 1).applyQuaternion(faceQ);

  // The phone, held: screen, glass and a polished frame.
  const phone = new THREE.Group();
  scene.add(phone);
  phone.add(mesh(chamferBox(0.0716, 0.1472, 0.006, 0.012), m.polished, 0, 0, -0.0008));
  phone.add(mesh(chamferBox(0.0708, 0.1462, 0.0078, 0.012), m.obsidian));
  const ps: PhoneState = { mode: 0, pulse: 0, items: 0, pay: 0, spin: 0 };
  const phoneScr = sharp(screen(540, 1160, (c, w, h) => drawPhone(c, w, h, lang, f, ps)));
  const phoneFace = new THREE.Mesh(new THREE.PlaneGeometry(0.0662, 0.1416), new THREE.MeshBasicMaterial({ map: phoneScr.texture, toneMapped: false }));
  phoneFace.position.z = 0.004;
  phone.add(phoneFace);

  // Its poses: in the hand, touching the tag (its reader is at the top of its back), close to us.
  const pHand = v3(0.46, 0.98, 0.34);
  const qHand = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, -0.55, -0.32));
  const qTouch = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), -0.32).multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), -1.0));
  const reader = v3(0, 0.068, -0.0046).applyQuaternion(qTouch);
  const pTouch = icon.clone().sub(reader).addScaledVector(faceN, 0.0025);
  const pClose = v3(-0.02, 1.16, 0.2);
  const qClose = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0.04, 0));
  const rings = [0, 1, 2].map(() => {
    const r = ripple(glow(COLOR.accent, 2.4), 0.012, 0.0007);
    r.visible = false;
    r.position.copy(icon).addScaledVector(faceN, 0.001);
    r.quaternion.copy(faceQ);
    scene.add(r);
    return r;
  });
  const lampA = pendant(m, shadeMat, 0.05, 1.9, -0.02, TABLE_Y, 11, o.tier);
  A.add(lampA.group);
  spot(0.05, 1.86, 0.06, 0.05, TABLE_Y, -0.02, 12);

  // ───────── B · the kitchen pass ─────────
  const B = new THREE.Group();
  B.position.x = KX;
  scene.add(B);
  const steel = m.brushed.clone();
  steel.color.set(0x7d838c);
  steel.roughness = 0.42;
  steel.envMapIntensity = 0.55;
  B.add(mesh(chamferSlab(1.5, 0.62, 0.04, 0.06), steel, 0, COUNTER_Y - 0.02, 0));
  B.add(mesh(chamferBox(1.46, COUNTER_Y - 0.04, 0.58, 0), m.matte, 0, (COUNTER_Y - 0.04) / 2, -0.01));
  const counterShadow = contactShadow(1.9, 0.9, 0.7);
  counterShadow.position.y = 0.002;
  B.add(counterShadow);
  // The pass above: a shelf, its posts and the rail where tickets wait.
  B.add(mesh(chamferSlab(1.4, 0.26, 0.02, 0.04), m.brushed, 0, 1.5, -0.13));
  for (const x of [-0.6, 0.6]) B.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.7, 6), m.brushed, x, 1.5 + 0.85, -0.13));
  B.add(mesh(chamferBox(1.3, 0.016, 0.018, 0), m.polished, 0, 1.47, 0.012));
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xeeebe3, roughness: 0.9, side: THREE.DoubleSide });
  for (const [x, len] of [[-0.44, 0.15], [-0.3, 0.12], [0.36, 0.17]] as const) {
    const t = mesh(new THREE.PlaneGeometry(0.075, len), paperMat, x, 1.465 - len / 2, 0.024);
    t.rotation.x = 0.06;
    B.add(t);
  }
  // The orders board on a tablet.
  B.add(mesh(chamferSlab(0.12, 0.12, 0.008, 0.02), m.brushed, -0.3, COUNTER_Y + 0.004, -0.05));
  const arm = mesh(chamferBox(0.014, 0.15, 0.014, 0), m.brushed, -0.3, COUNTER_Y + 0.075, -0.06);
  B.add(arm);
  const tablet = new THREE.Group();
  tablet.position.set(-0.3, COUNTER_Y + 0.19, -0.04);
  tablet.rotation.set(-0.3, 0.14, 0);
  B.add(tablet);
  tablet.add(mesh(chamferBox(0.26, 0.178, 0.006, 0.02), m.polished, 0, 0, -0.0008));
  tablet.add(mesh(chamferBox(0.258, 0.176, 0.0074, 0.02), m.obsidian));
  const boardScr = sharp(screen(1024, 682, (c, w, h) => drawBoard(c, w, h, lang, f, boardK)));
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(0.246, 0.164), new THREE.MeshBasicMaterial({ map: boardScr.texture, toneMapped: false }));
  boardFace.position.z = 0.0039;
  tablet.add(boardFace);
  // The ticket printer and its paper.
  const printer = new THREE.Group();
  printer.position.set(0.24, COUNTER_Y, 0.03);
  printer.rotation.y = -0.22;
  B.add(printer);
  printer.add(mesh(chamferBox(0.15, 0.115, 0.19, 0.018), m.matte, 0, 0.0575, 0));
  printer.add(mesh(chamferSlab(0.13, 0.1, 0.002, 0.012), m.obsidian, 0, 0.1155, -0.03));
  printer.add(mesh(chamferBox(0.1, 0.004, 0.009, 0), m.obsidian, 0, 0.1155, 0.058));
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.success).multiplyScalar(2), toneMapped: false });
  printer.add(mesh(chamferBox(0.008, 0.008, 0.003, 0), led, 0.052, 0.088, 0.0955));
  const ticketScr = sharp(screen(400, 1100, (c, w, h) => drawTicket(c, w, h, lang, f)));
  const paper = paperStrip(new THREE.MeshStandardMaterial({ map: ticketScr.texture, roughness: 0.88, side: THREE.DoubleSide }));
  paper.mesh.position.set(0, 0.1175, 0.058);
  printer.add(paper.mesh);
  const lampB = pendant(m, shadeMat, 0, 2.02, 0.16, COUNTER_Y, 17, o.tier);
  B.add(lampB.group);
  spot(KX, 2.0, 0.34, KX, COUNTER_Y, 0.02, 14);

  // ───────── C · the office ─────────
  const C = new THREE.Group();
  C.position.x = OX;
  scene.add(C);
  C.add(mesh(chamferSlab(1.3, 0.66, 0.03, 0.06), m.obsidian, 0, DESK_Y - 0.015, 0));
  for (const [x, z] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 0.28], [0.6, 0.28]] as const) {
    C.add(mesh(chamferBox(0.03, DESK_Y - 0.03, 0.03, 0), m.brushed, x, (DESK_Y - 0.03) / 2, z));
  }
  const deskShadow = contactShadow(1.7, 0.95, 0.7);
  deskShadow.position.y = 0.002;
  C.add(deskShadow);
  C.add(mesh(chamferSlab(0.22, 0.16, 0.01, 0.03), m.brushed, 0, DESK_Y + 0.005, -0.14));
  C.add(mesh(chamferBox(0.045, 0.3, 0.02, 0), m.brushed, 0, DESK_Y + 0.15, -0.17));
  const monitor = new THREE.Group();
  monitor.position.set(0, DESK_Y + 0.36, -0.13);
  monitor.rotation.x = -0.04;
  C.add(monitor);
  monitor.add(mesh(chamferBox(0.644, 0.406, 0.016, 0.03), m.brushed, 0, 0, -0.004));
  monitor.add(mesh(chamferBox(0.64, 0.402, 0.018, 0.03), m.obsidian));
  const dashScr = sharp(screen(1280, 800, (c, w, h) => drawDashboard(c, w, h, lang, f, dashK, blink)));
  const dashFace = new THREE.Mesh(new THREE.PlaneGeometry(0.624, 0.39), new THREE.MeshBasicMaterial({ map: dashScr.texture, toneMapped: false }));
  dashFace.position.z = 0.0095;
  monitor.add(dashFace);
  C.add(mesh(chamferSlab(0.36, 0.12, 0.012, 0.02), m.brushed, -0.02, DESK_Y + 0.006, 0.14));
  C.add(mesh(chamferSlab(0.34, 0.1, 0.003, 0.016), m.matte, -0.02, DESK_Y + 0.0135, 0.14));
  const mug = new THREE.Group();
  mug.position.set(0.42, DESK_Y, 0.06);
  mug.add(mesh(new THREE.CylinderGeometry(0.04, 0.037, 0.095, 32), m.ceramic, 0, 0.0475, 0));
  mug.add(mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 20), m.ceramic, 0.048, 0.05, 0));
  C.add(mug);
  const lampC = pendant(m, shadeMat, 0, 2.02, 0.12, DESK_Y, 23, o.tier);
  C.add(lampC.group);
  spot(OX, 2.0, 0.3, OX, DESK_Y, -0.05, 12);

  // ───────── the light that carries the order ─────────
  const sig1 = signal(new THREE.CatmullRomCurve3([v3(-0.02, 1.22, 0.21), v3(0.9, 1.4, 0.3), v3(2.4, 1.55, 0.25), v3(KX - 0.6, 1.3, 0.05), v3(KX - 0.3, COUNTER_Y + 0.2, -0.03)]));
  const sig2 = signal(new THREE.CatmullRomCurve3([v3(KX + 0.24, COUNTER_Y + 0.16, 0.04), v3(KX + 1.2, 1.5, 0.3), v3(OX - 2.2, 1.6, 0.3), v3(OX - 0.7, 1.3, 0.1), v3(OX, DESK_Y + 0.36, -0.11)]));
  scene.add(sig1.points, sig2.points);

  // ───────── the camera ─────────
  // Where it looks on each step, from which side, and how much of the set the frame must hold.
  const K = [
    { t: v3(0.04, 0.84, 0), d: dir(0.42, 0.42, 1), r: 0.55 },
    { t: v3(0.2, 0.85, -0.05), d: dir(0.5, 0.36, 1), r: 0.16 },
    { t: pClose.clone(), d: dir(0.04, 0.06, 1), r: 0.088 },
    { t: pClose.clone().add(v3(0, -0.004, 0)), d: dir(-0.08, 0.02, 1), r: 0.084 },
    { t: pClose.clone(), d: dir(0.07, 0.05, 1), r: 0.088 },
    { t: v3(KX - 0.27, 1.1, -0.02), d: dir(0.1, 0.2, 1), r: 0.15 },
    { t: v3(KX + 0.24, 1.07, 0.03), d: dir(0.32, 0.32, 1), r: 0.16 },
    { t: v3(OX, 1.1, -0.12), d: dir(-0.12, 0.1, 1), r: 0.34 },
  ];
  const path = new THREE.CatmullRomCurve3(
    K.map((k) => k.t),
    false,
    'catmullrom',
    0.5,
  );
  const target = new THREE.Vector3();
  const view = new THREE.Vector3();
  const clampP = (p: number) => Math.min(FLOW_STEPS - 1 + 0.4, Math.max(-1, p));
  let a = clampP(o.progress());
  let px = 0;
  let py = 0;
  const pose = (dt: number) => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const wide = w >= 900;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Phones: the subject between the simulation badge at the top and the text at the bottom.
    const [wf, hf, fx, fy] = wide ? [0.5, 0.72, 0.64, 0.5] : [0.88, 0.38, 0.5, 0.38];
    camera.setViewOffset(w, h, -(fx - 0.5) * w, (0.5 - fy) * h, w, h);
    const goal = clampP(o.progress());
    a = Math.abs(goal - a) > 2.5 ? goal : a + (goal - a) * (1 - Math.exp(-9 * dt));
    const c = Math.min(FLOW_STEPS, Math.max(0, a + 1));
    const i0 = Math.min(FLOW_STEPS - 1, Math.floor(c));
    const g = smooth(0.15, 0.85, c - i0);
    const k0 = K[i0]!;
    const k1 = K[i0 + 1]!;
    path.getPoint((i0 + g) / FLOW_STEPS, target);
    view.copy(k0.d).lerp(k1.d, g).normalize();
    const r = Math.exp(mix(Math.log(k0.r), Math.log(k1.r), g));
    const dist = Math.max(r / (tan * hf), r / (tan * camera.aspect * wf));
    const p = o.pointer?.() ?? { x: 0, y: 0 };
    px += (p.x - px) * (1 - Math.exp(-3 * dt));
    py += (p.y - py) * (1 - Math.exp(-3 * dt));
    camera.position.copy(target).addScaledVector(view, dist);
    camera.position.x += px * 0.05 * dist;
    camera.position.y -= py * 0.035 * dist;
    camera.lookAt(target);
    fog.near = dist + 0.35;
    fog.far = dist + 3.6;
    return target.x;
  };

  // ───────── the frame ─────────
  let lastPhone = '';
  let lastBoard = -1;
  let lastDash = '';
  let lastPaper = -1;
  const hand = new THREE.Vector3();
  const qa = new THREE.Quaternion();
  const update = (dt: number, t: number) => {
    const tx = pose(dt);
    const p = a;
    A.visible = tx < 2.6;
    B.visible = tx > 0.9 && tx < 6.7;
    C.visible = tx > 5;
    phone.visible = A.visible || tx < 3.2;

    // The phone: from the hand to the tag, then up to us.
    if (phone.visible) {
      const tk = easeInOut(smooth(-0.9, -0.15, p));
      const lk = easeInOut(smooth(0.2, 0.8, p));
      hand.lerpVectors(pHand, pTouch, tk);
      qa.slerpQuaternions(qHand, qTouch, tk);
      phone.position.lerpVectors(hand, pClose, lk);
      phone.position.y += 0.05 * Math.sin(Math.PI * lk);
      phone.quaternion.slerpQuaternions(qa, qClose, lk);
      // A hand is never quite still.
      const held = 1 - smooth(0.85, 1, tk) * (1 - lk);
      phone.position.x += 0.0012 * Math.sin(t * 1.3) * held;
      phone.position.y += 0.0015 * Math.sin(t * 0.9 + 1) * held;
      const touch = smooth(0.96, 1, tk) * (1 - smooth(0.3, 0.55, p));
      rings.forEach((r, i) => {
        const ph = (t * 0.7 + i / 3) % 1;
        r.visible = touch > 0.01;
        r.scale.setScalar(1 + ph * 3.4);
        (r.material as THREE.MeshBasicMaterial).opacity = touch * (1 - ph) * 0.95;
      });
      ps.mode = p < 0.05 ? 0 : p < 2.45 ? 1 : 2;
      ps.pulse = ps.mode === 0 ? Math.floor(((t * 0.7) % 1) * 14) / 14 : 0;
      ps.items = Math.min(4, Math.floor(smooth(1.3, 1.9, p) * 4.999));
      ps.pay = Math.round(smooth(2.5, 3.05, p) * 40) / 40;
      ps.spin = ps.mode === 2 && ps.pay >= 0.4 && ps.pay < 0.75 ? Math.floor(((t * 1.3) % 1) * 16) / 16 : 0;
      const key = `${ps.mode}|${ps.pulse}|${ps.items}|${ps.pay}|${ps.spin}`;
      if (key !== lastPhone) {
        phoneScr.draw();
        lastPhone = key;
      }
    }
    sig1.set(smooth(3.18, 3.82, p));
    sig2.set(smooth(5.18, 5.82, p));

    if (B.visible) {
      boardK = Math.round(smooth(3.62, 4.0, p) * 40) / 40;
      if (boardK !== lastBoard) {
        boardScr.draw();
        lastBoard = boardK;
      }
      const feed = Math.round(smooth(4.45, 4.95, p) * 120) / 120;
      if (feed !== lastPaper) {
        paper.set(Math.max(0.0005, feed * PAPER_L));
        paper.mesh.visible = feed > 0.004;
        lastPaper = feed;
      }
      // The light blinks while it prints.
      const printing = feed > 0 && feed < 1;
      led.color.setHex(COLOR.success).multiplyScalar(printing && Math.floor(t * 6) % 2 ? 0.4 : 2);
      lampB.dust.update(t, 1);
    }
    if (A.visible) lampA.dust.update(t, 1);
    if (C.visible) {
      dashK = Math.round(smooth(5.55, 5.95, p) * 40) / 40;
      blink = Math.floor(t * 1.6) % 2 === 0;
      const key = `${dashK}|${blink}`;
      if (key !== lastDash) {
        dashScr.draw();
        lastDash = key;
      }
      lampC.dust.update(t, 1);
    }
  };

  update(1 / 60, performance.now() / 1000);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compiled on first draw instead */
  }
  stage.renderOnce();
  o.onReady?.();
  stage.start(update);

  return {
    dispose() {
      stage.dispose();
      env.dispose();
    },
  };
}
