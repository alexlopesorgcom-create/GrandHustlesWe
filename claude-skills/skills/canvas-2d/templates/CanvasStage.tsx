'use client';

/**
 * CanvasStage - a Canvas 2D surface for React and Next.js with the floor from SKILL.md:
 * CSS-sized HiDPI backing store, one clamped rAF loop, paused offscreen and in hidden tabs,
 * a still frame under prefers-reduced-motion, and a cleanup that undoes everything (safe under
 * Strict Mode, which mounts twice in development).
 *
 * Usage:
 *   <CanvasStage className="hero-canvas" draw={(ctx, f) => { ctx.clearRect(0, 0, f.width, f.height); ... }} />
 * Give the canvas its size in CSS (for example `aspect-ratio` or `height`), never with attributes.
 * Pass `label` when the drawing carries meaning; without it the canvas is decorative and hidden
 * from assistive technology.
 */
import { useEffect, useRef } from 'react';

export interface FrameState {
  /** CSS pixels. */
  width: number;
  height: number;
  /** Seconds since mount, paused while the loop is stopped. */
  time: number;
  /** Seconds since the previous frame, clamped; 0 for still frames. */
  dt: number;
  pointer: { x: number; y: number; active: boolean };
}

export type DrawFn = (ctx: CanvasRenderingContext2D, frame: FrameState) => void;

interface Props {
  draw: DrawFn;
  /** Text alternative for a meaningful drawing. Omit for decoration. */
  label?: string;
  className?: string;
  maxDpr?: number;
}

export function CanvasStage({ draw, label, className, maxDpr = 2 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The loop reads the latest draw function without restarting on every render.
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ac = new AbortController();
    const { signal } = ac;
    const state: FrameState = { width: 0, height: 0, time: 0, dt: 0, pointer: { x: 0, y: 0, active: false } };
    let raf = 0;
    let last = 0;
    let inView = false;
    let cssW = canvas.clientWidth;
    let cssH = canvas.clientHeight;

    const paint = (dt: number) => {
      state.dt = dt;
      state.time += dt;
      drawRef.current(ctx, state);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.width = cssW;
      state.height = cssH;
      paint(0);
    };

    const running = () => inView && !document.hidden && !reduce.matches;

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 20);
      last = now;
      paint(dt);
      if (running()) raf = requestAnimationFrame(frame);
    };

    const update = () => {
      if (running()) {
        if (!raf) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.contentBoxSize?.[0];
      cssW = box ? box.inlineSize : entry.contentRect.width;
      cssH = box ? box.blockSize : entry.contentRect.height;
      resize();
    });
    ro.observe(canvas);

    const watchDpr = () => {
      window
        .matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
        .addEventListener('change', () => { resize(); watchDpr(); }, { once: true, signal });
    };
    watchDpr();

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      update();
    });
    io.observe(canvas);

    document.addEventListener('visibilitychange', update, { signal });
    reduce.addEventListener('change', () => { update(); paint(0); }, { signal });
    window.addEventListener(
      'pointermove',
      (e) => {
        const r = canvas.getBoundingClientRect();
        state.pointer.x = e.clientX - r.left;
        state.pointer.y = e.clientY - r.top;
        state.pointer.active = true;
      },
      { passive: true, signal },
    );
    document.documentElement.addEventListener('pointerleave', () => { state.pointer.active = false; }, { signal });

    resize();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      ac.abort();
    };
  }, [maxDpr]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {label}
    </canvas>
  );
}
