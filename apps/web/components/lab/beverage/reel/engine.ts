import type { PerformanceTier } from '@shinovare/motion-engine';
import { arcPlace, settleTarget, wheelOffset, wrapIndex, type LineFlavour } from '@/lib/lab/brote-line';
import { BLOB_FLOATS, SPRITE_FLOATS, createReelGL, type BottleDraw, type ReelGL, type RGB, type SplashChannel, type SpriteRange } from './gl';
import {
  FAR,
  ITEM_FALL,
  ITEM_G,
  MID,
  NEAR,
  SPLASH_FALL,
  SPLASH_G,
  fallRadius,
  fallVelocity,
  ingredientLayout,
  itemAt,
  particleAt,
  rng,
  splashShape,
  type ItemPose,
  type Items,
  type Pt,
  type Splash,
} from './sim';
import { cellOf, paintAtlas, type SpriteId } from './sprites';

/**
 * La línea Brote's turntable: the bottles stand on the rim of a large wheel that the visitor turns
 * with a finger, the arrows or the flavour list. Each time a bottle reaches the light, its liquid
 * bursts behind it and its ingredients fly out, hang and drift down; the liquid of the bottle that
 * leaves falls away. Under reduced motion, on the low tier and with the tab or the stage out of
 * view nothing animates: a change redraws one settled frame. Without WebGL2 the bottles still turn
 * (their images), over the colour of each flavour.
 */
export interface ReelOptions {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  bottles: HTMLImageElement[];
  flavours: LineFlavour[];
  words: string[];
  index: number;
  tier: PerformanceTier;
  reduced: boolean;
  onIndex: (i: number) => void;
}

export interface Reel {
  go(i: number): void;
  step(d: number): void;
  setReduced(r: boolean): void;
  dispose(): void;
}

const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const OBSIDIAN = hex('#060709');
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface Look {
  glow: RGB;
  mid: RGB;
  edge: RGB;
  word: RGB;
  splash: SplashChannel;
  drop: RGB;
}
function lookOf(f: LineFlavour): Look {
  const stage = hex(f.stage);
  const body = hex(f.splash.body);
  const light = hex(f.splash.light);
  return {
    glow: mix(stage, body, 0.6),
    mid: stage,
    edge: mix(stage, OBSIDIAN, 0.74),
    word: mix(stage, light, 0.36),
    splash: { body, light, deep: hex(f.splash.deep), alpha: 1 },
    drop: mix(body, light, 0.3),
  };
}

/** Each flavour's crown, its own: the number of arms, which way they curl. */
const STYLES = [
  { arms: 12, curl: 0.75, ribbons: 0.45 },
  { arms: 11, curl: -0.6, ribbons: 0.5 },
  { arms: 12, curl: 0.5, ribbons: 0.55 },
  { arms: 13, curl: -0.42, ribbons: 0.35 },
  { arms: 11, curl: 0.8, ribbons: 0.5 },
];

interface Layout {
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** The bottle's height at the centre of the wheel. */
  b: number;
  radius: number;
  step: number;
  /** Distance between neighbouring bottles, for a drag that follows the finger. */
  gap: number;
  /** The splash and the ingredients are spread to fit the frame: narrow on a phone, wide on a desk. */
  kx: number;
  ky: number;
  wordH: number;
}

function layout(w: number, h: number): Layout {
  const phone = w < 700;
  const b = Math.min(h * (phone ? 0.56 : 0.62), w * 1.2);
  const cy = h * (phone ? 0.45 : 0.5);
  const radius = 2.1 * b;
  const gap = Math.min(0.95 * b, 0.42 * w);
  return {
    w,
    h,
    cx: w / 2,
    cy,
    b,
    radius,
    step: Math.asin(Math.min(0.95, gap / radius)),
    gap,
    kx: clamp(w / 2 / (0.82 * b), 0.55, 1.2),
    ky: clamp(h / 2 / (0.72 * b), 0.92, 1.3),
    wordH: Math.min(h * 0.52, 440),
  };
}

interface Snapshot {
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  r: Float32Array;
}

interface Burst {
  f: number;
  ch: number;
  t0: number;
  out: number | null;
  anchor: { x: number; y: number; s: number };
  blobLast: Float32Array;
  sprayLast: Float32Array;
  blobs?: Snapshot;
  spray?: Snapshot;
  items?: Snapshot & { rot: Float32Array; spin: Float32Array; sx: Float32Array };
}

const MAX_BURSTS = 4;
const WORD_ROW = 320;
const WORD_TEX_W = 2048;

export function createReel(o: ReelOptions): Reel {
  const { stage, canvas, bottles, flavours } = o;
  const n = flavours.length;
  const looks = flavours.map(lookOf);
  const splashes: Splash[] = flavours.map((_, i) => splashShape({ seed: 71 + i * 37, drops: 28, spray: 56, ...STYLES[i % STYLES.length]! }));
  const items: Items[] = flavours.map((f, i) => ingredientLayout(301 + i * 53, f.ingredients));
  const cells = new Map<SpriteId, [number, number, number, number]>();
  const cell = (id: SpriteId) => cells.get(id) ?? (cells.set(id, cellOf(id)), cells.get(id)!);

  let reduced = o.reduced;
  const lowTier = o.tier === 'low';
  const still = () => reduced || lowTier;
  let L = layout(stage.clientWidth || 1, stage.clientHeight || 1);
  const dprCap = o.tier === 'high' ? 2 : o.tier === 'medium' ? 1.5 : 1.25;
  let dpr = Math.min(window.devicePixelRatio || 1, dprCap);

  // The wheel: a critically damped spring towards a whole number of flavours (unbounded: 7 is the third of five).
  const wheel = { pos: o.index, vel: 0, target: o.index };
  let shown = wrapIndex(o.index, n);
  let pending: number | null = null;
  const bursts: Burst[] = [];
  let current: Burst | null = null;
  let sweep = { f: -1, t0: -10 };
  let time = 0;
  let introDone = false;

  let gl: ReelGL | null = null;
  let glReady = false;
  const words: { aspect: number }[] = flavours.map(() => ({ aspect: 4 }));
  const randFall = rng(9);

  /* Drawing buffers, reused every frame. */
  const maxBlobs = splashes.reduce((m, s) => Math.max(m, s.blobs.n), 0) * MAX_BURSTS;
  const maxSprites = 8 + (splashes.reduce((m, s) => Math.max(m, s.spray.n), 0) + items.reduce((m, it) => Math.max(m, it.n), 0)) * MAX_BURSTS;
  const blobBuf = new Float32Array(maxBlobs * BLOB_FLOATS);
  const spriteBuf = new Float32Array(maxSprites * SPRITE_FLOATS);
  let sc = 0;
  const pushSprite = (x: number, y: number, w: number, h: number, rot: number, c: readonly number[], r: number, g: number, b: number, a: number, bias: number) => {
    if (sc >= maxSprites) return;
    const k = sc++ * SPRITE_FLOATS;
    spriteBuf[k] = x;
    spriteBuf[k + 1] = y;
    spriteBuf[k + 2] = w;
    spriteBuf[k + 3] = h;
    spriteBuf[k + 4] = c[0]!;
    spriteBuf[k + 5] = c[1]!;
    spriteBuf[k + 6] = c[2]!;
    spriteBuf[k + 7] = c[3]!;
    spriteBuf[k + 8] = r * a;
    spriteBuf[k + 9] = g * a;
    spriteBuf[k + 10] = b * a;
    spriteBuf[k + 11] = a;
    spriteBuf[k + 12] = rot;
    spriteBuf[k + 13] = bias;
  };
  const range = (start: number): SpriteRange => ({ start, count: sc - start });

  /* Where each bottle stands on the wheel. */
  const place = (i: number, pos: number) => {
    const off = wheelOffset(i, pos, n);
    const p = arcPlace(off, L.step, L.radius);
    return { off, x: L.cx + p.x, y: L.cy + p.y, rot: p.rot, s: p.scale, alpha: p.opacity };
  };

  const pt: Pt = { x: 0, y: 0, r: 0 };
  const pose: ItemPose = { x: 0, y: 0, rot: 0, sx: 1, on: 0 };
  const localTime = (bu: Burst) => (still() ? 60 : time - bu.t0);
  const hover = () => (still() ? 0 : 1);

  /** Freezes a splash where it is and gives each piece its fall. */
  const snapshot = (bu: Burst) => {
    const sp = splashes[bu.f]!;
    const it = items[bu.f]!;
    const t = localTime(bu);
    const { x: ax, y: ay, s } = bu.anchor;
    const unit = L.b * s;
    const take = (p: typeof sp.blobs): Snapshot => {
      const snap: Snapshot = { x: new Float32Array(p.n), y: new Float32Array(p.n), vx: new Float32Array(p.n), vy: new Float32Array(p.n), r: new Float32Array(p.n) };
      for (let i = 0; i < p.n; i++) {
        particleAt(p, i, t, sp.turn, hover(), pt);
        snap.x[i] = ax + pt.x * unit * L.kx;
        snap.y[i] = ay + pt.y * unit * L.ky;
        snap.r[i] = pt.r * unit;
        const [vx, vy] = fallVelocity(pt.x, pt.y, randFall);
        snap.vx[i] = vx * L.b;
        snap.vy[i] = vy * L.b;
      }
      return snap;
    };
    bu.blobs = take(sp.blobs);
    bu.spray = take(sp.spray);
    const m = it.n;
    const snap = { x: new Float32Array(m), y: new Float32Array(m), vx: new Float32Array(m), vy: new Float32Array(m), r: new Float32Array(m), rot: new Float32Array(m), spin: new Float32Array(m), sx: new Float32Array(m) };
    for (let i = 0; i < m; i++) {
      const [px, py, size] = itemPx(bu, it, i, t);
      snap.x[i] = px;
      snap.y[i] = py;
      snap.r[i] = size * (pose.on ? 1 : 0);
      snap.rot[i] = pose.rot;
      snap.sx[i] = pose.sx;
      snap.vx[i] = ((randFall() - 0.5) * 0.6 + ((px - L.cx) / L.w) * 0.5) * L.b;
      snap.vy[i] = (-0.35 - randFall() * 0.25) * L.b;
      snap.spin[i] = (randFall() < 0.5 ? -1 : 1) * (1.5 + randFall() * 3);
    }
    bu.items = snap;
  };

  const PARALLAX = [0.72, 1, 1.32];
  /** An ingredient's place and size on the stage, in CSS pixels. Leaves its pose in `pose`. */
  const itemPx = (bu: Burst, it: Items, i: number, t: number): [number, number, number] => {
    const layer = it.layer[i]!;
    const k = PARALLAX[layer]!;
    const ax = L.cx + (bu.anchor.x - L.cx) * k;
    const ay = L.cy + (bu.anchor.y - L.cy) * k;
    const unit = L.b * bu.anchor.s;
    const top = (0 - ay) / (L.b * L.ky) - 0.3;
    const span = L.h / (L.b * L.ky) + 0.6;
    itemAt(it, i, t, hover(), top, span, pose);
    return [ax + pose.x * unit * L.kx, ay + pose.y * unit * L.ky, it.size[i]! * unit * (layer === NEAR ? 1 : L.kx * 0.35 + 0.65)];
  };

  /* Liquid channels: one per splash on screen. */
  const freeChannel = () => {
    const used = new Set(bursts.map((b) => b.ch));
    for (let c = 0; c < MAX_BURSTS; c++) if (!used.has(c)) return c;
    const oldest = bursts.findIndex((b) => b.out !== null);
    const ch = bursts[oldest >= 0 ? oldest : 0]!.ch;
    bursts.splice(oldest >= 0 ? oldest : 0, 1);
    return ch;
  };

  const burst = (f: number) => {
    const p = place(f, wheel.pos);
    const bu: Burst = {
      f,
      ch: freeChannel(),
      t0: time,
      out: null,
      anchor: { x: p.x, y: p.y, s: p.s },
      blobLast: new Float32Array(splashes[f]!.blobs.n * 2),
      sprayLast: new Float32Array(splashes[f]!.spray.n * 2),
    };
    bursts.push(bu);
    current = bu;
    sweep = { f, t0: time };
  };

  const exitCurrent = () => {
    if (!current) return;
    const bu = current;
    current = null;
    if (still()) {
      bursts.splice(bursts.indexOf(bu), 1);
      return;
    }
    snapshot(bu);
    bu.out = time;
  };

  /** A new resting place for the wheel. */
  const commit = (target: number) => {
    wheel.target = target;
    const idx = wrapIndex(target, n);
    if (idx !== shown) {
      shown = idx;
      exitCurrent();
      pending = target;
      o.onIndex(idx);
    } else if (!current) {
      pending = target;
    }
    if (still()) {
      wheel.pos = target;
      wheel.vel = 0;
      if (pending !== null && glReady) {
        pending = null;
        burst(idx);
      }
      render();
    } else wake();
  };

  /* The frame */

  const assemble = (): void => {
    if (!gl) return;
    sc = 0;
    let bc = 0;
    const pos = wheel.pos;
    // The light of the stage and the word follow the wheel between two flavours.
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    const a = looks[wrapIndex(i0, n)]!;
    const b = looks[wrapIndex(i0 + 1, n)]!;
    const spot: [number, number] = [L.cx, L.cy - 0.04 * L.b];

    const wordsStart = sc;
    for (let i = 0; i < n; i++) {
      const off = wheelOffset(i, pos, n);
      const alpha = clamp(1 - Math.abs(off) * 1.3, 0, 1);
      if (alpha <= 0) continue;
      const aspect = words[i]!.aspect;
      const wh = Math.min(L.wordH, (L.w * 0.92) / aspect);
      const lk = looks[i]!;
      const rowV = [0, i * WORD_ROW, 1, (i + 1) * WORD_ROW];
      const total = WORD_ROW * n;
      pushSprite(L.cx + off * L.w * 0.42, L.cy - 0.08 * L.b, wh * (WORD_TEX_W / WORD_ROW), wh, 0, [rowV[0]!, rowV[1]! / total, rowV[2]!, rowV[3]! / total], lk.word[0], lk.word[1], lk.word[2], alpha * 0.92, 0);
    }
    const wordRange = range(wordsStart);

    // Bottles: those further round the wheel go behind the liquid.
    const back: BottleDraw[] = [];
    const front: BottleDraw[] = [];
    for (let i = 0; i < n; i++) {
      const p = place(i, pos);
      if (Math.abs(p.off) > 1.9 || p.alpha <= 0) continue;
      const img = bottles[i]!;
      const h = L.b * p.s;
      const sw = sweep.f === i ? (time - sweep.t0) / 0.85 : -1;
      const d: BottleDraw = {
        tex: i,
        x: p.x,
        y: p.y,
        w: h * (img.naturalWidth / (img.naturalHeight || 1)),
        h,
        rot: p.rot,
        // Solid glass, darker away from the light: a see-through bottle would look like a ghost.
        alpha: clamp((1.8 - Math.abs(p.off)) / 0.6, 0, 1),
        dim: 1 - 0.5 * Math.min(1, Math.abs(p.off)),
        sweep: sw >= 0 && sw <= 1 && !still() ? -0.3 + sw * 1.6 : -5,
      };
      (Math.abs(p.off) < 0.5 ? front : back).push(d);
    }
    back.sort((p, q) => Math.abs(q.x - L.cx) - Math.abs(p.x - L.cx));

    // Live splashes follow their bottle.
    for (const bu of bursts) {
      if (bu.out !== null) continue;
      const p = place(bu.f, pos);
      bu.anchor.x = p.x;
      bu.anchor.y = p.y;
      bu.anchor.s = p.s;
    }

    const farStart = sc;
    const drawItems = (layer: number) => {
      for (const bu of bursts) {
        const it = items[bu.f]!;
        const t = localTime(bu);
        const tau = bu.out !== null ? time - bu.out : 0;
        for (let i = 0; i < it.n; i++) {
          if (it.layer[i] !== layer) continue;
          let x: number;
          let y: number;
          let size: number;
          let rot: number;
          let sx: number;
          let alpha = 1;
          if (bu.items && bu.out !== null) {
            const s = bu.items;
            if (!s.r[i]) continue;
            x = s.x[i]! + s.vx[i]! * tau;
            y = s.y[i]! + s.vy[i]! * tau + 0.5 * ITEM_G * L.b * tau * tau;
            size = s.r[i]!;
            rot = s.rot[i]! + s.spin[i]! * tau;
            sx = s.sx[i]!;
            alpha = clamp((ITEM_FALL - tau) / 0.35, 0, 1);
            if (y - size > L.h) continue;
          } else {
            [x, y, size] = itemPx(bu, it, i, t);
            if (!pose.on) continue;
            rot = pose.rot;
            sx = pose.sx;
          }
          const kind = it.kind[i]!;
          const back = sx < 0 ? 0.76 : 1;
          const w = size * (Math.abs(sx) * 0.86 + 0.14) * Math.sign(sx || 1);
          const bright = (layer === FAR ? 0.7 : layer === NEAR ? 0.9 : 1) * back;
          const al = alpha * (layer === FAR ? 0.85 : layer === NEAR ? 0.95 : 1) * (kind === 'matcha' ? 0.8 : 1);
          const bias = layer === FAR ? 1.6 : layer === NEAR ? 2.1 : 0;
          pushSprite(x, y, w, size, rot, cell(kind), bright, bright, bright, al, bias);
        }
      }
    };
    drawItems(FAR);
    const farRange = range(farStart);

    // The liquid.
    const order: number[] = [];
    const channels: SplashChannel[] = [0, 1, 2, 3].map(() => looks[0]!.splash);
    const sprayStart = sc;
    for (const bu of bursts) {
      const sp = splashes[bu.f]!;
      const lk = looks[bu.f]!;
      channels[bu.ch] = lk.splash;
      order.push(bu.ch);
      const t = localTime(bu);
      const { x: ax, y: ay, s } = bu.anchor;
      const unit = L.b * s;
      const tau = bu.out !== null ? time - bu.out : 0;
      const g = SPLASH_G * L.b;
      const emit = (p: typeof sp.blobs, snap: Snapshot | undefined, last: Float32Array, isBlob: boolean) => {
        for (let i = 0; i < p.n; i++) {
          let x: number;
          let y: number;
          let r: number;
          let vx: number;
          let vy: number;
          if (snap && bu.out !== null) {
            x = snap.x[i]! + snap.vx[i]! * tau;
            y = snap.y[i]! + snap.vy[i]! * tau + 0.5 * g * tau * tau;
            r = fallRadius(snap.r[i]!, tau);
            vx = snap.vx[i]!;
            vy = snap.vy[i]! + g * tau;
          } else {
            particleAt(p, i, t, sp.turn, hover(), pt);
            x = ax + pt.x * unit * L.kx;
            y = ay + pt.y * unit * L.ky;
            r = pt.r * unit;
            const dt = Math.max(1 / 240, lastDt);
            vx = still() || !last[i * 2] ? 0 : (x - last[i * 2]!) / dt;
            vy = still() || !last[i * 2] ? 0 : (y - last[i * 2 + 1]!) / dt;
            last[i * 2] = x;
            last[i * 2 + 1] = y;
          }
          if (r < 0.4 || y - r > L.h + 40) continue;
          if (isBlob) {
            if (bc >= maxBlobs) continue;
            const k = bc++ * BLOB_FLOATS;
            blobBuf[k] = x;
            blobBuf[k + 1] = y;
            blobBuf[k + 2] = vx;
            blobBuf[k + 3] = vy;
            blobBuf[k + 4] = r;
            blobBuf[k + 5] = bu.ch;
          } else {
            const sp2 = Math.hypot(vx, vy);
            const st = 1 + Math.min(2.4, (sp2 / 60) / Math.max(1, 2 * r));
            pushSprite(x, y, r * 2 * st, (r * 2) / Math.sqrt(st), Math.atan2(vy, vx), cell('drop'), lk.drop[0], lk.drop[1], lk.drop[2], 0.95, 0);
          }
        }
      };
      emit(sp.blobs, bu.blobs, bu.blobLast, true);
      emit(sp.spray, bu.spray, bu.sprayLast, false);
    }
    const sprayRange = range(sprayStart);
    const midStart = sc;
    drawItems(MID);
    const midRange = range(midStart);
    const nearStart = sc;
    drawItems(NEAR);
    const nearRange = range(nearStart);

    gl.draw({
      bg: { glow: mix(a.glow, b.glow, frac), mid: mix(a.mid, b.mid, frac), edge: mix(a.edge, b.edge, frac), spot, size: L.b },
      sprites: spriteBuf.subarray(0, sc * SPRITE_FLOATS),
      words: wordRange,
      far: farRange,
      spray: sprayRange,
      mid: midRange,
      near: nearRange,
      blobs: blobBuf,
      blobCount: bc,
      order,
      channels,
      back,
      front,
      wet: 1,
    });
  };

  /* Without WebGL2: the bottle images turn on the wheel. */
  const placeDom = () => {
    for (let i = 0; i < n; i++) {
      const p = place(i, wheel.pos);
      const el = bottles[i]!;
      const visible = Math.abs(p.off) <= 1.9 && p.alpha > 0;
      el.style.transform = visible ? `translate(-50%, -50%) translate(${p.x - L.cx}px, ${p.y - L.cy}px) rotate(${p.rot}rad) scale(${p.s})` : '';
      el.style.opacity = visible ? String(p.alpha) : '0';
    }
  };

  const render = () => {
    if (gl && glReady) assemble();
    else placeDom();
  };

  /* The loop: only while there is something to move and the stage can be seen. */
  let raf = 0;
  let last = 0;
  let lastDt = 1 / 60;
  let onScreen = false;
  let frames = 0;
  let slow = 0;
  const tick = (now: number) => {
    raf = 0;
    const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    lastDt = dt;
    time += dt;
    if (!dragging) {
      const k = 30;
      const c = 2 * Math.sqrt(k);
      const acc = -k * (wheel.pos - wheel.target) - c * wheel.vel;
      wheel.vel += acc * dt;
      wheel.pos += wheel.vel * dt;
      if (Math.abs(wheel.pos - wheel.target) < 5e-4 && Math.abs(wheel.vel) < 5e-3) {
        wheel.pos = wheel.target;
        wheel.vel = 0;
      }
    }
    if (pending !== null && glReady && Math.abs(wheel.pos - pending) < 0.42) {
      burst(wrapIndex(pending, n));
      pending = null;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const bu = bursts[i]!;
      if (bu.out !== null && time - bu.out > Math.max(SPLASH_FALL, ITEM_FALL)) bursts.splice(i, 1);
    }
    render();
    // Phones that cannot keep up draw fewer pixels.
    frames++;
    if (dt > 0.024) slow++;
    if (frames >= 90) {
      if (slow > 45 && dpr > 1 && gl) {
        dpr = Math.max(1, dpr - 0.25);
        gl.resize(L.w, L.h, dpr);
      }
      frames = 0;
      slow = 0;
    }
    if (shouldRun()) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const shouldRun = () => onScreen && !document.hidden && !still() && (glReady || dragging || Math.abs(wheel.pos - wheel.target) > 1e-4 || wheel.vel !== 0);
  const wake = () => {
    if (!raf && shouldRun()) raf = requestAnimationFrame(tick);
    else if (!shouldRun()) render();
  };

  /* Gestures: the wheel follows the finger, flicks carry it on. */
  let dragging = false;
  let drag: { id: number; x0: number; y0: number; p0: number; active: boolean; samples: [number, number][] } | null = null;
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    if ((e.target as Element).closest('button, a, [data-reel-ui]')) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: wheel.pos, active: false, samples: [[e.timeStamp, e.clientX]] };
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        return;
      }
      if (Math.abs(dx) < 8) return;
      drag.active = true;
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      stage.dataset.dragging = '';
    }
    drag.samples.push([e.timeStamp, e.clientX]);
    if (drag.samples.length > 8) drag.samples.shift();
    wheel.pos = drag.p0 - dx / L.gap;
    wheel.vel = 0;
    if (still()) render();
    else wake();
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.active) {
      // A tap on a bottle at the side brings it round.
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (Math.abs(y - L.cy) < L.b * 0.4 && e.type === 'pointerup') {
        if (x > L.cx + L.gap * 0.55) step(1);
        else if (x < L.cx - L.gap * 0.55) step(-1);
      }
      return;
    }
    dragging = false;
    delete stage.dataset.dragging;
    const s = d.samples;
    const first = s[0]!;
    const lastS = s[s.length - 1]!;
    const span = Math.max(16, lastS[0] - first[0]);
    const v = e.type === 'pointercancel' ? 0 : -((lastS[1] - first[1]) / span) * 1000 / L.gap;
    wheel.vel = still() ? 0 : v;
    commit(settleTarget(wheel.pos, v, Math.round(d.p0)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== stage) return;
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else return;
    e.preventDefault();
  };
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  stage.addEventListener('keydown', onKey);

  const step = (d: number) => {
    if (dragging) return;
    commit(wheel.target + d);
  };

  /* Size, visibility, the tab */
  const resize = () => {
    L = layout(stage.clientWidth || 1, stage.clientHeight || 1);
    gl?.resize(L.w, L.h, dpr);
    render();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const io = new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting;
    if (onScreen && glReady && !introDone) intro();
    wake();
  });
  io.observe(stage);
  const onVisibility = () => wake();
  document.addEventListener('visibilitychange', onVisibility);

  /** The first time the stage is seen, the bottle in the light bursts. */
  const intro = () => {
    introDone = true;
    if (!current) {
      if (still()) burst(shown);
      else pending = wheel.target;
    }
    wake();
  };

  /* WebGL: the atlas, the words, the bottles; then the canvas shows. */
  let disposed = false;
  const fonts = () => {
    const s = getComputedStyle(stage);
    return s.getPropertyValue('--shv-font-display').trim() || 'system-ui, sans-serif';
  };
  const paintWords = async () => {
    const family = fonts();
    try {
      await document.fonts.load(`800 120px ${family}`);
    } catch {
      /* the fallback face will do */
    }
    const c = document.createElement('canvas');
    c.width = WORD_TEX_W;
    c.height = WORD_ROW * n;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    o.words.forEach((word, i) => {
      let size = 250;
      g.font = `800 ${size}px ${family}`;
      const text = word.toUpperCase();
      let m = g.measureText(text).width;
      if (m > WORD_TEX_W - 40) {
        size *= (WORD_TEX_W - 40) / m;
        g.font = `800 ${size}px ${family}`;
        m = g.measureText(text).width;
      }
      g.fillText(text, WORD_TEX_W / 2, i * WORD_ROW + WORD_ROW / 2 + size * 0.04);
      // Text width over row height: how wide the word is drawn for a given height of its row.
      words[i]!.aspect = m / WORD_ROW;
    });
    return c;
  };
  const start = async () => {
    const r = createReelGL(canvas);
    if (!r) {
      stage.dataset.reel = 'dom';
      render();
      return;
    }
    gl = r;
    gl.resize(L.w, L.h, dpr);
    gl.setAtlas(paintAtlas());
    gl.setWords(await paintWords());
    await Promise.all(bottles.map((img) => (img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => undefined))));
    if (disposed || !gl) return;
    bottles.forEach((img, i) => {
      if (img.naturalWidth) gl!.setBottle(i, img);
      // The canvas draws them now; the images stay for screen readers and as the fallback.
      img.style.transform = '';
      img.style.opacity = '';
    });
    glReady = true;
    stage.dataset.reel = 'gl';
    if (onScreen && !introDone) intro();
    render();
    wake();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    glReady = false;
    gl = null;
    stage.dataset.reel = 'dom';
    render();
  };
  const onRestored = () => {
    bursts.length = 0;
    current = null;
    introDone = false;
    void start();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  void start().catch(() => {
    gl = null;
    glReady = false;
    stage.dataset.reel = 'dom';
    render();
  });

  return {
    go(i) {
      if (dragging) return;
      let d = (((i - wrapIndex(wheel.target, n)) % n) + n) % n;
      if (d > n / 2) d -= n;
      if (d) commit(wheel.target + d);
    },
    step,
    setReduced(r) {
      if (r === reduced) return;
      reduced = r;
      if (still()) {
        // Settle at once: no falling liquid, the wheel at rest, one frame.
        for (let i = bursts.length - 1; i >= 0; i--) if (bursts[i]!.out !== null) bursts.splice(i, 1);
        wheel.pos = wheel.target;
        wheel.vel = 0;
        if (pending !== null && glReady) {
          pending = null;
          burst(shown);
        }
        render();
      } else wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.removeEventListener('keydown', onKey);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      gl?.dispose();
      gl = null;
    },
  };
}
