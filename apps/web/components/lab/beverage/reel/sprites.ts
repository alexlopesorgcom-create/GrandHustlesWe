import type { IngredientId } from '@/lib/lab/brote-line';
import { rng } from './sim';

/**
 * The ingredients of La línea Brote, painted once on a canvas atlas: citrus wheels, cucumber and
 * ginger slices, ice, hibiscus, tea and yerba leaves, matcha powder, rosemary, lavender, and a drop
 * of liquid the shader tints with each flavour. Lit from the upper left, like the splash.
 */
export const CELL = 256;
const COLS = 4;
const ROWS = 3;
export const ATLAS_W = CELL * COLS;
export const ATLAS_H = CELL * ROWS;

export type SpriteId = IngredientId | 'drop';
const ORDER: SpriteId[] = ['lime', 'grapefruit', 'cucumber', 'ginger', 'ice', 'hibiscus', 'tealeaf', 'matcha', 'yerba', 'rosemary', 'lavender', 'drop'];

/** A sprite's cell in the atlas, in texture coordinates: u0, v0, u1, v1 (v down). */
export function cellOf(id: SpriteId): [number, number, number, number] {
  const i = ORDER.indexOf(id);
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return [(col * CELL) / ATLAS_W, (row * CELL) / ATLAS_H, ((col + 1) * CELL) / ATLAS_W, ((row + 1) * CELL) / ATLAS_H];
}

const TAU = Math.PI * 2;
const C = CELL / 2;

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
}

/** The light every sprite shares: a soft sheen from the upper left. */
function gloss(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  const h = g.createRadialGradient(x - r * 0.42, y - r * 0.46, 0, x - r * 0.42, y - r * 0.46, r * 0.9);
  h.addColorStop(0, `rgba(255,255,255,${a})`);
  h.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = h;
  g.fill();
}

interface CitrusPalette {
  rind: [string, string];
  zest: string;
  pith: string;
  flesh: [string, string];
  vesicle: [string, string];
}

/** A citrus wheel seen face on: rind and zest, pith, segments full of juice vesicles. */
function citrus(g: CanvasRenderingContext2D, rand: () => number, p: CitrusPalette, segments: number) {
  const R = 108;
  let gr = g.createRadialGradient(C - 18, C - 22, R * 0.6, C, C, R);
  gr.addColorStop(0, p.rind[1]);
  gr.addColorStop(1, p.rind[0]);
  g.fillStyle = gr;
  circle(g, C, C, R);
  g.fill();
  // Oil glands in the rind.
  for (let i = 0; i < 160; i++) {
    const a = rand() * TAU;
    const r = R - 2.5 - rand() * 7;
    g.fillStyle = rand() < 0.5 ? p.zest : 'rgba(0,0,0,0.12)';
    circle(g, C + Math.cos(a) * r, C + Math.sin(a) * r, 0.6 + rand() * 1.1);
    g.fill();
  }
  g.fillStyle = p.pith;
  circle(g, C, C, R * 0.9);
  g.fill();
  const fr = R * 0.85;
  for (let k = 0; k < segments; k++) {
    const a0 = (k / segments) * TAU + 0.035;
    const a1 = ((k + 1) / segments) * TAU - 0.035;
    const mid = (a0 + a1) / 2;
    g.save();
    g.beginPath();
    g.moveTo(C + Math.cos(mid) * 9, C + Math.sin(mid) * 9);
    g.arc(C, C, fr, a0, a1);
    g.closePath();
    gr = g.createRadialGradient(C, C, 6, C, C, fr);
    gr.addColorStop(0, p.flesh[1]);
    gr.addColorStop(0.75, p.flesh[0]);
    gr.addColorStop(1, p.flesh[1]);
    g.fillStyle = gr;
    g.fill();
    g.clip();
    // Vesicles: small teardrops pointing to the centre, some catching the light.
    for (let i = 0; i < 46; i++) {
      const a = a0 + rand() * (a1 - a0);
      const r = 16 + rand() * (fr - 18);
      g.save();
      g.translate(C + Math.cos(a) * r, C + Math.sin(a) * r);
      g.rotate(a);
      g.globalAlpha = 0.25 + rand() * 0.4;
      g.fillStyle = rand() < 0.55 ? p.vesicle[0] : p.vesicle[1];
      g.beginPath();
      g.ellipse(0, 0, 5 + rand() * 7, 1.6 + rand() * 1.6, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  g.fillStyle = p.pith;
  circle(g, C, C, 9);
  g.fill();
  // Wet: a broad sheen and a bright rim along the top left.
  circle(g, C, C, R);
  gloss(g, C, C, R, 0.32);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(C, C, R - 1.5, Math.PI * 1.05, Math.PI * 1.55);
  g.stroke();
}

function cucumber(g: CanvasRenderingContext2D, rand: () => number) {
  const R = 104;
  let gr = g.createRadialGradient(C, C, R * 0.8, C, C, R);
  gr.addColorStop(0, '#3d6a28');
  gr.addColorStop(1, '#1d3a15');
  g.fillStyle = gr;
  circle(g, C, C, R);
  g.fill();
  for (let i = 0; i < 90; i++) {
    const a = rand() * TAU;
    const r = R - 2 - rand() * 5;
    g.fillStyle = rand() < 0.6 ? 'rgba(170,200,120,0.35)' : 'rgba(0,0,0,0.2)';
    circle(g, C + Math.cos(a) * r, C + Math.sin(a) * r, 0.8 + rand());
    g.fill();
  }
  gr = g.createRadialGradient(C, C, 8, C, C, R * 0.9);
  gr.addColorStop(0, '#e6f3c8');
  gr.addColorStop(0.6, '#cfe6a4');
  gr.addColorStop(0.9, '#a9cf78');
  gr.addColorStop(1, '#8fbb62');
  g.fillStyle = gr;
  circle(g, C, C, R * 0.91);
  g.fill();
  // The seed bed: three translucent lobes with their seeds.
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU - Math.PI / 2;
    const x = C + Math.cos(a) * 24;
    const y = C + Math.sin(a) * 24;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    gr = g.createRadialGradient(0, 0, 2, 0, 0, 30);
    gr.addColorStop(0, 'rgba(245,251,228,0.95)');
    gr.addColorStop(1, 'rgba(225,240,196,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(0, 0, 34, 22, 0, 0, TAU);
    g.fill();
    for (let s = 0; s < 4; s++) {
      g.fillStyle = 'rgba(250,252,236,0.95)';
      g.strokeStyle = 'rgba(150,180,110,0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(-12 + s * 8, (s % 2 ? 1 : -1) * 6, 4.5, 2.6, 0.4, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.restore();
  }
  circle(g, C, C, R);
  gloss(g, C, C, R, 0.3);
}

function ginger(g: CanvasRenderingContext2D, rand: () => number) {
  const ph = rand() * TAU;
  const edge = (a: number) => 100 * (0.86 + 0.06 * Math.sin(3 * a + ph) + 0.04 * Math.sin(5 * a + ph * 2) + 0.02 * Math.sin(11 * a));
  const path = (k: number) => {
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * TAU;
      const r = edge(a) * k;
      if (i === 0) g.moveTo(C + Math.cos(a) * r, C + Math.sin(a) * r);
      else g.lineTo(C + Math.cos(a) * r, C + Math.sin(a) * r);
    }
    g.closePath();
  };
  path(1);
  g.fillStyle = '#a07d4a';
  g.fill();
  path(0.95);
  const gr = g.createRadialGradient(C - 10, C - 10, 6, C, C, 100);
  gr.addColorStop(0, '#f8eab4');
  gr.addColorStop(0.7, '#efd889');
  gr.addColorStop(1, '#ddbf68');
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  // Fibres: rings and rays.
  g.strokeStyle = 'rgba(190,150,60,0.22)';
  g.lineWidth = 1.2;
  for (let k = 0.25; k < 0.95; k += 0.11) {
    path(k);
    g.stroke();
  }
  for (let i = 0; i < 70; i++) {
    const a = rand() * TAU;
    const r0 = 10 + rand() * 30;
    g.strokeStyle = `rgba(205,165,70,${0.1 + rand() * 0.15})`;
    g.beginPath();
    g.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
    g.lineTo(C + Math.cos(a) * (r0 + 30 + rand() * 40), C + Math.sin(a) * (r0 + 30 + rand() * 40));
    g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const a = rand() * TAU;
    const r = rand() * 80;
    g.fillStyle = 'rgba(200,150,50,0.35)';
    circle(g, C + Math.cos(a) * r, C + Math.sin(a) * r, 1 + rand() * 1.6);
    g.fill();
  }
  g.restore();
  path(1);
  gloss(g, C, C, 100, 0.28);
}

/** Pushes a polygon with rounded corners: ice has no sharp edges once it has started to melt. */
function roundedPoly(g: CanvasRenderingContext2D, pts: [number, number][], r: number) {
  g.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const mx = (p0[0] + p1[0]) / 2;
    const my = (p0[1] + p1[1]) / 2;
    if (i === 0) g.moveTo(mx, my);
    g.arcTo(p1[0], p1[1], (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, r);
  }
  g.closePath();
}

function ice(g: CanvasRenderingContext2D, rand: () => number) {
  const s = 76;
  const cx = C;
  const cy = C + 4;
  const k = 0.866 * s;
  const top: [number, number] = [cx, cy - s];
  const rt: [number, number] = [cx + k, cy - s / 2];
  const lt: [number, number] = [cx - k, cy - s / 2];
  const mid: [number, number] = [cx, cy];
  const bot: [number, number] = [cx, cy + s];
  const rb: [number, number] = [cx + k, cy + s / 2];
  const lb: [number, number] = [cx - k, cy + s / 2];
  const face = (pts: [number, number][], a: string, b: string) => {
    roundedPoly(g, pts, 10);
    const gr = g.createLinearGradient(pts[0]![0], pts[0]![1], pts[2]![0], pts[2]![1]);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.fill();
  };
  face([top, rt, mid, lt], 'rgba(246,252,255,0.62)', 'rgba(214,236,248,0.42)');
  face([lt, mid, bot, lb], 'rgba(206,232,246,0.5)', 'rgba(160,205,232,0.36)');
  face([mid, rt, rb, bot], 'rgba(184,220,242,0.44)', 'rgba(140,190,226,0.3)');
  // The frozen core, cloudy, and a few trapped bubbles.
  roundedPoly(g, [top, rt, rb, bot, lb, lt], 14);
  g.save();
  g.clip();
  const core = g.createRadialGradient(cx - 6, cy - 4, 4, cx, cy, s * 0.9);
  core.addColorStop(0, 'rgba(255,255,255,0.55)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, CELL, CELL);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.4})`;
    circle(g, cx + (rand() - 0.5) * s * 1.1, cy + (rand() - 0.5) * s * 1.1, 0.8 + rand() * 2);
    g.fill();
  }
  // Cracks.
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    let x = cx + (rand() - 0.5) * 40;
    let y = cy + (rand() - 0.5) * 40;
    g.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      x += (rand() - 0.5) * 34;
      y += (rand() - 0.5) * 34;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
  // Edges catch the light: bright on the outline, softer inside.
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 3;
  roundedPoly(g, [top, rt, rb, bot, lb, lt], 14);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(lt[0] + 6, lt[1] + 3);
  g.lineTo(mid[0], mid[1]);
  g.lineTo(rt[0] - 6, rt[1] + 3);
  g.moveTo(mid[0], mid[1]);
  g.lineTo(bot[0], bot[1] - 8);
  g.stroke();
  // A streak of specular light on the top face.
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - k * 0.55, cy - s * 0.52);
  g.lineTo(cx - k * 0.1, cy - s * 0.78);
  g.stroke();
}

function hibiscus(g: CanvasRenderingContext2D, rand: () => number) {
  const petals = 5;
  const turn = rand() * TAU;
  for (let k = 0; k < petals; k++) {
    const a = turn + (k / petals) * TAU;
    g.save();
    g.translate(C, C);
    g.rotate(a);
    // A broad petal with a ruffled rim.
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-46, -18, -66, -70, -40, -100);
    const waves = 7;
    for (let i = 1; i <= waves; i++) {
      const t = i / waves;
      const x = -40 + 80 * t;
      const y = -100 - Math.sin(t * Math.PI) * 10 + (i % 2 ? 5 : -2);
      g.quadraticCurveTo(x - 6, y - 6, x, y);
    }
    g.bezierCurveTo(66, -70, 46, -18, 0, 0);
    const gr = g.createLinearGradient(0, 0, 0, -108);
    gr.addColorStop(0, '#4a0517');
    gr.addColorStop(0.18, '#8c0f33');
    gr.addColorStop(0.65, '#c81e4c');
    gr.addColorStop(1, '#e8557a');
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    // Veins.
    g.strokeStyle = 'rgba(110,8,34,0.35)';
    g.lineWidth = 1;
    for (let v = -4; v <= 4; v++) {
      g.beginPath();
      g.moveTo(0, -8);
      g.quadraticCurveTo(v * 9, -55, v * 13, -104);
      g.stroke();
    }
    // The shadow of the petal before it.
    const sh = g.createLinearGradient(-50, 0, 0, 0);
    sh.addColorStop(0, 'rgba(40,0,10,0.25)');
    sh.addColorStop(1, 'rgba(40,0,10,0)');
    g.fillStyle = sh;
    g.fillRect(-70, -110, 70, 110);
    g.restore();
    g.restore();
  }
  // The dark eye, and the staminal column with its pollen.
  const eye = g.createRadialGradient(C, C, 0, C, C, 30);
  eye.addColorStop(0, '#2a020c');
  eye.addColorStop(1, 'rgba(60,3,18,0)');
  g.fillStyle = eye;
  circle(g, C, C, 30);
  g.fill();
  const a = turn - 0.9;
  const tx = C + Math.cos(a) * 70;
  const ty = C + Math.sin(a) * 70;
  g.strokeStyle = '#f0b9c6';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(C, C);
  g.lineTo(tx, ty);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 3 ? '#f2c94c' : '#e8a93a';
    circle(g, tx + (rand() - 0.5) * 16, ty + (rand() - 0.5) * 16, 1.6 + rand() * 1.6);
    g.fill();
  }
  circle(g, C, C, 104);
  gloss(g, C, C, 104, 0.16);
}

function leafPath(g: CanvasRenderingContext2D, len: number, w: number, teeth: number) {
  // From the stalk at (0, len/2) to the tip at (0, -len/2), serrated on both sides.
  const pts: [number, number][] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = len / 2 - t * len;
    const half = w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.9) * (1 - 0.1 * t);
    const tooth = teeth > 0 && i % 2 ? 2.2 : 0;
    pts.push([half + tooth, y]);
  }
  g.beginPath();
  g.moveTo(0, len / 2);
  for (const [x, y] of pts) g.lineTo(x, y);
  for (let i = pts.length - 1; i >= 0; i--) g.lineTo(-pts[i]![0], pts[i]![1]);
  g.closePath();
}

function tealeaf(g: CanvasRenderingContext2D, rand: () => number) {
  g.save();
  g.translate(C, C);
  g.rotate(0.5 + rand() * 0.3);
  leafPath(g, 200, 44, 1);
  const gr = g.createLinearGradient(-44, 0, 44, 0);
  gr.addColorStop(0, '#2c6420');
  gr.addColorStop(0.48, '#6aa843');
  gr.addColorStop(0.52, '#4f8d33');
  gr.addColorStop(1, '#2f6a22');
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(190,230,140,0.55)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(0, 104);
  g.lineTo(0, -96);
  g.stroke();
  g.strokeStyle = 'rgba(180,220,130,0.3)';
  g.lineWidth = 1.2;
  for (let y = 70; y > -80; y -= 18) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, y);
      g.quadraticCurveTo(s * 18, y - 10, s * 36, y - 26);
      g.stroke();
    }
  }
  const sh = g.createLinearGradient(-44, 0, 10, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0.22)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.fillRect(-50, -110, 60, 220);
  g.restore();
  g.restore();
}

function matcha(g: CanvasRenderingContext2D, rand: () => number) {
  // A puff of powder: many soft grains, densest in the middle, never a hard edge.
  for (let i = 0; i < 220; i++) {
    const a = rand() * TAU;
    const r = Math.pow(rand(), 0.7) * 92;
    const x = C + Math.cos(a) * r;
    const y = C + Math.sin(a) * r * 0.82;
    const size = 6 + rand() * 22 * (1 - r / 120);
    const gr = g.createRadialGradient(x, y, 0, x, y, size);
    const col = rand() < 0.5 ? '138,186,72' : rand() < 0.5 ? '170,206,96' : '112,160,58';
    const alpha = (0.05 + rand() * 0.11) * (1 - r / 110);
    gr.addColorStop(0, `rgba(${col},${alpha})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    circle(g, x, y, size);
    g.fill();
  }
  for (let i = 0; i < 160; i++) {
    const a = rand() * TAU;
    const r = Math.pow(rand(), 0.5) * 104;
    g.fillStyle = `rgba(${rand() < 0.5 ? '150,196,84' : '106,150,52'},${0.25 + rand() * 0.4})`;
    circle(g, C + Math.cos(a) * r, C + Math.sin(a) * r * 0.85, 0.6 + rand() * 1.3);
    g.fill();
  }
}

function yerba(g: CanvasRenderingContext2D, rand: () => number) {
  const cols = ['#6f7d33', '#8f9443', '#a8a560', '#55622a', '#7d6a35'];
  for (let i = 0; i < 18; i++) {
    const a = rand() * TAU;
    const r = Math.pow(rand(), 0.6) * 84;
    const x = C + Math.cos(a) * r;
    const y = C + Math.sin(a) * r;
    const size = 10 + rand() * 16;
    const n = 4 + Math.floor(rand() * 3);
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const b = (k / n) * TAU + rand() * 0.6;
      const d = size * (0.55 + rand() * 0.5);
      if (k === 0) g.moveTo(x + Math.cos(b) * d, y + Math.sin(b) * d);
      else g.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d);
    }
    g.closePath();
    g.fillStyle = cols[Math.floor(rand() * cols.length)]!;
    g.fill();
    g.strokeStyle = 'rgba(220,210,140,0.3)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - size * 0.4, y);
    g.lineTo(x + size * 0.4, y - size * 0.2);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(C + (rand() - 0.5) * 120, C + (rand() - 0.5) * 120);
    g.rotate(rand() * TAU);
    g.fillStyle = '#c9b47c';
    g.fillRect(-12, -1.6, 24, 3.2);
    g.restore();
  }
  circle(g, C, C, 100);
  gloss(g, C, C, 100, 0.12);
}

function rosemary(g: CanvasRenderingContext2D, rand: () => number) {
  const p0: [number, number] = [56, 214];
  const p1: [number, number] = [118, 120];
  const p2: [number, number] = [204, 44];
  const at = (t: number): [number, number] => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
  ];
  g.strokeStyle = '#6b5a35';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(p0[0], p0[1]);
  g.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
  g.stroke();
  for (let i = 1; i < 30; i++) {
    const t = i / 30;
    const [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.01));
    const dir = Math.atan2(y2 - y, x2 - x);
    for (const s of [-1, 1]) {
      const len = (36 + rand() * 10) * (1 - 0.45 * t);
      g.save();
      g.translate(x, y);
      g.rotate(dir + s * (0.85 + rand() * 0.25));
      g.beginPath();
      g.ellipse(len / 2, 0, len / 2, 3.4, 0, 0, TAU);
      g.fillStyle = s > 0 ? '#3f5e34' : '#4d6b3e';
      g.fill();
      g.strokeStyle = 'rgba(160,190,140,0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(2, 0);
      g.lineTo(len - 3, 0);
      g.stroke();
      g.restore();
    }
  }
}

function lavender(g: CanvasRenderingContext2D, rand: () => number) {
  const x0 = 86;
  const y0 = 234;
  const x1 = 174;
  const y1 = 30;
  g.strokeStyle = '#7d8f5a';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  const dir = Math.atan2(y1 - y0, x1 - x0);
  const cols = ['#5e4396', '#7b5fb6', '#9a84cc', '#b6a2e0'];
  for (let t = 0.42; t <= 1; t += 0.045) {
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const n = 6;
    for (let k = 0; k < n; k++) {
      const side = ((k / n) - 0.5) * 2;
      const bx = x + Math.cos(dir + Math.PI / 2) * side * 9 * (1.1 - t * 0.4);
      const by = y + Math.sin(dir + Math.PI / 2) * side * 9 * (1.1 - t * 0.4);
      g.save();
      g.translate(bx, by);
      g.rotate(dir + side * 0.6);
      g.beginPath();
      g.ellipse(0, 0, 6.5, 4, 0, 0, TAU);
      g.fillStyle = cols[Math.floor(rand() * cols.length)]!;
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.ellipse(-1.5, -1.2, 2.4, 1.4, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  }
}

/**
 * A drop of the flavour's liquid: the red channel is the drop's body, the green its highlight. The
 * shader colours the body with the flavour and keeps the highlight white.
 */
function drop(g: CanvasRenderingContext2D) {
  const img = g.createImageData(CELL, CELL);
  const R = 104;
  const L = [-0.45, -0.55, 0.7];
  const ll = Math.hypot(L[0]!, L[1]!, L[2]!);
  const H = [L[0]! / ll, L[1]! / ll, L[2]! / ll + 1];
  const hl = Math.hypot(H[0]!, H[1]!, H[2]!);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const dx = (x + 0.5 - C) / R;
      const dy = (y + 0.5 - C) / R;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const nz = Math.sqrt(1 - d2);
      // Light crosses the drop and gathers at its far rim, as in a lens.
      const body = Math.min(1, 0.5 + 0.55 * Math.pow(1 - nz, 1.4) + 0.25 * Math.max(0, dy) * nz);
      const ndh = (dx * H[0]! + dy * H[1]! + nz * H[2]!) / hl;
      const spec = Math.pow(Math.max(0, ndh), 70) + 0.35 * Math.pow(Math.max(0, ndh), 9) * 0.4;
      const edge = Math.min(1, (1 - Math.sqrt(d2)) * 40);
      const i = (y * CELL + x) * 4;
      img.data[i] = Math.round(body * 255);
      img.data[i + 1] = Math.round(Math.min(1, spec) * 255);
      img.data[i + 2] = 0;
      img.data[i + 3] = Math.round(edge * 255);
    }
  }
  g.putImageData(img, 0, 0);
}

const PAINT: Record<SpriteId, (g: CanvasRenderingContext2D, rand: () => number) => void> = {
  lime: (g, r) =>
    citrus(g, r, { rind: ['#2f5a14', '#5e8f22'], zest: 'rgba(190,220,110,0.5)', pith: '#eef2cf', flesh: ['#a9c63e', '#dcec95'], vesicle: ['#9bbb34', '#eef6b6'] }, 10),
  grapefruit: (g, r) =>
    citrus(g, r, { rind: ['#d4703a', '#f2a862'], zest: 'rgba(255,214,150,0.5)', pith: '#fde7d3', flesh: ['#dc3f3a', '#f7907a'], vesicle: ['#c8302d', '#ffc0ae'] }, 12),
  cucumber,
  ginger,
  ice,
  hibiscus,
  tealeaf,
  matcha,
  yerba,
  rosemary,
  lavender,
  drop: (g) => drop(g),
};

/** Paints every sprite into one canvas. Seeded: every visit draws the same ingredients. */
export function paintAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const g = canvas.getContext('2d')!;
  ORDER.forEach((id, i) => {
    const cell = document.createElement('canvas');
    cell.width = CELL;
    cell.height = CELL;
    const cg = cell.getContext('2d')!;
    PAINT[id](cg, rng(101 + i * 17));
    g.drawImage(cell, (i % COLS) * CELL, Math.floor(i / COLS) * CELL);
  });
  return canvas;
}
