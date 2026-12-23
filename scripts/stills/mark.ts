import * as THREE from 'three';
import { createIsotipo, createMaterial, createMirrorReflection, type MaterialName } from '@shinovare/three-engine';
import { render } from './accumulate';
import { castShadows, createStudio } from './studio';
import type { Ctx } from './types';

/*
 * Stills of the SHINOVARE mark, made with the same geometry, materials, studio light and camera as
 * the live mark (apps/web/components/site/signature-scene.ts), so that the live 3D can replace them
 * without a visible jump:
 * - mark/hero: the mark standing on the black mirror of the hero, with its reflection and contact
 *   shadow, framed exactly as the live scene draws it in the hero slot of a 1440 × 900 window;
 * - mark/upper, mark/lower: each facet alone, for the closing scene without 3D (CSS parts them);
 * - materials/<id>: the mark in each SIGNATURE material, on the specimen bench.
 */

// Live-scene constants (signature-scene.ts).
const CAMERA_Z = 10;
const FOV = 30;
const MARK_HEIGHT = 2.4;
const DEPTH = 0.36;

/** Hero framing: a 1440 × 900 window, the hero slot in it, and the image box around the slot. */
export const HERO = {
  viewport: { w: 1440, h: 900 },
  /** The hero slot at 1440 × 900, as the page lays it out (measured in Chromium). */
  slot: { left: 874.98, top: 117.5, width: 470, height: 564 },
  fill: 0.86,
  /** Image box in slot fractions: left, top, right, bottom. */
  box: [-0.25, 0, 1.25, 1.55] as const,
  floor: -1.2 - 0.004, // pivot space: the mark's foot (it is 2.4 tall, centred)
  reflection: { strength: 0.34, falloff: 1.25 },
  /** Studio turn at rest: the live scene starts from the same angle (signature-scene.ts). */
  envYaw: -0.16,
};

function markModel(upper: MaterialName, lower: MaterialName) {
  const up = createMaterial(upper);
  const low = createMaterial(lower);
  const mark = createIsotipo(up, { depth: DEPTH });
  mark.lower.material = low;
  mark.seam.visible = false;
  castShadows(mark.group);
  return { mark, materials: [up, low] };
}

function visibleHeight() {
  return 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
}

export async function heroStill(ctx: Ctx): Promise<void> {
  const { viewport: vp, slot, fill, box } = HERO;
  const studio = createStudio({
    renderer: ctx.renderer,
    tone: 'dark',
    key: (ctx.opts.key as 'band' | 'gradient' | undefined) ?? 'gradient',
    fov: FOV,
    light: { dir: [-0.25, 1, 0.5], spread: 16 },
    floorSize: 10,
    shadowOpacity: 0.78,
  });
  const { scene, camera } = studio;
  scene.environmentRotation.set(Number(ctx.opts.tilt ?? 0), Number(ctx.opts.yaw ?? HERO.envYaw), 0);
  camera.aspect = vp.w / vp.h;
  camera.position.set(0, 0, CAMERA_Z);
  camera.updateProjectionMatrix();

  // Placement, as slotPlacement() computes it.
  const h = visibleHeight();
  const px = ((slot.left + slot.width / 2) / vp.w - 0.5) * h * (vp.w / vp.h);
  const py = (0.5 - (slot.top + slot.height / 2) / vp.h) * h;
  const s = ((slot.height / vp.h) * h * fill) / MARK_HEIGHT;
  const pivot = new THREE.Group();
  pivot.position.set(px, py, 0);
  pivot.scale.setScalar(s);
  const spin = new THREE.Group();
  // --opt rx=… ry=…: the mark turned as the live scene turns it toward the pointer, to study how
  // its faces catch the light (the photograph itself is shot at rest).
  spin.rotation.set(Number(ctx.opts.rx ?? 0), Number(ctx.opts.ry ?? 0), 0);
  pivot.add(spin);
  const { mark } = markModel('polishedTitanium', 'brushedPlatinum');
  spin.add(mark.group);
  scene.add(pivot);

  // The black mirror: the reflection hangs from a tilt group on the floor line, so each sample can
  // tilt the mirror a fraction of a degree. Averaged, that is the blur of a polished floor.
  const mirror = createMirrorReflection(spin, { floor: HERO.floor, strength: HERO.reflection.strength, falloff: HERO.reflection.falloff });
  const tilt = new THREE.Group();
  tilt.position.y = HERO.floor;
  mirror.group.position.y = HERO.floor;
  tilt.add(mirror.group);
  pivot.add(tilt);
  mirror.sync();

  // The shadow catcher lies on the floor, in world space.
  pivot.updateMatrixWorld(true);
  studio.catcher.position.y = new THREE.Vector3(0, HERO.floor, 0).applyMatrix4(pivot.matrixWorld).y;
  studio.key.target.position.set(px, studio.catcher.position.y, 0);

  const k = ctx.width / ((box[2] - box[0]) * slot.width); // image pixels per CSS pixel
  const bx = slot.left + box[0] * slot.width;
  const by = slot.top + box[1] * slot.height;
  const bw = (box[2] - box[0]) * slot.width;
  const bh = (box[3] - box[1]) * slot.height;
  const width = Math.round(bw * k);
  const height = Math.round(bh * k);
  const centre = new THREE.Vector3(px, studio.catcher.position.y, 0);

  render(ctx.renderer, scene, camera, {
    width,
    height,
    samples: ctx.samples,
    view: { fullWidth: vp.w * k, fullHeight: vp.h * k, x: bx * k, y: by * k },
    onSample: (i, u, v) => {
      studio.jitter(u, v);
      studio.key.position.add(centre);
      studio.key.target.position.copy(centre);
      studio.key.updateMatrixWorld();
      studio.key.target.updateMatrixWorld();
      // Gaussian-ish tilt from two uniforms (Box-Muller): σ ≈ 0.7° along, 0.35° across.
      const r = Math.sqrt(-2 * Math.log(Math.max(1e-6, (i + 0.5) / ctx.samples)));
      const a = v * Math.PI * 2 + u;
      tilt.rotation.set(THREE.MathUtils.degToRad(0.7) * r * Math.cos(a), 0, THREE.MathUtils.degToRad(0.35) * r * Math.sin(a));
      tilt.updateMatrixWorld(true);
    },
  });
  await ctx.emit('images/mark/hero', { width, height });
  mirror.dispose();
}

/** One facet of the mark, alone and frontal, framed on the mark's full box (both share one box). */
export async function facetStills(ctx: Ctx): Promise<void> {
  for (const facet of ['upper', 'lower'] as const) {
    const studio = createStudio({ renderer: ctx.renderer, tone: 'dark', key: 'gradient', fov: FOV, floorSize: 10 });
    const { scene, camera } = studio;
    // Tilted a little towards the studio's top light, so the flat face of each facet carries the
    // same graphite-to-white gradient as the hero.
    scene.environmentRotation.set(Number(ctx.opts.tilt ?? 0.2), Number(ctx.opts.yaw ?? HERO.envYaw), 0);
    studio.catcher.visible = false;
    const { mark } = markModel('polishedTitanium', 'brushedPlatinum');
    mark[facet === 'upper' ? 'lower' : 'upper'].visible = false;
    scene.add(mark.group);
    // The mark's box (2 × 2.4) plus 8 % on every side, centred on the axis.
    const boxH = MARK_HEIGHT * 1.16;
    const boxW = 2 * 1.16 + 0.32;
    camera.aspect = boxW / boxH;
    camera.position.set(0, 0, CAMERA_Z);
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(boxH / 2 / CAMERA_Z));
    camera.updateProjectionMatrix();
    const width = ctx.width;
    const height = Math.round(width / camera.aspect);
    render(ctx.renderer, scene, camera, { width, height, samples: ctx.samples, onSample: (_i, u, v) => studio.jitter(u, v) });
    await ctx.emit(`images/mark/${facet}`, { width, height });
  }
}

const SPECIMENS: Array<[string, MaterialName]> = [
  ['polished', 'polishedTitanium'],
  ['brushed', 'brushedPlatinum'],
  ['glass', 'opticalGlass'],
  ['carbon', 'carbonFiber'],
  ['ceramic', 'ceramic'],
  ['matte', 'matteGraphite'],
];

/**
 * Per material: the studio turn that flatters it and the direct key light it needs. Polished metal
 * and glass only show what they reflect, so the studio turns until the softbox sits in their faces;
 * matte graphite and carbon need a key light to show their form at all.
 */
const SPECIMEN_LIGHT: Record<string, { yaw: number; tilt: number; key: number; exposure?: number }> = {
  polished: { yaw: -1.1, tilt: -0.18, key: 0.6 },
  brushed: { yaw: -0.55, tilt: -0.1, key: 0.6 },
  glass: { yaw: 0.45, tilt: -0.15, key: 0.4 },
  carbon: { yaw: -0.7, tilt: -0.12, key: 1.0 },
  ceramic: { yaw: -0.5, tilt: -0.05, key: 0.9 },
  matte: { yaw: -0.6, tilt: -0.1, key: 2.2 },
};

/** A soft light pool on a dark backdrop, as a texture: what glass refracts behind the mark. */
function poolTexture(edge: string, centre: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 110, 0, 128, 110, 150);
  grad.addColorStop(0, centre);
  grad.addColorStop(1, edge);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The mark in each material, three-quarter view, standing on the specimen bench (matte image, 5:6). */
export async function materialStills(ctx: Ctx, opts: { bench: string; pool: string }): Promise<void> {
  const only = ctx.opts.only?.split(',');
  for (const [id, material] of SPECIMENS) {
    if (only && !only.includes(id)) continue;
    const light = { ...SPECIMEN_LIGHT[id]! };
    if (ctx.opts.yaw) light.yaw = Number(ctx.opts.yaw);
    if (ctx.opts.tilt) light.tilt = Number(ctx.opts.tilt);
    if (ctx.opts.key) light.key = Number(ctx.opts.key);
    const studio = createStudio({
      renderer: ctx.renderer,
      tone: 'dark',
      key: 'gradient',
      accent: 0x1e2f66,
      fov: 24,
      light: { dir: [-0.55, 1, 0.6], spread: 16 },
      floorSize: 8,
      shadowOpacity: 0.82,
      keyIntensity: light.key,
    });
    const { scene, camera } = studio;
    scene.environmentRotation.set(light.tilt, light.yaw, 0);
    const { mark } = markModel(material, material);
    const holder = new THREE.Group();
    holder.add(mark.group);
    mark.group.position.y = 1.2; // foot on the bench
    holder.rotation.y = -0.42;
    scene.add(holder);
    // Glass needs something behind it to refract: the backdrop and its pool, colour pass only.
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: poolTexture(opts.bench, opts.pool), toneMapped: false }));
    backdrop.position.set(0, 2.2, -4);
    scene.add(backdrop);
    const aspect = 5 / 6;
    camera.aspect = aspect;
    camera.position.set(0, 1.75, 7.6);
    camera.lookAt(0, 1.22, 0);
    camera.updateProjectionMatrix();
    const width = ctx.width;
    const height = Math.round(width / aspect);
    render(ctx.renderer, scene, camera, {
      width,
      height,
      samples: ctx.samples,
      onSample: (_i, u, v) => studio.jitter(u, v),
      matte: { edge: opts.bench, centre: opts.pool, at: [0.5, 0.6], radius: 0.7, shadow: 0.62 },
      colourOnly: [backdrop],
      maskOnly: [studio.catcher],
    });
    await ctx.emit(`images/materials/${id}`, { width, height });
  }
}
