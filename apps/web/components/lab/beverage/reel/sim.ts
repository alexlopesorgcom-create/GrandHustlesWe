import type { IngredientId } from '@/lib/lab/brote-line';

/**
 * What the liquid and the ingredients of La línea Brote do over time, as pure functions: no DOM, no
 * WebGL, unit-tested. Distances are in bottle heights from the centre of the bottle (y down), times
 * in seconds from the burst.
 *
 * A burst throws a crown of liquid behind the bottle: arms that curl as they shoot out, thin into
 * fingers and break into drops; two waves that rise along its sides; loose drops and a fine spray.
 * Then it hangs in the air, breathing, as in a high-speed photograph. When the wheel turns, it falls.
 */

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export interface SplashStyle {
  seed: number;
  /** Arms of the crown. */
  arms: number;
  /** How far the arms curl, in radians over their length, and which way. */
  curl: number;
  /** Share of arms that open into a sheet with two fingers. */
  ribbons: number;
  /** Loose drops of the liquid itself. */
  drops: number;
  /** Fine spray, drawn as drops. */
  spray: number;
}

/** Particles: where each rests, its size, when it leaves and how long it takes to get there. */
export interface Particles {
  n: number;
  x: Float32Array;
  y: Float32Array;
  r: Float32Array;
  delay: Float32Array;
  dur: Float32Array;
  phase: Float32Array;
}

class Builder {
  private a: number[][] = [[], [], [], [], [], []];
  push(x: number, y: number, r: number, delay: number, dur: number, phase: number) {
    const v = [x, y, r, delay, dur, phase];
    for (let i = 0; i < 6; i++) this.a[i]!.push(v[i]!);
  }
  done(): Particles {
    const [x, y, r, delay, dur, phase] = this.a.map((v) => Float32Array.from(v));
    return { n: x!.length, x: x!, y: y!, r: r!, delay: delay!, dur: dur!, phase: phase! };
  }
}

export interface Splash {
  blobs: Particles;
  spray: Particles;
  /** The way the arms curl, so the burst unfurls the same way. */
  turn: number;
}

/** A point along an arm: its angle bends with the curl, and it wavers a little. */
function armPoint(theta: number, len: number, curl: number, ph: number, s: number) {
  const a = theta + curl * Math.pow(Math.max(0, s), 1.4);
  const d = 0.085 + len * s;
  const wob = 0.012 * Math.sin(s * 6 + ph) * s;
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  return { x: Math.cos(a) * d + nx * wob, y: Math.sin(a) * d + ny * wob, nx, ny };
}

export function splashShape(style: SplashStyle): Splash {
  const rand = rng(style.seed);
  const b = new Builder();
  const spray = new Builder();
  const turn = Math.sign(style.curl) || 1;

  // The mass behind the bottle, wider than it, so the liquid shows at both of its sides.
  for (let i = 0; i < 34; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand());
    b.push(Math.cos(a) * d * 0.27, Math.sin(a) * d * 0.24 - 0.03, 0.07 + rand() * 0.06, rand() * 0.03, 0.36, rand() * TAU);
  }

  // Two waves rise along the bottle's sides and curl outwards over its shoulders.
  for (const side of [-1, 1]) {
    const cx = side * (0.3 + rand() * 0.05);
    const cy = 0.1 + rand() * 0.05;
    const rad = 0.24 + rand() * 0.05;
    const a0 = 2.3;
    const a1 = 5.25 + rand() * 0.3;
    const ph = rand() * TAU;
    let s = 0;
    while (s <= 1) {
      const a = lerp(a0, a1, s);
      // Drawn for the right side; mirrored for the left.
      const x = side > 0 ? cx + Math.cos(a) * rad : cx - Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      const r = lerp(0.1, 0.022, Math.pow(s, 0.85)) * (1 + 0.12 * Math.sin(s * 9 + ph));
      b.push(x, y, r, 0.03 + s * 0.08, 0.6, ph + s * 3);
      s += (0.55 * r) / (rad * (a1 - a0));
    }
    for (let j = 0; j < 3; j++) {
      const a = a1 + 0.14 + j * 0.12;
      const rr = rad * (1.06 + j * 0.13);
      const x = side > 0 ? cx + Math.cos(a) * rr : cx - Math.cos(a) * rr;
      b.push(x, cy + Math.sin(a) * rr, 0.02 - j * 0.004, 0.12, 0.7, ph + j);
    }
  }

  // The crown: arms that curl as they shoot out. Some open into a sheet, thick at its rims and
  // thin between them, where the light comes through; it tears near the tip.
  const nUp = Math.round(style.arms * 0.7);
  const angles: number[] = [];
  for (let k = 0; k < style.arms; k++) {
    const up = k < nUp;
    const frac = up ? (k + 0.5) / nUp : (k - nUp + 0.5) / (style.arms - nUp);
    const theta = up ? lerp(-Math.PI + 0.3, -0.3, frac) + (rand() - 0.5) * 0.22 : lerp(0.55, Math.PI - 0.55, frac) + (rand() - 0.5) * 0.24;
    const len = up ? 0.3 + rand() * 0.34 : 0.17 + rand() * 0.16;
    const r0 = (up ? 0.068 : 0.058) + rand() * 0.03;
    const r1 = 0.014 + rand() * 0.008;
    const curl = style.curl * (0.4 + rand() * 0.7);
    const sheet = rand() < style.ribbons;
    const ph = rand() * TAU;
    const delay = 0.015 + rand() * 0.06;
    const dur = 0.5 + rand() * 0.22;
    angles.push(theta + curl * 0.6);
    let s = 0;
    while (s <= 1) {
      const p = armPoint(theta, len, curl, ph, s);
      const q1 = armPoint(theta, len, curl, ph, s + 0.002);
      // How far the arm runs per unit of s here: the curl lengthens it.
      const speed = Math.hypot(q1.x - p.x, q1.y - p.y) / 0.002;
      const r = lerp(r0, r1, Math.pow(s, 0.75)) * (1 + 0.15 * Math.sin(s * 9 + ph));
      const at = delay + s * 0.045;
      if (!sheet || s < 0.14) {
        b.push(p.x, p.y, r, at, dur, ph + s * 2);
        s += (0.5 * r) / speed;
        continue;
      }
      // Particles of a film merge when they are about their own radius apart.
      const open = Math.pow(Math.sin(Math.PI * Math.min(1, (s - 0.14) / 0.86)), 0.85);
      const w = (0.022 + 0.1 * open) * (len / 0.5);
      const rim = r * 0.62;
      const film = Math.max(0.011, rim * 0.72);
      b.push(p.x + p.nx * w, p.y + p.ny * w, rim, at, dur, ph + s * 2);
      b.push(p.x - p.nx * w, p.y - p.ny * w, rim, at, dur, ph + 1 + s * 2);
      const m = Math.max(1, Math.round((2 * w) / (film * 1.02)));
      for (let j = 1; j < m; j++) {
        // Near the tip the film tears.
        if (s > 0.66 && rand() < 0.22) continue;
        const o = -w + (2 * w * j) / m;
        b.push(p.x + p.nx * o, p.y + p.ny * o, film, at, dur, ph + j + s * 2);
      }
      s += (0.95 * film) / (speed * (1 + w * 2.2));
    }
    // The tip breaks into drops, smaller and further apart.
    let d = 0;
    const tips = 2 + Math.floor(rand() * 3);
    for (let j = 0; j < tips; j++) {
      d += 0.04 + rand() * 0.06;
      const p = armPoint(theta, len, curl, ph, 1 + d / len);
      b.push(p.x, p.y, Math.max(0.01, r1 * (1.35 - j * 0.24)), delay + 0.05, dur + 0.08, ph + j);
    }
  }

  // Loose drops of the liquid, thrown along the arms.
  for (let i = 0; i < style.drops; i++) {
    const a = angles[Math.floor(rand() * angles.length)]! + (rand() - 0.5) * 0.5;
    const d = 0.38 + rand() * 0.6;
    const r = 0.012 + Math.pow(rand(), 2) * 0.03;
    b.push(Math.cos(a) * d, Math.sin(a) * d, r, 0.05 + rand() * 0.08, 0.65 + rand() * 0.3, rand() * TAU);
  }

  // The fine spray: too small for the field, drawn as drops.
  for (let i = 0; i < style.spray; i++) {
    const a = rand() < 0.8 ? angles[Math.floor(rand() * angles.length)]! + (rand() - 0.5) * 0.6 : rand() * TAU;
    const d = 0.34 + Math.pow(rand(), 0.8) * 0.8;
    spray.push(Math.cos(a) * d, Math.sin(a) * d, 0.003 + Math.pow(rand(), 2.4) * 0.009, 0.04 + rand() * 0.1, 0.7 + rand() * 0.35, rand() * TAU);
  }

  return { blobs: b.done(), spray: spray.done(), turn };
}

export interface Pt {
  x: number;
  y: number;
  r: number;
}

/**
 * A particle of a splash that has not fallen: on its way out (ease-out, unfurling with the curl),
 * then hanging and breathing. `hover` is 0 under reduced motion: no drift.
 */
export function particleAt(p: Particles, i: number, t: number, turn: number, hover: number, out: Pt): Pt {
  const u = clamp01((t - p.delay[i]!) / p.dur[i]!);
  if (u <= 0) {
    out.x = 0;
    out.y = 0;
    out.r = 0;
    return out;
  }
  const e = 1 - Math.pow(1 - u, 4);
  const sw = (1 - e) * 0.5 * turn;
  const cs = Math.cos(sw);
  const sn = Math.sin(sw);
  const px = p.x[i]!;
  const py = p.y[i]!;
  const k = lerp(0.08, 1, e);
  let x = (px * cs - py * sn) * k;
  let y = (px * sn + py * cs) * k;
  const ph = p.phase[i]!;
  const amp = (0.003 + 0.011 * Math.hypot(px, py)) * hover * e;
  x += Math.sin(t * 0.7 + ph) * amp;
  y += Math.cos(t * 0.53 + ph * 1.3) * amp;
  const breath = 1 + 0.018 * Math.sin(t * 0.42 + ph * 0.15) * hover;
  out.x = x * breath;
  out.y = y * breath;
  out.r = p.r[i]! * (0.3 + 0.7 * Math.min(1, u * 3));
  return out;
}

/** Gravity on a falling splash, in bottle heights a second squared. */
export const SPLASH_G = 2.8;
/** How long a falling splash lasts before it has broken up and gone. */
export const SPLASH_FALL = 1.05;

/** The pull of a falling particle at its start: outwards a little, and a small pop up. */
export function fallVelocity(x: number, y: number, rand: () => number): [number, number] {
  const d = Math.hypot(x, y) || 1;
  const out = 0.22 + rand() * 0.35;
  return [(x / d) * out + (rand() - 0.5) * 0.2, (y / d) * out * 0.6 - 0.18 - rand() * 0.12];
}

/** A falling particle shrinks as it breaks into drops: its radius after `tau` seconds. */
export function fallRadius(r: number, tau: number): number {
  return r * Math.pow(Math.max(0, 1 - tau / SPLASH_FALL), 0.6);
}

/* ------------------------------------------------------------------------------------------------
 * Ingredients
 * --------------------------------------------------------------------------------------------- */

export const FAR = 0;
export const MID = 1;
export const NEAR = 2;

export interface Items {
  n: number;
  kind: IngredientId[];
  layer: Uint8Array;
  x: Float32Array;
  y: Float32Array;
  size: Float32Array;
  rot: Float32Array;
  spin: Float32Array;
  drift: Float32Array;
  /** Tumbling, as a coin does, in radians a second; 0 for what does not show its edge. */
  flip: Float32Array;
  bob: Float32Array;
  bobW: Float32Array;
  phase: Float32Array;
  delay: Float32Array;
  dur: Float32Array;
  /** Speed of a slow, endless fall, in bottle heights a second; 0 for those that hang. */
  fall: Float32Array;
}

const COUNTS: Record<IngredientId, [far: number, mid: number]> = {
  hibiscus: [2, 3],
  lime: [2, 3],
  ginger: [1, 2],
  ice: [1, 2],
  matcha: [2, 2],
  tealeaf: [2, 3],
  yerba: [2, 3],
  grapefruit: [2, 3],
  rosemary: [1, 2],
  lavender: [2, 3],
  cucumber: [2, 3],
};
const SIZE: Partial<Record<IngredientId, number>> = { matcha: 2.4, rosemary: 1.6, lavender: 1.5, ice: 0.95, yerba: 1.1 };
const FLAT: Partial<Record<IngredientId, boolean>> = { lime: true, grapefruit: true, cucumber: true, ginger: true, hibiscus: true, tealeaf: true };

/** The bottle's box, which ingredients behind or beside it keep clear of. */
const CLEAR_X = 0.19;
const CLEAR_Y = 0.5;

export function ingredientLayout(seed: number, ids: IngredientId[]): Items {
  const rand = rng(seed);
  const kind: IngredientId[] = [];
  const cols: number[][] = [[], [], [], [], [], [], [], [], [], [], [], [], [], []];
  const add = (id: IngredientId, layer: number, x: number, y: number, size: number) => {
    const flat = FLAT[id] ? 1 : 0;
    const delay = (layer === NEAR ? 0.08 : layer === FAR ? 0.05 : 0.02) + rand() * 0.1;
    const fall = layer !== NEAR && rand() < 0.38 ? 0.035 + rand() * 0.05 : 0;
    kind.push(id);
    const v = [
      layer,
      x,
      y,
      size,
      rand() * TAU,
      (rand() < 0.5 ? -1 : 1) * (2 + rand() * 3),
      (rand() - 0.5) * 0.5,
      flat * (0.35 + rand() * 0.8) * (rand() < 0.5 ? -1 : 1),
      0.008 + rand() * 0.014,
      0.5 + rand() * 0.5,
      rand() * TAU,
      delay,
      0.8 + rand() * 0.35,
      fall,
    ];
    v.forEach((value, i) => cols[i]!.push(value));
  };
  const clear = (x: number, y: number, size: number): [number, number] => {
    if (Math.abs(x) < CLEAR_X + size / 2 && Math.abs(y) < CLEAR_Y) x = (x < 0 ? -1 : 1) * (CLEAR_X + size / 2 + 0.02);
    return [x, y];
  };

  // Beside the bottle, spread round it.
  const mids: IngredientId[] = [];
  for (const id of ids) for (let k = 0; k < COUNTS[id][1]; k++) mids.push(id);
  const turn = rand() * TAU;
  mids.forEach((id, k) => {
    const a = turn + (k / mids.length) * TAU + (rand() - 0.5) * 0.4;
    const d = 0.36 + rand() * 0.34;
    const size = (0.1 + rand() * 0.06) * (SIZE[id] ?? 1);
    const [x, y] = clear(Math.cos(a) * d * 1.18, Math.sin(a) * d * 0.92, size);
    add(id, MID, x, y, size);
  });
  // Behind, smaller and out of focus.
  for (const id of ids) {
    for (let k = 0; k < COUNTS[id][0]; k++) {
      const a = rand() * TAU;
      const d = 0.3 + rand() * 0.62;
      const size = (0.055 + rand() * 0.035) * (SIZE[id] ?? 1);
      const [x, y] = clear(Math.cos(a) * d * 1.25, Math.sin(a) * d, size);
      add(id, FAR, x, y, size);
    }
  }
  // Before the lens, large and soft, at the edges of the frame.
  const slots: [number, number][] = [
    [-0.6, 0.34],
    [0.62, -0.3],
    [0.52, 0.46],
  ];
  const nears = ids.includes('ice') ? [ids[0]!, 'ice' as IngredientId, ids[1]!] : ids.slice(0, 3);
  nears.forEach((id, k) => {
    const [sx, sy] = slots[k]!;
    add(id, NEAR, sx + (rand() - 0.5) * 0.08, sy + (rand() - 0.5) * 0.08, (0.26 + rand() * 0.1) * Math.min(1.6, SIZE[id] ?? 1));
  });

  const f = cols.map((c) => Float32Array.from(c));
  return {
    n: kind.length,
    kind,
    layer: Uint8Array.from(cols[0]!),
    x: f[1]!,
    y: f[2]!,
    size: f[3]!,
    rot: f[4]!,
    spin: f[5]!,
    drift: f[6]!,
    flip: f[7]!,
    bob: f[8]!,
    bobW: f[9]!,
    phase: f[10]!,
    delay: f[11]!,
    dur: f[12]!,
    fall: f[13]!,
  };
}

export interface ItemPose {
  x: number;
  y: number;
  rot: number;
  /** Width factor while it tumbles: below 0 its back is turned. */
  sx: number;
  /** 0 before it has left the burst. */
  on: number;
}

/**
 * An ingredient that has not fallen away: thrown out of the burst, spinning down, then hanging and
 * bobbing; some drift slowly down and come round again from above (`top` and `span`: where the
 * frame begins and how tall it is, in bottle heights from the anchor).
 */
export function itemAt(it: Items, i: number, t: number, hover: number, top: number, span: number, out: ItemPose): ItemPose {
  const u = clamp01((t - it.delay[i]!) / it.dur[i]!);
  const e = 1 - Math.pow(1 - u, 3);
  const rx = it.x[i]!;
  const ry = it.y[i]!;
  let x = lerp(rx * 0.06, rx, e);
  let y = lerp(ry * 0.06, ry, e);
  const ph = it.phase[i]!;
  const live = Math.max(0, t - it.delay[i]! - it.dur[i]!) * hover;
  x += Math.sin(t * it.bobW[i]! * 0.7 + ph * 2) * it.bob[i]! * 0.6 * hover * e;
  y += Math.sin(t * it.bobW[i]! + ph) * it.bob[i]! * hover * e;
  const fall = it.fall[i]!;
  if (fall > 0 && live > 0 && span > 0) {
    // Fall, and come round from above once out of the frame.
    let yy = y + fall * live - top;
    yy = ((yy % span) + span) % span;
    y = yy + top;
    x += Math.sin(live * 0.6 + ph) * 0.03;
  }
  out.x = x;
  out.y = y;
  out.rot = it.rot[i]! + it.spin[i]! * (e - 1) + it.drift[i]! * t * hover;
  const flip = it.flip[i]!;
  out.sx = flip ? Math.cos(ph + flip * t * hover) : 1;
  out.on = u > 0 ? 1 : 0;
  return out;
}

/** Gravity on ingredients falling away, in bottle heights a second squared. */
export const ITEM_G = 3.2;
export const ITEM_FALL = 1.5;
