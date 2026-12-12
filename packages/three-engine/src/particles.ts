import * as THREE from 'three';
import { seeded } from '@shinovare/motion-engine';

/**
 * GPU particle formation: every particle travels from a scattered start position to a
 * target on a shape. All motion runs in the vertex shader — one draw call, no CPU work per
 * particle per frame. `uProgress` 0→1 drives the formation with per-particle stagger.
 */
const vertexShader = /* glsl */ `
uniform float uProgress;
uniform float uTime;
uniform float uSize;
uniform float uPixelRatio;
uniform float uOpacity;
attribute vec3 aStart;
attribute float aDelay;
attribute float aScale;
attribute float aTint;
varying float vAlpha;
varying float vTint;

float easeOutCubic(float t) { return 1.0 - pow(1.0 - t, 3.0); }

void main() {
  float span = 0.55;
  float t = clamp((uProgress - aDelay * (1.0 - span)) / span, 0.0, 1.0);
  float e = easeOutCubic(t);
  float swirl = (1.0 - e) * (uTime * 0.25 + aDelay * 6.2831);
  vec3 start = vec3(
    aStart.x * cos(swirl) - aStart.z * sin(swirl),
    aStart.y,
    aStart.x * sin(swirl) + aStart.z * cos(swirl)
  );
  vec3 drift = vec3(sin(uTime * 0.7 + aDelay * 40.0), cos(uTime * 0.6 + aDelay * 31.0), sin(uTime * 0.5 + aDelay * 17.0));
  vec3 pos = mix(start, position, e) + drift * (0.06 * (1.0 - e) + 0.004);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * aScale * uPixelRatio * (1.0 / -mv.z) * (0.6 + 0.4 * e);
  vAlpha = uOpacity * mix(0.35, 1.0, e);
  vTint = aTint;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uAccent;
varying float vAlpha;
varying float vTint;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  gl_FragColor = vec4(mix(uColor, uAccent, vTint), a * vAlpha);
}`;

export interface Formation {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  update(progress: number, time: number, opacity?: number): void;
}

export function createFormation(targets: Float32Array, opts: { spread?: number; size?: number; color?: number; accent?: number; accentRatio?: number; seed?: number } = {}): Formation {
  const count = targets.length / 3;
  const rand = seeded(opts.seed ?? 11);
  const start = new Float32Array(count * 3);
  const delay = new Float32Array(count);
  const scale = new Float32Array(count);
  const tint = new Float32Array(count);
  const spread = opts.spread ?? 5;
  for (let i = 0; i < count; i++) {
    // Start on a thick spherical shell around the mark.
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = spread * (0.45 + rand() * 0.55);
    const s = Math.sqrt(1 - u * u);
    start[i * 3] = r * s * Math.cos(th);
    start[i * 3 + 1] = r * u * 0.7;
    start[i * 3 + 2] = r * s * Math.sin(th);
    // Formation sweeps along the seam diagonal: particles nearer the top-right arrive first.
    const tx = targets[i * 3]!;
    const ty = targets[i * 3 + 1]!;
    delay[i] = Math.min(1, Math.max(0, 0.5 - (tx * 0.83 + ty * 0.55) * 0.28 + (rand() - 0.5) * 0.25));
    scale[i] = 0.5 + rand() * rand() * 1.6;
    tint[i] = rand() < (opts.accentRatio ?? 0.12) ? 1 : 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(targets, 3));
  geo.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), spread * 1.5);

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uSize: { value: opts.size ?? 26 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: 1 },
      uColor: { value: new THREE.Color(opts.color ?? 0xe6e9ef) },
      uAccent: { value: new THREE.Color(opts.accent ?? 0x6b8fff) },
    },
  });
  const points = new THREE.Points(geo, material);
  return {
    points,
    material,
    update(progress, time, opacity = 1) {
      material.uniforms.uProgress!.value = progress;
      material.uniforms.uTime!.value = time;
      material.uniforms.uOpacity!.value = opacity;
    },
  };
}
