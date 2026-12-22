import * as THREE from 'three';
import type { PerformanceTier } from '@shinovare/motion-engine';

/**
 * A "stage" = renderer + scene + camera with SHINOVARE defaults: physically-correct colour
 * pipeline, neutral tone mapping (keeps product colours honest), DPR capped per tier,
 * and a render loop that only runs while the canvas is visible and the tab is active.
 */
export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  tier: PerformanceTier;
  /**
   * Runs `update` every frame while the canvas is on screen and the tab is visible. `render`
   * replaces the default full-canvas render (for example, one scissored render per DOM slot).
   */
  start(update: (dt: number, t: number) => void, render?: () => void): void;
  stop(): void;
  renderOnce(): void;
  dispose(): void;
  readonly stats: { fps: number; dpr: number };
}

const DPR_CAP: Record<PerformanceTier, number> = { low: 1, medium: 1.5, high: 2 };

export function createStage(canvas: HTMLCanvasElement, opts: { tier: PerformanceTier; fov?: number; alpha?: boolean }): Stage {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: opts.tier !== 'low',
    alpha: opts.alpha ?? true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 30, 1, 0.1, 100);
  let dprCap = DPR_CAP[opts.tier];
  const stats = { fps: 60, dpr: Math.min(window.devicePixelRatio || 1, dprCap) };

  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    stats.dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(stats.dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  let raf: number | null = null;
  let visible = true;
  let update: ((dt: number, t: number) => void) | null = null;
  let render: (() => void) | null = null;
  let last = 0;
  let slowFrames = 0;
  let frames = 0;
  let acc = 0;

  const loop = (now: number) => {
    raf = null;
    if (!update || !visible || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    // Governor: if frames stay slow, lower resolution once or twice instead of dropping frames.
    acc += dt;
    frames++;
    if (acc >= 1) {
      stats.fps = frames / acc;
      if (stats.fps < 45 && dprCap > 1) {
        slowFrames++;
        if (slowFrames >= 2) {
          dprCap = Math.max(1, dprCap - 0.5);
          resize();
          slowFrames = 0;
        }
      } else slowFrames = 0;
      acc = 0;
      frames = 0;
    }
    update(dt, now / 1000);
    // update() may have stopped the loop (nothing left to show): then there is nothing to draw.
    if (!update) return;
    if (render) render();
    else renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (raf === null && update && visible && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  };
  const io = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    kick();
  });
  io.observe(canvas);
  const onVis = () => kick();
  document.addEventListener('visibilitychange', onVis);

  return {
    renderer,
    scene,
    camera,
    tier: opts.tier,
    stats,
    start(fn, draw) {
      update = fn;
      render = draw ?? null;
      kick();
    },
    stop() {
      update = null;
      render = null;
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
    },
    renderOnce() {
      renderer.render(scene, camera);
    },
    dispose() {
      this.stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const m of mats) {
          for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
