import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Offline rendering by accumulation: the scene is drawn N times with small random changes (a
 * sub-pixel camera offset, the shadow light moved across its area, the mirror tilted a little) and
 * the frames are averaged in a float buffer. Edges come out antialiased, shadows soft as under a
 * real softbox, and mirror reflections slightly blurred with distance, as on a polished floor.
 * Real-time rendering cannot afford this; a still image can.
 *
 * Two outputs:
 * - alpha: the object (and its reflection and shadow) on a transparent background, premultiplied;
 * - matte: an opaque image over a studio backdrop drawn in display colour, so its edges match the
 *   page colour exactly. It needs a second pass per sample (coverage and shadow), because glass
 *   only refracts something that is in the scene.
 */

/** Radical inverse in base `b`: low-discrepancy numbers in [0, 1). */
export function halton(i: number, b: number): number {
  let f = 1;
  let r = 0;
  let n = i;
  while (n > 0) {
    f /= b;
    r += f * (n % b);
    n = Math.floor(n / b);
  }
  return r;
}

export interface Matte {
  /** Backdrop colour at the image edges (sRGB hex): the colour of the page around the image. */
  edge: string;
  /** Colour at the centre of the light pool on the backdrop. */
  centre?: string;
  /** Centre of the pool in uv (0-1, y up) and its radius as a fraction of the image height. */
  at?: [number, number];
  radius?: number;
  /** How much the shadow darkens the backdrop, 0-1. */
  shadow?: number;
}

export interface RenderOptions {
  width: number;
  height: number;
  samples: number;
  /** Sub-window of a larger virtual viewport, in its pixels: the framing of the live scene. */
  view?: { fullWidth: number; fullHeight: number; x: number; y: number };
  /** Called before every sample, with the sample index and two low-discrepancy numbers. */
  onSample?: (i: number, u: number, v: number) => void;
  matte?: Matte;
  /** Drawn only in the colour pass: the backdrop that glass refracts. */
  colourOnly?: THREE.Object3D[];
  /** Drawn only in the coverage pass: the shadow catcher. */
  maskOnly?: THREE.Object3D[];
}

const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const HASH = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

const hex = (h: string) => new THREE.Color(h).convertLinearToSRGB(); // keep the sRGB numbers as written

export function render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, o: RenderOptions): void {
  const { width: w, height: h } = o;
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const frame = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
  const mask = o.matte ? new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }) : null;
  const accOpts = { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
  const acc = [new THREE.WebGLRenderTarget(w, h, accOpts), new THREE.WebGLRenderTarget(w, h, accOpts)];
  const accMask = o.matte ? [new THREE.WebGLRenderTarget(w, h, accOpts), new THREE.WebGLRenderTarget(w, h, accOpts)] : null;
  const mix = new THREE.ShaderMaterial({
    uniforms: { prev: { value: null }, cur: { value: null }, k: { value: 1 } },
    vertexShader: QUAD_VS,
    fragmentShader: /* glsl */ `
      uniform sampler2D prev;
      uniform sampler2D cur;
      uniform float k;
      varying vec2 vUv;
      void main() {
        vec4 a = texture2D(prev, vUv);
        vec4 b = texture2D(cur, vUv);
        gl_FragColor = a + (b - a) / k;
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(mix);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const swapped: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> = [];
  const maskOnly = new Set(o.maskOnly ?? []);
  const colourOnly = new Set(o.colourOnly ?? []);
  const setVisible = (set: Set<THREE.Object3D>, v: boolean) => {
    for (const x of set) x.visible = v;
  };
  renderer.setClearColor(0x000000, 0);
  const view = o.view ?? { fullWidth: w, fullHeight: h, x: 0, y: 0 };

  const accumulateInto = (target: THREE.WebGLRenderTarget, pair: THREE.WebGLRenderTarget[], i: number) => {
    mix.uniforms.prev!.value = pair[(i + 1) % 2]!.texture;
    mix.uniforms.cur!.value = target.texture;
    mix.uniforms.k!.value = i + 1;
    renderer.setRenderTarget(pair[i % 2]!);
    quad.render(renderer);
  };

  for (let i = 0; i < o.samples; i++) {
    const jx = halton(i + 1, 2) - 0.5;
    const jy = halton(i + 1, 3) - 0.5;
    camera.setViewOffset(view.fullWidth, view.fullHeight, view.x + jx, view.y + jy, w, h);
    o.onSample?.(i, halton(i + 1, 5), halton(i + 1, 7));

    setVisible(maskOnly, false);
    setVisible(colourOnly, true);
    renderer.setRenderTarget(frame);
    renderer.clear();
    renderer.render(scene, camera);
    accumulateInto(frame, acc, i);

    if (mask && accMask) {
      // Coverage pass: objects in flat white, the shadow catcher as it is, no backdrop.
      setVisible(colourOnly, false);
      setVisible(maskOnly, true);
      scene.traverse((x) => {
        const m = x as THREE.Mesh;
        if (m.isMesh && !maskOnly.has(m)) {
          swapped.push([m, m.material]);
          m.material = white;
        }
      });
      renderer.setRenderTarget(mask);
      renderer.clear();
      renderer.render(scene, camera);
      for (const [m, mat] of swapped) m.material = mat;
      swapped.length = 0;
      accumulateInto(mask, accMask, i);
      setVisible(maskOnly, false);
      setVisible(colourOnly, true);
    }
  }
  camera.clearViewOffset();

  const last = (o.samples - 1) % 2;
  const m = o.matte;
  const out = new THREE.ShaderMaterial({
    uniforms: {
      tColour: { value: acc[last]!.texture },
      tMask: { value: accMask ? accMask[last]!.texture : null },
      uEdge: { value: m ? hex(m.edge) : new THREE.Color() },
      uCentre: { value: m ? hex(m.centre ?? m.edge) : new THREE.Color() },
      uAt: { value: new THREE.Vector2(...(m?.at ?? [0.5, 0.5])) },
      uRadius: { value: m?.radius ?? 0.8 },
      uAspect: { value: new THREE.Vector2(w / h, 1) },
      uShadow: { value: m?.shadow ?? 0.55 },
    },
    defines: m ? { MATTE: '' } : {},
    vertexShader: QUAD_VS,
    fragmentShader: /* glsl */ `
      uniform sampler2D tColour;
      uniform sampler2D tMask;
      uniform vec3 uEdge;
      uniform vec3 uCentre;
      uniform vec2 uAt;
      uniform float uRadius;
      uniform vec2 uAspect;
      uniform float uShadow;
      varying vec2 vUv;
      ${HASH}
      void main() {
        vec4 c = texture2D(tColour, vUv);
        float d = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
      #ifdef MATTE
        vec4 k = texture2D(tMask, vUv);
        float cov = clamp(k.r, 0.0, 1.0);
        float sh = clamp((k.a - cov) / max(1.0 - cov, 1e-4), 0.0, 1.0);
        gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float pool = 1.0 - smoothstep(0.0, uRadius, length((vUv - uAt) * uAspect));
        vec3 bg = mix(uEdge, uCentre, pool * pool * (3.0 - 2.0 * pool));
        bg *= 1.0 - sh * uShadow;
        gl_FragColor = vec4(clamp(mix(bg, gl_FragColor.rgb, cov) + d, 0.0, 1.0), 1.0);
      #else
        float a = clamp(c.a, 0.0, 1.0);
        gl_FragColor = vec4(a > 1e-5 ? c.rgb / a : vec3(0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        a = clamp(a + d * step(0.004, a), 0.0, 1.0);
        gl_FragColor = vec4(clamp(gl_FragColor.rgb + d, 0.0, 1.0) * a, a);
      #endif
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  quad.material = out;
  renderer.setRenderTarget(null);
  renderer.clear();
  quad.render(renderer);

  quad.dispose();
  mix.dispose();
  out.dispose();
  white.dispose();
  frame.dispose();
  mask?.dispose();
  for (const t of [...acc, ...(accMask ?? [])]) t.dispose();
}
