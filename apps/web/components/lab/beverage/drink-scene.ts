import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage } from '@shinovare/three-engine';
import { Spring, type PerformanceTier } from '@shinovare/motion-engine';
import { BOTANICALS, tonicColour, type BotanicalId, type TonicColour, type TonicConfig } from '@/lib/lab/beverage';
import { createStudioFloor } from '../studio3d';
import { GLASS as DRAWN } from './geometry';

/*
 * Brote in 3D: the tonic in a highball glass on a bar counter, and its bottle. Everything is
 * procedural: no models, images or fonts are downloaded.
 *
 * How the drink is drawn. The liquid refracts what is behind it (three's transmission pass), but
 * its colour comes from the real distance the light travels through it: the shader traces each
 * ray through the glass's cone analytically, so the drink is deep in the middle and light at the
 * edges, and the ice and the fruit pressed against the glass shorten that distance. Behind the
 * glass there is a light card, as in a drinks studio, that only the transmission pass sees: the
 * drink glows while the wall stays dark. The glass itself is blended over the drink: reflections
 * at full strength, condensation below the level, a heavy base that carries the drink's colour.
 *
 * Units are decimetres: the drawing's units divided by 300.
 */

export interface DrinkLabel {
  base: string;
  botanicals: string;
  name: string;
  line: string;
  code: string;
}

export interface DrinkSceneOptions {
  tier: PerformanceTier;
  reduced: boolean;
  config: TonicConfig;
  label: DrinkLabel;
  /**
   * The bottle alone, as a product still for La línea Brote (scripts/lab-posters.mjs reel): no
   * room, counter or glass; the drink lit from behind over a dark flag, the glass above it clear.
   */
  isolate?: boolean;
  /** The drink's colour, in place of the one its recipe mixes (a flavour of the line). */
  tint?: TonicColour;
}

export interface DrinkScene {
  ready: Promise<void>;
  setConfig(c: TonicConfig, label: DrinkLabel): void;
  setReduced(r: boolean): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const U = 1 / 300;
const deg = THREE.MathUtils.degToRad;

// The glass: a heavy-based highball, the size of the drawing's.
const GX = -0.34;
const GZ = 0.04;
const G_H = (DRAWN.baseY - DRAWN.rimY) * U;
const R_BASE = DRAWN.baseHalf * U;
const R_RIM = DRAWN.rimHalf * U;
const WALL = 0.024;
const FOOT = 0.115;
const RK = (R_RIM - R_BASE) / G_H;
/** Inner radius of the wall at height y is R0 + RK * y. */
const R0 = R_BASE - WALL;
const rIn = (y: number) => R0 + RK * y;
const Y0 = FOOT + 0.002;
const levelFor = (n: number) => (DRAWN.baseY - (DRAWN.surface - DRAWN.rise * n)) * U;
const MENISCUS = 0.011;

// The bottle: a 330 ml mixer bottle behind the glass, to the right.
const BX = 0.55;
const BZ = -0.5;
const B_R = 0.3;
const B_SHOULDER = 0.98;
const B_NECK_Y = 1.38;
const B_NECK_R = 0.13;
const B_LIP = 1.75;
const B_FILL = 1.47;
const B_WALL = 0.03;

// Camera: a long lens, a little above the counter.
const FOV = 20;
const AZ = deg(4);
const EL = deg(7.5);
const TARGET = new THREE.Vector3(0.06, 0.9, -0.16);
const FIT_W = 0.9;
const FIT_H = 1.04;

// Motion, as in the drawing.
const SLOSH = { stiffness: 90, damping: 4.6, mass: 1 };
const LEVEL = { stiffness: 60, damping: 13, mass: 1 };
const DROP = { stiffness: 210, damping: 15, mass: 1 };
const LIFT = { stiffness: 120, damping: 17, mass: 1 };
const DROP_FROM = 1.25;
const LIFT_TO = 1.5;
const clampKick = (v: number) => Math.max(-1.3, Math.min(1.3, v));

/**
 * How much of each colour the drink absorbs per decimetre, from the colour and opacity the drawing
 * gives it. Over the reference path (about the glass's width) the drink keeps its own hue, with the
 * strongest channel kept best; the opacity sets how deep the whole colour goes. Beer's law does the
 * rest: thin parts are light, thick parts deep, as in a real glass.
 */
const L_REF = 0.55;
function absorption(hex: string, opacity: number, out: THREE.Vector3) {
  const c = new THREE.Color(hex);
  const m = Math.max(c.r, c.g, c.b, 1e-4);
  const k = (v: number) => -Math.log(Math.max(1e-5, Math.max(v / m, 1e-4) ** (1.25 * opacity) * m ** (1.4 * opacity))) / L_REF;
  return out.set(k(c.r), k(c.g), k(c.b));
}
/** Light that has crossed `len` decimetres of drink. */
const through = (sigma: THREE.Vector3, len: number, out: THREE.Color) => out.setRGB(Math.exp(-sigma.x * len), Math.exp(-sigma.y * len), Math.exp(-sigma.z * len));

/** Clouding of each base: light scattered inside the drink rather than passed through. */
const HAZE: Record<TonicConfig['base'], number> = { spring: 0, greentea: 0.07, hibiscus: 0.02, yerba: 0.13 };

/* Pseudo-random numbers with a seed, so every load looks the same. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------------------------------------
 * Light: the studio the reflections see, and the room the camera sees.
 * --------------------------------------------------------------------------------------------- */

/** A bar at dusk: deep green, two tall strip lights behind, a soft box front left, a panel above. */
function barStudio(renderer: THREE.WebGLRenderer, size: number): THREE.Texture {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(30, 96, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vP;
        float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }
        void main() {
          vec3 d = normalize(vP);
          float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
          // 0 towards the camera, 90 to its right, 180 behind the glass.
          float az = degrees(atan(d.x, d.z));
          vec3 c = mix(vec3(0.005, 0.011, 0.007), vec3(0.018, 0.032, 0.022), smoothstep(-10.0, 70.0, el));
          // Two tall strips behind, left and right: the bright lines down the edges of the glass.
          c += vec3(6.5, 6.4, 6.2) * (band(az, 112.0, 122.0, 1.5) + band(az, -122.0, -112.0, 1.5)) * band(el, -6.0, 55.0, 4.0);
          // The key: a large soft box in front, to the left, for the label and the fruit.
          c += vec3(1.3, 1.25, 1.16) * band(az, -64.0, -16.0, 11.0) * band(el, 0.0, 48.0, 10.0);
          // A narrow strip in front, to the left: the long highlight down the front of the glass.
          c += vec3(5.5, 5.4, 5.2) * band(az, -33.0, -28.0, 1.2) * band(el, -4.0, 40.0, 3.0);
          // A dim fill on the right.
          c += vec3(0.22, 0.25, 0.23) * band(az, 18.0, 64.0, 12.0) * band(el, -6.0, 32.0, 10.0);
          // A panel overhead: the shine on the drink's surface and on the ice.
          vec2 p = d.xz / max(d.y, 0.05);
          c += vec3(2.3, 2.25, 2.15) * band(p.x, -0.75, 0.75, 0.22) * band(p.y, -0.55, 0.25, 0.16) * step(0.0, d.y);
          // The bar's warm light, low behind.
          c += vec3(1.15, 0.82, 0.5) * band(abs(az), 148.0, 181.0, 12.0) * band(el, -3.0, 20.0, 6.0);
          // The counter.
          c = mix(c, vec3(0.006, 0.014, 0.009), smoothstep(-0.01, -0.05, d.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  env.add(room);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.008, 0.1, 100, { size });
  pmrem.dispose();
  room.geometry.dispose();
  (room.material as THREE.Material).dispose();
  return rt.texture;
}

/*
 * The room the camera sees: the bar's back wall, deep green, a warm pool of light behind the glass
 * and, far behind, the bar's own lights out of focus. In the transmission pass only (tone mapping
 * is off there), a light card stands behind the glass and another behind the bottle, cut at the
 * drink's surface as a photographer cuts a flag: the drink glows, while the ice above it stays clear
 * and the wall around the glass stays dark.
 */
const ROOM_SHADER = {
  uniforms: {
    uCard: { value: 0 },
    uView: { value: new THREE.Vector3(0, 0, -1) },
    uGlassDir: { value: new THREE.Vector3(0, 0, -1) },
    uGlassTop: { value: 0.1 },
    uBottleDir: { value: new THREE.Vector3(0, 0, -1) },
    uBottleTop: { value: 0.1 },
    uCardGain: { value: 1 },
    uCardWide: { value: 1 },
    uIsolate: { value: 0 },
    uBottleHalf: { value: 0.03 },
  },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `
    uniform float uCard;
    uniform vec3 uView;
    uniform vec3 uGlassDir;
    uniform float uGlassTop;
    uniform vec3 uBottleDir;
    uniform float uBottleTop;
    uniform float uCardGain;
    uniform float uCardWide;
    uniform float uIsolate;
    uniform float uBottleHalf;
    varying vec3 vW;
    // Angular coordinates of d around a direction: right and up, in radians (nearly).
    vec2 around(vec3 d, vec3 dir) {
      vec3 right = normalize(cross(dir, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, dir);
      return vec2(dot(d, right), dot(d, up)) * step(0.0, dot(d, dir));
    }
    float glow(vec2 q, vec2 size) { q /= size; return exp(-dot(q, q)); }
    // A light card, narrower than the glass: a cylinder of drink is a lens that shows only the middle
    // third of what is behind it, so the card lights the middle of the drink and its sides stay deep.
    // It fades out just above the surface, enough to light the ice from behind.
    float card(vec2 q, float halfW, float bottom, float top) {
      float x = q.x / halfW;
      return exp(-1.2 * x * x) * smoothstep(bottom - 0.05, bottom + 0.05, q.y) * smoothstep(top + 0.011, top - 0.002, q.y);
    }
    // Out-of-focus lights: a soft disc with a slightly brighter rim, like a lens renders them.
    float bokeh(vec2 q, vec2 c, float r) {
      float d = length(q - c) / r;
      return smoothstep(1.0, 0.9, d) * (0.75 + 0.25 * smoothstep(0.55, 0.95, d));
    }
    void main() {
      vec3 d = normalize(vW - cameraPosition);
      if (uIsolate > 0.5) {
        // The bottle alone: the camera sees no room (the page draws what is behind the still), and
        // what the bottle refracts is its card over a dark flag cut at the drink's surface, opaque
        // below it, so the drink keeps its colour, and nearly clear above it, so the empty glass does.
        if (uCard < 0.5) discard;
        vec2 bq = around(d, uBottleDir);
        float flag = smoothstep(uBottleHalf * 1.35, uBottleHalf * 1.05, abs(bq.x)) * step(-0.2, bq.y);
        float below = smoothstep(uBottleTop + 0.006, uBottleTop - 0.006, bq.y);
        vec3 lit = vec3(0.0045) + vec3(1.25, 1.19, 1.08) * (0.8 + 0.3 * smoothstep(0.05, -0.1, bq.y)) * card(bq, mix(0.0062, 0.0125, uCardWide), -0.16, uBottleTop) * uCardGain;
        gl_FragColor = vec4(lit, flag * mix(0.14, 1.0, below));
        return;
      }
      vec2 v = around(d, uView);
      vec3 c = mix(vec3(0.0032, 0.0085, 0.0052), vec3(0.0085, 0.0175, 0.0115), smoothstep(-0.12, 0.2, v.y));
      // The warm pool of light on the wall behind the glass and the bottle.
      c += vec3(0.04, 0.031, 0.019) * glow(around(d, uGlassDir), vec2(0.17, 0.12));
      c += vec3(0.016, 0.014, 0.01) * glow(around(d, uBottleDir), vec2(0.12, 0.16));
      // The bar's lights, far behind and out of focus.
      vec3 amber = vec3(0.06, 0.037, 0.016);
      c += amber * bokeh(v, vec2(-0.205, 0.135), 0.026);
      c += amber * 0.7 * bokeh(v, vec2(-0.155, 0.168), 0.018);
      c += amber * 0.55 * bokeh(v, vec2(0.012, 0.172), 0.022);
      c += vec3(0.024, 0.042, 0.028) * bokeh(v, vec2(0.198, 0.128), 0.03);
      c += amber * 0.8 * bokeh(v, vec2(0.235, 0.05), 0.02);
      c += amber * 0.45 * bokeh(v, vec2(-0.25, 0.04), 0.017);
      // The lens darkens the corners a little.
      c *= 1.0 - 0.5 * smoothstep(0.12, 0.34, length(v * vec2(0.8, 1.0)));
      if (uCard > 0.5) {
        // Brighter low down, as a card lit from below: the drink is lightest near the foot.
        vec2 g = around(d, uGlassDir);
        // A deep drink takes a wide card and glows; a clear one, a narrow strip that draws a line of light.
        vec3 cards = vec3(1.7, 1.62, 1.48) * (0.8 + 0.3 * smoothstep(0.05, -0.1, g.y)) * card(g, mix(0.0075, 0.0155, uCardWide), -0.16, uGlassTop);
        vec2 b = around(d, uBottleDir);
        cards += vec3(1.25, 1.19, 1.08) * (0.8 + 0.3 * smoothstep(0.05, -0.1, b.y)) * card(b, mix(0.0062, 0.0125, uCardWide), -0.16, uBottleTop);
        c += cards * uCardGain;
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/* ------------------------------------------------------------------------------------------------
 * The liquid: its shape follows the surface's tilt in the vertex shader; its colour is the light
 * that crosses it, by Beer's law over the distance traced through the glass.
 * --------------------------------------------------------------------------------------------- */

const LIQUID_VERTEX = /* glsl */ `
  uniform float uLevel;
  uniform float uSlope;
  uniform float uMenisc;
  attribute vec3 aLiq;
  varying float vCap;
  float dkSurf(vec2 xz) { return uLevel - uSlope * xz.x; }
  float dkR(float y) { return ${R0.toFixed(5)} + ${RK.toFixed(6)} * y; }
  // aLiq: angle round the glass, height (side) or radius (surface) from 0 to 1, and which part.
  vec3 dkPoint(vec3 a, out vec3 nrm) {
    vec2 dir = vec2(cos(a.x), sin(a.x));
    float yE = dkSurf(dir * dkR(uLevel));
    yE = dkSurf(dir * dkR(yE));
    float rE = dkR(yE) - 0.0015;
    if (a.z < 0.5) {
      float y = mix(${Y0.toFixed(4)}, yE + uMenisc, a.y);
      float r = dkR(y) - 0.0015;
      nrm = normalize(vec3(dir.x, -${RK.toFixed(6)}, dir.y));
      return vec3(dir.x * r, y, dir.y * r);
    }
    // The surface, which curls up against the glass (the meniscus).
    float rho = a.y;
    vec2 xz = dir * rE * rho;
    float u = clamp((rho - 0.9) / 0.1, 0.0, 1.0);
    float s = u * u * (3.0 - 2.0 * u);
    float m = uMenisc * s * s;
    float dm = uMenisc * 2.0 * s * 6.0 * u * (1.0 - u) / (0.1 * rE);
    nrm = normalize(vec3(uSlope - dm * dir.x, 1.0, -dm * dir.y));
    return vec3(xz.x, dkSurf(xz) + m, xz.y);
  }
`;

const LIQUID_FRAGMENT = /* glsl */ `
  uniform float uLevel;
  uniform float uSlope;
  uniform vec2 uAxis;
  uniform vec4 uLime;
  uniform vec4 uCuke;
  uniform mat4 uIce[3];
  uniform vec3 uIceHalf[3];
  uniform vec3 uIceGlow;
  uniform float uHaze;
  uniform vec3 uSigma;
  varying float vCap;
  const float DK_R0 = ${R0.toFixed(5)};
  const float DK_RK = ${RK.toFixed(6)};
  const float DK_Y0 = ${Y0.toFixed(4)};
  float dkWrap(float a) { return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
  // Distance along d from q (relative to the glass axis) to where the ray leaves the drink: the
  // inside of the wall (a cone), the bottom, or the surface.
  float dkPath(vec3 q, vec3 d) {
    float rq = DK_R0 + DK_RK * q.y;
    float A = d.x * d.x + d.z * d.z - DK_RK * DK_RK * d.y * d.y;
    float B = 2.0 * (q.x * d.x + q.z * d.z - DK_RK * d.y * rq);
    float C = q.x * q.x + q.z * q.z - rq * rq;
    float t = 1.0;
    float disc = B * B - 4.0 * A * C;
    if (A > 1e-5 && disc > 0.0) {
      float tw = (-B + sqrt(disc)) / (2.0 * A);
      if (tw > 1e-4) t = min(t, tw);
    }
    float den = d.y + uSlope * d.x;
    if (den > 1e-4) {
      float tt = (uLevel - q.y - uSlope * q.x) / den;
      if (tt > 1e-3) t = min(t, tt);
    }
    if (d.y < -1e-4) {
      float tb = (DK_Y0 - q.y) / d.y;
      if (tb > 1e-4) t = min(t, tb);
    }
    return t;
  }
  // Fruit pressed against the glass is seen directly, through a film of drink: here the drink
  // leaves a hole for it (a little smaller than the fruit, so no gap shows at its edge).
  bool dkPressed(vec3 q) {
    float th = atan(q.z, q.x);
    float rr = DK_R0 + DK_RK * q.y;
    if (uLime.w > 0.5) {
      vec2 o = vec2(dkWrap(th - uLime.x) * rr, q.y - uLime.y);
      if (dot(o, o) < uLime.z * uLime.z) return true;
    }
    if (uCuke.w > 0.0) {
      vec2 o = vec2(dkWrap(th - uCuke.x) * rr, q.y - uCuke.y);
      if (abs(o.x) < uCuke.z && abs(o.y) < uCuke.w) return true;
    }
    return false;
  }
  // How much of the path runs through the ice, and how close it passes to an edge of a cube.
  float dkIce(vec3 p, vec3 d, float tMax, out float edge) {
    float len = 0.0;
    edge = 0.0;
    for (int i = 0; i < 3; i++) {
      vec3 o = (uIce[i] * vec4(p, 1.0)).xyz;
      vec3 r = mat3(uIce[i]) * d;
      vec3 h = uIceHalf[i];
      vec3 inv = 1.0 / (r + vec3(1e-6));
      vec3 t0 = (-h - o) * inv;
      vec3 t1 = (h - o) * inv;
      vec3 lo = min(t0, t1);
      vec3 hi = max(t0, t1);
      float a = max(max(max(lo.x, lo.y), lo.z), 0.0);
      float b = min(min(min(hi.x, hi.y), hi.z), tMax);
      if (b > a) {
        len += b - a;
        vec3 e = h - abs(o + r * a);
        float m1 = min(min(e.x, e.y), e.z);
        float m3 = max(max(e.x, e.y), e.z);
        float m2 = e.x + e.y + e.z - m1 - m3;
        edge = max(edge, exp(-m2 / 0.0045));
      }
    }
    return len;
  }
`;

const LIQUID_TRANSMISSION = /* glsl */ `
  #ifdef USE_TRANSMISSION
    material.transmission = transmission * (1.0 - uHaze);
    material.transmissionAlpha = 1.0;
    vec3 dkP = vWorldPosition;
    vec3 dkV = normalize(cameraPosition - dkP);
    vec3 dkN = transformNormalByInverseViewMatrix(normal, viewMatrix);
    vec3 dkD = normalize(refract(-dkV, dkN, 1.0 / ior));
    vec3 dkQ = dkP - vec3(uAxis.x, 0.0, uAxis.y);
    if (vCap < 0.5 && dkPressed(dkQ)) discard;
    float dkLen = dkPath(dkQ, dkD);
    float dkEdge;
    float dkIceLen = dkIce(dkP, dkD, dkLen, dkEdge);
    vec4 dkClip = projectionMatrix * viewMatrix * vec4(dkP + dkD * dkLen, 1.0);
    vec2 dkUv = dkClip.xy / dkClip.w * 0.5 + 0.5;
    vec3 dkSeen = getTransmissionSample(dkUv, material.roughness, ior).rgb;
    vec3 dkT = exp(-uSigma * max(dkLen - dkIceLen, 0.0));
    vec3 dkF = EnvironmentBRDF(dkN, dkV, material.specularColorBlended, material.specularF90, material.roughness);
    vec3 dkLight = (1.0 - dkF) * dkT * (dkSeen + uIceGlow * dkEdge);
    totalDiffuse = mix(totalDiffuse, dkLight, material.transmission);
  #endif
`;

/** The liquid's mesh: angles, heights and radii only; the vertex shader places them. */
function liquidTemplate(): THREE.BufferGeometry {
  const N = 112;
  const M = 22;
  const RHO = [0, 0.2, 0.4, 0.58, 0.72, 0.82, 0.89, 0.93, 0.955, 0.972, 0.985, 0.994, 1];
  const a: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) a.push((i / N) * TAU, j / M, 0);
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const v = j * (N + 1) + i;
      idx.push(v, v + N + 1, v + 1, v + 1, v + N + 1, v + N + 2);
    }
  const cap = (M + 1) * (N + 1);
  for (const rho of RHO) for (let i = 0; i <= N; i++) a.push((i / N) * TAU, rho, 1);
  for (let k = 0; k < RHO.length - 1; k++)
    for (let i = 0; i < N; i++) {
      const v = cap + k * (N + 1) + i;
      idx.push(v, v + 1, v + N + 1, v + 1, v + N + 2, v + N + 1);
    }
  const count = a.length / 3;
  const pos = new Float32Array(count * 3);
  const L0 = levelFor(2);
  for (let i = 0; i < count; i++) {
    const th = a[i * 3]!;
    const t = a[i * 3 + 1]!;
    const side = a[i * 3 + 2]! < 0.5;
    const y = side ? Y0 + (L0 - Y0) * t : L0;
    const r = side ? rIn(y) : rIn(L0) * t;
    pos.set([Math.cos(th) * r, y, Math.sin(th) * r], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aLiq', new THREE.BufferAttribute(new Float32Array(a), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/* ------------------------------------------------------------------------------------------------
 * Shapes
 * --------------------------------------------------------------------------------------------- */

/** Points round a corner, for lathe profiles: from `a` towards the corner `c`, then towards `b`. */
function fillet(a: THREE.Vector2, c: THREE.Vector2, b: THREE.Vector2, r: number, n = 5): THREE.Vector2[] {
  const da = a.clone().sub(c).normalize();
  const db = b.clone().sub(c).normalize();
  const p0 = c.clone().addScaledVector(da, r);
  const p1 = c.clone().addScaledVector(db, r);
  const out: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // Quadratic Bézier through the corner: close to a round fillet for small radii.
    const q0 = p0.clone().lerp(c, t);
    const q1 = c.clone().lerp(p1, t);
    out.push(q0.lerp(q1, t));
  }
  return out;
}

/** The highball: outside, the round rim, the inside, the thick base. */
function glassProfile(): THREE.Vector2[] {
  const v = (r: number, y: number) => new THREE.Vector2(r, y);
  const pts: THREE.Vector2[] = [v(0, 0.004), v(R_BASE - 0.05, 0.0012)];
  pts.push(...fillet(v(R_BASE - 0.05, 0.0012), v(R_BASE, 0), v(R_RIM, G_H), 0.012));
  const top = G_H - WALL / 2;
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    pts.push(v(R_RIM - WALL / 2 + Math.cos(a) * (WALL / 2), top + Math.sin(a) * (WALL / 2)));
  }
  pts.push(...fillet(v(rIn(top), top), v(rIn(FOOT), FOOT), v(0, FOOT + 0.004), 0.016));
  pts.push(v(0, FOOT + 0.004));
  return pts;
}

/** Radius of the bottle at height y: base, body, a shoulder that eases into the neck, the neck. */
function bottleRadius(y: number, inset: number) {
  if (y <= B_SHOULDER) return B_R - inset;
  if (y >= B_NECK_Y) return B_NECK_R - inset;
  const t = (y - B_SHOULDER) / (B_NECK_Y - B_SHOULDER);
  return B_NECK_R + (B_R - B_NECK_R) * Math.cos((t * Math.PI) / 2) ** 2 - inset;
}

function bottleProfile(): THREE.Vector2[] {
  const v = (r: number, y: number) => new THREE.Vector2(r, y);
  const pts: THREE.Vector2[] = [v(0, 0.012), v(B_R - 0.04, 0)];
  pts.push(...fillet(v(B_R - 0.04, 0), v(B_R, 0), v(B_R, B_SHOULDER), 0.03));
  for (let i = 1; i <= 16; i++) {
    const y = B_SHOULDER + ((B_NECK_Y - B_SHOULDER) * i) / 16;
    pts.push(v(bottleRadius(y, 0), y));
  }
  // The neck and the bead the crown cap grips.
  pts.push(v(B_NECK_R, B_LIP - 0.09), v(B_NECK_R + 0.012, B_LIP - 0.075), v(B_NECK_R + 0.015, B_LIP - 0.045), v(B_NECK_R + 0.012, B_LIP - 0.012), v(B_NECK_R, B_LIP));
  const inR = B_NECK_R - B_WALL;
  pts.push(v(inR + 0.006, B_LIP), v(inR, B_LIP - 0.01));
  for (let i = 16; i >= 0; i--) {
    const y = B_SHOULDER + ((B_NECK_Y - B_SHOULDER) * i) / 16;
    pts.push(v(bottleRadius(y, B_WALL), y));
  }
  pts.push(...fillet(v(B_R - B_WALL, B_SHOULDER), v(B_R - B_WALL, 0.07), v(0, 0.085), 0.03));
  pts.push(v(0, 0.085));
  return pts;
}

function bottleLiquidProfile(): THREE.Vector2[] {
  const v = (r: number, y: number) => new THREE.Vector2(r, y);
  const g = B_WALL + 0.002;
  const pts: THREE.Vector2[] = [v(0, 0.088), v(B_R - g - 0.03, 0.074)];
  pts.push(...fillet(v(B_R - g - 0.03, 0.074), v(B_R - g, 0.074), v(B_R - g, B_SHOULDER), 0.028));
  for (let i = 1; i <= 16; i++) {
    const y = B_SHOULDER + ((Math.min(B_FILL, B_NECK_Y) - B_SHOULDER) * i) / 16;
    pts.push(v(bottleRadius(y, g), y));
  }
  pts.push(v(bottleRadius(B_FILL, g), B_FILL), v(0, B_FILL));
  return pts;
}

/** The crown cap: a shallow dome and a crimped skirt. */
function crownGeometry(): THREE.BufferGeometry {
  const v = (r: number, y: number) => new THREE.Vector2(r, y);
  const R = B_NECK_R + 0.032;
  const pts = [v(0, 0.07), v(R - 0.03, 0.068), ...fillet(v(R - 0.03, 0.068), v(R, 0.064), v(R + 0.004, 0.0), 0.012), v(R + 0.004, 0.0), v(R - 0.01, -0.004)];
  const g = new THREE.LatheGeometry(pts, 126);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (y > 0.05) continue;
    const a = Math.atan2(x, z);
    const k = 1 + 0.07 * (0.5 + 0.5 * Math.cos(21 * a)) * THREE.MathUtils.smoothstep(0.05, 0.01, y);
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  g.translate(0, B_LIP - 0.04, 0);
  return g;
}

/** A disc lying on the glass's inner wall, curved to it: the lime wheel, the cucumber ribbon. */
function onWall(g: THREE.BufferGeometry, theta: number, y0: number, tilt: number, thickness: number, gap: number, wave = 0) {
  const p = g.getAttribute('position');
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i);
    const ly = p.getY(i);
    const lz = p.getZ(i);
    const u = lx * c - ly * s;
    const v = lx * s + ly * c;
    const y = y0 + v;
    const R = rIn(y) - gap + (lz - thickness / 2) - wave * (0.5 + 0.5 * Math.sin(v * 21));
    const a = theta - u / rIn(y0);
    p.setXYZ(i, Math.cos(a) * R, y, Math.sin(a) * R);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A slice of fruit: a short cylinder whose rim samples the edge of its face texture (the rind or
 * the skin), so the whole slice is one material and one draw.
 */
function discGeometry(r: number, t: number, segments: number, rimV: number) {
  const g = new THREE.CylinderGeometry(r, r, t, segments, 1);
  const side = g.groups[0]!;
  const index = g.getIndex()!;
  const uv = g.getAttribute('uv');
  for (let k = side.start; k < side.start + side.count; k++) uv.setXY(index.getX(k), 0.5, rimV);
  g.clearGroups();
  return g;
}

/* ------------------------------------------------------------------------------------------------
 * Textures, drawn once on canvases
 * --------------------------------------------------------------------------------------------- */

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A citrus wheel seen face on: rind, pith, segments full of juice vesicles. */
function citrusTexture(kind: 'lime' | 'grapefruit') {
  const lime = kind === 'lime';
  return canvasTexture(512, 512, (ctx) => {
    const random = rng(lime ? 11 : 23);
    const c = 256;
    const pal = lime
      ? { rind: ['#2f5a14', '#5e8f22'], pith: '#eef2cf', flesh: ['#b6d050', '#d9e98d'], vesicle: ['#a9c63e', '#e4f0a6'], core: '#f0f5d6' }
      : { rind: ['#d4703a', '#f0a060'], pith: '#fde7d3', flesh: ['#e2483d', '#f58873'], vesicle: ['#cf3a33', '#fbb0a0'], core: '#fde3d2' };
    const rindR = 252;
    const pithR = lime ? 232 : 226;
    const fleshR = lime ? 222 : 210;
    let grad = ctx.createRadialGradient(c, c, pithR, c, c, rindR);
    grad.addColorStop(0, pal.rind[1]!);
    grad.addColorStop(1, pal.rind[0]!);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, rindR, 0, TAU);
    ctx.fill();
    ctx.fillStyle = pal.pith;
    ctx.beginPath();
    ctx.arc(c, c, pithR, 0, TAU);
    ctx.fill();
    const n = lime ? 10 : 12;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU + 0.025;
      const a1 = ((k + 1) / n) * TAU - 0.025;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(c + Math.cos((a0 + a1) / 2) * 16, c + Math.sin((a0 + a1) / 2) * 16);
      ctx.arc(c, c, fleshR, a0, a1);
      ctx.closePath();
      grad = ctx.createRadialGradient(c, c, 10, c, c, fleshR);
      grad.addColorStop(0, pal.flesh[1]!);
      grad.addColorStop(1, pal.flesh[0]!);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();
      // Vesicles: small teardrops pointing to the centre.
      for (let i = 0; i < 70; i++) {
        const a = a0 + random() * (a1 - a0);
        const r = 26 + random() * (fleshR - 30);
        const x = c + Math.cos(a) * r;
        const y = c + Math.sin(a) * r;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = random() < 0.5 ? pal.vesicle[0]! : pal.vesicle[1]!;
        ctx.globalAlpha = 0.28 + random() * 0.35;
        ctx.beginPath();
        ctx.ellipse(0, 0, 9 + random() * 10, 2.6 + random() * 2.2, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(c, c, lime ? 16 : 20, 0, TAU);
    ctx.fill();
  });
}

/** A ribbon peeled along a cucumber: a thin dark skin at each edge, pale flesh, the seed bed in the middle. */
function cucumberTexture() {
  return canvasTexture(256, 1024, (ctx) => {
    const random = rng(5);
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#1f3f17');
    g.addColorStop(0.035, '#3d6a28');
    g.addColorStop(0.07, '#8fbb62');
    g.addColorStop(0.16, '#cde5a3');
    g.addColorStop(0.5, '#d9edb6');
    g.addColorStop(0.84, '#cde5a3');
    g.addColorStop(0.93, '#8fbb62');
    g.addColorStop(0.965, '#3d6a28');
    g.addColorStop(1, '#1f3f17');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1024);
    // Fine fibres along the ribbon.
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(120, 160, 80, 0.08)' : 'rgba(250, 255, 235, 0.12)';
      ctx.fillRect(20 + random() * 216, random() * 1024, 1, 20 + random() * 60);
    }
    // The seed bed: a softer, wetter band, and the seeds in two staggered rows.
    const bed = ctx.createLinearGradient(80, 0, 176, 0);
    bed.addColorStop(0, 'rgba(236, 246, 214, 0)');
    bed.addColorStop(0.5, 'rgba(240, 249, 222, 0.75)');
    bed.addColorStop(1, 'rgba(236, 246, 214, 0)');
    ctx.fillStyle = bed;
    ctx.fillRect(80, 0, 96, 1024);
    for (let i = 0; i < 34; i++) {
      const y = 22 + i * 30 + (random() - 0.5) * 8;
      const x = (i % 2 ? 112 : 144) + (random() - 0.5) * 8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((i % 2 ? -0.5 : 0.5) + (random() - 0.5) * 0.3);
      ctx.fillStyle = 'rgba(252, 254, 242, 0.95)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 11, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(170, 200, 130, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  });
}

function gingerTexture() {
  return canvasTexture(256, 256, (ctx) => {
    const random = rng(9);
    const c = 128;
    ctx.fillStyle = '#b48a46';
    ctx.beginPath();
    ctx.arc(c, c, 127, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(c, c, 4, c, c, 118);
    g.addColorStop(0, '#e2bd62');
    g.addColorStop(0.55, '#f1d891');
    g.addColorStop(1, '#ead083');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, 118, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 150, 70, 0.45)';
    for (let i = 0; i < 90; i++) {
      const a = random() * TAU;
      ctx.lineWidth = 0.6 + random();
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 18, c + Math.sin(a) * 18);
      ctx.lineTo(c + Math.cos(a) * (70 + random() * 46), c + Math.sin(a) * (70 + random() * 46));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(200, 160, 80, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, 66, 0, TAU);
    ctx.stroke();
  });
}

interface Fonts {
  display: string;
  mono: string;
  editorial: string;
}

/** The page's own typefaces, already loaded for the drawing's label. */
function pageFonts(el: Element): Fonts {
  const s = getComputedStyle(el);
  const get = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback;
  return { display: get('--shv-font-display', 'system-ui, sans-serif'), mono: get('--shv-font-mono', 'ui-monospace, monospace'), editorial: get('--shv-font-editorial', 'Georgia, serif') };
}

const LABEL_W = 2048;
const LABEL_H = 560;
const LABEL_Y0 = 0.3;
const LABEL_Y1 = 0.82;

/** The label's paper and its printed bands, drawn once: typing a name redraws only the text. */
function labelPaper(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = LABEL_W;
  c.height = LABEL_H;
  const ctx = c.getContext('2d')!;
  const w = LABEL_W;
  const h = LABEL_H;
  const random = rng(3);
  ctx.fillStyle = '#eef1e4';
  ctx.fillRect(0, 0, w, h);
  // Paper fibres.
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(120, 130, 100, 0.06)' : 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1);
  }
  ctx.fillStyle = '#1f3a1c';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 16, w, 16);
  ctx.fillStyle = 'rgba(31, 58, 28, 0.55)';
  ctx.fillRect(0, 24, w, 2);
  ctx.fillRect(0, h - 26, w, 2);
  return c;
}

/** The label, unrolled: the front of the bottle is the middle of the canvas. */
function drawLabel(ctx: CanvasRenderingContext2D, paper: HTMLCanvasElement, t: DrinkLabel, f: Fonts) {
  const cx = LABEL_W / 2;
  ctx.drawImage(paper, 0, 0);
  const line = (text: string, font: string, size: number, y: number, color: string, maxW: number, spacing = 0, stretch = false) => {
    let s = size;
    const set = () => {
      ctx.font = `${font} ${s}px ${f[font.includes('italic') ? 'editorial' : font.includes('800') ? 'display' : 'mono']}`;
      const c2 = ctx as CanvasRenderingContext2D & { letterSpacing?: string; fontStretch?: string };
      c2.letterSpacing = `${spacing * (s / size)}px`;
      if (stretch) c2.fontStretch = 'expanded';
      else c2.fontStretch = 'normal';
    };
    set();
    while (ctx.measureText(text).width > maxW && s > size * 0.45) {
      s -= 2;
      set();
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, cx, y, maxW);
  };
  line('BROTE', '800', 92, 150, '#0f1a12', 600, 18, true);
  ctx.fillStyle = 'rgba(15, 26, 18, 0.35)';
  ctx.fillRect(cx - 150, 180, 300, 2);
  line(t.base.toUpperCase(), '500', 32, 232, 'rgba(15, 26, 18, 0.8)', 560, 4);
  line(t.botanicals.toUpperCase(), '400', 26, 272, 'rgba(15, 26, 18, 0.75)', 560, 3);
  line(t.name, 'italic 400', 100, 392, '#2b4a22', 600);
  line(t.line.toUpperCase(), '400', 22, 456, 'rgba(15, 26, 18, 0.75)', 540, 3);
  line(t.code, '400', 22, 494, 'rgba(15, 26, 18, 0.75)', 540, 3);
}

/* ------------------------------------------------------------------------------------------------
 * Materials that need the drink: what is under the surface is lit through it.
 * --------------------------------------------------------------------------------------------- */

interface Shared {
  uLevel: { value: number };
  uSlope: { value: number };
  uMenisc: { value: number };
  uAxis: { value: THREE.Vector2 };
  /** Light that has crossed some drink: what lights the fruit under the surface. */
  uSubTint: { value: THREE.Color };
  /** A film of drink: fruit pressed against the glass. */
  uFilmTint: { value: THREE.Color };
  /** Light from behind, through the whole drink: what shines through the fruit. */
  uGlowTint: { value: THREE.Color };
}

/** `pressed` fruit lies against the glass and is seen through a film of drink only. */
function submerged<M extends THREE.Material>(m: M, shared: Shared, key: string, pressed = false): M {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uLevel: shared.uLevel, uSlope: shared.uSlope, uAxis: shared.uAxis, uSubTint: pressed ? shared.uFilmTint : shared.uSubTint, uGlowTint: shared.uGlowTint });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSubW;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvec4 dkW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ndkW = instanceMatrix * dkW;\n#endif\nvSubW = (modelMatrix * dkW).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLevel;\nuniform float uSlope;\nuniform vec2 uAxis;\nuniform vec3 uSubTint;\nuniform vec3 uGlowTint;\nvarying vec3 vSubW;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat dkSub = smoothstep(0.004, -0.01, vSubW.y - (uLevel - uSlope * (vSubW.x - uAxis.x)));\ndiffuseColor.rgb *= mix(vec3(1.0), uSubTint, dkSub);\ntotalEmissiveRadiance *= mix(vec3(1.0), uGlowTint, dkSub);',
      );
  };
  m.customProgramCacheKey = () => `brote-sub-${key}${pressed ? '-pressed' : ''}`;
  return m;
}

/**
 * Leaves an object out of the transmission pass (the only pass that runs with tone mapping off):
 * fruit pressed against the glass is seen directly, and in the copy the drink refracts it would
 * show up again as a ghost.
 */
function hideFromRefraction(o: THREE.Object3D) {
  const saved = new THREE.Matrix4();
  o.onBeforeRender = (r) => {
    if (r.toneMapping !== THREE.NoToneMapping) return;
    saved.copy(o.matrixWorld);
    o.matrixWorld.makeScale(0, 0, 0);
  };
  o.onAfterRender = (r) => {
    if (r.toneMapping === THREE.NoToneMapping) o.matrixWorld.copy(saved);
  };
}

/* ------------------------------------------------------------------------------------------------
 * The scene
 * --------------------------------------------------------------------------------------------- */

interface Garnish {
  id: BotanicalId;
  group: THREE.Group;
  y: Spring;
  on: boolean;
  /** Height of its lowest point, to know when it reaches the drink; null on the rim. */
  bottom: number | null;
  /** Where it breaks the surface, in the glass's frame. */
  at: [number, number];
}

const BUBBLES = 360;
const RATE = [0, 20, 54];
const CLING = [0, 20, 44];

export function createDrinkScene(canvas: HTMLCanvasElement, opts: DrinkSceneOptions): DrinkScene {
  const stage = createStage(canvas, { tier: opts.tier, fov: FOV, alpha: true });
  const { scene, camera, renderer } = stage;
  renderer.toneMappingExposure = 1.0;
  // The drink refracts a half-resolution copy of the scene: plenty for what is seen through it.
  renderer.transmissionResolutionScale = opts.tier === 'high' ? 0.5 : 0.67;
  const env = barStudio(renderer, opts.tier === 'high' ? 512 : 256);
  scene.environment = env;
  camera.near = 0.5;
  camera.far = 80;

  let reduced = opts.reduced;
  let disposed = false;
  let config = opts.config;
  const mainOnly: THREE.Object3D[] = [];
  const reflectOnly: THREE.Object3D[] = [];

  const shared: Shared = {
    uLevel: { value: levelFor(config.botanicals.length) },
    uSlope: { value: 0 },
    uMenisc: { value: MENISCUS },
    uAxis: { value: new THREE.Vector2(GX, GZ) },
    uSubTint: { value: new THREE.Color(1, 1, 1) },
    uFilmTint: { value: new THREE.Color(1, 1, 1) },
    uGlowTint: { value: new THREE.Color(1, 1, 1) },
  };
  const sigma = { value: new THREE.Vector3(0, 0, 0) };

  // The room
  const roomMat = new THREE.ShaderMaterial({ ...ROOM_SHADER, uniforms: THREE.UniformsUtils.clone(ROOM_SHADER.uniforms), side: THREE.BackSide, depthWrite: false });
  const room = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 32), roomMat);
  room.position.copy(TARGET);
  room.renderOrder = -10;
  room.onBeforeRender = (r) => {
    roomMat.uniforms.uCard!.value = r.toneMapping === THREE.NoToneMapping ? 1 : 0;
    roomMat.uniformsNeedUpdate = true;
  };
  scene.add(room);

  // The counter: polished dark green stone with a soft reflection.
  const counter = createStudioFloor({ renderer, canvas, radius: 6, color: 0x15281b, reflective: true, scale: 0.34, footprint: [2.3, 1.5], strength: 0.75, blur: 0.005 });
  counter.floor.position.set(0.1, 0, -0.22);
  // Drawn with the transmissive objects, first among them: the drink writes no depth (the bubbles
  // are drawn over it), so the counter, drawn after it as a transparent object, would cover it. The
  // renderer sorts by this property alone; the counter's own shader ignores it.
  (counter.floor.material as THREE.Material & { transmission?: number }).transmission = 1;
  scene.add(counter.floor);

  const glassGroup = new THREE.Group();
  glassGroup.position.set(GX, 0, GZ);
  scene.add(glassGroup);

  // The glass
  const glassUniforms = { uWetTop: { value: shared.uLevel.value }, uSlope: shared.uSlope, uBaseGlow: { value: new THREE.Color(0, 0, 0) } };
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    metalness: 0,
    roughness: 0.03,
    ior: 1.5,
    envMapIntensity: 1,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  glassMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, glassUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlassP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlassP = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWetTop;
        uniform float uSlope;
        uniform vec3 uBaseGlow;
        varying vec3 vGlassP;
        vec3 dkHash3(vec2 p) {
          vec3 q = vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)));
          return fract(sin(q) * 43758.5453);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Condensation on the outside, below the drink: a fine mist and droplets that catch the light.
        float gR = length(vGlassP.xz);
        float gIn = ${R0.toFixed(5)} + ${RK.toFixed(6)} * vGlassP.y;
        float gOuter = step(gIn + ${(WALL / 2).toFixed(4)}, gR) * step(0.003, vGlassP.y);
        float gWet = gOuter * smoothstep(uWetTop + 0.01, uWetTop - 0.05, vGlassP.y) * smoothstep(0.02, 0.07, vGlassP.y);
        float gTh = atan(vGlassP.z, vGlassP.x);
        vec2 gS = vec2(gTh * gR, vGlassP.y) / 0.03;
        vec2 gC = floor(gS);
        float gDrop = 0.0;
        vec2 gOff = vec2(0.0);
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 cell = gC + vec2(float(i), float(j));
            vec3 h = dkHash3(cell);
            if (h.z < 0.6) continue;
            vec2 ctr = cell + 0.2 + 0.6 * h.xy;
            float rad = mix(0.12, 0.42, pow((h.z - 0.6) / 0.4, 2.0));
            vec2 dd = (gS - ctr) / vec2(rad, rad * 1.18);
            float l = dot(dd, dd);
            if (l < 1.0 && gDrop == 0.0) { gDrop = 1.0 - l; gOff = dd; }
          }
        }
        float gIsDrop = gWet * step(1e-4, gDrop);
        vec3 gT = mat3(viewMatrix) * vec3(-sin(gTh), 0.0, cos(gTh));
        vec3 gU = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
        normal = normalize(normal + gIsDrop * (gOff.x * gT + gOff.y * gU) * 1.6);
        float gFog = gWet * (0.55 + 0.25 * dkHash3(floor(gS * 3.0)).x);
        float gRim = gIsDrop * smoothstep(0.45, 0.0, gDrop);
        diffuseColor.rgb = vec3(0.1) * gFog;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float gF = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 5.0);
        diffuseColor.a = clamp(0.03 + 0.62 * gF + gFog * 0.07 + gRim * 0.3, 0.0, 1.0);
        float gWetIn = step(gR, gIn + 0.004) * step(${(FOOT - 0.002).toFixed(4)}, vGlassP.y) * step(vGlassP.y, uWetTop - uSlope * vGlassP.x);
        diffuseColor.a *= 1.0 - 0.9 * gWetIn;
        outgoingLight *= 1.0 - 0.9 * gWetIn;
        float gBase = smoothstep(${(FOOT + 0.004).toFixed(4)}, ${(FOOT - 0.03).toFixed(4)}, vGlassP.y) * (1.0 - step(gR, gIn + 0.004) * step(${(FOOT - 0.002).toFixed(4)}, vGlassP.y));
        outgoingLight += uBaseGlow * gBase * (1.0 - gF) * (0.55 + 0.45 * smoothstep(0.0, ${FOOT.toFixed(3)}, vGlassP.y));
        #include <opaque_fragment>`,
      );
  };
  glassMat.customProgramCacheKey = () => 'brote-glass';
  const glass = new THREE.Mesh(new THREE.LatheGeometry(glassProfile(), 128), glassMat);
  glass.renderOrder = 2;
  glassGroup.add(glass);

  // The drink
  const liquidUniforms = {
    uAxis: shared.uAxis,
    uLevel: shared.uLevel,
    uSlope: shared.uSlope,
    uMenisc: shared.uMenisc,
    uLime: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCuke: { value: new THREE.Vector4(0, 0, 0, 0) },
    uIce: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
    uIceHalf: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
    uIceGlow: { value: new THREE.Color(0.75, 0.78, 0.82) },
    uHaze: { value: 0 },
    uSigma: sigma,
  };
  const liquidMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, ior: 1.333, transmission: 1, thickness: 0.5, attenuationColor: new THREE.Color(1, 1, 1), attenuationDistance: 1, specularIntensity: 1, envMapIntensity: 1 });
  liquidMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, liquidUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${LIQUID_VERTEX}`)
      .replace('#include <beginnormal_vertex>', 'vec3 dkNrm;\ndkPoint(aLiq, dkNrm);\nvec3 objectNormal = dkNrm;\nvCap = aLiq.z;')
      .replace('#include <begin_vertex>', 'vec3 dkNrm2;\nvec3 transformed = dkPoint(aLiq, dkNrm2);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LIQUID_FRAGMENT}`)
      .replace(
        '#include <lights_physical_fragment>',
        // Against the glass, the drink meets glass, not air: hardly any reflection there.
        '#include <lights_physical_fragment>\nmaterial.specularColorBlended *= mix(0.1, 1.0, vCap);\nmaterial.specularF90 *= mix(0.1, 1.0, vCap);',
      )
      .replace('#include <transmission_fragment>', LIQUID_TRANSMISSION);
  };
  liquidMat.customProgramCacheKey = () => 'brote-liquid';
  // The bubbles are drawn over the drink, unrefracted, after it: it must not hide them.
  liquidMat.depthWrite = false;
  const liquidGeo = liquidTemplate();
  const liquid = new THREE.Mesh(liquidGeo, liquidMat);
  liquid.frustumCulled = false;
  glassGroup.add(liquid);
  mainOnly.push(liquid);
  // What the counter reflects: the drink as plain colour, without a second transmission pass.
  const standInMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
  standInMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, liquidUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LIQUID_VERTEX}`).replace('#include <begin_vertex>', 'vec3 dkNrm2;\nvec3 transformed = dkPoint(aLiq, dkNrm2);\nvCap = aLiq.z;');
  };
  standInMat.customProgramCacheKey = () => 'brote-stand-in';
  const standIn = new THREE.Mesh(liquidGeo, standInMat);
  standIn.frustumCulled = false;
  glassGroup.add(standIn);
  reflectOnly.push(standIn);

  // Ice: three cubes riding the surface. Above it they are glass-clear; below it the drink's
  // shader sees them (less drink to cross, bright edges).
  const iceUniforms = { uLevel: shared.uLevel, uSlope: shared.uSlope, uAxis: shared.uAxis, uIceTint: { value: new THREE.Color(1, 1, 1) }, uIceDrink: { value: new THREE.Color(0, 0, 0) } };
  const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xd9e3ea, roughness: 0.05, metalness: 0, ior: 1.31, transmission: 1, thickness: 0.17, attenuationColor: new THREE.Color(0.93, 0.97, 1), attenuationDistance: 0.8, specularIntensity: 1, envMapIntensity: 1.15 });
  iceMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, iceUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIceP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIceP = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uLevel;
        uniform float uSlope;
        uniform vec2 uAxis;
        uniform vec3 uIceTint;
        uniform vec3 uIceDrink;
        varying vec3 vIceP;
        float dkN(vec3 p) { return 0.5 + 0.25 * (sin(p.x * 1.7 + sin(p.y * 2.3)) + sin(p.z * 2.1 + sin(p.x * 1.3))); }`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        #ifdef USE_TRANSMISSION
        if (vWorldPosition.y < uLevel - uSlope * (vWorldPosition.x - uAxis.x) - 0.0008) discard;
        #endif`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.03, 0.16, dkN(vIceP * 60.0));')
      .replace(
        '#include <transmission_fragment>',
        THREE.ShaderChunk.transmission_fragment.replace(
          'material.transmission = transmission;',
          // A cloudy core where the air was trapped as it froze.
          'vec3 dkC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;\nvec3 dkRay = normalize(vWorldPosition - cameraPosition);\nfloat dkCore = exp(-pow(length(cross(dkC - cameraPosition, dkRay)) / 0.05, 2.0));\nmaterial.transmission = transmission * (1.0 - 0.24 * dkCore);',
        ) +
          // Looking down through the ice, one sees the drink under it.
          '\n#ifdef USE_TRANSMISSION\ntotalDiffuse *= mix(vec3(1.0), uIceTint, smoothstep(-0.15, -0.6, refract(-v, normalize(n), 1.0 / ior).y));\n' +
          // Light from the drink travels up into the ice: its foot glows with the drink's colour.
          'float dkH = vWorldPosition.y - (uLevel - uSlope * (vWorldPosition.x - uAxis.x));\ntotalDiffuse += uIceDrink * exp(-max(dkH, 0.0) / 0.03);\n#endif',
      );
  };
  iceMat.customProgramCacheKey = () => 'brote-ice';
  const ICE: Array<{ x: number; z: number; s: [number, number, number]; dy: number; rot: [number, number, number] }> = [
    { x: -0.14, z: 0.085, s: [0.24, 0.225, 0.235], dy: -0.06, rot: [0.12, 0.5, -0.16] },
    { x: 0.145, z: 0.075, s: [0.235, 0.22, 0.24], dy: -0.035, rot: [-0.1, -0.35, 0.14] },
    { x: 0.0, z: -0.165, s: [0.23, 0.22, 0.225], dy: -0.045, rot: [0.18, 0.95, 0.06] },
  ];
  const ice = ICE.map((c, i) => {
    const geo = new RoundedBoxGeometry(c.s[0], c.s[1], c.s[2], 3, 0.032);
    // Melted a little: no two faces quite flat.
    const p = geo.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const y = p.getY(k);
      const z = p.getZ(k);
      const n = 1 + 0.035 * Math.sin(x * 31 + i) * Math.sin(y * 27 + 2 * i) + 0.02 * Math.sin(z * 41 + y * 13);
      p.setXYZ(k, x * n, y * n, z * n);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, iceMat);
    liquidUniforms.uIceHalf.value[i]!.set(c.s[0] / 2 - 0.006, c.s[1] / 2 - 0.006, c.s[2] / 2 - 0.006);
    glassGroup.add(m);
    mainOnly.push(m);
    return m;
  });

  // Garnishes
  const garnishes = new Map<BotanicalId, Garnish>();
  const garnishMats: THREE.Material[] = [];
  const mat = (o: THREE.MeshStandardMaterialParameters, key: string, pressed = false) => {
    const m = submerged(new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, envMapIntensity: 0.95, ...o }), shared, key, pressed);
    garnishMats.push(m);
    return m;
  };
  const addGarnish = (id: BotanicalId, group: THREE.Group, bottom: number | null, at: [number, number]) => {
    group.visible = false;
    glassGroup.add(group);
    garnishes.set(id, { id, group, y: new Spring(0, DROP), on: false, bottom, at });
  };

  const LIME = { theta: deg(67), y: 0.64, r: 0.15, t: 0.045, tilt: deg(-12) };
  {
    const face = citrusTexture('lime');
    const geo = discGeometry(LIME.r, LIME.t, 72, 0.03).rotateX(Math.PI / 2);
    onWall(geo, LIME.theta, LIME.y, LIME.tilt, LIME.t, 0.002);
    const g = new THREE.Group();
    const wheel = new THREE.Mesh(geo, mat({ map: face, roughness: 0.3, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.14 }, 'lime', true));
    hideFromRefraction(wheel);
    g.add(wheel);
    addGarnish('lime', g, LIME.y - LIME.r, [Math.cos(LIME.theta) * 0.3, Math.sin(LIME.theta) * 0.3]);
  }
  const CUKE = { theta: deg(116), y: 0.62, w: 0.24, h: 0.94 };
  {
    const tex = cucumberTexture();
    const geo = new THREE.PlaneGeometry(CUKE.w, CUKE.h, 16, 60);
    onWall(geo, CUKE.theta, CUKE.y, 0, 0, 0.003, 0.002);
    const g = new THREE.Group();
    const ribbon = new THREE.Mesh(geo, mat({ map: tex, roughness: 0.36, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 }, 'cuke', true));
    hideFromRefraction(ribbon);
    g.add(ribbon);
    addGarnish('cucumber', g, CUKE.y - CUKE.h / 2, [Math.cos(CUKE.theta) * 0.3, Math.sin(CUKE.theta) * 0.3]);
  }
  {
    const tex = gingerTexture();
    const slices = [
      { x: -0.13, z: 0.04, r: 0.056, rx: 0.12, rz: 0.08 },
      { x: 0.02, z: -0.07, r: 0.05, rx: -0.1, rz: 0.16 },
      { x: 0.15, z: 0.03, r: 0.054, rx: 0.2, rz: -0.06 },
    ].map((s, i) => {
      const geo = discGeometry(s.r, 0.012, 40, 0.004);
      geo.rotateX(s.rx).rotateZ(s.rz).rotateY(i * 1.7);
      geo.translate(s.x, FOOT + 0.012 + i * 0.004, s.z);
      return geo;
    });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeGeometries(slices)!, mat({ map: tex, roughness: 0.42 }, 'ginger')));
    addGarnish('ginger', g, FOOT + 0.012, [0.01, -0.01]);
  }
  /** A sprig: a stem along a curve and leaves (or buds) along it, instanced. */
  const sprig = (pts: THREE.Vector3[], stemR: number, stemColor: number, leaf: THREE.BufferGeometry, leafColors: number[], place: (t: number, i: number) => { t: number; around: number; out: number; s: [number, number, number]; len: number } | null, n: number, key: string) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, stemR, 6, false), mat({ color: stemColor, roughness: 0.6 }, `${key}-stem`)));
    const leaves = new THREE.InstancedMesh(leaf, mat({ color: 0xffffff, roughness: 0.55 }, `${key}-leaf`), n);
    const random = rng(key.length * 7);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    let k = 0;
    for (let i = 0; i < n; i++) {
      const p = place(i / (n - 1), i);
      if (!p) continue;
      const at = curve.getPointAt(p.t);
      const tan = curve.getTangentAt(p.t);
      // A direction out from the stem, turned round it, then leaning towards the tip.
      const side = new THREE.Vector3(1, 0, 0).applyAxisAngle(tan, p.around);
      side.sub(tan.clone().multiplyScalar(side.dot(tan))).normalize();
      const dir = side.clone().multiplyScalar(Math.cos(p.out)).addScaledVector(tan, Math.sin(p.out)).normalize();
      q.setFromUnitVectors(up, dir);
      const s = new THREE.Vector3(...p.s);
      m4.compose(at.clone().addScaledVector(dir, p.len * 0.5), q, s);
      leaves.setMatrixAt(k, m4);
      leaves.setColorAt(k, col.setHex(leafColors[Math.floor(random() * leafColors.length)]!));
      k++;
    }
    leaves.count = k;
    g.add(leaves);
    return g;
  };
  {
    const rosemary = sprig(
      [new THREE.Vector3(0.13, FOOT + 0.01, -0.26), new THREE.Vector3(0.15, 0.6, -0.29), new THREE.Vector3(0.17, 1.2, -0.31), new THREE.Vector3(0.2, 1.55, -0.33), new THREE.Vector3(0.25, 1.82, -0.34)],
      0.0065,
      0x5b6b3c,
      new THREE.CapsuleGeometry(0.0055, 0.07, 2, 6),
      [0x3f6236, 0x4d7140, 0x58794a],
      (t, i) => (t < 0.05 ? null : { t: 0.05 + t * 0.94, around: i * 2.4, out: deg(52 - 20 * t), s: [1, 1, 0.42], len: 0.08 }),
      84,
      'rosemary',
    );
    addGarnish('rosemary', rosemary, FOOT, [0.18, -0.31]);
    const lavender = sprig(
      [new THREE.Vector3(-0.14, FOOT + 0.01, -0.25), new THREE.Vector3(-0.17, 0.6, -0.27), new THREE.Vector3(-0.22, 1.2, -0.27), new THREE.Vector3(-0.29, 1.58, -0.26), new THREE.Vector3(-0.37, 1.9, -0.24)],
      0.005,
      0x6f7b50,
      new THREE.SphereGeometry(1, 8, 6),
      [0x7a62b5, 0x8b70c4, 0x9d88d6, 0x6c56a6],
      // The flower spike: whorls of seven buds round the stem, closer together towards the tip.
      (_t, i) => {
        const whorl = Math.floor(i / 7);
        const t = 0.7 + 0.29 * (whorl / 19) ** 0.85;
        return { t, around: (i % 7) * ((Math.PI * 2) / 7) + whorl * 0.45, out: deg(38 - 14 * (whorl / 19)), s: [0.0068, 0.011, 0.0068], len: 0.011 };
      },
      140,
      'lavender',
    );
    addGarnish('lavender', lavender, FOOT, [-0.27, -0.26]);
  }
  {
    // Half a wheel of grapefruit, slit at the middle of its cut and pushed onto the rim.
    const tex = citrusTexture('grapefruit');
    const R = 0.17;
    const shape = new THREE.Shape();
    shape.moveTo(R, 0);
    shape.absarc(0, 0, R, 0, Math.PI, false);
    shape.lineTo(R, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 48 });
    geo.translate(0, 0, -0.0225);
    const uv = geo.getAttribute('uv');
    const p = geo.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (2 * R) + 0.5, p.getY(i) / (2 * R) + 0.5);
    const theta = deg(-22);
    const g = new THREE.Group();
    geo.clearGroups();
    const mesh = new THREE.Mesh(geo, mat({ map: tex, roughness: 0.32, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.06 }, 'grapefruit'));
    // It stands across the rim, the rim in its slit.
    mesh.position.set(Math.cos(theta) * (R_RIM - WALL / 2), G_H - 0.045, Math.sin(theta) * (R_RIM - WALL / 2));
    mesh.rotation.set(0, -theta, deg(-6));
    g.add(mesh);
    addGarnish('grapefruit', g, null, [Math.cos(theta) * 0.36, Math.sin(theta) * 0.36]);
  }

  // Bubbles: one instanced mesh, a pool with no allocation per frame.
  const bubbleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        // A bubble in a drink is a little mirror: a bright rim (light reflected at grazing angles),
        // a clear middle, a spark from the light above.
        float f = 1.0 - max(dot(vN, vV), 0.0);
        float spark = pow(max(dot(vN, normalize(vec3(-0.35, 0.72, 0.6))), 0.0), 40.0);
        vec3 c = uTint * (0.04 + 0.95 * pow(f, 2.2)) + vec3(1.4) * spark;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), bubbleMat, BUBBLES);
  bubbles.renderOrder = 1;
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubbles.frustumCulled = false;
  bubbles.count = 0;
  glassGroup.add(bubbles);
  mainOnly.push(bubbles);

  // The bottle
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(BX, 0, BZ);
  scene.add(bottleGroup);
  const bottleGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    metalness: 0,
    roughness: 0.04,
    ior: 1.5,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  bottleGlassMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      // Clear glass with a faint green edge, darker where it is seen edge on.
      'float bF = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);\noutgoingLight += vec3(0.004, 0.012, 0.006) * bF;\ndiffuseColor.a = clamp(0.05 + 0.7 * bF, 0.0, 1.0);\n#include <opaque_fragment>',
    );
  };
  bottleGlassMat.customProgramCacheKey = () => 'brote-bottle-glass';
  const bottleGlass = new THREE.Mesh(new THREE.LatheGeometry(bottleProfile(), 96), bottleGlassMat);
  bottleGlass.renderOrder = 1;
  bottleGroup.add(bottleGlass);
  const bottleLiquidMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, ior: 1.333, transmission: 1, thickness: 0.42, specularIntensity: 0.15, envMapIntensity: 1 });
  const bottleUniforms = { uSigma: sigma, uBAxis: { value: new THREE.Vector2(BX, BZ) }, uBFill: { value: B_FILL }, uBNeck: { value: B_NECK_R - B_WALL - 0.002 } };
  bottleLiquidMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bottleUniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSigma;
        uniform vec2 uBAxis;
        uniform float uBFill;
        uniform float uBNeck;
        // The bottle's drink, traced as a cylinder of the radius where the ray enters (its surface or
        // the neck), closed by the surface and the bottom.
        float bkPath(vec3 p, vec3 d, bool top) {
          vec2 q = p.xz - uBAxis;
          float A = dot(d.xz, d.xz);
          float B = 2.0 * dot(q, d.xz);
          float C = top ? dot(q, q) - uBNeck * uBNeck : 0.0;
          float t = 1.0;
          float disc = B * B - 4.0 * A * C;
          if (A > 1e-5 && disc > 0.0) {
            float tw = (-B + sqrt(disc)) / (2.0 * A);
            if (tw > 1e-4) t = min(t, tw);
          }
          if (d.y > 1e-4) {
            float tt = (uBFill - p.y) / d.y;
            if (tt > 1e-3) t = min(t, tt);
          }
          if (d.y < -1e-4) {
            float tb = (${(0.088).toFixed(3)} - p.y) / d.y;
            if (tb > 1e-4) t = min(t, tb);
          }
          return t;
        }`,
      )
      .replace(
        '#include <transmission_fragment>',
        `#ifdef USE_TRANSMISSION
          material.transmission = transmission;
          material.transmissionAlpha = 1.0;
          vec3 bkP = vWorldPosition;
          vec3 bkV = normalize(cameraPosition - bkP);
          vec3 bkN = transformNormalByInverseViewMatrix(normal, viewMatrix);
          vec3 bkD = normalize(refract(-bkV, bkN, 1.0 / ior));
          float bkLen = bkPath(bkP, bkD, bkN.y > 0.9);
          vec4 bkClip = projectionMatrix * viewMatrix * vec4(bkP + bkD * bkLen, 1.0);
          vec3 bkSeen = getTransmissionSample(bkClip.xy / bkClip.w * 0.5 + 0.5, material.roughness, ior).rgb;
          vec3 bkF = EnvironmentBRDF(bkN, bkV, material.specularColorBlended, material.specularF90, material.roughness);
          totalDiffuse = mix(totalDiffuse, (1.0 - bkF) * exp(-uSigma * bkLen) * bkSeen, material.transmission);
        #endif`,
      );
  };
  bottleLiquidMat.customProgramCacheKey = () => 'brote-bottle-liquid';
  const bottleLiquidGeo = new THREE.LatheGeometry(bottleLiquidProfile(), 96);
  const bottleLiquid = new THREE.Mesh(bottleLiquidGeo, bottleLiquidMat);
  bottleGroup.add(bottleLiquid);
  mainOnly.push(bottleLiquid);
  const bottleStandInMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
  const bottleStandIn = new THREE.Mesh(bottleLiquidGeo, bottleStandInMat);
  bottleGroup.add(bottleStandIn);
  reflectOnly.push(bottleStandIn);

  const fonts = pageFonts(canvas);
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = LABEL_W;
  labelCanvas.height = LABEL_H;
  const labelCtx = labelCanvas.getContext('2d')!;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let labelText = opts.label;
  const paper = labelPaper();
  drawLabel(labelCtx, paper, labelText, fonts);
  const labelMat = new THREE.MeshPhysicalMaterial({ map: labelTex, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.32, envMapIntensity: 0.85 });
  // The label wraps the body; its middle (u = 0.5) faces the camera.
  const label = new THREE.Mesh(new THREE.CylinderGeometry(B_R + 0.003, B_R + 0.003, LABEL_Y1 - LABEL_Y0, 160, 1, true, Math.PI, TAU), labelMat);
  label.position.y = (LABEL_Y0 + LABEL_Y1) / 2;
  bottleGroup.add(label);
  const cap = new THREE.Mesh(crownGeometry(), new THREE.MeshPhysicalMaterial({ color: 0x9bd16b, metalness: 0.55, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.1 }));
  bottleGroup.add(cap);

  // On the counter: soft contact shadows, and the coloured light the drink throws forward.
  const decalMat = (inner: number, outer: number, ring: number, dark: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uInner: { value: inner }, uOuter: { value: outer }, uRing: { value: ring }, uDark: { value: dark } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uInner; uniform float uOuter; uniform float uRing; uniform float uDark;
        varying vec2 vP;
        void main() {
          float d = length(vP);
          float a = (1.0 - smoothstep(uInner, uOuter, d)) * 0.55 + exp(-pow((d - uRing) / 0.016, 2.0)) * 0.6 * step(0.001, uRing);
          gl_FragColor = vec4(0.0, 0.0, 0.0, a * uDark);
        }`,
    });
  const glassShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2), decalMat(R_BASE * 0.55, R_BASE * 1.45, R_BASE - 0.012, 0.62));
  glassShadow.position.set(GX, 0.0008, GZ + 0.02);
  glassShadow.renderOrder = -1;
  const bottleShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2), decalMat(B_R * 0.6, B_R * 1.4, B_R - 0.014, 0.75));
  bottleShadow.position.set(BX, 0.0008, BZ + 0.025);
  bottleShadow.renderOrder = -1;
  scene.add(glassShadow, bottleShadow);
  mainOnly.push(glassShadow, bottleShadow);
  const causticMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 }, uSlope: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uTime; uniform float uSlope;
      varying vec2 vP;
      void main() {
        vec2 p = vP / vec2(0.34, 0.2);
        float e = length(p);
        float glow = exp(-e * e * 1.5);
        float ring = smoothstep(1.0, 0.8, e) * smoothstep(0.45, 0.85, e);
        float w = 0.5 + 0.5 * sin(vP.x * 46.0 + sin(vP.y * 28.0 + uTime * 1.4) * 1.8 + uSlope * 16.0);
        float lines = pow(w, 7.0) * glow;
        float c = (0.5 * glow + 0.45 * ring + 0.9 * lines) * (1.0 - smoothstep(0.7, 1.15, e));
        gl_FragColor = vec4(uColor * c, 1.0);
      }`,
  });
  const caustic = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6).rotateX(-Math.PI / 2), causticMat);
  caustic.position.set(GX + 0.12, 0.001, GZ + R_BASE + 0.2);
  caustic.renderOrder = -1;
  scene.add(caustic);
  mainOnly.push(caustic);

  // Layers: the camera sees 0 and 1, the counter's reflection 0 and 2, so the reflection needs no
  // transmission pass of its own and skips the small details.
  if (counter.reflector) {
    camera.layers.set(0);
    camera.layers.enable(2);
    counter.reflector.getReflectionCamera(camera);
    camera.layers.set(0);
  }
  camera.layers.enable(1);
  for (const o of mainOnly) o.traverse((c) => c.layers.set(1));
  for (const o of reflectOnly) o.traverse((c) => c.layers.set(2));
  for (const g of garnishes.values()) if (g.id === 'ginger') g.group.traverse((c) => c.layers.set(1));

  /* Colour of the drink, eased between recipes: its absorption, its haze. */
  const colour = { sigma: new THREE.Vector3(), sigmaTo: new THREE.Vector3(), haze: 0, hazeTo: 0, gain: 1, gainTo: 1 };
  const colourTargets = (c: TonicConfig) => {
    const t = opts.tint ?? tonicColour(c);
    absorption(t.hex, t.opacity, colour.sigmaTo);
    colour.hazeTo = HAZE[c.base] + 0.02 * c.sweet;
    // Behind a clear drink the light is narrower and dimmer: at full width it would look milky.
    colour.gainTo = THREE.MathUtils.smoothstep(t.opacity, 0.12, 0.8);
  };
  const tint = new THREE.Color();
  const applyColour = () => {
    const sg = colour.sigma;
    sigma.value.copy(sg);
    roomMat.uniforms.uCardGain!.value = 0.55 + 0.45 * colour.gain;
    roomMat.uniforms.uCardWide!.value = colour.gain;
    liquidUniforms.uHaze.value = colour.haze;
    // What the haze scatters is the drink's own colour, lit.
    through(sg, 0.25, liquidMat.color);
    // The counter reflects the drink as plain colour.
    through(sg, 0.45, standInMat.color).multiplyScalar(0.5);
    through(sg, 0.45, bottleStandInMat.color).multiplyScalar(0.4);
    // Fruit under the surface is lit through the drink; fruit against the glass, through a film of it;
    // what shines through the fruit has crossed the whole glass.
    through(sg, 0.12, shared.uSubTint.value);
    through(sg, 0.012, shared.uFilmTint.value);
    through(sg, 0.35, shared.uGlowTint.value);
    through(sg, 0.2, iceUniforms.uIceTint.value);
    through(sg, 0.18, iceUniforms.uIceDrink.value).multiplyScalar(0.3);
    // Light through the drink colours the glass's heavy base, the bubbles a little, and the counter in front.
    through(sg, 0.4, glassUniforms.uBaseGlow.value).multiplyScalar(0.11);
    through(sg, 0.1, tint);
    bubbleMat.uniforms.uTint!.value.setRGB(1, 1, 1).lerp(tint, 0.35);
    through(sg, 0.3, causticMat.uniforms.uColor!.value).multiplyScalar(0.14);
  };
  colourTargets(config);
  colour.sigma.copy(colour.sigmaTo);
  colour.haze = colour.hazeTo;
  colour.gain = colour.gainTo;
  applyColour();

  /* Motion */
  const tilt = new Spring(0, SLOSH);
  const level = new Spring(levelFor(config.botanicals.length), LEVEL);
  let time = 0;
  const kick = (amount: number, dir?: number) => {
    if (reduced) return;
    tilt.velocity = clampKick(tilt.velocity + (dir ?? (Math.random() < 0.5 ? -1 : 1)) * amount);
  };

  /* Bubbles: structure of arrays. The first `cling` are held on the wall; the rest rise. */
  const bx = new Float32Array(BUBBLES);
  const by = new Float32Array(BUBBLES);
  const bz = new Float32Array(BUBBLES);
  const br = new Float32Array(BUBBLES);
  const bv = new Float32Array(BUBBLES);
  const bp = new Float32Array(BUBBLES);
  const random = rng(17);
  let cling = 0;
  let live = 0;
  let toEmit = 0;
  const streams: Array<[number, number]> = Array.from({ length: 6 }, (_, i) => {
    const a = i * 2.3 + 0.4;
    const r = 0.07 + 0.2 * random();
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const surfaceAt = (x: number) => level.value - tilt.value * x;
  const placeCling = (fizz: number) => {
    cling = 0;
    const n = CLING[fizz] ?? 0;
    const rand = rng(29);
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU;
      const y = FOOT + 0.04 + rand() * (levelFor(0) - FOOT - 0.1);
      const r = 0.0025 + rand() * rand() * 0.0045;
      const R = rIn(y) - r - 0.001;
      bx[i] = Math.cos(a) * R;
      bz[i] = Math.sin(a) * R;
      by[i] = y;
      br[i] = r;
      cling++;
    }
    live = Math.max(live, cling);
  };
  const spawn = (x: number, y: number, z: number, r: number, v: number) => {
    if (live >= BUBBLES) return;
    const i = live++;
    bx[i] = x;
    by[i] = y;
    bz[i] = z;
    br[i] = r;
    bv[i] = v;
    bp[i] = random() * TAU;
  };
  const burst = (x: number, y: number, z: number, n: number) => {
    for (let k = 0; k < n; k++) spawn(x + (random() - 0.5) * 0.08, y + (random() - 0.5) * 0.05, z + (random() - 0.5) * 0.08, 0.0025 + random() * 0.004, 0.1 + random() * 0.3);
  };
  const stepBubbles = (dt: number) => {
    toEmit += (RATE[config.fizz] ?? 0) * dt;
    while (toEmit >= 1) {
      toEmit -= 1;
      if (random() < 0.72) {
        const s = streams[Math.floor(random() * streams.length)]!;
        spawn(s[0] + (random() - 0.5) * 0.006, FOOT + 0.006, s[1] + (random() - 0.5) * 0.006, 0.002 + random() * 0.0015, 0.05);
      } else {
        const a = random() * TAU;
        const y = FOOT + 0.05 + random() * (level.value - FOOT - 0.12);
        const R = rIn(y) - 0.008;
        spawn(Math.cos(a) * R, y, Math.sin(a) * R, 0.002 + random() * 0.0015, 0.03);
      }
    }
    for (let i = cling; i < live; i++) {
      const r = br[i]!;
      // They speed up as they rise (they grow, and lose drag), and wobble a little.
      const vmax = 0.2 + 52 * r;
      bv[i] = Math.min(vmax, bv[i]! + 0.9 * dt);
      by[i] = by[i]! + bv[i]! * dt;
      br[i] = Math.min(0.0065, r * (1 + 0.3 * dt));
      bp[i] = bp[i]! + dt * 9;
      bx[i] = bx[i]! + Math.cos(bp[i]!) * 0.006 * dt;
      bz[i] = bz[i]! + Math.sin(bp[i]! * 1.3) * 0.006 * dt;
      if (by[i]! + r > surfaceAt(bx[i]!)) {
        // At the surface it pops: the last bubble takes its place.
        const j = --live;
        bx[i] = bx[j]!;
        by[i] = by[j]!;
        bz[i] = bz[j]!;
        br[i] = br[j]!;
        bv[i] = bv[j]!;
        bp[i] = bp[j]!;
        i--;
      }
    }
  };
  const writeBubbles = () => {
    const a = bubbles.instanceMatrix.array as Float32Array;
    let n = 0;
    for (let i = 0; i < live; i++) {
      const r = br[i]!;
      // Bubbles held on the wall above a lowered surface are gone.
      if (by[i]! + r > surfaceAt(bx[i]!) - 0.004) continue;
      const o = n * 16;
      a[o] = r;
      a[o + 1] = 0;
      a[o + 2] = 0;
      a[o + 3] = 0;
      a[o + 4] = 0;
      a[o + 5] = r;
      a[o + 6] = 0;
      a[o + 7] = 0;
      a[o + 8] = 0;
      a[o + 9] = 0;
      a[o + 10] = r;
      a[o + 11] = 0;
      a[o + 12] = bx[i]!;
      a[o + 13] = by[i]!;
      a[o + 14] = bz[i]!;
      a[o + 15] = 1;
      n++;
    }
    bubbles.count = n;
    bubbles.instanceMatrix.needsUpdate = true;
  };
  placeCling(config.fizz);
  // Start with the drink already sparkling, as poured a moment ago.
  for (let k = 0; k < 120; k++) stepBubbles(1 / 30);

  /* Garnishes: in when chosen, falling in unless motion is reduced. */
  const showGarnish = (id: BotanicalId, on: boolean, animate: boolean) => {
    const g = garnishes.get(id);
    if (!g || g.on === on) return;
    g.on = on;
    if (on) {
      g.group.visible = true;
      if (animate) {
        g.y = new Spring(DROP_FROM, DROP).set(0);
      } else g.y.jump(0);
    } else if (animate) {
      g.y = new Spring(g.y.value, LIFT).set(LIFT_TO);
    } else {
      g.y.jump(0);
      g.group.visible = false;
    }
  };
  for (const id of BOTANICALS) showGarnish(id, config.botanicals.includes(id), false);

  /* Applying the state to the scene */
  const iceM = new THREE.Matrix4();
  const applyState = () => {
    const lv = level.value;
    const s = tilt.value;
    shared.uLevel.value = lv;
    shared.uSlope.value = s;
    glassUniforms.uWetTop.value = lv;
    ICE.forEach((c, i) => {
      const m = ice[i]!;
      const bob = reduced ? 0 : 0.003 * Math.sin(time * 1.3 + i * 2.1);
      m.position.set(c.x, lv - s * c.x + c.dy + bob, c.z);
      m.rotation.set(c.rot[0], c.rot[1], c.rot[2] - Math.atan(s) * 0.7 + (reduced ? 0 : 0.03 * Math.sin(time * 0.9 + i)));
      m.updateMatrixWorld();
      liquidUniforms.uIce.value[i]!.copy(iceM.copy(m.matrixWorld).invert());
    });
    for (const g of garnishes.values()) g.group.position.y = g.y.value;
    const lime = garnishes.get('lime')!;
    liquidUniforms.uLime.value.set(LIME.theta, LIME.y + lime.y.value, LIME.r - 0.004, lime.on || lime.group.visible ? 1 : 0);
    const cuke = garnishes.get('cucumber')!;
    liquidUniforms.uCuke.value.set(CUKE.theta, CUKE.y + cuke.y.value, CUKE.w / 2 - 0.006, cuke.on || cuke.group.visible ? CUKE.h / 2 - 0.006 : 0);
    causticMat.uniforms.uTime!.value = time;
    causticMat.uniforms.uSlope!.value = s;
    aimGlassCard();
    writeBubbles();
  };

  /* Camera */
  const placeCamera = () => {
    const vfov = deg(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = Math.max(FIT_W / Math.tan(hfov / 2), FIT_H / Math.tan(vfov / 2));
    camera.position.set(TARGET.x + dist * Math.cos(EL) * Math.sin(AZ), TARGET.y + dist * Math.sin(EL), TARGET.z + dist * Math.cos(EL) * Math.cos(AZ));
    camera.lookAt(TARGET);
    camera.updateMatrixWorld();
    const u = roomMat.uniforms;
    u.uView!.value.copy(TARGET).sub(camera.position).normalize();
    u.uGlassDir!.value.set(GX, 0.68, GZ).sub(camera.position).normalize();
    u.uBottleDir!.value.set(BX, 0.72, BZ).sub(camera.position).normalize();
    u.uBottleTop!.value = upFrom(u.uBottleDir!.value, BX, B_FILL, BZ - 0.12);
    u.uBottleHalf!.value = B_R / camera.position.distanceTo(new THREE.Vector3(BX, 0.72, BZ));
    aimGlassCard();
  };
  /** Up-angle of the point (x, y, z) around `dir`, as the room shader measures it. */
  const right = new THREE.Vector3();
  const upV = new THREE.Vector3();
  const toP = new THREE.Vector3();
  const upFrom = (dir: THREE.Vector3, x: number, y: number, z: number) => {
    right.crossVectors(dir, THREE.Object3D.DEFAULT_UP).normalize();
    upV.crossVectors(right, dir);
    return toP.set(x, y, z).sub(camera.position).normalize().dot(upV);
  };
  /** The glass's card ends where the drink does, at the back of the glass. */
  const aimGlassCard = () => {
    const lv = level.value;
    roomMat.uniforms.uGlassTop!.value = upFrom(roomMat.uniforms.uGlassDir!.value, GX, lv - 0.01, GZ - rIn(lv));
  };

  /* The loop */
  let sleeping = false;
  function update(dt: number) {
    time += dt;
    if (reduced) {
      tilt.jump(0);
      level.jump(level.target);
      for (const g of garnishes.values()) {
        g.y.jump(0);
        if (!g.on) g.group.visible = false;
      }
    } else {
      tilt.step(dt);
      level.step(dt);
      for (const g of garnishes.values()) {
        if (!g.group.visible) continue;
        const wasAbove = g.bottom !== null && g.bottom + g.y.value > level.value;
        g.y.step(dt);
        // The bottom of the glass stops what overshoots: it bounces back a little instead of passing through.
        const floor = g.bottom === null ? -Infinity : Math.min(0, FOOT + 0.004 - g.bottom);
        if (g.y.value < floor) {
          g.y.value = floor;
          g.y.velocity = Math.abs(g.y.velocity) * 0.25;
        }
        if (g.on && wasAbove && g.bottom! + g.y.value <= level.value) {
          // It reaches the drink: a splash of bubbles and a slosh away from where it fell.
          burst(g.at[0], level.value - 0.05, g.at[1], 18);
          tilt.velocity = clampKick(tilt.velocity + (g.at[0] > 0 ? 1 : -1) * 0.75);
        }
        if (!g.on && g.y.value > LIFT_TO - 0.15) {
          g.group.visible = false;
          g.y.jump(0);
        }
      }
      stepBubbles(dt);
    }
    // Colour eases to the new recipe, and snaps once the difference cannot be seen.
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5);
    colour.sigma.lerp(colour.sigmaTo, k);
    colour.haze += (colour.hazeTo - colour.haze) * k;
    colour.gain += (colour.gainTo - colour.gain) * k;
    const colourDone = colour.sigma.distanceTo(colour.sigmaTo) < 2e-3 && Math.abs(colour.haze - colour.hazeTo) < 1e-3 && Math.abs(colour.gain - colour.gainTo) < 1e-3;
    if (colourDone) {
      colour.sigma.copy(colour.sigmaTo);
      colour.haze = colour.hazeTo;
      colour.gain = colour.gainTo;
    }
    applyColour();
    applyState();
    let moving = !tilt.settled || !level.settled || live > cling || (config.fizz > 0 && !reduced);
    for (const g of garnishes.values()) if (g.group.visible && !g.y.settled) moving = true;
    if (reduced || (!moving && colourDone)) {
      sleeping = true;
      stage.stop();
      invalidate();
    }
  }

  let pending = false;
  const invalidate = () => {
    if (pending || disposed) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (disposed) return;
      renderer.render(scene, camera);
    });
  };
  const wake = () => {
    if (disposed) return;
    if (reduced) {
      update(0);
      invalidate();
      return;
    }
    if (sleeping) {
      sleeping = false;
      stage.start(update);
    }
  };
  const ro = new ResizeObserver(() => {
    placeCamera();
    counter.resize();
    invalidate();
  });
  ro.observe(canvas);

  /**
   * The refraction pass and the counter's reflection draw into render targets, which need their own
   * shader variants (no tone mapping, linear output). three compiles one the first time an object is
   * drawn there, so the first tap on each botanical would stall while it compiles. Compiled here
   * instead, in the background, for what those passes draw: opaque objects the camera sees (the
   * refraction) and everything the reflection camera sees.
   */
  const compileTargets = () => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const reflects = counter.reflector?.getReflectionCamera(camera).layers ?? null;
    const skipped: Array<[THREE.Mesh, THREE.Mesh['material']]> = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const m = mesh.material as THREE.Material & { transmission?: number };
      const opaque = !m.transparent && !((m.transmission ?? 0) > 0);
      const drawn = (opaque && mesh.layers.test(camera.layers)) || (reflects !== null && mesh.layers.test(reflects));
      if (!drawn) skipped.push([mesh, mesh.material]);
    });
    // compile() skips meshes without a material: those are lent out for the synchronous part only.
    for (const [mesh] of skipped) (mesh as { material: unknown }).material = null;
    const previous = renderer.getRenderTarget();
    let compiling: Promise<unknown>;
    try {
      renderer.setRenderTarget(target);
      compiling = renderer.compileAsync(scene, camera);
    } finally {
      renderer.setRenderTarget(previous);
      for (const [mesh, material] of skipped) mesh.material = material;
    }
    return compiling.finally(() => target.dispose());
  };

  if (opts.isolate) {
    roomMat.uniforms.uIsolate!.value = 1;
    for (const o of [counter.floor, glassGroup, glassShadow, bottleShadow, caustic]) o.visible = false;
  }

  placeCamera();
  applyState();
  const ready = (async () => {
    try {
      // One after the other: compileAsync waits on each material's latest program.
      await renderer.compileAsync(scene, camera);
      if (!disposed) await compileTargets();
    } catch {
      /* compiled on first render */
    }
    if (disposed) return;
    if (reduced) {
      sleeping = true;
      invalidate();
    } else stage.start(update);
  })();

  return {
    ready,
    setConfig(c, text) {
      const prev = config;
      config = c;
      const animate = !reduced;
      if (prev.base !== c.base) {
        // A new base is a new pour: bubbles from the bottom, the drink rocks.
        burst(0, FOOT + 0.05, 0, 34);
        kick(0.9);
      }
      for (const id of BOTANICALS) {
        const was = prev.botanicals.includes(id);
        const now = c.botanicals.includes(id);
        if (was && !now) kick(0.35);
        showGarnish(id, now, animate);
      }
      level.set(levelFor(c.botanicals.length));
      if (reduced) level.jump(level.target);
      if (prev.sweet !== c.sweet) kick(0.4);
      if (prev.fizz !== c.fizz) {
        placeCling(c.fizz);
        if (c.fizz > prev.fizz && animate) burst(0, FOOT + 0.04, 0, 20 * c.fizz);
      }
      colourTargets(c);
      if (text.base !== labelText.base || text.botanicals !== labelText.botanicals || text.name !== labelText.name || text.line !== labelText.line || text.code !== labelText.code) {
        labelText = text;
        drawLabel(labelCtx, paper, labelText, fonts);
        labelTex.needsUpdate = true;
      }
      wake();
      if (sleeping || reduced) invalidate();
    },
    setReduced(r) {
      reduced = r;
      if (r) {
        stage.stop();
        sleeping = true;
        update(0);
        invalidate();
      } else wake();
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      env.dispose();
      labelTex.dispose();
      counter.reflector?.dispose();
      scene.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      stage.dispose();
    },
  };
}
