import * as THREE from 'three';
import { createIsotipo } from '@shinovare/three-engine';
import type { PerformanceTier } from '@shinovare/motion-engine';
import type { DivisionId, Lang } from '@/lib/content/site';
import {
  COLOR,
  INK,
  cached,
  chamferBox,
  chamferPath,
  chamferSlab,
  clamp01,
  contactShadow,
  easeInOut,
  easeOut,
  mix,
  rand,
  ripple,
  screen,
  screenMesh,
  smooth,
  type Materials,
} from './kit';

/**
 * The eleven acts of the division theatre: one exhibit per division, each standing (or floating)
 * under its own lamp. An act is built once and then posed from `u`, its place in the scroll:
 * −1 while the camera is still on its way, 0 when it is in front of the camera, 1 once it has gone
 * by. Every act assembles as it arrives and is whole by the time the camera stops in front of it.
 *
 * Everything on the screens and plates is drawn here, in the site's fonts. Figures are demo data and
 * say so; anything that depends on credentials or devices is shown as pending, as on the page.
 */

export type Fonts = { sans: string; serif: string; mono: string };
export interface ActKit {
  m: Materials;
  lang: Lang;
  tier: PerformanceTier;
  f: Fonts;
}
export interface Act {
  id: DivisionId;
  group: THREE.Group;
  update(u: number, t: number): void;
}

const tr = (k: ActKit, es: string, en: string) => (k.lang === 'es' ? es : en);

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  return o;
}

/** The obsidian block an exhibit stands on (its top at y = h), and its shadow on the floor. */
function plinth(k: ActKit, w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(chamferSlab(w, d, h, Math.min(w, d) * 0.14), k.m.obsidian, 0, h / 2, 0));
  const s = contactShadow(w * 1.5, d * 1.9, 0.7);
  s.position.y = 0.002;
  g.add(s);
  return g;
}

/** A floating text plate: drawn once on a transparent canvas, unlit. */
function plate(w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, px = 512): THREE.Mesh {
  const W = px;
  const H = Math.round((px * h) / w);
  const s = screen(W, H, (c) => {
    c.clearRect(0, 0, W, H);
    draw(c, W, H);
  });
  const mat = new THREE.MeshBasicMaterial({ map: s.texture, transparent: true, toneMapped: false, depthWrite: false });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  o.renderOrder = 4;
  return o;
}

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

/** A glowing material of its own (its opacity changes on its own). */
function glowOwn(color: number, k = 2): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(k),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

const arrive = (u: number, a = -0.95, b = -0.12) => smooth(a, b, u);
const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ───────────────────────────── 01 Studio ─────────────────────────────
// Design elements fly in and settle on a ceramic artboard with its layout grid.

function studio(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const board = new THREE.Group();
  board.position.set(0, 1.3, 0);
  group.add(board);
  board.add(mesh(chamferBox(2.0, 1.4, 0.05, 0.16), m.ceramic));
  const grid = screen(640, 448, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(59,108,255,0.32)';
    c.lineWidth = 1.5;
    for (let i = 1; i < 12; i++) {
      const x = Math.round((i * w) / 12) + 0.5;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    for (let j = 1; j < 8; j++) {
      const y = Math.round((j * h) / 8) + 0.5;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
  });
  const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.26), new THREE.MeshStandardMaterial({ map: grid.texture, transparent: true, roughness: 0.6, depthWrite: false }));
  gridMesh.position.z = 0.0265;
  board.add(gridMesh);

  type Tile = { o: THREE.Object3D; to: THREE.Vector3; from: THREE.Vector3; rot: THREE.Euler };
  const r = rand(11);
  const tiles: Tile[] = [];
  const add = (o: THREE.Object3D, x: number, y: number) => {
    const to = new THREE.Vector3(x, y, 0.055);
    const from = new THREE.Vector3(x * 1.7 + (r() - 0.5) * 1.8, y * 1.5 + (r() - 0.35) * 1.4, 0.9 + r() * 1.7);
    const rot = new THREE.Euler((r() - 0.5) * 1.8, (r() - 0.5) * 2.4, (r() - 0.5) * 1.4);
    board.add(o);
    tiles.push({ o, to, from, rot });
  };
  add(mesh(chamferBox(1.76, 0.16, 0.05, 0.05), m.obsidian), 0, 0.53);
  add(mesh(chamferBox(1.02, 0.66, 0.05, 0.1), m.carbon), -0.37, 0.05);
  const type = new THREE.Group();
  type.add(mesh(chamferBox(0.66, 0.66, 0.05, 0.08), m.ceramic));
  const aa = plate(
    0.6,
    0.6,
    (c, W, H) => {
      text(c, 'Aa', W / 2, H * 0.44, `${Math.round(H * 0.5)}px ${k.f.serif}`, '#1b1e23', 'center');
      text(c, 'INSTRUMENT SERIF', W / 2, H * 0.83, `500 ${Math.round(H * 0.055)}px ${k.f.mono}`, 'rgba(27,30,35,0.62)', 'center');
    },
    256,
  );
  aa.position.z = 0.027;
  type.add(aa);
  add(type, 0.5, 0.05);
  [m.accent, m.polished, m.matte].forEach((mat, i) => add(mesh(chamferBox(0.2, 0.2, 0.05, 0.04), mat), -0.78 + i * 0.25, -0.5));
  add(mesh(chamferBox(0.42, 0.035, 0.02), m.matteLight), 0.02, -0.46);
  add(mesh(chamferBox(0.3, 0.035, 0.02), m.matteLight), -0.04, -0.54);
  add(mesh(chamferBox(0.5, 0.13, 0.05, 0.035), m.accent), 0.58, -0.5);
  const shadow = contactShadow(2.6, 1.1, 0.55);
  shadow.position.y = 0.003;
  group.add(shadow);

  return {
    id: 'studio',
    group,
    update(u, t) {
      tiles.forEach((tile, i) => {
        const a = -0.95 + i * 0.05;
        const q = easeOut(smooth(a, a + 0.62, u));
        tile.o.position.lerpVectors(tile.from, tile.to, q);
        tile.o.rotation.set(tile.rot.x * (1 - q), tile.rot.y * (1 - q), tile.rot.z * (1 - q));
      });
      board.rotation.y = -0.3 + 0.05 * Math.sin(t * 0.35) + u * 0.25;
      board.position.y = 1.3 + 0.025 * Math.sin(t * 0.6);
    },
  };
}

// ───────────────────────────── 02 Control ─────────────────────────────
// A laptop opens and its admin panel boots: menu, figures counting up, sales, orders.

function drawControl(c: CanvasRenderingContext2D, w: number, h: number, k: ActKit, p: number, blink: number) {
  const es = k.lang === 'es';
  c.globalAlpha = 1;
  c.fillStyle = INK.bg;
  c.fillRect(0, 0, w, h);
  if (p <= 0) return;
  const at = (a: number, b: number) => clamp01((p - a) / (b - a));

  c.globalAlpha = at(0, 0.14);
  c.fillStyle = '#0b0e13';
  c.fillRect(0, 0, 204, h);
  text(c, 'SHINOVARE', 26, 42, `600 22px ${k.f.sans}`, INK.ink);
  text(c, 'CONTROL', 26, 66, `500 13px ${k.f.mono}`, INK.muted);
  const nav = es ? ['Resumen', 'Pedidos', 'Productos', 'Inventario', 'Equipo', 'Editor'] : ['Overview', 'Orders', 'Products', 'Inventory', 'Team', 'Editor'];
  nav.forEach((n, i) => {
    const y = 124 + i * 46;
    if (i === 0) {
      c.fillStyle = INK.accentSoft;
      chamferPath(c, 12, y - 18, 180, 36, 7);
      c.fill();
    }
    text(c, n, 30, y, `500 18px ${k.f.sans}`, i === 0 ? INK.ink : INK.muted);
  });

  const x0 = 236;
  c.globalAlpha = at(0.06, 0.22);
  text(c, es ? 'Resumen de hoy' : 'Today', x0, 46, `600 30px ${k.f.sans}`, INK.ink);
  const chip = es ? 'DEMO · DATOS FICTICIOS' : 'DEMO · FICTITIOUS DATA';
  c.font = `500 14px ${k.f.mono}`;
  const cw = c.measureText(chip).width + 28;
  c.strokeStyle = INK.warning;
  c.lineWidth = 1.5;
  chamferPath(c, w - cw - 26, 28, cw, 34, 7);
  c.stroke();
  text(c, chip, w - cw - 12, 45, `500 14px ${k.f.mono}`, INK.warning);

  const kpis: Array<[string, number, (v: number) => string]> = [
    [es ? 'Ventas' : 'Sales', 1284.5, money],
    [es ? 'Pedidos' : 'Orders', 37, (v) => String(Math.round(v))],
    [es ? 'Ticket medio' : 'Avg. ticket', 34.72, money],
  ];
  kpis.forEach(([label, value, fmt], i) => {
    const kx = x0 + i * 258;
    const ky = 88;
    const q = at(0.14 + i * 0.05, 0.6 + i * 0.05);
    c.globalAlpha = Math.min(1, q * 3);
    c.fillStyle = INK.panel;
    chamferPath(c, kx, ky, 238, 108, 12);
    c.fill();
    c.strokeStyle = INK.line;
    c.lineWidth = 1;
    c.stroke();
    text(c, label.toUpperCase(), kx + 20, ky + 30, `500 14px ${k.f.mono}`, INK.muted);
    text(c, fmt(value * easeOut(q)), kx + 20, ky + 72, `600 38px ${k.f.sans}`, INK.ink);
  });

  // Sales by day: seven bars that grow.
  const cx = x0;
  const cy = 222;
  const cwid = 470;
  const chh = 290;
  c.globalAlpha = at(0.25, 0.4);
  c.fillStyle = INK.panel;
  chamferPath(c, cx, cy, cwid, chh, 12);
  c.fill();
  c.strokeStyle = INK.line;
  c.stroke();
  text(c, es ? 'VENTAS POR DÍA' : 'SALES BY DAY', cx + 20, cy + 30, `500 14px ${k.f.mono}`, INK.muted);
  const vals = [0.38, 0.52, 0.45, 0.66, 0.58, 0.82, 0.95];
  const days = es ? ['L', 'M', 'X', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  vals.forEach((v, i) => {
    const q = easeOut(at(0.3 + i * 0.04, 0.62 + i * 0.04));
    const bw = 40;
    const bx = cx + 34 + i * 62;
    const base = cy + chh - 40;
    const bh = v * 190 * q;
    c.globalAlpha = 1;
    c.fillStyle = i === 6 ? INK.accent : 'rgba(230,233,239,0.28)';
    c.fillRect(bx, base - bh, bw, bh);
    text(c, days[i]!, bx + bw / 2, base + 20, `500 14px ${k.f.mono}`, INK.faint, 'center');
  });

  // Orders arriving.
  const ox = cx + cwid + 20;
  const ow = w - ox - 26;
  c.globalAlpha = at(0.34, 0.48);
  c.fillStyle = INK.panel;
  chamferPath(c, ox, cy, ow, chh, 12);
  c.fill();
  c.strokeStyle = INK.line;
  c.stroke();
  text(c, es ? 'PEDIDOS' : 'ORDERS', ox + 20, cy + 30, `500 14px ${k.f.mono}`, INK.muted);
  const rows = es
    ? [['A-1042', 'Recogida', 'Pagado', INK.success], ['A-1041', 'Envío', 'Preparando', INK.warning], ['A-1040', 'Mesa 4', 'Pagado', INK.success], ['A-1039', 'Recogida', 'Entregado', INK.muted]]
    : [['A-1042', 'Pickup', 'Paid', INK.success], ['A-1041', 'Delivery', 'Preparing', INK.warning], ['A-1040', 'Table 4', 'Paid', INK.success], ['A-1039', 'Pickup', 'Delivered', INK.muted]];
  rows.forEach(([id, kind, state, color], i) => {
    const q = at(0.45 + i * 0.08, 0.6 + i * 0.08);
    if (q <= 0) return;
    c.globalAlpha = q;
    const y = cy + 72 + i * 52 + (1 - q) * 18;
    text(c, `#${id}`, ox + 20, y, `500 16px ${k.f.mono}`, INK.ink);
    text(c, kind!, ox + 120, y, `400 16px ${k.f.sans}`, INK.muted);
    c.fillStyle = color!;
    c.beginPath();
    c.arc(ox + ow - 120, y, 5, 0, Math.PI * 2);
    c.fill();
    text(c, state!, ox + ow - 106, y, `500 15px ${k.f.sans}`, INK.ink);
  });

  // A live dot: the panel is on.
  c.globalAlpha = at(0.5, 0.7) * (blink ? 1 : 0.35);
  c.fillStyle = INK.success;
  c.beginPath();
  c.arc(x0 + 238, 46, 6, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
}

function control(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  group.add(plinth(k, 2.3, 1.5, 0.5));
  const lap = new THREE.Group();
  lap.position.set(0, 0.5, 0.05);
  group.add(lap);
  lap.add(mesh(chamferSlab(1.7, 1.14, 0.045, 0.1), m.brushed, 0, 0.0225, 0));
  const keys = screen(512, 168, (c, w, h) => {
    c.fillStyle = '#121418';
    c.fillRect(0, 0, w, h);
    const cols = 14;
    const rows = 5;
    const gx = w / cols;
    const gy = h / rows;
    c.fillStyle = '#262a31';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      chamferPath(c, x * gx + 2.5, y * gy + 2.5, gx - 5, gy - 5, 3);
      c.fill();
    }
  });
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.46), new THREE.MeshStandardMaterial({ map: keys.texture, roughness: 0.75, metalness: 0.1 }));
  kb.rotation.x = -Math.PI / 2;
  kb.position.set(0, 0.0458, -0.13);
  lap.add(kb);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.3), new THREE.MeshStandardMaterial({ color: 0x5b616b, metalness: 0.9, roughness: 0.42 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.0458, 0.3);
  lap.add(pad);

  const hinge = new THREE.Group();
  hinge.position.set(0, 0.045, -0.56);
  lap.add(hinge);
  hinge.add(mesh(chamferBox(1.7, 1.1, 0.032, 0.1), m.brushed, 0, 0.55, -0.016));
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 1.04), m.obsidian);
  bezel.position.set(0, 0.55, 0.001);
  hinge.add(bezel);
  const state = { p: 0, blink: 0 };
  const scr = screen(1024, 640, (c, w, h) => drawControl(c, w, h, k, state.p, state.blink));
  const sm = screenMesh(scr, 1.56, 0.975);
  sm.position.set(0, 0.56, 0.002);
  hinge.add(sm);

  let lastP = -1;
  let lastBlink = -1;
  return {
    id: 'control',
    group,
    update(u, t) {
      const open = easeInOut(smooth(-0.92, -0.34, u));
      hinge.rotation.x = mix(Math.PI / 2 - 0.035, -0.27, open);
      const p = Math.round(smooth(-0.42, 0.04, u) * 48) / 48;
      const blink = Math.floor(t * 1.6) % 2;
      if (p !== lastP || (p >= 1 && blink !== lastBlink)) {
        state.p = p;
        state.blink = blink;
        scr.draw();
        lastP = p;
        lastBlink = blink;
      }
      lap.rotation.y = -0.34 + u * 0.2 + 0.03 * Math.sin(t * 0.3);
    },
  };
}

// ───────────────────────────── 03 Connect ─────────────────────────────
// Systems around SHINOVARE, linked; light travels on the links. Payments waits for credentials:
// its link is dashed and nothing travels on it.

function connect(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const hubPos = new THREE.Vector3(0, 1.25, 0);
  const hub = new THREE.Group();
  hub.position.copy(hubPos);
  group.add(hub);
  hub.add(mesh(chamferBox(0.56, 0.56, 0.56, 0.12), m.glass));
  const iso = createIsotipo(m.polished, { depth: 0.3 });
  iso.group.scale.setScalar(0.17);
  hub.add(iso.group);

  const defs = [
    { name: tr(k, 'Tienda', 'Store'), p: new THREE.Vector3(-1.12, 1.88, -0.25), pending: false },
    { name: tr(k, 'Pagos', 'Payments'), p: new THREE.Vector3(1.12, 1.84, -0.3), pending: true },
    { name: tr(k, 'Inventario', 'Inventory'), p: new THREE.Vector3(-1.2, 0.68, 0.15), pending: false },
    { name: tr(k, 'Reportes', 'Reports'), p: new THREE.Vector3(1.16, 0.64, 0.2), pending: false },
    { name: 'Control', p: new THREE.Vector3(0.04, 2.3, -0.7), pending: false },
  ];
  const linkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.accent).multiplyScalar(1.3), transparent: true, opacity: 0.8, toneMapped: false });
  const pulseGeo = cached('pulse', () => new THREE.SphereGeometry(0.022, 12, 8));
  type Node = { g: THREE.Group; p: THREE.Vector3; draw: (q: number) => void; curve: THREE.QuadraticBezierCurve3; pending: boolean; pulses: THREE.Mesh[] };
  const nodes: Node[] = defs.map((d, i) => {
    const g = new THREE.Group();
    g.add(mesh(chamferBox(0.46, 0.3, 0.3, 0.06), m.glass));
    g.add(mesh(chamferBox(0.28, 0.12, 0.12, 0.03), d.pending ? m.matte : m.brushed));
    g.add(mesh(cached('dot', () => new THREE.SphereGeometry(0.024, 12, 8)), d.pending ? m.glowAmber : m.glow, 0.17, 0.09, 0.16));
    const label = plate(0.9, 0.2, (c, W, H) => {
      text(c, d.name.toUpperCase(), W / 2, H * 0.32, `500 ${Math.round(H * 0.26)}px ${k.f.mono}`, INK.ink, 'center');
      if (d.pending) text(c, tr(k, 'PENDIENTE DE CREDENCIALES', 'PENDING CREDENTIALS'), W / 2, H * 0.74, `500 ${Math.round(H * 0.2)}px ${k.f.mono}`, INK.warning, 'center');
    });
    label.position.set(0, -0.28, 0);
    g.add(label);
    group.add(g);
    const ctrl = hubPos.clone().lerp(d.p, 0.5).add(new THREE.Vector3(0, 0.28, 0.25));
    const curve = new THREE.QuadraticBezierCurve3(hubPos, ctrl, d.p);
    let draw: (q: number) => void;
    if (d.pending) {
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
      const line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: new THREE.Color(COLOR.warning).multiplyScalar(1.6), dashSize: 0.06, gapSize: 0.045, toneMapped: false }));
      line.computeLineDistances();
      group.add(line);
      draw = (q) => geo.setDrawRange(0, Math.floor(49 * q));
    } else {
      const geo = new THREE.TubeGeometry(curve, 40, 0.0065, 5, false);
      const tube = new THREE.Mesh(geo, linkMat);
      group.add(tube);
      const count = geo.index!.count;
      draw = (q) => geo.setDrawRange(0, Math.floor((count * q) / 30) * 30);
    }
    const pulses = d.pending ? [] : [0, 1].map(() => {
      const s = mesh(pulseGeo, m.glowWhite);
      s.visible = false;
      group.add(s);
      return s;
    });
    return { g, p: d.p, draw, curve, pending: d.pending, pulses };
  });
  const tmp = new THREE.Vector3();

  return {
    id: 'connect',
    group,
    update(u, t) {
      const kk = arrive(u);
      nodes.forEach((n, i) => {
        const q = easeOut(smooth(i * 0.07, 0.5 + i * 0.07, kk));
        n.g.position.set(n.p.x, mix(n.p.y - 0.9, n.p.y, q), n.p.z);
        n.g.scale.setScalar(mix(0.4, 1, q));
        n.g.visible = q > 0.01;
        n.g.rotation.y = 0.25 * Math.sin(t * 0.4 + i);
        n.draw(smooth(0.45 + i * 0.05, 0.9 + i * 0.04, kk));
        const on = kk > 0.97;
        n.pulses.forEach((s, j) => {
          s.visible = on;
          if (!on) return;
          const f = (t * 0.32 + j * 0.5 + i * 0.13) % 1;
          // Towards the system and back again, alternately.
          n.curve.getPointAt(i % 2 ? f : 1 - f, tmp);
          s.position.copy(tmp);
        });
      });
      hub.rotation.y = t * 0.25;
      hub.position.y = hubPos.y + 0.03 * Math.sin(t * 0.7);
    },
  };
}

// ───────────────────────────── 04 Tap ─────────────────────────────
// A card with the mark floats to a phone; rings spread from the touch and the menu opens.

function drawPhone(c: CanvasRenderingContext2D, w: number, h: number, k: ActKit, mode: number, pulse: number) {
  const es = k.lang === 'es';
  c.fillStyle = INK.bg;
  c.fillRect(0, 0, w, h);
  text(c, '9:41', 28, 30, `600 18px ${k.f.sans}`, INK.ink);
  if (mode === 0) {
    const cx = w / 2;
    const cy = h * 0.42;
    for (let i = 0; i < 3; i++) {
      const q = (pulse + i / 3) % 1;
      c.strokeStyle = `rgba(59,108,255,${(1 - q) * 0.9})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy, 40 + q * 90, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = INK.accent;
    c.beginPath();
    c.arc(cx, cy, 30, 0, Math.PI * 2);
    c.fill();
    text(c, es ? 'Acerca tu tarjeta' : 'Hold your card near', cx, h * 0.68, `600 26px ${k.f.sans}`, INK.ink, 'center');
    text(c, es ? 'ILUSTRACIÓN' : 'ILLUSTRATION', cx, h * 0.74, `500 14px ${k.f.mono}`, INK.faint, 'center');
    return;
  }
  text(c, 'CASA COMAL', 28, 86, `500 15px ${k.f.mono}`, INK.muted);
  text(c, es ? 'Menú' : 'Menu', 28, 128, `400 44px ${k.f.serif}`, INK.ink);
  c.strokeStyle = INK.warning;
  c.lineWidth = 1.5;
  chamferPath(c, w - 132, 70, 104, 30, 6);
  c.stroke();
  text(c, 'DEMO', w - 80, 86, `500 13px ${k.f.mono}`, INK.warning, 'center');
  const items = es
    ? [['Tacos al pastor', 9.5], ['Quesadilla', 7.25], ['Agua de jamaica', 3.5], ['Churros', 4.75]]
    : [['Al pastor tacos', 9.5], ['Quesadilla', 7.25], ['Hibiscus water', 3.5], ['Churros', 4.75]];
  items.forEach(([name, price], i) => {
    const y = 196 + i * 92;
    c.fillStyle = INK.panel;
    chamferPath(c, 20, y - 36, w - 40, 76, 10);
    c.fill();
    text(c, name as string, 40, y - 8, `500 20px ${k.f.sans}`, INK.ink);
    text(c, money(price as number), 40, y + 18, `500 16px ${k.f.mono}`, INK.muted);
    c.fillStyle = INK.accentSoft;
    chamferPath(c, w - 84, y - 18, 44, 36, 6);
    c.fill();
    text(c, '+', w - 62, y, `500 24px ${k.f.sans}`, INK.ink, 'center');
  });
  c.fillStyle = INK.accent;
  chamferPath(c, 20, h - 104, w - 40, 64, 10);
  c.fill();
  text(c, es ? 'Ver pedido' : 'View order', w / 2, h - 72, `600 22px ${k.f.sans}`, '#fff', 'center');
}

function tap(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  group.add(plinth(k, 2.0, 1.3, 0.46));
  const phone = new THREE.Group();
  const phoneBase = new THREE.Vector3(-0.32, 1.26, -0.05);
  phone.position.copy(phoneBase);
  phone.rotation.set(-0.12, 0.38, 0);
  group.add(phone);
  phone.add(mesh(chamferBox(0.68, 1.38, 0.056, 0.1), m.polished, 0, 0, -0.012));
  phone.add(mesh(chamferBox(0.66, 1.36, 0.07, 0.1), m.obsidian));
  const st = { mode: 0, pulse: 0 };
  const scr = screen(360, 752, (c, w, h) => drawPhone(c, w, h, k, st.mode, st.pulse));
  const sm = screenMesh(scr, 0.6, 1.253);
  sm.position.z = 0.0362;
  phone.add(sm);

  const card = new THREE.Group();
  group.add(card);
  card.add(mesh(chamferBox(0.86, 0.54, 0.016, 0.07), m.carbon));
  const iso = createIsotipo(m.polished, { depth: 0.12 });
  iso.group.scale.setScalar(0.1);
  iso.group.position.set(-0.25, 0.07, 0.014);
  card.add(iso.group);
  card.add(mesh(chamferBox(0.34, 0.026, 0.006), m.polished, 0.14, -0.16, 0.011));

  const from = new THREE.Vector3(1.55, 2.3, 0.95);
  const qFrom = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.7, -1.0, 0.5));
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0.3, -0.12));
  const to = new THREE.Vector3();
  const ring0 = new THREE.Vector3();
  const qTo = new THREE.Quaternion();
  const rings = [0, 1, 2].map(() => {
    const r = ripple(glowOwn(COLOR.accent, 2.2), 0.16, 0.0035);
    r.visible = false;
    group.add(r);
    return r;
  });
  const shadow = contactShadow(1.1, 0.7, 0.35);
  shadow.position.set(-0.3, 0.462, 0);
  group.add(shadow);

  let lastMode = -1;
  let lastPulse = -1;
  return {
    id: 'tap',
    group,
    update(u, t) {
      phone.position.y = phoneBase.y + 0.02 * Math.sin(t * 0.8);
      phone.updateMatrix();
      // Behind the top of the phone, where its reader is: the screen stays in view.
      to.set(0.18, 0.66, -0.1).applyMatrix4(phone.matrix);
      qTo.copy(phone.quaternion).multiply(tilt);
      const kk = arrive(u, -0.95, -0.06);
      const e = easeInOut(kk);
      card.position.lerpVectors(from, to, e);
      card.position.y += Math.sin(t * 1.1) * 0.04 * (1 - kk);
      card.quaternion.slerpQuaternions(qFrom, qTo, e);
      const touch = smooth(0.93, 1, kk) * (1 - smooth(0.55, 0.95, u));
      ring0.set(0, 0.44, 0.04).applyMatrix4(phone.matrix);
      rings.forEach((r, i) => {
        const ph = (t * 0.6 + i / 3) % 1;
        r.visible = touch > 0.01;
        r.position.copy(ring0);
        r.quaternion.copy(phone.quaternion);
        r.scale.setScalar(1 + ph * 3.2);
        (r.material as THREE.MeshBasicMaterial).opacity = touch * (1 - ph) * 0.9;
      });
      const mode = kk > 0.97 ? 1 : 0;
      const pulse = mode ? 0 : Math.floor(((t * 0.6) % 1) * 12) / 12;
      if (mode !== lastMode || pulse !== lastPulse) {
        st.mode = mode;
        st.pulse = pulse;
        scr.draw();
        lastMode = mode;
        lastPulse = pulse;
      }
    },
  };
}

// ───────────────────────────── 05 Local ─────────────────────────────
// An architect's model of a neighbourhood; a pin drops on one building and its listing appears.

function local(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const top = 0.42;
  group.add(plinth(k, 2.4, 1.6, top));
  group.add(mesh(chamferSlab(2.2, 1.4, 0.03, 0.12), m.matte, 0, top + 0.015, 0));
  const chalk = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.82, metalness: 0 });
  const cols = 6;
  const rows = 4;
  const cell = 0.34;
  const r = rand(5);
  const inst = new THREE.InstancedMesh(cached('box:up', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), chalk, cols * rows);
  const mat4 = new THREE.Matrix4();
  const target = new THREE.Vector3();
  const heights: number[] = [];
  let n = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (x === 1 && y === 1) continue; // a square
    const px = (x - (cols - 1) / 2) * cell;
    const pz = (y - (rows - 1) / 2) * cell;
    const isTarget = x === 4 && y === 2;
    const h = isTarget ? 0.26 : 0.07 + r() * 0.4;
    mat4.compose(new THREE.Vector3(px, top + 0.03, pz), new THREE.Quaternion(), new THREE.Vector3(0.25, h, 0.25));
    inst.setMatrixAt(n, mat4);
    heights.push(h);
    if (isTarget) target.set(px, top + 0.03 + h, pz);
    n++;
  }
  inst.count = n;
  group.add(inst);

  // The route along the streets to the building.
  const path = new THREE.CurvePath<THREE.Vector3>();
  const y = top + 0.036;
  const pts = [new THREE.Vector3(-1.02, y, 0.51), new THREE.Vector3(0.51, y, 0.51), new THREE.Vector3(0.51, y, target.z), new THREE.Vector3(target.x - 0.14, y, target.z)];
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i]!, pts[i + 1]!));
  const routeGeo = new THREE.TubeGeometry(path, 120, 0.009, 5, false);
  const routeCount = routeGeo.index!.count;
  group.add(new THREE.Mesh(routeGeo, m.glow));

  const pin = new THREE.Group();
  pin.add(mesh(cached('pin:head', () => new THREE.SphereGeometry(0.1, 24, 16)), m.accent, 0, 0.3, 0));
  const point = mesh(cached('pin:tip', () => new THREE.ConeGeometry(0.072, 0.24, 24).rotateX(Math.PI)), m.accent, 0, 0.13, 0);
  pin.add(point);
  pin.add(mesh(cached('pin:dot', () => new THREE.SphereGeometry(0.036, 16, 10)), m.glowWhite, 0, 0.3, 0.075));
  group.add(pin);
  const rings = [0, 1].map(() => {
    const ring = ripple(glowOwn(COLOR.accent, 2), 0.1, 0.004);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(target).add(new THREE.Vector3(0, 0.004, 0));
    ring.visible = false;
    group.add(ring);
    return ring;
  });

  const card = plate(1.1, 0.46, (c, W, H) => {
    c.fillStyle = 'rgba(14,17,23,0.92)';
    chamferPath(c, 2, 2, W - 4, H - 4, 18);
    c.fill();
    c.strokeStyle = 'rgba(230,233,239,0.18)';
    c.lineWidth = 2;
    c.stroke();
    text(c, tr(k, 'Tu negocio', 'Your business'), 28, H * 0.3, `400 ${Math.round(H * 0.2)}px ${k.f.serif}`, INK.ink);
    text(c, tr(k, 'Abierto · 8:00–20:00', 'Open · 8:00–20:00'), 28, H * 0.58, `500 ${Math.round(H * 0.11)}px ${k.f.sans}`, INK.success);
    text(c, 'ES · EN', 28, H * 0.8, `500 ${Math.round(H * 0.1)}px ${k.f.mono}`, INK.muted);
    text(c, tr(k, 'EJEMPLO', 'EXAMPLE'), W - 28, H * 0.8, `500 ${Math.round(H * 0.1)}px ${k.f.mono}`, INK.warning, 'right');
  });
  card.position.set(target.x - 0.1, target.y + 0.95, target.z + 0.1);
  group.add(card);
  const cardMat = card.material as THREE.MeshBasicMaterial;

  return {
    id: 'local',
    group,
    update(u, t) {
      const kk = arrive(u);
      routeGeo.setDrawRange(0, Math.floor((routeCount * smooth(0.0, 0.55, kk)) / 30) * 30);
      const drop = easeOut(smooth(0.35, 0.85, kk));
      pin.position.set(target.x, target.y + (1 - drop) * 1.7 + 0.02 * Math.sin(t * 2) * drop, target.z);
      pin.rotation.y = t * 0.8;
      pin.visible = kk > 0.3;
      const landed = smooth(0.85, 0.95, kk) * (1 - smooth(0.6, 0.95, u));
      rings.forEach((ring, i) => {
        const ph = (t * 0.5 + i / 2) % 1;
        ring.visible = landed > 0.01;
        ring.scale.setScalar(1 + ph * 3);
        (ring.material as THREE.MeshBasicMaterial).opacity = landed * (1 - ph) * 0.8;
      });
      cardMat.opacity = smooth(0.85, 1, kk);
      card.visible = cardMat.opacity > 0.01;
      card.position.y = target.y + 0.95 + 0.03 * Math.sin(t * 0.7);
      group.rotation.y = -0.2 + u * 0.25;
    },
  };
}

// ───────────────────────────── 06 Dashboard ─────────────────────────────
// Bars rise from a carbon table and a line draws over them. Demo data, and it says so.

function dashboard(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const top = 0.45;
  group.add(plinth(k, 2.3, 1.5, top));
  group.add(mesh(chamferSlab(2.0, 1.2, 0.05, 0.14), m.carbon, 0, top + 0.025, 0));
  const vals = [0.36, 0.5, 0.42, 0.64, 0.56, 0.8, 0.94];
  const barGeo = cached('bar:up', () => chamferSlab(0.15, 0.15, 1, 0.035).clone().translate(0, 0.5, 0));
  const capGeo = cached('bar:cap', () => new THREE.PlaneGeometry(0.15, 0.15).rotateX(-Math.PI / 2));
  const bars = vals.map((v, i) => {
    const b = new THREE.Group();
    b.position.set(-0.72 + i * 0.24, top + 0.05, 0.1);
    b.add(new THREE.Mesh(barGeo, i === 6 ? m.accent : m.brushed));
    const cap = new THREE.Mesh(capGeo, i === 6 ? m.glowWhite : m.glow);
    cap.position.y = 1.001;
    b.add(cap);
    group.add(b);
    return b;
  });
  const pts = vals.map((v, i) => new THREE.Vector3(-0.72 + i * 0.24, top + 0.05 + v + 0.16, 0.1));
  const lineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.006, 6, false);
  const lineCount = lineGeo.index!.count;
  group.add(new THREE.Mesh(lineGeo, m.glowWhite));
  const dots = pts.map((p) => {
    const d = mesh(cached('dot:l', () => new THREE.SphereGeometry(0.022, 12, 8)), m.glowWhite, p.x, p.y, p.z);
    group.add(d);
    return d;
  });
  const label = plate(1.7, 0.2, (c, W, H) => {
    text(c, tr(k, 'VENTAS POR DÍA', 'SALES BY DAY'), 0, H / 2, `500 ${Math.round(H * 0.34)}px ${k.f.mono}`, INK.muted);
    text(c, tr(k, 'DATOS DE DEMOSTRACIÓN', 'DEMO DATA'), W, H / 2, `500 ${Math.round(H * 0.34)}px ${k.f.mono}`, INK.warning, 'right');
  });
  label.position.set(0, top + 1.42, -0.3);
  group.add(label);

  return {
    id: 'dashboard',
    group,
    update(u, t) {
      bars.forEach((b, i) => {
        const q = easeOut(smooth(-0.85 + i * 0.05, -0.25 + i * 0.05, u));
        b.scale.y = Math.max(0.001, vals[i]! * q);
      });
      const line = smooth(-0.3, 0.02, u);
      lineGeo.setDrawRange(0, Math.floor((lineCount * line) / 36) * 36);
      dots.forEach((d, i) => (d.visible = line > i / 6.5 && line > 0.01));
      group.rotation.y = -0.28 + u * 0.22 + 0.02 * Math.sin(t * 0.3);
    },
  };
}

// ───────────────────────────── 07 Intelligence ─────────────────────────────
// A network of layers; signals run forward until a policy gate. No model is connected: past the
// gate nothing lights.

const NET_VS = /* glsl */ `
attribute float aT;
attribute float aSeed;
attribute float aGate;
varying float vT;
varying float vSeed;
varying float vGate;
void main() {
  vT = aT;
  vSeed = aSeed;
  vGate = aGate;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const NET_FS = /* glsl */ `
uniform float uTime;
uniform float uOn;
uniform vec3 uColor;
uniform vec3 uAmber;
varying float vT;
varying float vSeed;
varying float vGate;
void main() {
  float head = fract(uTime * 0.42 + vSeed);
  float d = vT - head;
  float pulse = exp(-d * d * 700.0);
  vec3 col;
  if (vGate > 0.5) {
    // The last links: signals stop at the gate, half way, and turn amber there.
    float before = 1.0 - step(0.5, vT);
    col = mix(uColor, uAmber, smoothstep(0.25, 0.5, vT)) * (0.1 + 2.2 * pulse * before);
    col *= before + 0.25;
  } else {
    col = uColor * (0.16 + 2.4 * pulse);
  }
  gl_FragColor = vec4(col * uOn, 1.0);
}`;

function intelligence(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const net = new THREE.Group();
  net.position.set(0, 1.3, 0);
  group.add(net);
  const layers = [5, 7, 7, 3];
  const xs = [-1.05, -0.42, 0.22, 1.0];
  const pts = layers.map((count, L) =>
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + L * 0.45;
      const s = count > 3 ? 1 : 0.5;
      return new THREE.Vector3(xs[L]!, Math.sin(a) * 0.62 * s, Math.cos(a) * 0.36 * s);
    }),
  );
  const sphere = cached('net:node', () => new THREE.SphereGeometry(0.052, 20, 14));
  const hidden = new THREE.InstancedMesh(sphere, m.accent, 19);
  const out = new THREE.InstancedMesh(sphere, m.matte, 3);
  net.add(hidden, out);

  const pos: number[] = [];
  const tAttr: number[] = [];
  const seed: number[] = [];
  const gate: number[] = [];
  const r = rand(9);
  for (let L = 0; L < 3; L++) for (const a of pts[L]!) for (const b of pts[L + 1]!) {
    const s = r();
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    tAttr.push(0, 1);
    seed.push(s, s);
    gate.push(L === 2 ? 1 : 0, L === 2 ? 1 : 0);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lineGeo.setAttribute('aT', new THREE.Float32BufferAttribute(tAttr, 1));
  lineGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  lineGeo.setAttribute('aGate', new THREE.Float32BufferAttribute(gate, 1));
  const lineMat = new THREE.ShaderMaterial({
    vertexShader: NET_VS,
    fragmentShader: NET_FS,
    uniforms: {
      uTime: { value: 0 },
      uOn: { value: 0 },
      uColor: { value: new THREE.Color(COLOR.accent).multiplyScalar(1.4) },
      uAmber: { value: new THREE.Color(COLOR.warning).multiplyScalar(1.5) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  net.add(new THREE.LineSegments(lineGeo, lineMat));

  // The policy gate between the last hidden layer and the output.
  const gateX = (xs[2]! + xs[3]!) / 2;
  const gateG = new THREE.Group();
  gateG.position.x = gateX;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.56), m.glass);
  pane.rotation.y = Math.PI / 2;
  gateG.add(pane);
  const edge = cached('gate:edge', () => new THREE.BoxGeometry(0.012, 1.6, 0.012));
  const edgeH = cached('gate:edgeh', () => new THREE.BoxGeometry(0.012, 0.012, 0.99));
  gateG.add(mesh(edge, m.glowAmber, 0, 0, 0.49), mesh(edge, m.glowAmber, 0, 0, -0.49), mesh(edgeH, m.glowAmber, 0, 0.8, 0), mesh(edgeH, m.glowAmber, 0, -0.8, 0));
  net.add(gateG);
  const label = plate(1.2, 0.26, (c, W, H) => {
    text(c, tr(k, 'POLÍTICA · CONFIRMACIÓN HUMANA', 'POLICY · HUMAN CONFIRMATION'), W / 2, H * 0.3, `500 ${Math.round(H * 0.17)}px ${k.f.mono}`, INK.ink, 'center');
    text(c, tr(k, 'SIN MODELO CONECTADO', 'NO MODEL CONNECTED'), W / 2, H * 0.72, `500 ${Math.round(H * 0.17)}px ${k.f.mono}`, INK.warning, 'center');
  });
  label.position.set(gateX, 1.3 + 1.0, 0.1);
  group.add(label);

  const mat4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  return {
    id: 'intelligence',
    group,
    update(u, t) {
      const kk = arrive(u);
      let h = 0;
      pts.forEach((layer, L) => {
        const a = easeOut(smooth(L * 0.16, 0.4 + L * 0.16, kk));
        layer.forEach((p, i) => {
          sc.setScalar(Math.max(0.001, a * (1 + 0.08 * Math.sin(t * 2 + i + L))));
          mat4.compose(p, q, sc);
          if (L === 3) out.setMatrixAt(i, mat4);
          else hidden.setMatrixAt(h++, mat4);
        });
      });
      hidden.instanceMatrix.needsUpdate = true;
      out.instanceMatrix.needsUpdate = true;
      lineMat.uniforms.uTime!.value = t;
      lineMat.uniforms.uOn!.value = smooth(0.45, 0.95, kk);
      gateG.scale.setScalar(mix(0.6, 1, easeOut(smooth(0.55, 1, kk))));
      gateG.visible = kk > 0.55;
      (label.material as THREE.MeshBasicMaterial).opacity = smooth(0.85, 1, kk);
      net.rotation.y = -0.6 + 0.12 * Math.sin(t * 0.22) + u * 0.35;
      net.position.y = 1.3 + 0.03 * Math.sin(t * 0.5);
    },
  };
}

// ───────────────────────────── 08 Digital Experiences ─────────────────────────────
// Devices showing the Lab's prototypes fan out in the light.

function experiences(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const fan = new THREE.Group();
  fan.position.y = 1.28;
  group.add(fan);
  const loader = new THREE.TextureLoader();
  type Dev = { g: THREE.Group; home: THREE.Vector3; ry: number; from: THREE.Vector3 };
  const make = (w: number, h: number, img: string, x: number, y: number, z: number, ry: number): Dev => {
    const g = new THREE.Group();
    g.add(mesh(chamferBox(w, h, 0.045, Math.min(w, h) * 0.08), m.obsidian));
    const sw = w - 0.05;
    const sh = h - 0.05;
    const mat = new THREE.MeshBasicMaterial({ color: 0x1a1d22, toneMapped: false });
    loader.load(img, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const im = tex.image as { width: number; height: number };
      const ia = im.width / im.height;
      const sa = sw / sh;
      if (ia > sa) {
        tex.repeat.set(sa / ia, 1);
        tex.offset.set((1 - sa / ia) / 2, 0);
      } else {
        tex.repeat.set(1, ia / sa);
        tex.offset.set(0, (1 - ia / sa) / 2);
      }
      mat.map = tex;
      mat.color.setHex(0xe8e8e8);
      mat.needsUpdate = true;
    });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
    sc.position.z = 0.0235;
    g.add(sc);
    fan.add(g);
    return { g, home: new THREE.Vector3(x, y, z), ry, from: new THREE.Vector3(x * 2.4, y - 0.8, z - 2.6) };
  };
  const devs = [
    make(1.2, 0.86, '/images/lab/cover-luxury-400.webp', -0.82, 0.12, -0.05, 0.42),
    make(0.98, 0.98, '/images/lab/cover-automotive-400.webp', 0.12, 0.3, -0.5, 0.02),
    make(0.46, 0.94, '/images/lab/cover-food-400.webp', 0.98, -0.06, 0.12, -0.46),
  ];
  const shadow = contactShadow(2.8, 1.2, 0.45);
  shadow.position.y = 0.003;
  group.add(shadow);

  return {
    id: 'experiences',
    group,
    update(u, t) {
      const kk = arrive(u);
      devs.forEach((d, i) => {
        const q = easeOut(smooth(i * 0.12, 0.62 + i * 0.12, kk));
        d.g.position.lerpVectors(d.from, d.home, q);
        d.g.position.y += 0.03 * Math.sin(t * 0.8 + i * 1.7);
        d.g.rotation.set(0.04 * Math.sin(t * 0.5 + i), d.ry + (1 - q) * (i - 1) * 1.3, 0);
      });
      fan.rotation.y = 0.06 * Math.sin(t * 0.2) + u * 0.45;
    },
  };
}

// ───────────────────────────── 09 Commerce ─────────────────────────────
// Three products float over their plinth and change finish in turn: the configurator.

function commerce(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const top = 0.38;
  group.add(plinth(k, 2.5, 1.3, top));
  const FIN = [
    { c: new THREE.Color(0xdfe2e7), metal: 1, rough: 0.16 },
    { c: new THREE.Color(COLOR.accent), metal: 0.35, rough: 0.28 },
    { c: new THREE.Color(0x15171b), metal: 0.25, rough: 0.24 },
    { c: new THREE.Color(0xf2efe9), metal: 0, rough: 0.4 },
  ];
  const mats = [0, 1, 2].map(() => new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }));
  const bottle = new THREE.Group();
  const prof = [
    [0, 0],
    [0.15, 0],
    [0.17, 0.02],
    [0.17, 0.42],
    [0.15, 0.5],
    [0.075, 0.56],
    [0.058, 0.6],
    [0.058, 0.68],
    [0, 0.68],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  bottle.add(new THREE.Mesh(cached('bottle', () => new THREE.LatheGeometry(prof, 48).translate(0, -0.34, 0)), mats[0]!));
  bottle.add(mesh(cached('cap', () => new THREE.CylinderGeometry(0.064, 0.064, 0.09, 32)), m.polished, 0, 0.38, 0));
  const box = new THREE.Group();
  box.add(new THREE.Mesh(chamferBox(0.38, 0.46, 0.3, 0.06), mats[1]!));
  const jar = new THREE.Group();
  jar.add(new THREE.Mesh(cached('jar', () => new THREE.CylinderGeometry(0.16, 0.16, 0.3, 48)), mats[2]!));
  jar.add(mesh(cached('lid', () => new THREE.CylinderGeometry(0.168, 0.168, 0.06, 48)), m.polished, 0, 0.18, 0));
  const items = [bottle, box, jar];
  items.forEach((it, i) => {
    it.position.set(-0.78 + i * 0.78, 1.15, 0);
    group.add(it);
    const s = contactShadow(0.6, 0.6, 0.5);
    s.position.set(-0.78 + i * 0.78, top + 0.002, 0);
    group.add(s);
  });
  const swatches = FIN.map((f, i) => {
    const s = mesh(cached('swatch', () => new THREE.SphereGeometry(0.05, 20, 14)), new THREE.MeshPhysicalMaterial({ color: f.c, metalness: f.metal, roughness: f.rough, clearcoat: 1 }), -0.27 + i * 0.18, top + 0.06, 0.5);
    group.add(s);
    return s;
  });
  const ring = ripple(m.glowWhite, 0.075, 0.003);
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  const tag = plate(
    2.2,
    0.12,
    (c, W, H) => {
      text(c, tr(k, 'CONFIGURADOR · SIMULACIÓN, SIN COBROS REALES', 'CONFIGURATOR · SIMULATION, NO REAL CHARGES'), W / 2, H / 2, `500 ${Math.round(H * 0.42)}px ${k.f.mono}`, INK.muted, 'center');
    },
    1024,
  );
  tag.position.set(0, 1.92, -0.1);
  group.add(tag);

  const apply = (mat: THREE.MeshPhysicalMaterial, a: (typeof FIN)[number], b: (typeof FIN)[number], e: number) => {
    mat.color.lerpColors(a.c, b.c, e);
    mat.metalness = mix(a.metal, b.metal, e);
    mat.roughness = mix(a.rough, b.rough, e);
  };
  return {
    id: 'commerce',
    group,
    update(u, t) {
      const kk = arrive(u);
      // A new finish every 2.4 s while the act is in front; the change takes 0.7 s.
      const step = Math.floor(t / 2.4);
      const e = easeInOut(clamp01(((t % 2.4) - 1.7) / 0.7));
      items.forEach((it, i) => {
        const q = easeOut(smooth(i * 0.1, 0.6 + i * 0.1, kk));
        it.position.y = mix(0.2, 1.12, q) + 0.04 * Math.sin(t * 0.9 + i * 2);
        it.rotation.y = t * 0.35 + i * 2.1;
        it.rotation.z = 0.06 * Math.sin(t * 0.6 + i);
        it.scale.setScalar(mix(0.7, 1.22, q));
        const a = FIN[(step + i) % 4]!;
        const b = FIN[(step + i + 1) % 4]!;
        apply(mats[i]!, a, b, e);
      });
      const active = (step + (e > 0.5 ? 1 : 0)) % 4;
      swatches.forEach((s, i) => (s.position.y = top + 0.06 + (i === active ? 0.05 : 0)));
      ring.position.set(swatches[active]!.position.x, top + 0.004, 0.5);
      group.rotation.y = -0.18 + u * 0.22;
    },
  };
}

// ───────────────────────────── 10 Infrastructure ─────────────────────────────
// Each business in its own glass compartment; a probe from one tries to reach the other and stops
// at the wall.

function infrastructure(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  const rack = new THREE.Group();
  rack.rotation.y = -0.38;
  group.add(rack);
  const post = chamferSlab(0.06, 0.06, 2.1, 0.015);
  for (const x of [-0.98, 0.98]) for (const z of [-0.36, 0.36]) rack.add(mesh(post, m.brushed, x, 1.05, z));
  const shelf = chamferSlab(2.02, 0.78, 0.03, 0.05);
  for (const y of [0.12, 0.75, 1.38, 2.01]) rack.add(mesh(shelf, m.brushed, 0, y, 0));
  const shadow = contactShadow(2.8, 1.5, 0.6);
  shadow.position.y = 0.003;
  group.add(shadow);

  type Cell = { g: THREE.Group; x: number; from: number; row: number };
  const cells: Cell[] = [];
  const glassBox = chamferBox(0.86, 0.56, 0.66, 0.08);
  const tenantA = chamferSlab(0.4, 0.3, 0.18, 0.05);
  [0.445, 1.075, 1.705].forEach((y, row) => {
    [-0.47, 0.47].forEach((x, col) => {
      const g = new THREE.Group();
      g.position.y = y;
      g.add(mesh(glassBox, m.glass));
      g.add(mesh(tenantA, col === 0 ? m.polished : m.ceramic, 0, -0.17, 0));
      g.add(mesh(cached('dot', () => new THREE.SphereGeometry(0.024, 12, 8)), m.glowGreen, 0.2, -0.2, 0.22));
      rack.add(g);
      cells.push({ g, x, from: col === 0 ? -2.2 : 2.2, row });
    });
  });
  const label = plate(1.8, 0.2, (c, W, H) => {
    text(c, tr(k, 'NEGOCIO A', 'BUSINESS A'), W * 0.24, H / 2, `500 ${Math.round(H * 0.36)}px ${k.f.mono}`, INK.ink, 'center');
    text(c, tr(k, 'NEGOCIO B', 'BUSINESS B'), W * 0.76, H / 2, `500 ${Math.round(H * 0.36)}px ${k.f.mono}`, INK.ink, 'center');
  });
  label.position.set(0, 2.2, 0.4);
  rack.add(label);
  const blocked = plate(1.6, 0.16, (c, W, H) => {
    text(c, tr(k, 'ACCESO CRUZADO BLOQUEADO', 'CROSS-TENANT ACCESS BLOCKED'), W / 2, H / 2, `500 ${Math.round(H * 0.4)}px ${k.f.mono}`, INK.danger, 'center');
  });
  blocked.position.set(0, -0.06, 0.62);
  rack.add(blocked);
  const blockedMat = blocked.material as THREE.MeshBasicMaterial;

  const probe = mesh(cached('probe', () => new THREE.SphereGeometry(0.032, 16, 10)), m.glowRed);
  rack.add(probe);
  const hit = ripple(glowOwn(COLOR.danger, 2.2), 0.08, 0.004);
  hit.rotation.y = Math.PI / 2;
  hit.position.set(-0.025, 1.075, 0);
  rack.add(hit);
  const hitMat = hit.material as THREE.MeshBasicMaterial;

  return {
    id: 'infrastructure',
    group,
    update(u, t) {
      const kk = arrive(u);
      cells.forEach((c) => {
        const q = easeOut(smooth(c.row * 0.12, 0.55 + c.row * 0.12, kk));
        c.g.position.x = mix(c.from, c.x, q);
      });
      const on = smooth(0.9, 1, kk) * (1 - smooth(0.6, 0.95, u));
      // 2.8 s: out of A, against the wall, flash, back.
      const ph = (t % 2.8) / 2.8;
      const go = smooth(0.05, 0.45, ph);
      const back = smooth(0.55, 0.9, ph);
      probe.position.set(mix(-0.47, -0.06, go) - (back * 0.41) * go, 1.075 + 0.05 * Math.sin(ph * Math.PI * 2), 0.05);
      probe.visible = on > 0.01;
      const flash = ph > 0.45 ? 1 - smooth(0.45, 0.8, ph) : 0;
      hit.visible = on > 0.01 && flash > 0;
      hit.scale.setScalar(1 + (1 - flash) * 2.5);
      hitMat.opacity = on * flash;
      blockedMat.opacity = on * mix(0.45, 1, flash);
      blocked.visible = on > 0.01;
      rack.rotation.y = -0.38 + u * 0.22 + 0.02 * Math.sin(t * 0.3);
    },
  };
}

// ───────────────────────────── 11 Security ─────────────────────────────
// A carbon vault door: its dial turns, its bolts lock, shield rings close around it.

function security(k: ActKit): Act {
  const { m } = k;
  const group = new THREE.Group();
  group.add(mesh(chamferSlab(1.9, 1.1, 0.16, 0.12), m.obsidian, 0, 0.08, 0));
  const shadow = contactShadow(2.6, 1.6, 0.6);
  shadow.position.y = 0.003;
  group.add(shadow);
  const door = new THREE.Group();
  door.position.set(0, 0.16 + 0.72, 0);
  door.rotation.y = -0.3;
  group.add(door);
  door.add(mesh(chamferBox(1.3, 1.3, 0.26, 0.2), m.carbon));
  const ringGeo = cached('vault:ring', () => new THREE.TorusGeometry(0.4, 0.022, 12, 72));
  door.add(mesh(ringGeo, m.brushed, 0, 0, 0.135));
  const dial = new THREE.Group();
  dial.position.z = 0.15;
  door.add(dial);
  dial.add(mesh(cached('vault:dial', () => new THREE.CylinderGeometry(0.24, 0.24, 0.07, 56).rotateX(Math.PI / 2)), m.polished));
  for (let i = 0; i < 3; i++) {
    const spoke = mesh(cached('vault:spoke', () => new THREE.BoxGeometry(0.035, 0.5, 0.035)), m.polished, 0, 0, 0.06);
    spoke.rotation.z = (i / 3) * Math.PI;
    dial.add(spoke);
  }
  const boltGeo = cached('vault:bolt', () => new THREE.CylinderGeometry(0.042, 0.042, 0.34, 20).rotateZ(Math.PI / 2));
  const bolts = [-0.36, 0.36].flatMap((y) => [-1, 1].map((side) => {
    const b = mesh(boltGeo, m.brushed, side * 0.5, y, 0);
    door.add(b);
    return { b, side };
  }));
  const shields = [1.02, 1.12, 1.22].map((r, i) => {
    const s = mesh(cached(`shield:${r}`, () => new THREE.TorusGeometry(r, 0.004, 6, 120)), glowOwn(COLOR.accent, 2));
    s.position.copy(door.position);
    s.rotation.set(i * 0.7, i * 0.5, 0);
    group.add(s);
    return s;
  });
  const scan = mesh(cached('vault:scan', () => new THREE.PlaneGeometry(1.36, 0.01)), m.glowWhite, 0, 0, 0.14);
  door.add(scan);

  return {
    id: 'security',
    group,
    update(u, t) {
      const kk = arrive(u);
      const e = easeOut(kk);
      dial.rotation.z = -e * Math.PI * 2 + (kk >= 1 ? 0.04 * Math.sin(t) : 0);
      const lock = easeOut(smooth(0.55, 0.92, kk));
      bolts.forEach(({ b, side }) => (b.position.x = side * mix(0.5, 0.66, lock)));
      shields.forEach((s, i) => {
        const q = easeOut(smooth(0.5 + i * 0.1, 0.95, kk));
        s.scale.setScalar(mix(1.5, 1, q));
        (s.material as THREE.MeshBasicMaterial).opacity = q * 0.65;
        s.visible = q > 0.01;
        s.rotation.x = i * 0.7 + t * (0.18 + i * 0.07);
        s.rotation.y = i * 0.5 + t * (0.12 - i * 0.05);
      });
      const sweep = (t % 3) / 3;
      scan.position.y = mix(-0.6, 0.6, easeInOut(sweep));
      scan.visible = kk > 0.95;
      door.rotation.y = -0.3 + u * 0.25 + 0.02 * Math.sin(t * 0.3);
    },
  };
}

export const BUILDERS: Record<DivisionId, (k: ActKit) => Act> = {
  studio,
  control,
  connect,
  tap,
  local,
  dashboard,
  intelligence,
  experiences,
  commerce,
  infrastructure,
  security,
};
