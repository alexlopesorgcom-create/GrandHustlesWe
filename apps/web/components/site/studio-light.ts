/**
 * The light of the page's night scenes. In the hero a lamp post stands beside the mark on a wet
 * street: its two heads throw their light down across the mark, rain falls through it and a few
 * motes of dust float in it, and a smaller post stands farther down the street. In the evolution
 * scene two lamps hang above the mark. The beams and the posts are a still layer behind the mark,
 * drawn again only when the page changes size; the rain and the dust are a Canvas 2D particle field
 * in front of it, bright where the light falls and faint elsewhere. The field stops off screen, in
 * hidden tabs and while the intro plays; with reduced motion it is one still frame. A pointer that
 * sweeps through the light stirs the dust.
 */

export type Rect = { x: number; y: number; w: number; h: number };
/** A beam from its lamp (ax, ay; half-width aw) to the floor (bx, by; half-width bw), with by > ay,
 *  and its strength k (1 when left out). */
export type Beam = { ax: number; ay: number; bx: number; by: number; aw: number; bw: number; k?: number };
/** A lamp post: a pole from its arm down to the floor, a head of half-width `head` at each end of
 *  the arm (`arm` from the pole), the lenses at `top`, and how bright its lamps are (k). */
export type Post = { x: number; top: number; floor: number; arm: number; head: number; k: number };
export type Scene = { beams: Beam[]; posts: Post[] };

/** In the hero the mark's foot is on the horizon at 93 % of its slot's height. */
const HERO_FOOT = 0.93;
/** Rain falls a little to the left: horizontal speed as a share of its fall. */
const WIND = -0.28;

/**
 * Two lamps above the mark; their beams cross on it and land at its foot. `footShare` is where the
 * foot is and `lift` how high the lamps hang above the slot, both as shares of the slot's height.
 */
export function beamsFor(mark: Rect, footShare = HERO_FOOT, lift = 0.62): Beam[] {
  const cx = mark.x + mark.w / 2;
  const foot = mark.y + mark.h * footShare;
  const ay = mark.y - mark.h * lift;
  return [-1, 1].map((side) => ({
    ax: cx + side * mark.w * 0.44,
    ay,
    bx: cx - side * mark.w * 0.1,
    by: foot,
    aw: mark.w * 0.03,
    bw: mark.w * 0.58,
  }));
}

/**
 * The hero's street. A lamp post stands right of the mark with its heads above the mark's top: the
 * near head lights the mark, the far one the street beside it. On a narrow frame the post moves in
 * so its near head stays inside. A smaller, dimmer post stands farther down the street on the other
 * side, its foot a little higher (farther away), when there is room for it.
 */
export function streetFor(mark: Rect, frameW: number, footShare = HERO_FOOT, lift = 0.22): Scene {
  const W = mark.w;
  const cx = mark.x + W / 2;
  const foot = mark.y + mark.h * footShare;
  const top = mark.y - mark.h * lift;
  const x = Math.min(cx + 0.95 * W, frameW - 0.1 * W);
  const arm = 0.3 * W;
  const posts: Post[] = [{ x, top, floor: foot, arm, head: 0.075 * W, k: 1 }];
  const beams: Beam[] = [
    { ax: x - arm, ay: top, bx: cx - 0.05 * W, by: foot, aw: 0.06 * W, bw: 0.85 * W, k: 1 },
    { ax: x + arm, ay: top, bx: x + arm + 0.2 * W, by: foot, aw: 0.06 * W, bw: 0.7 * W, k: 0.85 },
  ];
  const fx = cx - 1.5 * W;
  if (fx > 0.15 * W) {
    const floor = foot - 0.05 * mark.h;
    const ftop = floor - 0.62 * mark.h;
    const farm = 0.13 * W;
    posts.push({ x: fx, top: ftop, floor, arm: farm, head: 0.035 * W, k: 0.4 });
    beams.push(
      { ax: fx - farm, ay: ftop, bx: fx - farm * 0.6, by: floor, aw: 0.03 * W, bw: 0.36 * W, k: 0.4 },
      { ax: fx + farm, ay: ftop, bx: fx + farm * 1.4, by: floor, aw: 0.03 * W, bw: 0.32 * W, k: 0.35 },
    );
  }
  return { beams, posts };
}

/** A beam seen from its lamp: the direction of its axis, its half-angle, its length and how far its
 *  light reaches (the radius past which it is dark). */
type Aim = { angle: number; half: number; reach: number };

function aim(b: Beam): Aim {
  const len = Math.hypot(b.bx - b.ax, b.by - b.ay);
  return { angle: Math.atan2(b.by - b.ay, b.bx - b.ax), half: Math.atan2(b.bw, len), reach: len * 1.04 };
}

/** The falloff along a beam, by distance from its lamp as a share of its reach: the stops of the
 *  radial mask that draws it, so the particles are lit exactly where the beam is seen. */
const ALONG: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [0.5, 0.72],
  [0.9, 0.46],
  [1, 0],
];

function along(q: number): number {
  for (let i = 1; i < ALONG.length; i++) {
    const [q1, v1] = ALONG[i]!;
    if (q <= q1) {
      const [q0, v0] = ALONG[i - 1]!;
      return v0 + ((v1 - v0) * (q - q0)) / (q1 - q0);
    }
  }
  return 0;
}

function lightWith(beams: readonly Beam[], aims: readonly Aim[], x: number, y: number): number {
  let best = 0;
  for (let i = 0; i < beams.length; i++) {
    const b = beams[i]!;
    const a = aims[i]!;
    // Cheap rejections first: above the lamp, under the floor, or out of the beam's reach.
    if (y < b.ay || y > b.by || x < b.ax - a.reach || x > b.ax + a.reach) continue;
    const r = Math.hypot(x - b.ax, y - b.ay);
    if (r >= a.reach) continue;
    let d = Math.atan2(y - b.ay, x - b.ax) - a.angle;
    if (d > Math.PI) d -= 2 * Math.PI;
    else if (d < -Math.PI) d += 2 * Math.PI;
    const u = Math.abs(d) / a.half;
    if (u >= 1) continue;
    best = Math.max(best, (1 - u * u) ** 2 * along(r / a.reach) * (b.k ?? 1));
  }
  return best;
}

/** How much beam light falls on a point: 0 outside the beams, past their reach and under the floor
 *  line, up to 1 on an axis near its lamp. The same profile as the drawn beams: soft across, dimmer
 *  far from the lamp. */
export function lightAt(beams: readonly Beam[], x: number, y: number): number {
  return lightWith(beams, beams.map(aim), x, y);
}

/** The box that holds every beam, clipped to the frame. */
export function beamBounds(beams: readonly Beam[], w: number, h: number): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const b of beams) {
    x0 = Math.min(x0, b.ax - b.aw, b.bx - b.bw);
    x1 = Math.max(x1, b.ax + b.aw, b.bx + b.bw);
    y0 = Math.min(y0, b.ay);
    y1 = Math.max(y1, b.by);
  }
  return { x0: Math.max(0, x0), x1: Math.min(w, x1), y0: Math.max(0, y0), y1: Math.min(h, y1) };
}

/** Seeded generator (mulberry32), so the still frame is the same on every visit. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGB = [number, number, number];

function rgb(hex: string, fallback: number): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1]!, 16) : fallback;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The colours of the scene, from the design tokens: the light, and the metal of the posts. */
type Palette = { light: RGB; metal: RGB; edge: RGB; shade: RGB };

function palette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: number) => rgb(css.getPropertyValue(name) || '', fallback);
  return {
    light: v('--shv-platinum-50', 0xeef0f2),
    metal: v('--shv-graphite-600', 0x252a33),
    edge: v('--shv-graphite-300', 0x6c7482),
    shade: v('--shv-obsidian-950', 0x060709),
  };
}

const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r},${g},${b},${a})`;

function drawBeams(ctx: CanvasRenderingContext2D, beams: readonly Beam[], light: RGB, w: number, h: number, gain: number) {
  // Each beam is painted on a scratch canvas: a conic gradient around its lamp gives the soft profile
  // across it, a radial mask the falloff along it; then it is added to the light. Only the beam's
  // own box is painted, so a small far beam costs little.
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const s = scratch.getContext('2d');
  for (const beam of beams) {
    if (!s || typeof s.createConicGradient !== 'function') break;
    const k = beam.k ?? 1;
    const { angle, half, reach } = aim(beam);
    const x0 = Math.max(0, Math.floor(beam.ax - reach));
    const x1 = Math.min(w, Math.ceil(beam.ax + reach));
    const y0 = Math.max(0, Math.floor(beam.ay - beam.aw));
    const y1 = Math.min(h, Math.ceil(beam.by));
    if (x1 <= x0 || y1 <= y0) continue;
    s.globalCompositeOperation = 'source-over';
    s.clearRect(x0, y0, x1 - x0, y1 - y0);
    const across = s.createConicGradient(angle - Math.PI, beam.ax, beam.ay);
    const span = half / (2 * Math.PI);
    across.addColorStop(0, rgba(light, 0));
    for (let i = -10; i <= 10; i++) {
      const u = i / 10;
      across.addColorStop(0.5 + u * span, rgba(light, Math.min(1, 0.3 * gain * k) * (1 - u * u) ** 2));
    }
    across.addColorStop(1, rgba(light, 0));
    s.fillStyle = across;
    s.fillRect(x0, y0, x1 - x0, y1 - y0);
    s.globalCompositeOperation = 'destination-in';
    const mask = s.createRadialGradient(beam.ax, beam.ay, 0, beam.ax, beam.ay, reach);
    for (const [q, v] of ALONG) mask.addColorStop(q, `rgba(0,0,0,${v})`);
    s.fillStyle = mask;
    s.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(scratch, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  }
}

/** The glow around a lamp: a hot centre and a soft halo. */
function drawGlow(ctx: CanvasRenderingContext2D, light: RGB, x: number, y: number, r: number, k: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, rgba(light, 0.5 * k));
  glow.addColorStop(0.08, rgba(light, 0.18 * k));
  glow.addColorStop(1, rgba(light, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** The posts: a dark metal pole and arm, a chamfered housing for each head and its lens. */
function drawPosts(ctx: CanvasRenderingContext2D, posts: readonly Post[], p: Palette) {
  for (const post of posts) {
    const pw = Math.max(1.5, post.head * 0.26);
    const slab = Math.max(2, post.head * 0.34);
    const armY = post.top - slab - pw * 0.5;
    ctx.globalCompositeOperation = 'source-over';
    // The pole: one edge catches the light of the street, the other stays in shadow.
    const pole = ctx.createLinearGradient(post.x - pw / 2, 0, post.x + pw / 2, 0);
    pole.addColorStop(0, rgba(p.edge, 0.9));
    pole.addColorStop(0.35, rgba(p.metal, 1));
    pole.addColorStop(1, rgba(p.shade, 1));
    ctx.fillStyle = pole;
    ctx.fillRect(post.x - pw / 2, armY, pw, post.floor - armY);
    // The arm across the top, and a short cap above the pole.
    ctx.fillStyle = rgba(p.metal, 1);
    ctx.fillRect(post.x - post.arm - post.head * 0.3, armY - pw * 0.4, 2 * (post.arm + post.head * 0.3), pw * 0.8);
    ctx.fillRect(post.x - pw * 0.8, armY - pw * 1.4, pw * 1.6, pw);
    // The heads: thin slabs with the brand's chamfered corners, lit along their top edge.
    for (const side of [-1, 1]) {
      const hx = post.x + side * post.arm;
      const y0 = post.top - slab;
      const c = slab * 0.55;
      ctx.beginPath();
      ctx.moveTo(hx - post.head + c, y0);
      ctx.lineTo(hx + post.head - c, y0);
      ctx.lineTo(hx + post.head, y0 + c);
      ctx.lineTo(hx + post.head, post.top);
      ctx.lineTo(hx - post.head, post.top);
      ctx.lineTo(hx - post.head, y0 + c);
      ctx.closePath();
      ctx.fillStyle = rgba(p.metal, 1);
      ctx.fill();
      ctx.fillStyle = rgba(p.edge, 0.7);
      ctx.fillRect(hx - post.head + c, y0, 2 * (post.head - c), 1);
    }
  }
  // The lenses and their glow, added on top.
  ctx.globalCompositeOperation = 'lighter';
  for (const post of posts) {
    for (const side of [-1, 1]) {
      const hx = post.x + side * post.arm;
      const lens = Math.max(1, post.head * 0.14);
      ctx.fillStyle = rgba(p.light, 0.95 * post.k);
      ctx.fillRect(hx - post.head * 0.84, post.top - lens, post.head * 1.68, lens);
      drawGlow(ctx, p.light, hx, post.top, post.head * 4.2, post.k);
      // The wet air around the lamp holds its light: a wide, faint haze.
      const r = post.head * 11;
      const haze = ctx.createRadialGradient(hx, post.top, 0, hx, post.top, r);
      haze.addColorStop(0, rgba(p.light, 0.075 * post.k));
      haze.addColorStop(0.4, rgba(p.light, 0.028 * post.k));
      haze.addColorStop(1, rgba(p.light, 0));
      ctx.fillStyle = haze;
      ctx.fillRect(hx - r, post.top - r, 2 * r, 2 * r);
    }
  }
}

/** The wet street under the posts: each lens drawn again as a long streak below the horizon. */
function drawReflections(ctx: CanvasRenderingContext2D, posts: readonly Post[], light: RGB, h: number) {
  ctx.globalCompositeOperation = 'lighter';
  for (const post of posts) {
    const len = Math.min((post.floor - post.top) * 0.9, h - post.floor);
    if (len <= 0) continue;
    for (const side of [-1, 1]) {
      const hx = post.x + side * post.arm;
      const r = post.head * 0.9;
      ctx.save();
      ctx.translate(hx, post.floor);
      ctx.scale(1, len / r);
      const streak = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      streak.addColorStop(0, rgba(light, 0.24 * post.k));
      streak.addColorStop(0.35, rgba(light, 0.09 * post.k));
      streak.addColorStop(1, rgba(light, 0));
      ctx.fillStyle = streak;
      ctx.fillRect(-r, 0, 2 * r, r);
      ctx.restore();
    }
  }
}

/** Where the beams reach the floor: a pool of light around the mark's foot. */
function drawPool(ctx: CanvasRenderingContext2D, beams: readonly Beam[], mark: Rect, light: RGB) {
  const main = beams.filter((b) => (b.k ?? 1) >= 0.8);
  if (!main.length) return;
  const x0 = Math.min(...main.map((b) => b.bx));
  const x1 = Math.max(...main.map((b) => b.bx));
  const foot = main[0]!.by;
  const r = (x1 - x0) / 2 + mark.w * 0.95;
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate((x0 + x1) / 2, foot);
  ctx.scale(1, 0.16);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  pool.addColorStop(0, rgba(light, 0.16));
  pool.addColorStop(0.5, rgba(light, 0.05));
  pool.addColorStop(1, rgba(light, 0));
  ctx.fillStyle = pool;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
}

/** A soft round sprite for one mote: drawn once, then stamped for every particle. */
function moteSprite(light: RGB): HTMLCanvasElement {
  const s = document.createElement('canvas');
  s.width = s.height = 32;
  const x = s.getContext('2d');
  if (x) {
    const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, rgba(light, 1));
    grad.addColorStop(0.3, rgba(light, 0.55));
    grad.addColorStop(1, rgba(light, 0));
    x.fillStyle = grad;
    x.fillRect(0, 0, 32, 32);
  }
  return s;
}

export type StudioLightOptions = {
  /** The element the canvases fill (the hero, or the evolution scene's sticky frame). */
  hero: HTMLElement;
  mark: HTMLElement;
  /** 'street': a lamp post beside the mark on a wet street (the hero); 'spots': two lamps above it. */
  variant?: 'street' | 'spots';
  /** Where the mark's foot is and how high the lamps hang, as shares of its slot's height; whether
   *  it stands on a floor; how bright the beams are (1 by default); how much rain falls (1 by
   *  default, 0 for none). */
  foot?: number;
  lift?: number;
  floor?: boolean;
  gain?: number;
  rain?: number;
  beamsCanvas: HTMLCanvasElement;
  dustCanvas: HTMLCanvasElement;
  isReduced: () => boolean;
  onReducedChange: (cb: (reduced: boolean) => void) => () => void;
};

/** Starts the light and returns the function that stops it and removes every listener. */
export function startStudioLight(o: StudioLightOptions): () => void {
  const bctx = o.beamsCanvas.getContext('2d');
  const ctx = o.dustCanvas.getContext('2d');
  if (!bctx || !ctx) return () => undefined;

  const pal = palette();
  const sprite = moteSprite(pal.light);
  const floor = o.floor ?? true;
  const MOTES = 140;
  const DROPS = 800;
  // Structure of arrays. Motes: position, depth, the phases of their drift and twinkle, and the stir
  // they got. Drops: position, depth, speed and the line where each one lands.
  const px = new Float32Array(MOTES);
  const py = new Float32Array(MOTES);
  const pz = new Float32Array(MOTES);
  const ph = new Float32Array(MOTES);
  const tw = new Float32Array(MOTES);
  const kx = new Float32Array(MOTES);
  const ky = new Float32Array(MOTES);
  const rx = new Float32Array(DROPS);
  const ry = new Float32Array(DROPS);
  const rz = new Float32Array(DROPS);
  const rv = new Float32Array(DROPS);
  const rf = new Float32Array(DROPS);
  const ra = new Float32Array(DROPS);
  let n = 0;
  let nd = 0;
  let beams: Beam[] = [];
  let aims: Aim[] = [];
  let box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let w = 0;
  let h = 0;
  let dpr = 1;
  let rand = random(7);
  let reduced = o.isReduced();
  let inView = false;
  let raf = 0;
  let last = 0;
  let t = 0;
  // The pointer, in frame coordinates, and how fast it moves (px/s).
  let pointerX = -1e4;
  let pointerY = -1e4;
  let pointerSpeed = 0;
  let pointerAt = 0;

  function layout() {
    const hr = o.hero.getBoundingClientRect();
    const mr = o.mark.getBoundingClientRect();
    w = hr.width;
    h = hr.height;
    if (!w || !h || !mr.width) return;
    const mark = { x: mr.left - hr.left, y: mr.top - hr.top, w: mr.width, h: mr.height };
    const scene: Scene = o.variant === 'street' ? streetFor(mark, w, o.foot, o.lift) : { beams: beamsFor(mark, o.foot, o.lift), posts: [] };
    beams = scene.beams;
    aims = beams.map(aim);
    box = beamBounds(beams, w, h);
    // The light is soft: one pixel per CSS pixel is enough. The rain and dust need a sharper canvas
    // on a wide screen; on a phone the streaks are soft anyway, and the canvas is sent to the screen
    // every frame, so it keeps one pixel per CSS pixel there too.
    const small = w < 700;
    o.beamsCanvas.width = Math.round(w);
    o.beamsCanvas.height = Math.round(h);
    bctx!.setTransform(1, 0, 0, 1, 0, 0);
    bctx!.clearRect(0, 0, w, h);
    drawBeams(bctx!, beams, pal.light, w, h, o.gain ?? 1);
    if (floor) {
      drawReflections(bctx!, scene.posts, pal.light, h);
      drawPool(bctx!, beams, mark, pal.light);
    }
    if (scene.posts.length) drawPosts(bctx!, scene.posts, pal);
    else for (const b of beams) drawGlow(bctx!, pal.light, b.ax, b.ay, mark.w * 0.22, b.k ?? 1);
    bctx!.globalCompositeOperation = 'source-over';
    dpr = small ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    o.dustCanvas.width = Math.round(w * dpr);
    o.dustCanvas.height = Math.round(h * dpr);
    // Fewer particles on small screens. Motes start in the light's box, drops anywhere above the
    // line where they land: the far ones on the horizon, the near ones lower, in front of it.
    rand = random(7);
    n = Math.min(MOTES, small ? 60 : 120);
    for (let i = 0; i < n; i++) {
      px[i] = box.x0 + rand() * (box.x1 - box.x0);
      py[i] = box.y0 + rand() * (box.y1 - box.y0);
      pz[i] = 0.25 + rand() * 0.75;
      ph[i] = rand() * Math.PI * 2;
      tw[i] = 0.5 + rand() * 1.1;
      kx[i] = ky[i] = 0;
    }
    const horizon = floor ? (beams[0]?.by ?? h) : h;
    nd = Math.min(DROPS, Math.round((small ? 220 : 680) * (o.rain ?? 1)));
    for (let i = 0; i < nd; i++) {
      rz[i] = rand();
      rv[i] = 0.8 + rand() * 0.4;
      rf[i] = Math.min(h, horizon + (h - horizon) * rz[i]! * rz[i]!);
      ry[i] = rand() * rf[i]!;
      rx[i] = rand() * (w - WIND * h);
    }
    draw();
    o.beamsCanvas.dataset.on = '';
    o.dustCanvas.dataset.on = '';
  }

  function step(dt: number) {
    const stir = pointerSpeed > 40 && performance.now() - pointerAt < 120;
    const R = 120;
    const damp = Math.exp(-2.4 * dt);
    for (let i = 0; i < n; i++) {
      const z = pz[i]!;
      // Dust sinks slowly and sways; nearer motes move faster (depth by speed).
      const vx = Math.sin(t * 0.21 + ph[i]!) * 5 * z + Math.sin(t * 0.07 + ph[i]! * 1.7) * 3;
      const vy = 5 + z * 16;
      if (stir) {
        const dx = px[i]! - pointerX;
        const dy = py[i]! - pointerY;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) + 1;
          const f = (1 - d / R) * Math.min(pointerSpeed, 1400) * 0.05 * z;
          kx[i] = kx[i]! + (dx / d) * f;
          ky[i] = ky[i]! + (dy / d) * f;
        }
      }
      kx[i] = kx[i]! * damp;
      ky[i] = ky[i]! * damp;
      px[i] = px[i]! + (vx + kx[i]!) * dt;
      py[i] = py[i]! + (vy + ky[i]!) * dt;
      // Out of the light's box: back in at the top, or across the other side.
      if (py[i]! > box.y1 + 6) {
        py[i] = box.y0 - 4;
        px[i] = box.x0 + ((ph[i]! * 9301 + t * 49297) % 1) * (box.x1 - box.x0);
      } else if (py[i]! < box.y0 - 40) py[i] = box.y1;
      if (px[i]! < box.x0 - 10) px[i] = box.x1 + 6;
      else if (px[i]! > box.x1 + 10) px[i] = box.x0 - 6;
    }
    // Rain: nearer drops fall faster; a drop that lands starts again above the frame.
    for (let i = 0; i < nd; i++) {
      const v = (360 + 320 * rz[i]!) * rv[i]!;
      ry[i] = ry[i]! + v * dt;
      rx[i] = rx[i]! + WIND * v * dt;
      if (ry[i]! > rf[i]!) {
        ry[i] = -rand() * 60;
        rx[i] = rand() * (w - WIND * h);
      }
    }
  }

  /** Steps of brightness, finer at the faint end: drops are drawn in one path per step and per
   *  thickness, each at the step nearest its own brightness. */
  const LEVEL = [0.05, 0.12, 0.24, 0.4, 0.6, 0.85];
  const levelOf = (a: number) => {
    let lv = 0;
    while (lv < LEVEL.length - 1 && a > (LEVEL[lv]! + LEVEL[lv + 1]!) / 2) lv++;
    return lv;
  };

  function draw() {
    ctx!.setTransform(1, 0, 0, 1, 0, 0);
    ctx!.clearRect(0, 0, o.dustCanvas.width, o.dustCanvas.height);
    ctx!.globalCompositeOperation = 'lighter';
    // Rain: a short streak per drop, as long as its fall in a fiftieth of a second. Faint in the
    // dark, bright where it crosses the light.
    for (let i = 0; i < nd; i++) {
      const light = Math.min(1, 1.5 * lightWith(beams, aims, rx[i]!, ry[i]!));
      ra[i] = (0.04 + 0.92 * light) * (0.3 + 0.7 * rz[i]!);
    }
    ctx!.strokeStyle = rgba(pal.light, 1);
    ctx!.lineCap = 'round';
    for (let thick = 0; thick < 2; thick++) {
      ctx!.lineWidth = (thick ? 1.6 : 1) * dpr;
      for (let lv = 0; lv < LEVEL.length; lv++) {
        ctx!.beginPath();
        let any = false;
        for (let i = 0; i < nd; i++) {
          if ((rz[i]! > 0.82 ? 1 : 0) !== thick) continue;
          const a = ra[i]!;
          if (a < 0.025 || levelOf(a) !== lv) continue;
          const v = (360 + 320 * rz[i]!) * rv[i]! * 0.02;
          const x = rx[i]!;
          const y = ry[i]!;
          ctx!.moveTo(x * dpr, y * dpr);
          ctx!.lineTo((x - WIND * v) * dpr, (y - v) * dpr);
          any = true;
        }
        if (!any) continue;
        ctx!.globalAlpha = LEVEL[lv]!;
        ctx!.stroke();
      }
    }
    // Dust: only where the light falls.
    for (let i = 0; i < n; i++) {
      const x = px[i]!;
      const y = py[i]!;
      const light = lightWith(beams, aims, x, y);
      if (light <= 0) continue;
      const z = pz[i]!;
      // Slow twinkle (well under one cycle a second): motes turn in the light.
      const glint = reduced ? 1 : 0.72 + 0.28 * Math.sin(t * tw[i]! + ph[i]!);
      const a = light * glint * (0.35 + 0.65 * z);
      if (a < 0.02) continue;
      // The nearest motes are out of focus: bigger and fainter.
      const near = z > 0.9;
      const s = (0.9 + z * 1.6) * (near ? 2.6 : 1);
      ctx!.globalAlpha = Math.min(1, near ? a * 0.45 : a);
      ctx!.drawImage(sprite, (x - s) * dpr, (y - s) * dpr, 2 * s * dpr, 2 * s * dpr);
    }
    ctx!.globalAlpha = 1;
    ctx!.globalCompositeOperation = 'source-over';
  }

  function frame(now: number) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    // While the intro plays the page is covered: keep the time, skip the work.
    if (document.documentElement.dataset.intro !== 'play') {
      t += dt;
      step(dt);
      draw();
    }
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    const run = inView && !document.hidden && !reduced;
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  // The first drawing waits for an idle moment, so it never competes with the page's first paint
  // and hydration; later ones follow resizes within a frame.
  let laidOut = false;
  let pending = 0;
  let idle = 0;
  const schedule = () => {
    if (pending || idle) return;
    if (!laidOut && typeof requestIdleCallback === 'function') {
      idle = requestIdleCallback(
        () => {
          idle = 0;
          laidOut = true;
          layout();
        },
        { timeout: 1200 },
      );
      return;
    }
    pending = requestAnimationFrame(() => {
      pending = 0;
      laidOut = true;
      layout();
    });
  };
  const ro = new ResizeObserver(schedule);
  ro.observe(o.hero);
  ro.observe(o.mark);
  const io = new IntersectionObserver(([e]) => {
    inView = !!e?.isIntersecting;
    sync();
  });
  io.observe(o.hero);
  const onVisibility = () => sync();
  document.addEventListener('visibilitychange', onVisibility);
  const offReduced = o.onReducedChange((r) => {
    reduced = r;
    sync();
    if (r) draw();
  });
  const onPointer = (e: PointerEvent) => {
    const hr = o.hero.getBoundingClientRect();
    const x = e.clientX - hr.left;
    const y = e.clientY - hr.top;
    const now = performance.now();
    const dtp = Math.max(now - pointerAt, 8) / 1000;
    pointerSpeed = pointerAt ? Math.hypot(x - pointerX, y - pointerY) / dtp : 0;
    pointerX = x;
    pointerY = y;
    pointerAt = now;
  };
  o.hero.addEventListener('pointermove', onPointer, { passive: true });

  return () => {
    if (raf) cancelAnimationFrame(raf);
    if (pending) cancelAnimationFrame(pending);
    if (idle) cancelIdleCallback(idle);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    offReduced();
    o.hero.removeEventListener('pointermove', onPointer);
  };
}
