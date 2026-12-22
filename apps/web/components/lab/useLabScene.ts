'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { documentMotionReduced, type PerformanceTier } from '@shinovare/motion-engine';
import { labTier } from './client';

export type LabStageMode = 'poster' | 'loading' | '3d' | 'still';

export interface LabSceneBase {
  ready: Promise<void>;
  dispose(): void;
}

/**
 * Loads a Lab 3D scene when its stage comes near the screen, if the device can draw it.
 * Until then, and on devices that cannot, the page shows its still image (`mode` 'poster' or
 * 'still'). A lost WebGL context also falls back to the still image.
 */
export function useLabScene<S extends LabSceneBase>(
  stageRef: RefObject<HTMLElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  create: (canvas: HTMLCanvasElement, ctx: { tier: PerformanceTier; reduced: boolean; params: URLSearchParams }) => Promise<S>,
): { mode: LabStageMode; scene: RefObject<S | null> } {
  const [mode, setMode] = useState<LabStageMode>('poster');
  const sceneRef = useRef<S | null>(null);
  const createRef = useRef(create);
  createRef.current = create;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let cancelled = false;
    let started = false;
    const start = async () => {
      if (started) return;
      started = true;
      const tier = labTier();
      if (tier === 'low') {
        setMode('still');
        return;
      }
      setMode('loading');
      try {
        await document.fonts?.ready;
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        const scene = await createRef.current(canvas, { tier, reduced: documentMotionReduced(), params: new URLSearchParams(location.search) });
        if (cancelled) {
          scene.dispose();
          return;
        }
        sceneRef.current = scene;
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setMode('still');
        });
        await scene.ready;
        if (cancelled) return;
        setMode('3d');
        el.dataset.ready = '';
      } catch {
        if (!cancelled) setMode('still');
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          io.disconnect();
          void start();
        }
      },
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [stageRef, canvasRef]);

  return { mode, scene: sceneRef };
}

export interface Orbitable {
  drag(dx: number, dy: number): void;
  release(): void;
  nudge(dir: -1 | 1): void;
  reset(): void;
}

/** Pointer drag and arrow keys for a 3D stage. Vertical swipes still scroll the page (touch-action). */
export function useOrbit(scene: RefObject<Orbitable | null>, enabled: boolean, onTouch?: () => void) {
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!enabled || e.button !== 0) return;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
      onTouch?.();
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      scene.current?.drag(e.clientX - d.x, e.clientY - d.y);
      d.x = e.clientX;
      d.y = e.clientY;
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      if (drag.current?.id !== e.pointerId) return;
      drag.current = null;
      scene.current?.release();
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      if (drag.current?.id !== e.pointerId) return;
      drag.current = null;
      scene.current?.release();
    },
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      const s = scene.current;
      if (!s || !enabled) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        onTouch?.();
        s.nudge(e.key === 'ArrowLeft' ? -1 : 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        s.reset();
      }
    },
  };
}

/** Copies the current address; returns whether it worked. */
export async function copyCurrentLink(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(location.href);
    return true;
  } catch {
    return false;
  }
}
