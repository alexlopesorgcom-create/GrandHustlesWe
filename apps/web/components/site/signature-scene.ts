import * as THREE from 'three';
import {
  createFormation,
  createIsotipo,
  createMaterial,
  createStage,
  createStudioEnvironment,
  isotipoParticleTargets,
} from '@shinovare/three-engine';
import { clamp, easeInOutCubic, smoothstep, Spring, SPRINGS, type PerformanceTier } from '@shinovare/motion-engine';

/**
 * The SHINOVARE mark as one persistent WebGL scene behind the page. The mark does not live in a
 * box: it follows DOM "slots" ([data-mark-slot]) so it sits exactly where the SVG fallback is,
 * scrolls with the content, forms from particles in the intro and separates along its seam in
 * the closing scene. Rendering stops whenever no slot is on screen.
 */
export interface SceneController {
  playIntro(ms: number): Promise<void>;
  skipIntro(): void;
  dispose(): void;
}

const CAMERA_Z = 10;
const FOV = 30;
const MARK_HEIGHT = 2.4; // world units at scale 1 (isotipo is 2 × 2.4)
const SLOT_FILL = 0.62; // mark height / slot height, matches the SVG fallback

interface Placement {
  x: number;
  y: number;
  s: number;
}

export function createSignatureScene(canvas: HTMLCanvasElement, opts: { tier: PerformanceTier; onReady?: () => void }): SceneController {
  const stage = createStage(canvas, { tier: opts.tier, fov: FOV });
  const { renderer, scene, camera } = stage;
  camera.position.set(0, 0, CAMERA_Z);
  scene.environment = createStudioEnvironment(renderer);

  const upperMat = createMaterial('polishedTitanium');
  const lowerMat = createMaterial('brushedPlatinum');
  for (const m of [upperMat, lowerMat]) {
    m.transparent = true;
    m.opacity = 1;
  }
  const mark = createIsotipo(upperMat, { depth: 0.36 });
  mark.lower.material = lowerMat;
  const pivot = new THREE.Group(); // placement (follows slots)
  const spin = new THREE.Group(); // rotation (pointer, idle, scroll)
  pivot.add(spin);
  spin.add(mark.group);
  scene.add(pivot);

  const particleCount = opts.tier === 'high' ? 16000 : 9000;
  let formation: ReturnType<typeof createFormation> | null = null;

  // ── State ───────────────────────────────────────────────
  const rotX = new Spring(0, SPRINGS.gentle);
  const rotY = new Spring(0, SPRINGS.gentle);
  const placeX = new Spring(0, SPRINGS.heavy);
  const placeY = new Spring(0, SPRINGS.heavy);
  const placeS = new Spring(1, SPRINGS.heavy);
  const glow = new Spring(0.35, SPRINGS.snappy);
  const separation = new Spring(0, SPRINGS.gentle);
  let pointer = { x: 0, y: 0 };
  let intro: { start: number; ms: number; done: () => void } | null = null;
  let introExit = 0; // seconds since intro ended (for the glide to the hero slot)
  let visibleFrames = 0;
  let placedOnce = false;
  let disposed = false;

  const visibleHeight = () => 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  function slotPlacement(el: Element | null): (Placement & { visible: boolean; progress: number }) | null {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const visible = r.bottom > -r.height * 0.2 && r.top < vh + r.height * 0.2 && r.width > 0;
    const h = visibleHeight();
    const aspect = vw / vh;
    return {
      x: ((r.left + r.width / 2) / vw - 0.5) * h * aspect,
      y: (0.5 - (r.top + r.height / 2) / vh) * h,
      s: ((r.height / vh) * h * SLOT_FILL) / MARK_HEIGHT,
      visible,
      progress: 0,
    };
  }

  function evolutionProgress(): number {
    const section = document.querySelector('[data-evolution]');
    if (!section) return 0;
    const r = section.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
  }

  const onPointer = (e: PointerEvent) => {
    pointer = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
    document.documentElement.style.setProperty('--sheen', `${Math.round(30 + ((pointer.x + 1) / 2) * 40)}%`);
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // Tap / click on a slot: the seam flashes and the mark turns.
  const onSlotPress = () => {
    glow.set(1.6);
    rotY.velocity += 5;
    setTimeout(() => glow.set(0.35), 260);
    wake();
  };
  const slots = Array.from(document.querySelectorAll('[data-mark-slot]'));
  for (const s of slots) s.addEventListener('pointerdown', onSlotPress);

  const onScroll = () => wake();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  function setOpacity(mesh: number, particles: number) {
    upperMat.opacity = lowerMat.opacity = mesh;
    mark.upper.visible = mark.lower.visible = mesh > 0.001;
    if (formation) {
      formation.points.visible = particles > 0.001;
    }
    return particles;
  }

  function update(dt: number, t: number) {
    const vh = window.innerHeight;
    let target: Placement | null = null;
    let particleOpacity = 0;
    let meshOpacity = 1;

    if (intro) {
      const k = clamp((performance.now() - intro.start) / intro.ms, 0, 1);
      const h = visibleHeight();
      const size = Math.min(vh * 0.42, window.innerWidth * 0.5);
      target = { x: 0, y: 0.04 * h, s: ((size / vh) * h) / MARK_HEIGHT };
      const formP = easeInOutCubic(clamp(k / 0.62, 0, 1));
      particleOpacity = smoothstep(0, 0.06, k) * (1 - smoothstep(0.56, 0.72, k));
      meshOpacity = smoothstep(0.5, 0.68, k);
      formation?.update(formP, t, particleOpacity);
      glow.set(0.35 + smoothstep(0.55, 0.7, k) * 1.2 * (1 - smoothstep(0.75, 0.95, k)));
      rotY.set(Math.sin(t * 0.5) * 0.25 + (1 - k) * 0.8);
      if (k >= 1) {
        const done = intro.done;
        intro = null;
        introExit = 0;
        done();
      }
    } else {
      introExit += dt;
      const evo = slotPlacement(document.querySelector('[data-mark-slot="evolution"]'));
      const hero = slotPlacement(document.querySelector('[data-mark-slot="hero"]'));
      if (hero?.visible) {
        target = hero;
        separation.set(0);
      } else if (evo?.visible) {
        target = evo;
        const p = evolutionProgress();
        const arc = Math.sin(Math.PI * p);
        separation.set(arc * 1.15);
        rotY.set(pointer.x * 0.2 + arc * 0.55 + (p - 0.5) * 0.4);
        rotX.set(-arc * 0.12 + pointer.y * 0.1);
        glow.set(0.35 + arc * 0.9);
      }
      if (formation && formation.points.visible) {
        // fade out any leftover particles after a skipped intro
        const m = formation.material.uniforms.uOpacity!.value as number;
        formation.update(1, t, Math.max(0, m - dt * 2));
        if (m <= 0.01) formation.points.visible = false;
      }
    }

    if (!target) {
      pivot.visible = false;
      visibleFrames++;
      if (visibleFrames > 30) stage.stop();
      return;
    }
    visibleFrames = 0;
    pivot.visible = true;

    if (!placedOnce) {
      placeX.jump(target.x);
      placeY.jump(target.y);
      placeS.jump(target.s);
      placedOnce = true;
    } else {
      placeX.set(target.x);
      placeY.set(target.y);
      placeS.set(target.s);
    }
    // While gliding out of the intro use springs; afterwards track the slot tightly so the
    // mark scrolls with the page without lag.
    const gliding = intro !== null || introExit < 1.4;
    for (const s of [placeX, placeY, placeS]) {
      if (gliding) s.step(dt);
      else s.jump(s.target);
    }
    pivot.position.set(placeX.value, placeY.value, 0);
    pivot.scale.setScalar(placeS.value);

    if (!intro && !document.querySelector('[data-mark-slot="evolution"]')?.matches('[data-active]')) {
      rotY.set(pointer.x * 0.42 + Math.sin(t * 0.35) * 0.14);
      rotX.set(pointer.y * 0.22 + Math.sin(t * 0.27) * 0.05);
    }
    rotX.step(dt);
    rotY.step(dt);
    glow.step(dt);
    separation.step(dt);
    spin.rotation.set(rotX.value, rotY.value, 0);
    mark.setSeparation(Math.max(0, separation.value));
    (mark.seam.material as THREE.MeshBasicMaterial).opacity = clamp(glow.value, 0, 1.6) * meshOpacity * 0.6;
    setOpacity(meshOpacity, particleOpacity);
  }

  function wake() {
    if (disposed) return;
    stage.start(update);
  }

  // First frame: compile shaders, then reveal.
  stage.start(update);
  requestAnimationFrame(() => {
    if (disposed) return;
    canvas.dataset.ready = '';
    for (const s of slots) (s as HTMLElement).dataset['3d'] = '';
    opts.onReady?.();
  });

  // Evolution slot gets data-active while its section is on screen (stops idle sway there).
  const evoSection = document.querySelector('[data-evolution]');
  const evoSlot = document.querySelector('[data-mark-slot="evolution"]') as HTMLElement | null;
  const io = new IntersectionObserver(([e]) => {
    if (!evoSlot) return;
    if (e?.isIntersecting) evoSlot.dataset.active = '';
    else delete evoSlot.dataset.active;
    wake();
  });
  if (evoSection) io.observe(evoSection);

  return {
    playIntro(ms: number) {
      return new Promise<void>((resolve) => {
        if (!formation) {
          formation = createFormation(isotipoParticleTargets(particleCount, 0.36), { size: 34, spread: 6 });
          mark.group.add(formation.points);
        }
        formation.points.visible = true;
        placedOnce = false;
        intro = { start: performance.now(), ms, done: resolve };
        wake();
      });
    },
    skipIntro() {
      if (intro) {
        const done = intro.done;
        intro = null;
        introExit = 0;
        done();
      }
      wake();
    },
    dispose() {
      disposed = true;
      io.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      for (const s of slots) s.removeEventListener('pointerdown', onSlotPress);
      stage.dispose();
    },
  };
}
