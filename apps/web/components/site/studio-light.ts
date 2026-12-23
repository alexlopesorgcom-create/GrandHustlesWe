/**
 * The studio light around the mark (the hero, and the evolution scene). Two lamps above the mark throw their beams down across it and dust drifts
 * through the light: the beams are a still layer behind the mark, drawn again only when the page
 * changes size; the dust is a small Canvas 2D particle field in front of it, visible only where the
 * light falls. The field stops off screen and in hidden tabs; with reduced motion the dust is one
 * still frame. A pointer that sweeps through the light stirs the dust.
 */

export type Rect = { x: number; y: number; w: number; h: number };
/** A beam from its lamp (ax, ay; half-width aw) to the floor (bx, by; half-width bw), with by > ay. */
export type Beam = { ax: number; ay: number; bx: number; by: number; aw: number; bw: number };

/** In the hero the mark's foot is on the horizon at 93 % of its slot's height. */
const HERO_FOOT = 0.93;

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

/** A beam seen from its lamp: the direction of its axis, its half-angle and its length. */
function aim(b: Beam): { angle: number; half: number; len: number } {
  const len = Math.hypot(b.bx - b.ax, b.by - b.ay);
  return { angle: Math.atan2(b.by - b.ay, b.bx - b.ax), half: Math.atan2(b.bw, len), len };
}

/** How much beam light falls on a point: 0 outside the beams and under the floor line, up to 1 on an
 *  axis near its lamp. The same profile as the drawn beams: soft across, dimmer far from the lamp. */
export function lightAt(beams: readonly Beam[], x: number, y: number): number {
  let best = 0;
  for (const b of beams) {
    if (y < b.ay || y > b.by) continue;
    const { angle, half, len } = aim(b);
    let d = Math.atan2(y - b.ay, x - b.ax) - angle;
    if (d > Math.PI) d -= 2 * Math.PI;
    else if (d < -Math.PI) d += 2 * Math.PI;
    const u = Math.abs(d) / half;
    if (u >= 1) continue;
    const across = (1 - u * u) ** 2;
    const along = 1 - 0.55 * Math.min(Math.hypot(x - b.ax, y - b.ay) / len, 1);
    best = Math.max(best, across * along);
  }
  return best;
}

/** The box that holds every beam, clipped to the hero. */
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

function rgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1]!, 16) : 0xeef0f2;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function drawBeams(ctx: CanvasRenderingContext2D, beams: readonly Beam[], mark: Rect, [r, g, b]: [number, number, number], w: number, h: number, floor: boolean, gain: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const c = (a: number) => `rgba(${r},${g},${b},${a})`;
  // Each beam is painted on a scratch canvas: a conic gradient around its lamp gives the soft profile
  // across it, a radial mask the falloff along it; then it is added to the light.
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const s = scratch.getContext('2d');
  for (const beam of beams) {
    if (!s || typeof s.createConicGradient !== 'function') break;
    const { angle, half, len } = aim(beam);
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, w, h);
    const across = s.createConicGradient(angle - Math.PI, beam.ax, beam.ay);
    const span = half / (2 * Math.PI);
    across.addColorStop(0, c(0));
    for (let k = -10; k <= 10; k++) {
      const u = k / 10;
      across.addColorStop(0.5 + u * span, c(Math.min(1, 0.3 * gain) * (1 - u * u) ** 2));
    }
    across.addColorStop(1, c(0));
    s.fillStyle = across;
    s.fillRect(0, 0, w, Math.min(h, beam.by));
    s.globalCompositeOperation = 'destination-in';
    const along = s.createRadialGradient(beam.ax, beam.ay, 0, beam.ax, beam.ay, len * 1.04);
    along.addColorStop(0, 'rgba(0,0,0,1)');
    along.addColorStop(0.5, 'rgba(0,0,0,0.72)');
    along.addColorStop(0.9, 'rgba(0,0,0,0.46)');
    along.addColorStop(1, 'rgba(0,0,0,0)');
    s.fillStyle = along;
    s.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(scratch, 0, 0);
    // The lamp: a hot lens and the glow around it.
    const glow = ctx.createRadialGradient(beam.ax, beam.ay, 0, beam.ax, beam.ay, mark.w * 0.22);
    glow.addColorStop(0, c(0.5));
    glow.addColorStop(0.08, c(0.18));
    glow.addColorStop(1, c(0));
    ctx.fillStyle = glow;
    ctx.fillRect(beam.ax - mark.w * 0.22, beam.ay - mark.w * 0.22, mark.w * 0.44, mark.w * 0.44);
  }
  ctx.globalCompositeOperation = 'lighter';
  // Where the beams land on a floor: a pool of light around the mark's foot.
  const cx = mark.x + mark.w / 2;
  const foot = beams[0]?.by ?? mark.y + mark.h;
  if (!floor) {
    ctx.globalCompositeOperation = 'source-over';
    return;
  }
  ctx.save();
  ctx.translate(cx, foot);
  ctx.scale(1, 0.16);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, mark.w * 0.95);
  pool.addColorStop(0, c(0.16));
  pool.addColorStop(0.5, c(0.05));
  pool.addColorStop(1, c(0));
  ctx.fillStyle = pool;
  ctx.fillRect(-mark.w, -mark.w, mark.w * 2, mark.w * 2);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
}

/** A soft round sprite for one mote: drawn once, then stamped for every particle. */
function moteSprite([r, g, b]: [number, number, number]): HTMLCanvasElement {
  const s = document.createElement('canvas');
  s.width = s.height = 32;
  const x = s.getContext('2d');
  if (x) {
    const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(0.3, `rgba(${r},${g},${b},0.55)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = grad;
    x.fillRect(0, 0, 32, 32);
  }
  return s;
}

export type StudioLightOptions = {
  /** The element the canvases fill (the hero, or the evolution scene's sticky frame). */
  hero: HTMLElement;
  mark: HTMLElement;
  /** Where the mark's foot is and how high the lamps hang, as shares of its slot's height; whether
   *  it stands on a floor; how bright the beams are (1 by default). */
  foot?: number;
  lift?: number;
  floor?: boolean;
  gain?: number;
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

  const color = rgb(getComputedStyle(document.documentElement).getPropertyValue('--shv-platinum-50') || '#eef0f2');
  const sprite = moteSprite(color);
  const CAP = 300;
  // Structure of arrays: position, depth, the phases of its drift and twinkle, and the stir it got.
  const px = new Float32Array(CAP);
  const py = new Float32Array(CAP);
  const pz = new Float32Array(CAP);
  const ph = new Float32Array(CAP);
  const tw = new Float32Array(CAP);
  const kx = new Float32Array(CAP);
  const ky = new Float32Array(CAP);
  let n = 0;
  let beams: Beam[] = [];
  let box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let w = 0;
  let h = 0;
  let dpr = 1;
  let reduced = o.isReduced();
  let inView = false;
  let raf = 0;
  let last = 0;
  let t = 0;
  // The pointer, in hero coordinates, and how fast it moves (px/s).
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
    beams = beamsFor(mark, o.foot, o.lift);
    box = beamBounds(beams, w, h);
    // The beams are soft: one pixel per CSS pixel is enough. The dust needs a sharper canvas.
    o.beamsCanvas.width = Math.round(w);
    o.beamsCanvas.height = Math.round(h);
    drawBeams(bctx!, beams, mark, color, w, h, o.floor ?? true, o.gain ?? 1);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    o.dustCanvas.width = Math.round(w * dpr);
    o.dustCanvas.height = Math.round(h * dpr);
    // Fewer motes on small screens; all of them start inside the light's box.
    n = Math.min(CAP, w < 700 ? 150 : 280);
    const rand = random(7);
    for (let i = 0; i < n; i++) {
      px[i] = box.x0 + rand() * (box.x1 - box.x0);
      py[i] = box.y0 + rand() * (box.y1 - box.y0);
      pz[i] = 0.25 + rand() * 0.75;
      ph[i] = rand() * Math.PI * 2;
      tw[i] = 0.5 + rand() * 1.1;
      kx[i] = ky[i] = 0;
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
  }

  function draw() {
    ctx!.setTransform(1, 0, 0, 1, 0, 0);
    ctx!.clearRect(0, 0, o.dustCanvas.width, o.dustCanvas.height);
    ctx!.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const x = px[i]!;
      const y = py[i]!;
      const light = lightAt(beams, x, y);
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

  let pending = 0;
  const ro = new ResizeObserver(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      layout();
    });
  });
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

  layout();

  return () => {
    if (raf) cancelAnimationFrame(raf);
    if (pending) cancelAnimationFrame(pending);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    offReduced();
    o.hero.removeEventListener('pointermove', onPointer);
  };
}
