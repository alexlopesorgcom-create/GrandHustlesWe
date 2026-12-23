import * as THREE from 'three';
import {
  createFormation,
  createIsotipo,
  createMaterial,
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
import { hero, INTRO, onHero } from './hero-state';

/**
 * The SHINOVARE mark as one persistent WebGL scene behind the page. The mark does not live in a
 * box: it follows DOM "slots" ([data-mark-slot]) so it sits exactly where the SVG fallback is,
 * scrolls with the content, gathers from points of light in the intro and separates along its seam
 * in the closing scene. Rendering stops whenever no slot is on screen.
 *
 * In the hero it is part of one shot with the night street (hero-state.ts): the same camera zoom
 * about its centre, the same lens shift, and the light of the same lamp. In the intro it gathers in
 * its own slot, in the dark, and its metal comes up with the lamp's flicker.
 *
 * The mark turns toward the pointer, and the studio light that the metal reflects turns with it
 * (ENV_FOLLOW): the faces keep the softbox of the photograph whichever way the mark faces, while
 * the reflections slide a little across them. In the hero the mark hangs in the air of the night
 * street (night-street.ts draws the street behind it), like a sign: no floor, no reflection.
 * With reduced motion (the visitor's choice or the operating system, also when it changes while
 * the page is open) the mark rests: no idle motion, no turn, no separation, and frames are drawn
 * only when the page scrolls or resizes, to keep the mark in its slot.
 */
export interface SceneController {
  /** Readies the points the mark gathers from; the intro's clock is hero-state's `introAt`. */
  prepareIntro(): void;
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

/** In the night street the mark is a little darker than in the studio, so the lamp stays the
 *  brightest thing in the frame (site.css dims the hero photograph to match). */
const HERO_LIGHT = 0.8;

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


  let formation: ReturnType<typeof createFormation> | null = null;

  // ── State ───────────────────────────────────────────────
  const rotX = new Spring(0, SPRINGS.gentle);
  const rotY = new Spring(0, SPRINGS.gentle);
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
  let visibleFrames = 0;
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
    restFrames = 0;
    wake();
  });
  // The intro and the scroll direct the hero's camera and light: each change is a frame to draw.
  const offHero = onHero(() => {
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
    let inHero = false;
    let particleOpacity = 0;
    let meshOpacity = 1;
    // Seconds into the intro, or -1 when none is running (hero-intro.ts keeps the clock).
    // Before the intro's clock starts (the lamp waits at +Infinity) the shot holds on its first frame.
    const waiting = hero.lampAt === Number.POSITIVE_INFINITY;
    const introT = !formation || reduced ? -1 : waiting ? 0 : !Number.isNaN(hero.introAt) ? (performance.now() - hero.introAt) / 1000 : -1;

    if (introT >= 0 && formation) {
      // The mark gathers in its own slot, in the dark: points of light first, then the metal as the
      // lamp comes on (INTRO.lampAt), with a flash along the seam when the last points arrive.
      const slot = slotPlacement(heroSlot);
      if (slot) {
        target = slot;
        inHero = true;
      }
      const formed = INTRO.formed;
      const formP = easeInOutCubic(clamp(introT / formed, 0, 1));
      particleOpacity = smoothstep(0, 0.3, introT) * (1 - smoothstep(formed - 0.25, formed + 0.45, introT));
      meshOpacity = smoothstep(formed - 0.45, formed + 0.25, introT);
      formation.update(formP, t, particleOpacity);
      glow.set(0.35 + smoothstep(formed - 0.2, formed + 0.1, introT) * 1.2 * (1 - smoothstep(formed + 0.3, formed + 1.1, introT)));
      rotY.set(Math.sin(t * 0.5) * 0.2 + (1 - formP) * 0.8);
      rotX.set(0);
      separation.set(0);
    } else {
      const evo = slotPlacement(evoSlot);
      const hero = slotPlacement(heroSlot);
      if (hero?.visible) {
        target = hero;
        inHero = true;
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

    // In the hero the metal is lit by the street's lamp: while the intro directs it, by its flicker.
    const lamp = Number.isNaN(hero.lampAt) || reduced ? 1 : 0.06 + 0.94 * hero.lamp;
    scene.environmentIntensity = inHero ? HERO_LIGHT * lamp : 1;
    // The hero camera (hero-state.ts): a zoom about the mark's centre and a lens shift.
    if (inHero && target) {
      target = { x: target.x, y: target.y - (hero.dy / vh) * visibleHeight(), s: target.s * hero.zoom };
    }
    if (!target) {
      pivot.visible = false;
      visibleFrames++;
      if (visibleFrames > 30) stage.stop();
      return;
    }
    visibleFrames = 0;
    pivot.visible = true;

    // The mark tracks its slot exactly, so it scrolls with the page without lag.
    pivot.position.set(target.x, target.y, 0);
    pivot.scale.setScalar(target.s);

    if (introT < 0 && !evoActive) {
      // Leaving the hero (hero.exit) the mark turns away a little, as the camera pushes past it.
      const away = inHero ? hero.exit : 0;
      rotY.set(reduced ? 0 : pointer.x * 0.42 + Math.sin(t * 0.35) * 0.14 + away * 0.85);
      rotX.set(reduced ? 0 : pointer.y * 0.14 + Math.sin(t * 0.27) * 0.05 - away * 0.18);
    }
    // The studio's tilt offsets part of the mark's own tilt, so the face stays chrome while the
    // pointer is low on the page (over the actions) instead of turning to gunmetal. Its turn follows
    // the mark's (ENV_FOLLOW), and both make up for the mark's place in the frame (PHOTO_PIVOT).
    envTilt.set(reduced ? 0 : pointer.y * 0.1);
    for (const s of [rotX, rotY, glow, separation, envTilt]) {
      if (reduced) s.jump(s.target);
      else s.step(dt);
    }
    const awayX = Math.atan2(target.x, CAMERA_Z) - Math.atan2(PHOTO_PIVOT.x, CAMERA_Z);
    const awayY = Math.atan2(target.y, CAMERA_Z) - Math.atan2(PHOTO_PIVOT.y, CAMERA_Z);
    scene.environmentRotation.set(envTilt.value - awayY, ENV_YAW + rotY.value * ENV_FOLLOW + awayX, 0);
    spin.rotation.set(rotX.value, rotY.value, 0);
    mark.setSeparation(Math.max(0, separation.value));
    (mark.seam.material as THREE.MeshBasicMaterial).opacity = clamp(glow.value, 0, 1.6) * meshOpacity * 0.6;
    setOpacity(meshOpacity, particleOpacity);
    // At rest nothing changes between frames: draw two more, then wait for a scroll or resize.
    if (reduced && ++restFrames > 2) stage.stop();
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
    prepareIntro() {
      if (formation) return;
      // As many points as the slot's size calls for: a small mark of 16,000 points is a blur of light.
      const slot = slotPlacement(heroSlot);
      const k = clamp((slot?.s ?? 0.5) / 0.94, 0.25, 1);
      const count = Math.round((opts.tier === 'high' ? 16000 : 9000) * Math.max(0.3, k ** 1.2));
      formation = createFormation(isotipoParticleTargets(count, 0.36), { size: 34 * Math.max(0.6, Math.sqrt(k)), spread: 6 });
      formation.points.visible = true;
      mark.group.add(formation.points);
      warm(formation.points);
    },
    dispose() {
      disposed = true;
      io.disconnect();
      offMotion();
      offHero();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('pointerdown', onPress);
      delete root.dataset.mark3d;
      stage.dispose();
    },
  };
}
