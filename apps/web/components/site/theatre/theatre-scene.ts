import * as THREE from 'three';
import { createStage, createStudioEnvironment } from '@shinovare/three-engine';
import type { PerformanceTier } from '@shinovare/motion-engine';
import type { DivisionId, Lang } from '@/lib/content/site';
import { BUILDERS, type Act, type ActKit } from './acts';
import { COLOR, createMaterials, disposeGeometries, dust, fonts, lightCone, smooth, type Dust } from './kit';

/**
 * The division theatre: a gallery at night, one exhibit per division, each under its own lamp. The
 * scroll drives a single camera along the gallery. It holds in front of each act while its text is
 * read, then moves on with a tracking shot (a lateral dolly with a slight pan and a step back).
 *
 * - One WebGL context (`createStage`: DPR cap per tier, a governor that lowers the resolution when
 *   frames run late, and a loop that stops off screen and in hidden tabs).
 * - Only the acts next to the camera are drawn. Acts are built while the page is idle, nearest
 *   first, and their shaders are compiled before they are shown, so the scroll never waits.
 * - Two spot lights follow the camera from act to act: the program never changes, so no shader is
 *   recompiled mid-scroll.
 */

export const SPACING = 7;

export interface TheatreOptions {
  tier: PerformanceTier;
  lang: Lang;
  order: DivisionId[];
  /** The act in front of the camera, continuous: 0 is the first act centred, 1 the second… */
  progress: () => number;
  /** The pointer over the theatre, −1…1 (0, 0 when there is none). */
  pointer?: () => { x: number; y: number };
  onReady?: () => void;
}

export interface Theatre {
  dispose(): void;
}

type Slot = { act: Act | null; cone: THREE.Mesh | null; dust: Dust | null; x: number; pending: boolean };

const lampOf = (u: number) => 1 - smooth(0.5, 1.08, Math.abs(u));

export async function createTheatre(canvas: HTMLCanvasElement, o: TheatreOptions): Promise<Theatre> {
  const f = fonts();
  // Screens and plates are drawn with the site's fonts: wait for the ones they use.
  await Promise.all([`500 20px ${f.mono}`, `600 20px ${f.sans}`, `400 20px ${f.serif}`].map((s) => document.fonts.load(s).catch(() => [])));

  const stage = createStage(canvas, { tier: o.tier, fov: 30, alpha: false });
  const { renderer, scene, camera } = stage;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(COLOR.night, 1);
  scene.background = new THREE.Color(COLOR.night);
  const fog = new THREE.Fog(COLOR.fog, 8, 18);
  scene.fog = fog;
  const env = createStudioEnvironment(renderer, { warmth: 0.55 });
  scene.environment = env;
  scene.environmentIntensity = 0.42;

  const m = createMaterials();
  const kit: ActKit = { m, lang: o.lang, tier: o.tier, f };
  const n = o.order.length;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(SPACING * n + 80, 80), m.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = (SPACING * (n - 1)) / 2;
  scene.add(floor);
  const rim = new THREE.DirectionalLight(0x9db2ff, 0.9);
  rim.position.set(-4, 5, -6);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff1dc, 0.25);
  fill.position.set(3, 2, 6);
  scene.add(fill);
  const spots = [0, 1].map(() => {
    const s = new THREE.SpotLight(COLOR.lamp, 0, 12, 0.46, 0.75, 1.6);
    scene.add(s, s.target);
    return s;
  });

  const slots: Slot[] = o.order.map((_, i) => ({ act: null, cone: null, dust: null, x: i * SPACING, pending: false }));

  /** Builds an act (not yet in the scene). */
  const make = (i: number) => {
    const s = slots[i]!;
    const act = BUILDERS[o.order[i]!](kit);
    act.group.position.x = s.x;
    const cone = lightCone(4.3, 0.06, 1.8);
    cone.position.set(s.x, 2.15, 0.25);
    const d = dust(o.tier === 'high' ? 260 : 140, 3.7, 1.2, 7 + i);
    d.points.position.set(s.x, 0.25, 0.25);
    return { act, cone, d };
  };
  const attach = (i: number, built: ReturnType<typeof make>) => {
    const s = slots[i]!;
    if (s.act) return;
    scene.add(built.act.group, built.cone, built.d.points);
    s.act = built.act;
    s.cone = built.cone;
    s.dust = built.d;
  };
  const buildNow = (i: number) => {
    if (!slots[i]!.act) attach(i, make(i));
  };
  // ───────── camera ─────────
  const look = new THREE.Vector3();
  const clampA = (a: number) => Math.min(n - 1, Math.max(0, a));
  let a = clampA(o.progress());
  let px = 0;
  let py = 0;
  const pose = (dt: number) => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const wide = w >= 900;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // How much of the frame the act may fill, and where its centre goes (the text has the rest).
    const [wf, hf, fx, fy] = wide ? [0.46, 0.72, 0.66, 0.5] : [0.94, 0.44, 0.5, 0.33];
    const dist = Math.max(1.4 / (tan * hf), 1.4 / (tan * camera.aspect * wf));
    camera.setViewOffset(w, h, -(fx - 0.5) * w, (0.5 - fy) * h, w, h);

    const target = clampA(o.progress());
    // Follows the scroll closely, but a jump (a link to another section) is a cut, not a flight.
    a = Math.abs(target - a) > 2.5 ? target : a + (target - a) * (1 - Math.exp(-9 * dt));
    const i0 = Math.min(n - 2, Math.floor(a));
    const g = smooth(0.18, 0.82, a - i0);
    const ax = (i0 + g) * SPACING;
    const swing = Math.sin(g * Math.PI);
    const pan = Math.sin(g * Math.PI * 2) * 0.9;
    const p = o.pointer?.() ?? { x: 0, y: 0 };
    px += (p.x - px) * (1 - Math.exp(-3 * dt));
    py += (p.y - py) * (1 - Math.exp(-3 * dt));
    camera.position.set(ax + pan + px * 0.3, 1.3 + dist * 0.13 + swing * 0.35 - py * 0.15, dist + swing * 1.5);
    look.set(ax, 1.22, 0);
    camera.lookAt(look);
    fog.near = dist + 1.2;
    fog.far = dist + 11;
    return i0;
  };

  // ───────── frame ─────────
  const update = (dt: number, t: number) => {
    const i0 = pose(dt);
    for (let i = 0; i < n; i++) {
      const s = slots[i]!;
      const u = a - i;
      const near = Math.abs(u) < 1.3;
      if (near && !s.act) buildNow(i);
      if (!s.act) continue;
      s.act.group.visible = near;
      s.cone!.visible = near;
      s.dust!.points.visible = near;
      if (!near) continue;
      const lamp = lampOf(u);
      s.act.update(Math.max(-1, Math.min(1, u)), t);
      (s.cone!.material as THREE.ShaderMaterial).uniforms.uK!.value = 0.15 * lamp;
      s.dust!.update(t, lamp);
    }
    spots.forEach((sp, j) => {
      const i = Math.min(n - 1, i0 + j);
      const x = slots[i]!.x;
      sp.intensity = j === 1 && i === i0 ? 0 : 95 * lampOf(a - i);
      sp.position.set(x, 4.6, 0.7);
      sp.target.position.set(x, 0, 0.1);
    });
  };

  // ───────── start: the acts around the camera first ─────────
  const first = Math.round(a);
  for (const i of [first, first - 1, first + 1]) if (i >= 0 && i < n) buildNow(i);
  update(1 / 60, performance.now() / 1000);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compiled on first draw instead */
  }
  let disposed = false;
  stage.renderOnce();
  o.onReady?.();
  stage.start(update);

  // Then the others, nearest first, one per idle period, each compiled before it is shown.
  const order = slots.map((_, i) => i).sort((x, y) => Math.abs(x - first) - Math.abs(y - first));
  let idleId: number | undefined;
  const idle = (fn: () => void) => {
    if (typeof requestIdleCallback === 'function') idleId = requestIdleCallback(fn, { timeout: 1500 });
    else idleId = window.setTimeout(fn, 120) as unknown as number;
  };
  const pump = () => {
    if (disposed) return;
    const i = order.find((j) => !slots[j]!.act && !slots[j]!.pending);
    if (i === undefined) return;
    idle(async () => {
      if (disposed) return;
      const s = slots[i]!;
      if (!s.act) {
        s.pending = true;
        const built = make(i);
        built.act.group.visible = built.cone.visible = built.d.points.visible = true;
        try {
          await renderer.compileAsync(built.act.group, camera, scene);
        } catch {
          /* compiled on first draw instead */
        }
        s.pending = false;
        if (disposed) return;
        // If the camera got there first the act was built again on the spot: this copy was never
        // drawn (nothing of it is on the GPU), so it is simply dropped.
        if (!s.act) attach(i, built);
      }
      pump();
    });
  };
  pump();

  return {
    dispose() {
      disposed = true;
      if (idleId !== undefined) {
        if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idleId);
        clearTimeout(idleId);
      }
      stage.dispose();
      env.dispose();
      disposeGeometries();
    },
  };
}
