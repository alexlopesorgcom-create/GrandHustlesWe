import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

/*
 * Shared pieces of the Lab's product studios: a polished floor with a soft reflection, and a
 * contact shadow baked once from the products themselves. Distances are in scene units; `scale`
 * adapts the floor's falloffs to the size of the product (1 for the car, in metres).
 */

const FLOOR_SHADER = {
  name: 'StudioFloor',
  uniforms: {
    color: { value: null as THREE.Color | null },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: null as THREE.Matrix4 | null },
    strength: { value: 0.42 },
    blur: { value: 0.0042 },
    scale: { value: 1 },
    footprint: { value: new THREE.Vector2(1.9, 0.75) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vPos;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vPos = position.xy;
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float strength;
    uniform float blur;
    uniform float scale;
    uniform vec2 footprint;
    varying vec4 vUv;
    varying vec2 vPos;
    varying vec3 vWorld;
    vec3 tap(vec2 o, float lod) { return texture2DProjLodEXT(tDiffuse, vec4(vUv.xy + o * vUv.w, vUv.z, vUv.w), lod).rgb; }
    void main() {
      vec2 p = vPos / scale;
      float d = length(p * vec2(0.82, 1.0));
      vec3 c = color * (0.55 + 1.1 * exp(-d * d / 14.0));
      #ifndef NO_REFLECTION
        // A polished floor, not a mirror: it reflects more at grazing angles (Fresnel) and the
        // reflection blurs and fades away from the product.
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = 0.04 + 0.96 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
        float away = length(max(abs(p) - footprint, 0.0));
        float rad = blur * (1.0 + 3.0 * smoothstep(0.0, 2.5, away));
        // The reflection has mipmaps: sample the level whose texels match the blur, with four
        // offset taps to smooth the mip blocks.
        float lod = clamp(log2(max(rad * float(textureSize(tDiffuse, 0).x), 1.0)), 0.0, 6.0);
        vec3 r = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float a = float(i) * 1.5708 + 0.785;
          r += tap(vec2(cos(a), sin(a)) * rad * 0.5, lod) * 0.25;
        }
        c += r * strength * fres * (1.0 - smoothstep(1.5, 7.0, away));
      #endif
      gl_FragColor = vec4(c, 1.0 - smoothstep(FADE_FROM, FADE_TO, d));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export interface StudioFloor {
  floor: THREE.Mesh;
  /** Null where the floor does not reflect. */
  reflector: Reflector | null;
  /** Sizes the reflection to half the canvas: call it when the canvas resizes. */
  resize(): void;
}

/**
 * A round floor that fades out at its edge. Reflective, it draws the scene a second time from
 * below, at half the canvas resolution: cheaper, and softer, like a real polished floor.
 */
export function createStudioFloor(o: {
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  radius: number;
  color: number;
  reflective: boolean;
  /** Half extents of the product's footprint, in units of `scale`: the reflection is sharpest there. */
  footprint?: [number, number];
  scale?: number;
  strength?: number;
  blur?: number;
}): StudioFloor {
  const geo = new THREE.CircleGeometry(o.radius, 96);
  const scale = o.scale ?? 1;
  const defines = { FADE_FROM: ((o.radius * 0.42) / scale).toFixed(2), FADE_TO: ((o.radius * 0.98) / scale).toFixed(2), ...(o.reflective ? {} : { NO_REFLECTION: '' }) };
  let reflector: Reflector | null = null;
  let floor: THREE.Mesh;
  if (o.reflective) {
    reflector = new Reflector(geo, { clipBias: 0.002, textureWidth: 512, textureHeight: 512, color: o.color, multisample: 0, shader: FLOOR_SHADER });
    const rt = reflector.getRenderTarget().texture;
    rt.generateMipmaps = true;
    rt.minFilter = THREE.LinearMipmapLinearFilter;
    floor = reflector;
  } else {
    floor = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({ ...FLOOR_SHADER, uniforms: { ...THREE.UniformsUtils.clone(FLOOR_SHADER.uniforms), color: { value: new THREE.Color(o.color) }, textureMatrix: { value: new THREE.Matrix4() } } }),
    );
  }
  const mat = floor.material as THREE.ShaderMaterial;
  mat.defines = { ...mat.defines, ...defines };
  mat.uniforms.scale!.value = scale;
  if (o.footprint) (mat.uniforms.footprint!.value as THREE.Vector2).set(...o.footprint);
  if (o.strength !== undefined) mat.uniforms.strength!.value = o.strength;
  if (o.blur !== undefined) mat.uniforms.blur!.value = o.blur;
  mat.transparent = true;
  mat.needsUpdate = true;
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  const resize = () => {
    if (!reflector) return;
    const pr = o.renderer.getPixelRatio();
    reflector.getRenderTarget().setSize(Math.max(256, Math.round(o.canvas.clientWidth * pr * 0.5)), Math.max(160, Math.round(o.canvas.clientHeight * pr * 0.5)));
  };
  resize();
  return { floor, reflector, resize };
}

/**
 * A contact shadow made from the products themselves, once: the scene seen from the floor with a
 * depth material (darker the closer to the floor), blurred three times, laid on the floor as a
 * texture. `width` × `depth` is the area it covers, `height` how far up it looks.
 */
export function bakeContactShadow(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  o: { width: number; depth: number; height: number; hide?: THREE.Object3D[]; darkness?: number; blur?: number; centre?: [number, number] },
) {
  const W = o.width;
  const D = o.depth;
  const rt = new THREE.WebGLRenderTarget(512, Math.round((512 * D) / W));
  const rtBlur = new THREE.WebGLRenderTarget(rt.width, rt.height);
  rt.texture.generateMipmaps = rtBlur.texture.generateMipmaps = false;
  const [cx, cz] = o.centre ?? [0, 0];
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 0, o.height);
  cam.position.set(cx, 0, cz);
  cam.rotation.x = Math.PI / 2;
  cam.updateMatrixWorld();
  const depth = new THREE.MeshDepthMaterial();
  const darkness = o.darkness ?? 1.35;
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.darkness = { value: darkness };
    shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 1.6 ) * darkness );')}`;
  };
  depth.depthTest = false;
  depth.depthWrite = false;
  const prevTarget = renderer.getRenderTarget();
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  const hidden = o.hide ?? [];
  for (const h of hidden) h.visible = false;
  scene.overrideMaterial = depth;
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  scene.overrideMaterial = null;
  for (const h of hidden) h.visible = true;
  const hMat = new THREE.ShaderMaterial({ ...HorizontalBlurShader, uniforms: THREE.UniformsUtils.clone(HorizontalBlurShader.uniforms), depthTest: false });
  const vMat = new THREE.ShaderMaterial({ ...VerticalBlurShader, uniforms: THREE.UniformsUtils.clone(VerticalBlurShader.uniforms), depthTest: false });
  const quad = new FullScreenQuad(hMat);
  const k = o.blur ?? 1;
  for (const amount of [3.2, 1.4, 0.6]) {
    quad.material = hMat;
    hMat.uniforms.tDiffuse!.value = rt.texture;
    hMat.uniforms.h!.value = (amount * k) / 256;
    renderer.setRenderTarget(rtBlur);
    quad.render(renderer);
    quad.material = vMat;
    vMat.uniforms.tDiffuse!.value = rtBlur.texture;
    vMat.uniforms.v!.value = (amount * k) / 256;
    renderer.setRenderTarget(rt);
    quad.render(renderer);
  }
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClear, prevAlpha);
  quad.dispose();
  hMat.dispose();
  vMat.dispose();
  depth.dispose();
  rtBlur.dispose();
  // Seen from below, the image's top is +z; the plane's top (v = 1) lies towards -z: flip it.
  const plane = new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2);
  const uv = plane.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, depthWrite: false }));
  mesh.position.set(cx, 0.0015, cz);
  mesh.renderOrder = -1;
  return { mesh, dispose: () => rt.dispose() };
}
