/**
 * Bubbles in the glass, Canvas 2D. Structure-of-arrays pool, no allocation per frame, one path for
 * every outline and one for every highlight. Bubbles start at nucleation points on the bottom and
 * on the walls, speed up as they rise (they grow and lose drag) and pop at the surface, which tilts
 * with the slosh. The loop runs only while the glass is on screen and there is something to move;
 * with reduced motion it draws one still frame.
 */
import { FRAME, GLASS, glassInnerHalfWidth } from './geometry';

const CAP = 280;
const RATE = [0, 16, 46];
const WALL = [0, 14, 30];
const STREAMS = [-64, -22, 26, 68];

export interface BubbleField {
  setFizz(level: number): void;
  /** Centre height of the surface and its slope (dy/dx) in view units. */
  setSurface(y: number, slope: number): void;
  /** A handful of bubbles from a point: a pour, a botanical landing. */
  burst(x: number, y: number, n: number): void;
  setReduced(reduced: boolean): void;
  /** On screen and in a visible tab. */
  setActive(active: boolean): void;
  dispose(): void;
}

/** Deterministic pseudo-random numbers, so still frames and tests repeat. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBubbles(canvas: HTMLCanvasElement, init: { fizz: number; surface: number; reduced: boolean }): BubbleField {
  const ctx = canvas.getContext('2d');
  const x = new Float32Array(CAP);
  const y = new Float32Array(CAP);
  const r = new Float32Array(CAP);
  const vy = new Float32Array(CAP);
  const ph = new Float32Array(CAP);
  let count = 0;
  let fizz = init.fizz;
  let surfaceY = init.surface;
  let slope = 0;
  let reduced = init.reduced;
  let active = false;
  let raf = 0;
  let last = 0;
  let toEmit = 0;
  let time = 0;
  let scale = 1;
  let ox = 0;
  let oy = 0;
  let dpr = 1;
  const random = rng(7);

  // Bubbles clinging to the glass: fixed for each fizz level.
  const wall = WALL.map((n, level) => {
    const rand = rng(31 + level);
    const out: Array<[number, number, number]> = [];
    for (let i = 0; i < n; i++) {
      const yy = GLASS.innerBottom - 8 - rand() * (GLASS.innerBottom - GLASS.surface - 30);
      const hw = glassInnerHalfWidth(yy) - 3;
      const side = rand() < 0.5 ? -1 : 1;
      const xx = GLASS.cx + side * hw * (0.82 + rand() * 0.18);
      out.push([xx, yy, 1.1 + rand() * 1.6]);
    }
    // Along the bottom edge too.
    for (let i = 0; i < n / 2; i++) out.push([GLASS.cx + (rand() * 2 - 1) * (glassInnerHalfWidth(GLASS.innerBottom) - 6), GLASS.innerBottom - 3 - rand() * 4, 1 + rand() * 1.2]);
    return out;
  });

  const surfaceAt = (px: number) => surfaceY + (px - GLASS.cx) * slope;

  const spawn = (px: number, py: number, speed: number) => {
    if (count >= CAP) return;
    const i = count++;
    x[i] = px;
    y[i] = py;
    r[i] = 0.9 + random() * 1.6;
    vy[i] = -speed;
    ph[i] = random() * Math.PI * 2;
  };

  const emit = () => {
    const s = STREAMS[Math.floor(random() * STREAMS.length)]!;
    // Most bubbles come from a few points on the bottom, in chains; the rest from anywhere.
    const px = random() < 0.7 ? GLASS.cx + s + (random() - 0.5) * 3 : GLASS.cx + (random() * 2 - 1) * (glassInnerHalfWidth(GLASS.innerBottom) - 10);
    spawn(px, GLASS.innerBottom - 4, 10 + random() * 12);
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    // Same fit as the SVG's viewBox with preserveAspectRatio="xMidYMid meet".
    scale = Math.min(w / FRAME.w, h / FRAME.h);
    ox = (w - FRAME.w * scale) / 2 - FRAME.x * scale;
    oy = (h - FRAME.h * scale) / 2 - FRAME.y * scale;
    draw();
  };

  function liquidClip(c: CanvasRenderingContext2D) {
    const top = GLASS.innerBottom;
    const left = GLASS.cx - glassInnerHalfWidth(surfaceY);
    const right = GLASS.cx + glassInnerHalfWidth(surfaceY);
    c.beginPath();
    c.moveTo(left, surfaceAt(left));
    c.lineTo(right, surfaceAt(right));
    c.lineTo(GLASS.cx + glassInnerHalfWidth(top), top);
    c.lineTo(GLASS.cx - glassInnerHalfWidth(top), top);
    c.closePath();
    c.clip();
  }

  function bubblePath(c: CanvasRenderingContext2D, shine: boolean) {
    c.beginPath();
    const list = wall[fizz]!;
    const n = list.length;
    for (let k = 0; k < n + count; k++) {
      let bx: number, by: number, br: number;
      if (k < n) {
        const w = list[k]!;
        bx = w[0];
        by = w[1];
        br = w[2];
        if (by <= surfaceAt(bx) + br) continue;
      } else {
        const i = k - n;
        bx = x[i]!;
        by = y[i]!;
        br = r[i]!;
      }
      if (shine) {
        const hr = Math.max(0.35, br * 0.32);
        const hx = bx - br * 0.35;
        const hy = by - br * 0.38;
        c.moveTo(hx + hr, hy);
        c.arc(hx, hy, hr, 0, Math.PI * 2);
      } else {
        c.moveTo(bx + br, by);
        c.arc(bx, by, br, 0, Math.PI * 2);
      }
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    ctx.save();
    liquidClip(ctx);
    // One path for every outline, one for every highlight.
    bubblePath(ctx, false);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.stroke();
    bubblePath(ctx, true);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.restore();
  }

  /** A composed still: bubbles spread through the drink, as if caught mid-rise. */
  function still() {
    const rand = rng(97);
    count = 0;
    const n = [0, 22, 56][fizz] ?? 0;
    for (let i = 0; i < n; i++) {
      const s = STREAMS[i % STREAMS.length]!;
      const yy = GLASS.innerBottom - 6 - rand() * (GLASS.innerBottom - surfaceY - 14);
      const px = i % 3 ? GLASS.cx + s + (rand() - 0.5) * 6 : GLASS.cx + (rand() * 2 - 1) * (glassInnerHalfWidth(yy) - 12);
      x[count] = px;
      y[count] = yy;
      r[count] = 1 + rand() * 1.8 * (1 - (yy - surfaceY) / (GLASS.innerBottom - surfaceY)) + 0.4;
      count++;
    }
    draw();
  }

  function step(dt: number) {
    time += dt;
    toEmit += RATE[fizz]! * dt;
    while (toEmit >= 1) {
      emit();
      toEmit -= 1;
    }
    let i = 0;
    while (i < count) {
      // Buoyancy grows with size; drag keeps small bubbles slow.
      vy[i] = Math.max(-180, vy[i]! - (34 + 12 * r[i]!) * dt);
      y[i]! += vy[i]! * dt;
      x[i]! += Math.sin(ph[i]! + time * 5) * 7 * dt;
      r[i] = Math.min(3.6, r[i]! + 0.22 * dt);
      const hw = glassInnerHalfWidth(y[i]!) - r[i]! - 1;
      if (x[i]! < GLASS.cx - hw) x[i] = GLASS.cx - hw;
      if (x[i]! > GLASS.cx + hw) x[i] = GLASS.cx + hw;
      if (y[i]! <= surfaceAt(x[i]!) + r[i]!) {
        // Pop: move the last bubble into this slot.
        count--;
        x[i] = x[count]!;
        y[i] = y[count]!;
        r[i] = r[count]!;
        vy[i] = vy[count]!;
        ph[i] = ph[count]!;
        continue;
      }
      i++;
    }
  }

  function frame(now: number) {
    raf = 0;
    const dt = last ? Math.min(1 / 30, (now - last) / 1000) : 1 / 60;
    last = now;
    step(dt);
    draw();
    if (active && !reduced && (fizz > 0 || count > 0)) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function run() {
    if (reduced) {
      still();
      return;
    }
    if (!raf && active && (fizz > 0 || count > 0)) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  if (reduced) still();

  return {
    setFizz(level) {
      const next = Math.max(0, Math.min(2, Math.round(level)));
      // Less gas: the bubbles clinging to the glass let go and rise.
      if (next < fizz && !reduced) {
        for (const [wx, wy, wr] of wall[fizz]!) {
          if (count >= CAP) break;
          if (wy <= surfaceAt(wx) + wr) continue;
          spawn(wx, wy, 0);
          r[count - 1] = wr;
        }
      }
      fizz = next;
      if (reduced) still();
      else run();
    },
    setSurface(sy, sl) {
      surfaceY = sy;
      slope = sl;
      if (reduced || !raf) draw();
    },
    burst(bx, by, n) {
      if (reduced) return;
      for (let k = 0; k < n; k++) spawn(bx + (random() - 0.5) * 28, by + (random() - 0.5) * 16, 30 + random() * 60);
      run();
    },
    setReduced(rd) {
      reduced = rd;
      if (rd) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        still();
      } else {
        count = 0;
        run();
      }
    },
    setActive(on) {
      active = on;
      if (!on && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      } else run();
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
    },
  };
}
