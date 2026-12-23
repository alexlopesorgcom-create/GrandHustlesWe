import * as THREE from 'three';
import {
  createContactShadow,
  createFormation,
  createIsotipo,
  createMaterial,
  createMirrorReflection,
  createStage,
  createStudioEnvironment,
  isotipoParticleTargets,
} from '@shinovare/three-engine';
import {
  clamp,
  documentMotionReduced,
  easeInOutCubic,
  onDocumentMotionChange,
  smoothstep,
  Spring,
  SPRINGS,
  type PerformanceTier,
} from '@shinovare/motion-engine';

/**
 * The SHINOVARE mark as one persistent WebGL scene behind the page. The mark does not live in a
 * box: it follows DOM "slots" ([data-mark-slot]) so it sits exactly where the SVG fallback is,
 * scrolls with the content, forms from particles in the intro and separates along its seam in
 * the closing scene. Rendering stops whenever no slot is on screen.
 *
 * The mark turns toward the pointer, and the studio light that the metal reflects turns with it
 * (ENV_FOLLOW): the faces keep the softbox of the photograph whichever way the mark faces, while
 * the reflections slide a little across them. In the hero the mark stands on the black
 * mirror of the page's studio: its reflection and contact shadow are drawn here, matching the
 * photograph that is the first paint (scripts/stills/mark.ts renders it with these values).
 * With reduced motion (the visitor's choice or the operating system, also when it changes while
 * the page is open) the mark rests: no idle motion, no turn, no separation, and frames are drawn
 * only when the page scrolls or resizes, to keep the mark in its slot.
 */
export interface SceneController {
  playIntro(ms: number): Promise<void>;
  skipIntro(): void;
  dispose(): void;
}

const CAMERA_Z = 10;
const FOV = 30;
const MARK_HEIGHT = 2.4; // world units at scale 1 (isotipo is 2 × 2.4)
const SLOT_FILL = 0.62; // mark height / slot height, matches the SVG fallback; a slot can set data-mark-fill
/** Studio turn at rest, as in the hero photograph (scripts/stills/mark.ts, HERO.envYaw). */
const ENV_YAW = -0.16;
/**
 * How far the studio turns with the mark. The faces are flat mirrors, so a turn of the mark turns
 * their reflection by twice as much, and the softbox that lights them in the photograph is narrow:
 * with the studio still, a quarter turn of the pointer carried the faces to the dark of the studio.
 * Turning the studio by 1.86 times the mark's angle leaves 0.14 of it: the faces stay in the
 * softbox whichever way the mark faces, and the reflections still slide a little. Measured with
 * `node scripts/render-stills.mjs --preview DIR --opt ry=… --opt yaw=… hero`: the polished face is
 * bright while 2 × turn − studio turn stays between 0.08 and 0.33 rad (0.16 at rest).
 */
const ENV_FOLLOW = 1.86;
/**
 * Where the mark stands in the hero photograph: the pivot of the hero slot in a 1440 × 900 window
 * (scripts/stills/mark.ts, HERO.slot), in world units. Which part of the studio a face reflects
 * also depends on where the mark stands in the frame: centred, as in a phone's hero or in the
 * closing scene, the faces saw the dark side of the studio. The studio turns and tilts by the angle
 * between the mark's place and this one, so the faces keep the softbox of the photograph anywhere.
 */
const PHOTO_PIVOT = { x: 2.3221, y: 0.3007 };
/** The hero floor in the mark's space (its foot) and the mirror (scripts/stills/mark.ts, HERO). */
const FLOOR = -MARK_HEIGHT / 2 - 0.004;
const MIRROR = { strength: 0.34, falloff: 1.25 };

interface Placement {
  x: number;
  y: number;
  s: number;
}

export function createSignatureScene(canvas: HTMLCanvasElement, opts: { tier: PerformanceTier; onReady?: () => void }): SceneController {
  const stage = createStage(canvas, { tier: opts.tier, fov: FOV });
  const { renderer, scene, camera } = stage;
  camera.position.set(0, 0, CAMERA_Z);
  scene.environment = createStudioEnvironment(renderer, { key: 'gradient' });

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

  // Hero only: the reflection on the black mirror and a soft contact shadow at the foot. The
  // shadow turns with the mark (yaw only) and stays on the floor.
  const mirror = createMirrorReflection(spin, { floor: FLOOR, ...MIRROR });
  mirror.group.visible = false;
  pivot.add(mirror.group);
  const shadowYaw = new THREE.Group();
  const contact = createContactShadow(2.5, 0.8, 0.7);
  contact.position.y = FLOOR + 0.003;
  shadowYaw.add(contact);
  shadowYaw.visible = false;
  pivot.add(shadowYaw);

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
  const envTilt = new Spring(0, SPRINGS.gentle);
  let pointer = { x: 0, y: 0 };
  let reduced = documentMotionReduced();
  let restFrames = 0;
  const root = document.documentElement;
  const heroSlot = document.querySelector<HTMLElement>('[data-mark-slot="hero"]');
  const evoSlot = document.querySelector<HTMLElement>('[data-mark-slot="evolution"]');
  const evoSection = document.querySelector<HTMLElement>('[data-evolution]');
  let intro: { start: number; ms: number; done: () => void } | null = null; // start < 0: not drawn yet
  let introExit = 0; // seconds since intro ended (for the glide to the hero slot)
  let introPlayed = false; // without the intro the mark starts on the floor, like the photograph
  let visibleFrames = 0;
  let placedOnce = false;
  let disposed = false;
  let evoActive = false; // the closing section is on screen: its scroll drives the mark
  let compiling = 0; // shader programs still compiling; the loop waits for them

  const visibleHeight = () => 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  function slotPlacement(el: Element | null): (Placement & { visible: boolean; progress: number }) | null {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const visible = r.bottom > -r.height * 0.2 && r.top < vh + r.height * 0.2 && r.width > 0;
    const h = visibleHeight();
    const aspect = vw / vh;
    const fill = Number((el as HTMLElement).dataset.markFill) || SLOT_FILL;
    return {
      x: ((r.left + r.width / 2) / vw - 0.5) * h * aspect,
      y: (0.5 - (r.top + r.height / 2) / vh) * h,
      s: ((r.height / vh) * h * fill) / MARK_HEIGHT,
      visible,
      progress: 0,
    };
  }

  function evolutionProgress(): number {
    if (!evoSection) return 0;
    const r = evoSection.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
  }

  // The pointer only feeds the springs: nothing is written to the document on pointer moves.
  const onPointer = (e: PointerEvent) => {
    pointer = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // Tap / click on a slot (one delegated listener): the seam flashes and the mark turns.
  const onPress = (e: PointerEvent) => {
    if (reduced || !(e.target instanceof Element) || !e.target.closest('[data-mark-slot]')) return;
    glow.set(1.6);
    rotY.velocity += 5;
    setTimeout(() => glow.set(0.35), 260);
    wake();
  };
  document.addEventListener('pointerdown', onPress);

  const offMotion = onDocumentMotionChange((r) => {
    reduced = r;
    if (r && intro) {
      const done = intro.done;
      intro = null;
      introExit = 2;
      done();
    }
    restFrames = 0;
    wake();
  });

  const onScroll = () => {
    restFrames = 0;
    wake();
  };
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
    let onFloor = false; // the mark stands in the hero studio
    let particleOpacity = 0;
    let meshOpacity = 1;

    if (intro) {
      if (intro.start < 0) intro.start = performance.now();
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
      const evo = slotPlacement(evoSlot);
      const hero = slotPlacement(heroSlot);
      if (hero?.visible) {
        target = hero;
        onFloor = true;
        separation.set(0);
      } else if (evo?.visible) {
        target = evo;
        const p = evolutionProgress();
        const arc = reduced ? 0 : Math.sin(Math.PI * p);
        separation.set(arc * 1.15);
        rotY.set(reduced ? 0 : pointer.x * 0.2 + arc * 0.55 + (p - 0.5) * 0.4);
        rotX.set(reduced ? 0 : -arc * 0.12 + pointer.y * 0.1);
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
    const gliding = !reduced && (intro !== null || introExit < 1.4);
    for (const s of [placeX, placeY, placeS]) {
      if (gliding) s.step(dt);
      else s.jump(s.target);
    }
    pivot.position.set(placeX.value, placeY.value, 0);
    pivot.scale.setScalar(placeS.value);

    if (!intro && !evoActive) {
      rotY.set(reduced ? 0 : pointer.x * 0.42 + Math.sin(t * 0.35) * 0.14);
      rotX.set(reduced ? 0 : pointer.y * 0.14 + Math.sin(t * 0.27) * 0.05);
    }
    // The studio's tilt offsets part of the mark's own tilt, so the face stays chrome while the
    // pointer is low on the page (over the actions) instead of turning to gunmetal. Its turn follows
    // the mark's (ENV_FOLLOW), and both make up for the mark's place in the frame (PHOTO_PIVOT).
    envTilt.set(reduced ? 0 : pointer.y * 0.1);
    for (const s of [rotX, rotY, glow, separation, envTilt]) {
      if (reduced) s.jump(s.target);
      else s.step(dt);
    }
    const awayX = Math.atan2(placeX.value, CAMERA_Z) - Math.atan2(PHOTO_PIVOT.x, CAMERA_Z);
    const awayY = Math.atan2(placeY.value, CAMERA_Z) - Math.atan2(PHOTO_PIVOT.y, CAMERA_Z);
    scene.environmentRotation.set(envTilt.value - awayY, ENV_YAW + rotY.value * ENV_FOLLOW + awayX, 0);
    spin.rotation.set(rotX.value, rotY.value, 0);
    mark.setSeparation(Math.max(0, separation.value));
    // The floor appears once the mark has landed in the hero (after the intro's glide).
    const floorK = onFloor ? (reduced || !introPlayed ? 1 : smoothstep(0.2, 1.2, introExit)) : 0;
    mirror.group.visible = shadowYaw.visible = floorK > 0.001;
    if (mirror.group.visible) {
      mirror.sync();
      mirror.setStrength(floorK);
      shadowYaw.rotation.y = rotY.value;
      (contact.material as THREE.MeshBasicMaterial).opacity = 0.7 * floorK;
    }
    (mark.seam.material as THREE.MeshBasicMaterial).opacity = clamp(glow.value, 0, 1.6) * meshOpacity * 0.6;
    setOpacity(meshOpacity, particleOpacity);
    // At rest nothing changes between frames: draw two more, then wait for a scroll or resize.
    if (reduced && !intro && ++restFrames > 2) stage.stop();
  }

  function wake() {
    if (disposed || compiling > 0) return;
    stage.start(update);
  }

  // Shader programs compile in parallel where the browser allows it (KHR_parallel_shader_compile)
  // and the loop starts only when they are ready, so no frame stalls on a compile. The 3D mark
  // replaces the SVG in its slots in the same frame as its first drawing: the page never shows a gap.
  function warm(target: THREE.Object3D) {
    compiling++;
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    const compiled = parallel
      ? renderer.compileAsync(target, camera, scene)
      : new Promise<void>((resolve) =>
          setTimeout(() => {
            if (!disposed) renderer.compile(target, camera, scene);
            resolve();
          }, 0),
        );
    void compiled
      .catch(() => undefined)
      .then(() => {
        compiling--;
        if (disposed || compiling > 0) return;
        wake();
        if (canvas.dataset.ready !== undefined) return;
        requestAnimationFrame(() => {
          if (disposed) return;
          canvas.dataset.ready = '';
          root.dataset.mark3d = '';
          opts.onReady?.();
        });
      });
  }
  warm(scene);

  const io = new IntersectionObserver(([e]) => {
    evoActive = !!e?.isIntersecting;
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
        introPlayed = true;
        intro = { start: -1, ms, done: resolve };
        warm(formation.points);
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
      offMotion();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('pointerdown', onPress);
      delete root.dataset.mark3d;
      mirror.dispose();
      contact.geometry.dispose();
      (contact.material as THREE.MeshBasicMaterial).map?.dispose();
      (contact.material as THREE.MeshBasicMaterial).dispose();
      stage.dispose();
    },
  };
}
