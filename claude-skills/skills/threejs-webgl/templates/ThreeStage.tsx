'use client';

/**
 * ThreeStage - a Three.js surface for React and Next.js with the contract from SKILL.md:
 * three is imported inside the effect (never on the server, not in the first bundle), the pixel
 * ratio is capped, the loop stops offscreen, in hidden tabs and under prefers-reduced-motion
 * (one still frame instead), WebGL context loss is handled, and the cleanup disposes everything
 * (safe under Strict Mode, which mounts twice in development).
 *
 * Usage:
 *   <ThreeStage
 *     className="hero-3d"            // size it in CSS; put a real <img> poster behind it
 *     label="A glass bottle turning slowly"
 *     build={({ THREE, scene }) => {
 *       const mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.6, 0.2, 200, 32), new THREE.MeshPhysicalMaterial({ clearcoat: 1 }));
 *       scene.add(mesh);
 *       return { update: (dt) => { mesh.rotation.y += dt * 0.3; } };
 *     }}
 *   />
 * Meshes, materials and textures attached to the scene are disposed for you; return `dispose`
 * for anything else you created.
 */
import { useEffect, useRef } from 'react';
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';

type ThreeModule = typeof import('three');

export interface StageContext {
  THREE: ThreeModule;
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
}

export interface StageScene {
  /** Advance the animation (seconds). Never called under reduced motion. */
  update?: (dt: number, elapsed: number) => void;
  /** Release what is not attached to the scene. */
  dispose?: () => void;
}

type BuildFn = (ctx: StageContext) => StageScene | void | Promise<StageScene | void>;

interface Props {
  build: BuildFn;
  /** Text alternative for a meaningful scene. Omit for decoration. */
  label?: string;
  className?: string;
  maxDpr?: number;
  /** Called after the first frame is drawn (fade the canvas in over its poster here). */
  onReady?: () => void;
  /** Called when WebGL is unavailable or the scene fails to build: keep the poster. */
  onFallback?: (reason: unknown) => void;
}

export function ThreeStage({ build, label, className, maxDpr = 2, onReady, onFallback }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ build, onReady, onFallback });
  useEffect(() => {
    callbacks.current = { build, onReady, onFallback };
  }, [build, onReady, onFallback]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let teardown: (() => void) | undefined;

    (async () => {
      const THREE = await import('three');
      const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
      if (cancelled) return;

      let renderer: WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      } catch (reason) {
        callbacks.current.onFallback?.(reason);
        return;
      }
      renderer.toneMapping = THREE.AgXToneMapping;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.set(0, 0, 4);

      let pmrem = new THREE.PMREMGenerator(renderer);
      let envRT: ReturnType<typeof pmrem.fromScene> | null = null;
      const buildEnvironment = (afterContextLoss = false) => {
        if (afterContextLoss) {
          pmrem = new THREE.PMREMGenerator(renderer); // the lost context already freed the old one
          envRT = null;
        }
        envRT?.dispose();
        const room = new RoomEnvironment();
        envRT = pmrem.fromScene(room, 0.04);
        room.dispose();
        scene.environment = envRT.texture;
      };
      buildEnvironment();

      const disposeScene = () => {
        scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          object.geometry.dispose();
          const materials: unknown[] = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            if (!(material instanceof THREE.Material)) continue;
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
            material.dispose();
          }
        });
        envRT?.dispose();
        pmrem.dispose();
        renderer.dispose();
      };

      let user: StageScene = {};
      try {
        user = (await callbacks.current.build({ THREE, scene, camera, renderer })) ?? {};
      } catch (reason) {
        disposeScene();
        callbacks.current.onFallback?.(reason);
        return;
      }
      if (cancelled) {
        user.dispose?.();
        disposeScene();
        return;
      }

      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
      const ac = new AbortController();
      const { signal } = ac;
      const timer = new THREE.Timer();
      timer.connect(document);
      let cssW = canvas.clientWidth;
      let cssH = canvas.clientHeight;
      let inView = false;
      let running = false;
      let lost = false;

      const render = () => renderer.render(scene, camera);

      const resize = () => {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        renderer.setSize(cssW, cssH, false);
        camera.aspect = cssW / Math.max(1, cssH);
        camera.updateProjectionMatrix();
        render();
      };

      const frame = (time: number) => {
        timer.update(time);
        const dt = Math.min(Math.max(timer.getDelta(), 0), 1 / 20);
        user.update?.(dt, timer.getElapsed());
        render();
      };

      const update = () => {
        const shouldRun = inView && !document.hidden && !reduce.matches && !lost && Boolean(user.update);
        if (shouldRun && !running) {
          running = true;
          timer.reset();
          renderer.setAnimationLoop(frame);
        } else if (!shouldRun && running) {
          running = false;
          renderer.setAnimationLoop(null);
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

      const io = new IntersectionObserver(([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        update();
      });
      io.observe(canvas);

      document.addEventListener('visibilitychange', update, { signal });
      reduce.addEventListener('change', () => { update(); render(); }, { signal });
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        lost = true;
        update();
      }, { signal });
      canvas.addEventListener('webglcontextrestored', () => {
        lost = false;
        buildEnvironment(true);
        render();
        update();
      }, { signal });

      // Assigned before the next await, so an unmount while shaders compile still cleans up.
      teardown = () => {
        renderer.setAnimationLoop(null);
        ro.disconnect();
        io.disconnect();
        ac.abort();
        timer.dispose();
        user.dispose?.();
        disposeScene();
      };

      await renderer.compileAsync(scene, camera); // avoids a hitch on the first visible frame
      if (cancelled) return;
      resize();
      callbacks.current.onReady?.();
    })().catch((reason: unknown) => callbacks.current.onFallback?.(reason));

    return () => {
      cancelled = true;
      teardown?.();
      teardown = undefined;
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
