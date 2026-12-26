/**
 * The hero's night street, photographed rather than drawn: a street lamp with two LED heads stands
 * beside the mark in falling snow and fog, and a second lamp stands farther down the street.
 * WebGL2, no dependency.
 *
 * - The fog's light is single scattering from each head, integrated along every camera ray with
 *   equi-angular sampling (Kulla and Fajardo, 2012): smooth, with the soft edge of the lamp's cone
 *   and the halo a lamp has in fog. It is computed once per size into a small floating-point
 *   texture, one channel per lamp, so the lamps can come on and the fog can drift without
 *   computing it again. A blurred, smaller copy of it stands for the light scattered many times
 *   (the wide glow of dense fog). Each head's beam has a defined edge, so the cone shows in the air.
 * - The posts are geometry, lit by their own heads and by the bright fog around them (the metal
 *   pole's two light edges), and veiled by the fog in front of them.
 * - Snow: a few thousand flakes in one draw. Each is a streak as long as its travel while the
 *   shutter is open, out of focus by its distance from the lamp (the few nearest the lens are large
 *   soft discs), and lit by the lamps, so it shows in their light and fades in the dark.
 * - A film finish: the glare of the heads in the lens (over the posts too), a filmic tone curve,
 *   deep blacks, grain and a vignette.
 *
 * It stops off screen, in hidden tabs and while the intro plays, and draws fewer pixels when frames
 * keep arriving late. If motion becomes reduced while it runs, it holds one still frame. Devices that
 * should not run WebGL scenes (tier "low", reduced motion at load included) and browsers without
 * WebGL 2 see a picture of the same scene instead (NIGHT_STILLS, placed by startNightStill).
 */

export type Tier = 'low' | 'medium' | 'high';
export type Rect = { x: number; y: number; w: number; h: number };

/** A lamp post. Positions are relative to the camera, in metres: x right, y up, z ahead. */
export type Lamp = {
  x: number;
  z: number;
  /** From the street to the crossbar. */
  height: number;
  /** From the pole to each head. */
  arm: number;
  /** Light output (1: the near lamp). */
  power: number;
};

export type NightLayout = {
  /** The frame, in CSS pixels. */
  w: number;
  h: number;
  /** The lens: principal point (cx), horizon (hy) and focal length (f), in CSS pixels. */
  cx: number;
  hy: number;
  f: number;
  /** Height of the camera above the street (m). */
  eye: number;
  near: Lamp;
  far: Lamp | null;
  /** Where the lens is focused (m): on the near lamp. */
  focus: number;
};

type Triple = readonly [number, number, number];

/** The look. Every value is physical where it can be (metres, seconds) and tuned against footage of
 *  a lamp in falling snow. */
export const LOOK = {
  eye: 1.6,
  height: 8.4,
  arm: 0.47,
  /** The heads: half their length (across the street), half their depth, their thickness (m). */
  head: [0.27, 0.07, 0.03] as Triple,
  /** Each head leans out over the street (degrees), and the lamp is turned on its pole so its left
   *  head is a little nearer the camera (degrees). */
  tilt: 12,
  yaw: 20,
  /** How much of that turn shows in the heads themselves (the rest is in their aim). */
  yawShown: 10,
  poleRadius: 0.075,
  /** The posts stand in a row along the kerb, this far right of the mark's line (m), so the mark is in
   *  the near lamp's light and the far lamp stands behind it, down the street. */
  kerb: 2.1,
  /** The heads hang this share of the mark's height above its top (or just under the bar). */
  headroom: 0.7,
  nearZ: 13,
  /** The most pixels per metre at the near post, as a share of the frame's width. */
  scaleMax: 0.24,
  /** How far down the street the far lamp may stand (m): as far as it takes for its heads to come
   *  level with the words under the mark, as in the footage, within this range. */
  farZ: [20, 40] as readonly [number, number],
  farPower: 0.9,
  /** The near lamp's output, in the units the fog and the flakes are lit in. */
  power: 10.6,
  /** Fog: scattering and extinction (1/m), anisotropy, and the share of light a head sheds in
   *  every direction (the halo of multiple scattering in dense fog). Above about 0.0085 the halo
   *  lights the air over the lamp more than a fifth as much as the street under it, and the
   *  light no longer reads as falling (test: 'lights the street under the lamp…'). */
  sigmaS: 0.07,
  sigmaT: 0.085,
  g: 0.55,
  halo: 0.008,
  /** The beam: its edge, from cosine 0.5 to 0.68 of the head's axis (about 47° to 60°), and the
   *  spill beyond it. A defined edge draws the cone in the fog. */
  cone: [0.5, 0.68, 0.015] as Triple,
  /** Multiple scattering: how much of the fog's light spreads wide. */
  wide: 0.6,
  /** Lamp colour, linear RGB: a warm white LED. */
  lamp: [1, 0.93, 0.8] as Triple,
  /** Brightness of the lenses (before the tone curve: well past white). */
  emit: 60,
  exposure: 1.9,
  groundAlbedo: 0.03,
  /** Snow: fall and wind (m/s), shutter (s), flakes' size range (m), focus aperture. */
  fall: 2.4,
  wind: -1.9,
  gust: 0.45,
  shutter: 1 / 65,
  flake: [0.006, 0.014] as readonly [number, number],
  aperture: 36,
  snowGain: 80,
  zMin: 4,
  zMax: 30,
  grain: 0.035,
  /** The film's toe: black point and contrast, in display values. */
  black: 0.02,
  contrast: 1.16,
  vignette: 0.55,
  /** A graduated filter: how much darker the bottom of the frame is. */
  grad: 0.7,
  /** The wet street: how wet (0 dry, 1 puddles everywhere), and the heads' reflections: their
   *  brightness, half their width (as a share of a head's length) and how far they stretch towards
   *  the camera (as a share of their mirror image's distance below the horizon). */
  wet: 0.85,
  shine: 1.55,
  streak: [0.9, 0.55] as readonly [number, number],
  /** Air moved by the visitor: metres the camera rises per CSS pixel scrolled (near flakes travel
   *  further than far ones), and how strongly the pointer parts the snow. */
  lift: 0.001,
  push: 1,
};
export type Look = typeof LOOK;

/**
 * Where the camera and the lamps are, from the frame, the mark's slot and the line of words under it
 * (CSS pixels, relative to the frame). The near post stands right of the mark, its crossbar just
 * under the site's bar and its foot below the frame, so the mark hangs in its left head's light. The
 * far post stands further down the same kerb, as far away as it takes for its heads to come level
 * with the words, right of them; the near post then stands right of it. Where that does not fit (a
 * phone) or there are no words, there is no far lamp, and on a narrow frame the near post moves in to
 * stay inside.
 */
export function nightLayout(frame: { w: number; h: number }, mark: Rect, barH = 72, look: Look = LOOK, words?: Rect): NightLayout {
  const W = mark.w;
  const cxMark = mark.x + W / 2;
  const top = Math.max(barH + 20, mark.y - mark.h * look.headroom);
  // The near post reaches from under the bar to the foot of the frame. In a narrow, tall frame (a
  // phone) a post of the usual height would come out far too big for the width, lamp and snow
  // alike: there the post is taller, like a highway lamp, so the scale stays in proportion.
  const base = frame.h * 1.04;
  const height = Math.max(look.height, (base - top) / (frame.w * look.scaleMax));
  // Pixels per metre at the near post.
  const k = (base - top) / height;
  const f = k * look.nearZ;
  const hy = base - k * look.eye;
  const cx = frame.w / 2;
  const edge = frame.w * 0.94;
  const lamp = (x: number, z: number, power: number): Lamp => ({ x, z, height, arm: look.arm, power });
  let near = lamp((Math.min(cxMark + look.kerb * k, edge) - cx) / k, look.nearZ, 1);
  let far: Lamp | null = null;
  if (words) {
    const level = words.y + words.h / 2;
    const z = hy > level ? ((height - look.eye) * f) / (hy - level) : Infinity;
    const kf = f / z;
    // From a lens's centre to the outer end of its lamp's heads.
    const reach = (look.arm + look.head[0]) * kf;
    const farX = Math.max(cxMark + look.kerb * kf, Math.max(mark.x + W, words.x + words.w) + 12 + reach);
    const poleX = Math.max(cxMark + look.kerb * k, farX + reach + 0.5 * k);
    if (z >= look.farZ[0] && z <= look.farZ[1] && poleX <= edge) {
      near = lamp((poleX - cx) / k, look.nearZ, 1);
      far = lamp((farX - cx) / kf, z, look.farPower);
    }
  }
  return { w: frame.w, h: frame.h, cx, hy, f, eye: look.eye, near, far, focus: look.nearZ };
}

/** A head: the centre of its lens (camera-relative, m), its lamp's output, and whether it is the far
 *  lamp's. */
export type Head = { x: number; y: number; z: number; power: number; far: boolean; aim: [number, number, number] };

export function headsOf(l: NightLayout, look: Look = LOOK): Head[] {
  const out: Head[] = [];
  const add = (lamp: Lamp, far: boolean) => {
    const a = (look.tilt * Math.PI) / 180;
    const yaw = (look.yaw * Math.PI) / 180;
    const shown = (look.yawShown * Math.PI) / 180;
    // The arm runs along (cos yaw, 0, sin yaw): the left head (side −1) comes toward the camera.
    for (const side of [-1, 1]) {
      const out1 = Math.sin(a);
      const aim: [number, number, number] = [side * out1 * Math.cos(yaw), -Math.cos(a), side * out1 * Math.sin(yaw)];
      out.push({ x: lamp.x + side * lamp.arm * Math.cos(shown), y: lamp.height - look.head[2] - l.eye, z: lamp.z + side * lamp.arm * Math.sin(shown), power: lamp.power, far, aim });
    }
  };
  add(l.near, false);
  if (l.far) add(l.far, true);
  return out;
}

/** A head's light in a direction: `down` is the cosine from the head's axis. A wide beam with a
 *  defined edge (`cone`: where the edge starts and ends, as cosines, and the spill beyond it),
 *  nothing above the lens (a street luminaire). */
export function emission(down: number, cone: Triple = LOOK.cone): number {
  const ss = (a: number, b: number, v: number) => {
    const x = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  return ss(cone[0], cone[1], down) * (0.4 + 0.6 * down) + cone[2] * ss(0.1, 0.55, down);
}

/** Direct light from the heads at a point (camera-relative, m), as the shaders compute it: what
 *  lights a snowflake there. Used by the tests. */
export function lightAt(heads: readonly Head[], p: { x: number; y: number; z: number }, look: Look = LOOK): number {
  let sum = 0;
  for (const h of heads) {
    const vx = p.x - h.x;
    const vy = p.y - h.y;
    const vz = p.z - h.z;
    const r2 = Math.max(vx * vx + vy * vy + vz * vz, 1e-4);
    const r = Math.sqrt(r2);
    const down = (vx * h.aim[0] + vy * h.aim[1] + vz * h.aim[2]) / r;
    sum += (h.power * (emission(down, look.cone) + look.halo) * Math.exp(-look.sigmaT * r)) / r2;
  }
  return sum;
}

/** Projects a camera-relative point (m) to the frame (CSS px). */
export function project(l: NightLayout, p: { x: number; y: number; z: number }): { x: number; y: number } {
  return { x: l.cx + (l.f * p.x) / p.z, y: l.hy - (l.f * p.y) / p.z };
}

/** Deterministic random numbers (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The flakes: eight numbers each (position, depth, nearness, size, flutter, phase), all in [0, 1). */
export function snowSeeds(count: number, seed = 11): Float32Array {
  const r = random(seed);
  const a = new Float32Array(count * 8);
  for (let i = 0; i < a.length; i++) a[i] = r();
  return a;
}

/** How many flakes: fewer on small screens and on medium devices. */
export function flakeCount(tier: Tier, frameW: number): number {
  const small = frameW < 700;
  if (tier === 'high') return small ? 1500 : 3200;
  return small ? 1100 : 2000;
}

// ─────────────────────────────── Shaders ───────────────────────────────

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

const LIGHT = `
uniform vec4 uHead[4];
uniform vec3 uAim[4];
uniform float uIsFar[4];
uniform vec4 uFog;
uniform vec3 uCone;
const float PI = 3.14159265;
float emission(float down) {
  return smoothstep(uCone.x, uCone.y, down) * (0.4 + 0.6 * down) + uCone.z * smoothstep(0.1, 0.55, down);
}
float phaseHG(float c, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5));
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
`;

const FULLSCREEN_VS = `${HEAD}
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The fog's light, once per size: R the near lamp along the whole ray, G the far lamp, B the near
 *  lamp up to the near post (what veils it), A the light the street sends back. */
const BAKE_FS = (samples: number) => `${HEAD}${LIGHT}
uniform vec2 uSize;
uniform vec3 uCam;
uniform vec4 uScene;
out vec4 outColor;
void main() {
  float eye = uScene.x, nearZ = uScene.y, rayEnd = uScene.z, albedo = uScene.w;
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec3 d = normalize(vec3((px.x - uCam.x) / uCam.z, (uCam.y - px.y) / uCam.z, 1.0));
  bool ground = d.y < -1e-4;
  float tEnd = ground ? min(rayEnd, eye / -d.y) : rayEnd;
  float tNear = min(tEnd, nearZ / d.z);
  float j = hash12(px);
  vec4 acc = vec4(0.0);
  for (int h = 0; h < 4; h++) {
    vec4 L = uHead[h];
    if (L.w <= 0.0) continue;
    float delta = dot(L.xyz, d);
    float D = max(length(L.xyz - delta * d), 0.9);
    float a0 = atan(-delta / D);
    float a1 = atan((tEnd - delta) / D);
    float an = atan((tNear - delta) / D);
    float sFull = 0.0;
    float sNear = 0.0;
    for (int i = 0; i < ${samples}; i++) {
      float u = (float(i) + fract(j + float(i) * 0.618034)) / float(${samples});
      float t = delta + D * tan(mix(a0, a1, u));
      vec3 v = t * d - L.xyz;
      float r = length(v);
      vec3 w = v / r;
      sFull += (emission(dot(w, uAim[h])) + uFog.w) * phaseHG(dot(w, -d), uFog.z) * exp(-uFog.y * (t + r));
      t = delta + D * tan(mix(a0, an, u));
      v = t * d - L.xyz;
      r = length(v);
      w = v / r;
      sNear += (emission(dot(w, uAim[h])) + uFog.w) * phaseHG(dot(w, -d), uFog.z) * exp(-uFog.y * (t + r));
    }
    float k = L.w * uFog.x / (D * float(${samples}));
    if (uIsFar[h] > 0.5) acc.g += sFull * (a1 - a0) * k;
    else {
      acc.r += sFull * (a1 - a0) * k;
      acc.b += sNear * (an - a0) * k;
    }
  }
  if (ground) {
    vec3 p = tEnd * d;
    float E = 0.0;
    for (int h = 0; h < 4; h++) {
      vec4 L = uHead[h];
      if (L.w <= 0.0) continue;
      vec3 v = p - L.xyz;
      float r2 = dot(v, v);
      float r = sqrt(r2);
      vec3 w = v / r;
      E += L.w * (emission(dot(w, uAim[h])) + uFog.w) * max(-w.y, 0.0) / r2 * exp(-uFog.y * r);
    }
    acc.a = E * albedo / PI * exp(-uFog.y * tEnd);
  }
  outColor = acc;
}`;

/** Multiple scattering, roughly: the fog's light spread wide by a Gaussian blur of a smaller copy
 *  (13 taps, run once across and once down). */
const BLUR_FS = `${HEAD}
uniform sampler2D uSrc;
uniform vec2 uStep;
uniform vec2 uOut;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (int i = -6; i <= 6; i++) {
    float w = exp(-float(i * i) / 18.0);
    acc += texture(uSrc, uv + uStep * float(i)) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`;

/** The air and the street: the baked fog, drifting in layers, the night sky and the wet street.
 *
 * - The mist moves: four layers of noise, larger and slower far away, smaller and quicker near the
 *   lens, carried by the wind, thicken and thin the fog's light. Inside the beam that reads as wisps
 *   of mist crossing the light, the way fog moves under a street lamp.
 * - The street is wet. Below the horizon each pixel sees the asphalt; puddles (a noise laid on the
 *   ground plane, so they keep their place in perspective) are darker and reflect: what the street
 *   reflects is the glow of the fog above the horizon, in the mirrored direction, blurred, rippled
 *   and weighted by water's Fresnel term (2 % looking down, nearly a mirror at grazing angles). The
 *   heads' own reflections are long streaks under their mirror images, as on wet asphalt. */
const SKY_FS = `${HEAD}
uniform vec2 uRes;
uniform sampler2D uBake;
uniform sampler2D uWide;
uniform float uWideK;
uniform sampler2D uNoise;
uniform vec4 uLevel;
uniform vec3 uLamp;
uniform vec3 uFrame;
uniform vec4 uStreet;
uniform vec4 uMirror[4];
uniform vec2 uMirrorK[4];
out vec4 outColor;
float mist(vec2 q, float t) {
  float n1 = texture(uNoise, q * 0.45 + vec2(t * 0.011, t * 0.002)).r;
  float n2 = texture(uNoise, q * 0.9 + vec2(t * 0.022, t * 0.004)).r;
  float n3 = texture(uNoise, q * 2.3 + vec2(t * 0.046, -t * 0.006)).r;
  float n4 = texture(uNoise, q * 5.1 + vec2(t * 0.09, t * 0.012)).r;
  return 1.0 + 0.24 * (n1 - 0.5) + 0.16 * (n2 - 0.5) + 0.08 * (n3 - 0.5) + 0.035 * (n4 - 0.5);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec4 b = texture(uBake, uv) + uWideK * texture(uWide, uv);
  float t = uLevel.z;
  vec2 q = vec2(uv.x * uRes.x / uRes.y, uv.y);
  float fog = (b.r * uLevel.x + b.g * uLevel.y) * mist(q, t);
  float street = b.a * (uLevel.x * 0.85 + uLevel.y * 0.15);
  float hz = exp(-abs(px.y - uFrame.y) / (uRes.y * 0.3));
  vec3 sky = vec3(0.0016, 0.00155, 0.0015) * (0.5 + 1.5 * hz);
  vec3 col = sky + uLamp * fog;
  float below = px.y - uFrame.y;
  if (below > 0.0) {
    // Where this pixel meets the street, in metres (f: uStreet.y, eye: uStreet.z, cx: uStreet.w).
    float z = uStreet.z * uStreet.y / below;
    vec2 ground = vec2((px.x - uStreet.w) * z / uStreet.y, z);
    // Puddles about a metre and a half across, with smaller ones between them.
    float puddle = smoothstep(0.42, 0.62, texture(uNoise, ground * 0.0104 + 0.37).r * 0.7 + texture(uNoise, ground * 0.039).r * 0.3);
    float wet = uStreet.x * mix(0.35, 1.0, puddle);
    // Ripples a few centimetres long, slow (melting snow, not rain): the reflection trembles a little.
    vec2 rip = vec2(texture(uNoise, ground * 0.0625 + vec2(0.0, t * 0.021)).r, texture(uNoise, ground * 0.05 - vec2(t * 0.017, 0.0)).r) - 0.5;
    vec2 m = vec2(px.x + rip.x * 2.5 * uFrame.x, uFrame.y - below + rip.y * 4.0 * uFrame.x);
    vec2 muv = vec2(m.x, uRes.y - m.y) / uRes;
    vec4 rb = 0.8 * texture(uBake, muv) + 2.6 * uWideK * texture(uWide, muv);
    float glow = (rb.r * uLevel.x + rb.g * uLevel.y) * mist(vec2(muv.x * uRes.x / uRes.y, muv.y), t);
    float c = below / sqrt(below * below + uStreet.y * uStreet.y);
    float fres = 0.02 + 0.98 * pow(1.0 - c, 5.0);
    float shine = 0.0;
    for (int h = 0; h < 4; h++) {
      if (uMirrorK[h].x <= 0.0) continue;
      // Brightest at the mirror image, with a long tail up to the horizon: the rough water sends
      // the light back from further and further away, more and more faintly.
      vec2 d = (px - uMirror[h].xy) / uMirror[h].zw;
      float streak = exp(-d.x * d.x) * (d.y < 0.0 ? exp(d.y) : exp(-d.y * d.y));
      shine += uMirrorK[h].x * streak * (0.75 + 0.5 * rip.x) * (uMirrorK[h].y > 0.5 ? uLevel.y : uLevel.x);
    }
    col += uLamp * (street * (1.0 - 0.45 * wet) + wet * (fres * glow + shine));
  }
  outColor = vec4(col * uFrame.z, 1.0);
}`;

const PROJECT = `
uniform vec2 uRes;
uniform vec3 uCam;
uniform vec2 uClip;
vec4 toClip(vec2 px, float z) {
  float A = (uClip.y + uClip.x) / (uClip.y - uClip.x);
  float B = -2.0 * uClip.y * uClip.x / (uClip.y - uClip.x);
  vec2 ndc = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  return vec4(ndc * z, A * z + B, z);
}
vec2 toPx(vec3 p) {
  return vec2(uCam.x + uCam.z * p.x / p.z, uCam.y - uCam.z * p.y / p.z);
}
`;

const SOLID_VS = `${HEAD}${PROJECT}
in vec3 aPos;
in vec3 aNor;
in float aMat;
out vec3 vPos;
out vec3 vNor;
flat out float vMat;
void main() {
  vPos = aPos;
  vNor = aNor;
  vMat = aMat;
  gl_Position = toClip(toPx(aPos), aPos.z);
}`;

/** The posts: dark satin paint lit by the heads, the lenses glowing, the fog in front of both. */
const SOLID_FS = `${HEAD}${LIGHT}
uniform vec2 uRes;
uniform sampler2D uBake;
uniform sampler2D uWide;
uniform float uWideK;
uniform vec4 uLevel;
uniform vec3 uLamp;
uniform vec3 uFrame;
uniform float uEmit;
in vec3 vPos;
in vec3 vNor;
flat in float vMat;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 b = texture(uBake, uv) + uWideK * texture(uWide, uv);
  bool far = mod(vMat, 2.0) > 0.5;
  bool lens = vMat > 1.5;
  float front = far ? b.r * uLevel.x * 0.92 + b.g * uLevel.y * 0.5 : b.b * uLevel.x;
  vec3 col;
  if (lens) {
    col = uLamp * uEmit * (far ? uLevel.y : uLevel.x);
  } else {
    vec3 n = normalize(vNor);
    vec3 V = normalize(-vPos);
    float lit = 0.0;
    for (int h = 0; h < 4; h++) {
      vec4 L = uHead[h];
      if (L.w <= 0.0) continue;
      float level = uIsFar[h] > 0.5 ? uLevel.y : uLevel.x;
      vec3 v = vPos - L.xyz;
      float r2 = max(dot(v, v), 0.02);
      float r = sqrt(r2);
      vec3 w = v / r;
      vec3 l = -w;
      float ndl = max(dot(n, l), 0.0);
      float spec = pow(max(dot(n, normalize(l + V)), 0.0), 28.0);
      float e = emission(dot(w, uAim[h])) + uFog.w;
      lit += level * L.w * e / r2 * exp(-uFog.y * r) * ndl * (0.3 / PI + 0.5 * spec);
    }
    float air = b.r * uLevel.x + b.g * uLevel.y;
    float fres = pow(1.0 - abs(dot(n, V)), 3.0);
    col = uLamp * (lit + air * (0.12 + 0.55 * fres)) * exp(-uFog.y * length(vPos));
  }
  col += uLamp * front;
  outColor = vec4(col * uFrame.z, 1.0);
}`;

/** The snow. Each flake moves with the wind and its own flutter; the integral of its velocity is
 *  closed-form, so the GPU places every flake from the time alone. */
const SNOW_VS = `${HEAD}${LIGHT}${PROJECT}
in vec4 aSeedA;
in vec4 aSeedB;
uniform vec4 uSnow;
uniform vec4 uSnow2;
uniform vec4 uSnow3;
uniform vec2 uFlake;
uniform vec4 uLevel;
uniform vec4 uAir;
uniform vec4 uPush;
out vec2 vLocal;
out vec3 vShape;
out float vBright;
const vec2 CORNER[4] = vec2[4](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0, 1.0));
void main() {
  float t = uSnow.x, fall = uSnow.y, wind = uSnow.z, shutter = uSnow.w;
  float focus = uSnow2.x, aperture = uSnow2.y, zMin = uSnow2.z, zMax = uSnow2.w;
  float eye = uSnow3.x, gain = uSnow3.y, gust = uSnow3.z, px1 = uSnow3.w;
  bool lensNear = aSeedA.w < 0.0012;
  float z = lensNear ? mix(0.7, 1.6, fract(aSeedA.z * 7.31)) : mix(zMin, zMax, aSeedA.z);
  float k = uCam.z / z;
  // The nearest flakes drift in the lee of the lens: slow, so they read as soft discs.
  float pace = lensNear ? 0.05 : mix(0.3, 1.0, smoothstep(1.0, 6.0, z));
  float speed = (0.75 + 0.5 * aSeedB.x) * pace;
  float amp = (0.2 + 0.6 * aSeedB.y) * pace;
  float om = 1.2 + 3.0 * aSeedB.z;
  float ph = aSeedB.w * 6.2831853;
  // Wind with slow gusts, and its integral.
  float wv = wind + gust * (sin(0.23 * t) + 0.5 * sin(0.61 * t + 1.3));
  float wx = wind * t - gust * (cos(0.23 * t) / 0.23 + 0.5 * cos(0.61 * t + 1.3) / 0.61);
  float vx = (wv + amp * sin(om * t + ph)) * pace;
  float vy = fall * speed + 0.6 * amp * cos(1.3 * om * t + ph);
  float x = wx * pace - amp / om * cos(om * t + ph) * pace;
  float y = fall * speed * t + 0.6 * amp / (1.3 * om) * sin(1.3 * om * t + ph);
  float margin = 140.0 * px1;
  vec2 ext = uRes + 2.0 * margin;
  // uAir: the air the visitor moved (m, x and y; a scroll lifts the camera, so near flakes travel
  // further than far ones), and its speed (m/s), which lengthens the streaks.
  vec2 head = mod(aSeedA.xy * ext + k * (vec2(x, y) + uAir.xy * pace), ext) - margin;
  // The pointer parts the air around it, more for the flakes near the lens.
  vec2 away = head - uPush.xy;
  float near_ = clamp(k / uPush.w, 0.35, 2.5);
  head += normalize(away + 1e-3) * uPush.z * near_ * 26.0 * px1 * exp(-dot(away, away) / (14400.0 * px1 * px1));
  vec2 vel = k * (vec2(vx, vy) + uAir.zw * pace);
  vec2 tail = head - vel * shutter;
  // Its place in the street: under the street, there is no flake.
  vec3 p = vec3((head.x - uCam.x) / k, (uCam.y - head.y) / k, z);
  if (p.y < -eye) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  // Lit by the heads, seen from the camera.
  vec3 toCam = normalize(-p);
  float light = 0.0;
  for (int h = 0; h < 4; h++) {
    vec4 L = uHead[h];
    if (L.w <= 0.0) continue;
    float level = uIsFar[h] > 0.5 ? uLevel.y : uLevel.x;
    vec3 v = p - L.xyz;
    float r2 = max(dot(v, v), 0.04);
    float r = sqrt(r2);
    vec3 w = v / r;
    light += level * L.w * (emission(dot(w, uAim[h])) + uFog.w) * phaseHG(dot(w, toCam), 0.7) / r2 * exp(-uFog.y * r);
  }
  light *= exp(-uFog.y * z);
  float size = mix(uFlake.x, uFlake.y, fract(aSeedB.x * 3.7 + aSeedB.z)) * k;
  float coc = aperture * abs(1.0 / z - 1.0 / focus);
  float rad = 0.5 * max(size, 1.1 * px1) + 0.5 * coc;
  vec2 seg = head - tail;
  float len = length(seg);
  vec2 dir = len > 1e-3 ? seg / len : vec2(0.0, 1.0);
  float half_ = 0.5 * len;
  vec2 mid = 0.5 * (head + tail);
  vec2 c = CORNER[gl_VertexID];
  float blur = clamp(coc / max(2.0 * rad, 1e-3), 0.0, 1.0);
  float ext2 = rad * (1.0 + 0.5 * blur) + 1.5 * px1;
  vec2 local = vec2(c.x * (half_ + ext2), c.y * ext2);
  vec2 pos = mid + dir * local.x + vec2(-dir.y, dir.x) * local.y;
  vLocal = local;
  vShape = vec3(half_, rad, blur);
  // The flake's light spread over its footprint.
  float area = 3.14159 * rad * rad + 2.0 * rad * len;
  float flux = 0.785 * size * size;
  vBright = gain * uLevel.w * light * flux / area;
  gl_Position = toClip(pos, z);
}`;

const SNOW_FS = `${HEAD}
uniform vec3 uLamp;
uniform vec3 uFrame;
in vec2 vLocal;
in vec3 vShape;
in float vBright;
out vec4 outColor;
void main() {
  float along = max(abs(vLocal.x) - vShape.x, 0.0);
  float d = length(vec2(along, vLocal.y));
  float r = vShape.y;
  // In focus: a crisp streak with a pixel of softness. Out of focus: a soft round disc.
  float crisp = 1.0 - smoothstep(r - 0.6, r + 0.6, d);
  float q = d / r;
  float soft = exp(-2.3 * q * q) * 1.35;
  float a = mix(crisp, soft, smoothstep(0.15, 0.6, vShape.z));
  if (a <= 0.003) discard;
  outColor = vec4(uLamp * vBright * a * uFrame.z, 1.0);
}`;

/** The film: the glare of the heads in the lens (over everything, the posts included), exposure,
 *  a filmic curve, grain and vignette. */
const FINAL_FS = `${HEAD}
uniform vec2 uRes;
uniform sampler2D uScene;
uniform vec4 uGrade;
uniform vec4 uGrade2;
uniform float uGrain;
uniform vec4 uGlare[4];
uniform float uGlareK[4];
uniform vec4 uLampPx;
uniform vec4 uView;
uniform float uFade;
out vec4 outColor;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  // The hero camera: uView = zoom, the point it keeps (x, y from the top) and a vertical lens shift.
  // A zoom changes the focal length and a shift moves the lens, so both move the picture as one.
  vec2 screen = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 px = uView.yz + (screen - vec2(0.0, uView.w) - uView.yz) / uView.x;
  vec2 uv = vec2(px.x, uRes.y - px.y) / uRes;
  vec2 suv = gl_FragCoord.xy / uRes;
  float g = 0.0;
  for (int h = 0; h < 4; h++) {
    if (uGlareK[h] <= 0.0) continue;
    vec2 dd = abs(px - uGlare[h].xy) - uGlare[h].zw;
    float d = max(length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0), 0.0) / uLampPx.w;
    g += uGlareK[h] * (0.35 * exp(-d / 2.5) + 0.07 * exp(-d / 12.0) + 0.018 * exp(-d / 55.0));
  }
  vec3 hdr = (texture(uScene, uv).rgb / uGrade.w + uLampPx.rgb * g) * uGrade.x;
  vec3 c = aces(hdr);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 0.9);
  vec3 s = pow(c, vec3(1.0 / 2.2));
  // The film's toe: deep blacks, as in night footage.
  s = pow(max(s - uGrade2.x, 0.0) / (1.0 - uGrade2.x), vec3(uGrade2.y));
  vec2 v = (suv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  s *= 1.0 - uGrade.z * smoothstep(0.35, 1.15, length(v));
  s *= 1.0 - uGrade2.z * smoothstep(0.5, 0.0, suv.y);
  // Leaving the hero the camera pushes into the night: the frame goes dark from its edges in.
  s *= 1.0 - uFade * (0.55 + 0.45 * smoothstep(0.15, 0.9, length(v)));
  float frame = floor(uGrade.y * 24.0);
  float n = hash(gl_FragCoord.xy + frame * 37.0) + hash(gl_FragCoord.xy * 1.37 + frame * 11.0) - 1.0;
  float sl = dot(s, vec3(0.333));
  s += n * 0.5 * uGrain * (0.08 + 1.8 * sl * (1.0 - sl));
  s += (hash(gl_FragCoord.yx + 17.0) - 0.5) / 255.0;
  outColor = vec4(s, 1.0);
}`;

// ─────────────────────────────── Geometry ───────────────────────────────

/** The posts as triangles: position (3), normal (3), material (1: 0 metal, 1 far metal, 2 lens,
 *  3 far lens). The pole is a tapered cylinder; the crossbar and the heads are boxes. */
export function postGeometry(l: NightLayout, look: Look = LOOK): Float32Array {
  const v: number[] = [];
  const tri = (a: number[], b: number[], c: number[], n: number[], m: number) => {
    v.push(...a, ...n, m, ...b, ...n, m, ...c, ...n, m);
  };
  const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], m: number) => {
    tri(a, b, c, n, m);
    tri(a, c, d, n, m);
  };
  const yaw = (look.yawShown * Math.PI) / 180;
  const ux = Math.cos(yaw);
  const uz = Math.sin(yaw);
  /** A box turned with the lamp: centre, half length along the arm, half height, half depth. The
   *  faces the camera can see: front, bottom (the lens, material `bottom`), both ends. */
  const box = (cx: number, cy: number, cz: number, hu: number, hv: number, hw: number, m: number, bottom: number) => {
    const P = (su: number, sv: number, sw: number) => [cx + su * hu * ux - sw * hw * uz, cy + sv * hv, cz + su * hu * uz + sw * hw * ux];
    const front = [uz, 0, -ux];
    quad(P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), front, m);
    quad(P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), P(-1, -1, -1), [0, -1, 0], bottom);
    quad(P(-1, -1, 1), P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), [-ux, 0, -uz], m);
    quad(P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), [ux, 0, uz], m);
  };
  const post = (lamp: Lamp, far: number) => {
    const ground = -l.eye;
    const topY = lamp.height - l.eye;
    const seg = 14;
    // The pole, from the street to just over the crossbar, a little thicker at the foot.
    for (let i = 0; i < seg; i++) {
      const a0 = Math.PI + (i / seg) * Math.PI;
      const a1 = Math.PI + ((i + 1) / seg) * Math.PI;
      const r0 = look.poleRadius * 1.35;
      const r1 = look.poleRadius;
      const p = (a: number, r: number, y: number) => [lamp.x + Math.cos(a) * r, y, lamp.z + Math.sin(a) * r];
      const n0 = [Math.cos(a0), 0, Math.sin(a0)];
      const n1 = [Math.cos(a1), 0, Math.sin(a1)];
      const A = p(a0, r0, ground);
      const B = p(a1, r0, ground);
      const C = p(a1, r1, topY + 0.05);
      const D = p(a0, r1, topY + 0.05);
      v.push(...A, ...n0, far, ...B, ...n1, far, ...C, ...n1, far);
      v.push(...A, ...n0, far, ...C, ...n1, far, ...D, ...n0, far);
    }
    // The crossbar.
    const bar = 0.02;
    box(lamp.x, topY, lamp.z, lamp.arm, bar, bar, far, far);
    // The heads: slabs at the ends of the bar, their lenses underneath.
    const [hx, hz, ht] = look.head;
    for (const side of [-1, 1]) {
      box(lamp.x + side * lamp.arm * ux, topY - ht / 2 + 0.005, lamp.z + side * lamp.arm * uz, hx, ht / 2 + 0.005, hz, far, 2 + far);

    }
  };
  post(l.near, 0);
  if (l.far) post(l.far, 1);
  return new Float32Array(v);
}

/** The screen box of a head's lens (CSS px): centre and half size. */
export function lensBox(l: NightLayout, h: Head, look: Look = LOOK): { x: number; y: number; hw: number; hh: number } {
  const [hx, hz] = look.head;
  const yaw = (look.yawShown * Math.PI) / 180;
  const ux = Math.cos(yaw);
  const uz = Math.sin(yaw);
  const pts = [-1, 1].flatMap((su) => [-1, 1].map((sw) => project(l, { x: h.x + su * hx * ux - sw * hz * uz, y: h.y, z: h.z + su * hx * uz + sw * hz * ux })));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: Math.max((y1 - y0) / 2, 0.5) };
}

// ─────────────────────────────── Runtime ───────────────────────────────

/** A head's reflection in the wet street: its mirror image under the street (CSS px), half as wide
 *  as the head is long (a little more), and stretched towards the camera, longer the further below
 *  the horizon the mirror image is (the rough water spreads it along the line of sight). */
export function mirrorOf(l: NightLayout, h: Head, look: Look = LOOK): { x: number; y: number; w: number; h: number } {
  const m = project(l, { x: h.x, y: -2 * l.eye - h.y, z: h.z });
  const len = (look.head[0] * l.f) / h.z;
  return { x: m.x, y: m.y, w: Math.max(2, len * look.streak[0]), h: Math.max(8, (m.y - l.hy) * look.streak[1]) };
}

export type NightStreetOptions = {
  canvas: HTMLCanvasElement;
  /** The frame the canvas fills (the hero) and the mark's slot in it. */
  frame: HTMLElement;
  mark: HTMLElement;
  /** The line of words under the mark: the far lamp stands level with it, clear of it. */
  words?: HTMLElement | null;
  tier: Tier;
  isReduced: () => boolean;
  onReducedChange: (cb: (reduced: boolean) => void) => () => void;
  /** Height of the site's bar (CSS px): the crossbar stays under it. */
  barHeight?: () => number;
  /** Look development only. */
  look?: Partial<Look>;
  /** A fixed time (s) for still frames, so tests and stills are reproducible. */
  stillTime?: number;
  /** Pixels per CSS pixel. By default the screen's, capped by tier; the still pictures set it. */
  pixelRatio?: number;
  /** Samples per pixel and lamp when the fog is computed (once per size). */
  samples?: number;
  /** Called once if the scene cannot run here: no WebGL 2, or the GPU rejects its programs. */
  onFallback?: () => void;
  /**
   * The hero camera and the lamp's cue (hero-state.ts): a zoom about a point of the canvas (CSS px),
   * a vertical lens shift, how much darker the picture is (0 to 1), and when the near lamp starts to
   * come on (performance.now() ms, possibly ahead: the lamp stays off until then; NaN lets it come
   * on when the hero is first drawn). The stills leave it out.
   */
  view?: () => { zoom: number; ox: number; oy: number; dy: number; lampAt: number; fade: number };
  /** The air reacts to the pointer and to scrolling (off for the stills). */
  interactive?: boolean;
  /** Draw the first frame as soon as possible instead of at the first idle moment (the intro). */
  eager?: boolean;
};

type GL = WebGL2RenderingContext;

/** Compiles and links a program without waiting for the driver (see `linked`). */
/** An element's box relative to the frame's (CSS px), or nothing when there is no element or it
 *  is not laid out. */
function rectIn(el: HTMLElement | null | undefined, fr: DOMRect): Rect | undefined {
  const r = el?.getBoundingClientRect();
  if (!r || (!r.width && !r.height)) return undefined;
  return { x: r.left - fr.left, y: r.top - fr.top, w: r.width, h: r.height };
}

function program(gl: GL, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh) continue;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(p);
  return p;
}

/** Whether a program linked. Waits for the driver if it is still compiling. */
function linked(gl: GL, p: WebGLProgram): boolean {
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return true;
  // Look development reads the reason here; the page falls back quietly to the scene's picture.
  (globalThis as { __nightLog?: string[] }).__nightLog?.push(String(gl.getProgramInfoLog(p)));
  return false;
}

/** The lamp comes on the way lamps do: a flicker, then steady (seconds → level). */
export function lampOn(s: number): number {
  const keys: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [0.2, 0.85],
    [0.33, 0.2],
    [0.66, 1],
  ];
  if (s <= 0) return 0;
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i]!;
    const [t0, v0] = keys[i - 1]!;
    if (s < t1) {
      const u = (s - t0) / (t1 - t0);
      return v0 + (v1 - v0) * u * u * (3 - 2 * u);
    }
  }
  return 1;
}

/** Starts the scene and returns the function that stops it and frees everything. */
export function startNightStreet(o: NightStreetOptions): () => void {
  const look: Look = { ...LOOK, ...o.look };
  const gl = o.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'default' });
  if (!gl) {
    o.onFallback?.();
    return () => undefined;
  }
  // With this extension the driver compiles in the background and the page asks whether it is done,
  // instead of waiting for it.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  let reduced = o.isReduced();
  let failed = false;
  const fail = () => {
    if (failed) return;
    failed = true;
    o.onFallback?.();
  };
  let disposed = false;
  let lost = false;

  type Programs = { bake: WebGLProgram; sky: WebGLProgram; solid: WebGLProgram; snow: WebGLProgram; final: WebGLProgram; blur: WebGLProgram };
  type Res = Programs & {
    empty: WebGLVertexArrayObject;
    postVao: WebGLVertexArrayObject;
    postBuf: WebGLBuffer;
    snowVao: WebGLVertexArrayObject;
    snowBuf: WebGLBuffer;
    noise: WebGLTexture;
    bakeTex: WebGLTexture;
    bakeFbo: WebGLFramebuffer;
    wideTex: [WebGLTexture, WebGLTexture];
    wideFbo: [WebGLFramebuffer, WebGLFramebuffer];
    sceneTex: WebGLTexture;
    sceneFbo: WebGLFramebuffer;
    depth: WebGLRenderbuffer;
    float: boolean;
  };
  let R: Res | null = null;
  let building: Programs | null = null;
  let postCount = 0;
  let flakes = 0;
  let maxFlakes = 0;
  let layout: NightLayout | null = null;
  let heads: Head[] = [];
  let W = 0;
  let H = 0;
  let BW = 0;
  let BH = 0;
  let dpr = 1;
  let base = 1;
  let scaleOut = 1;
  // Resolution: 1 at first, lowered (never raised) while frames keep arriving late.
  let quality = 1;

  function compileAll(): Programs {
    const g = gl!;
    return {
      bake: program(g, FULLSCREEN_VS, BAKE_FS(o.samples ?? 18)),
      sky: program(g, FULLSCREEN_VS, SKY_FS),
      solid: program(g, SOLID_VS, SOLID_FS),
      snow: program(g, SNOW_VS, SNOW_FS),
      final: program(g, FULLSCREEN_VS, FINAL_FS),
      blur: program(g, FULLSCREEN_VS, BLUR_FS),
    };
  }

  function init(progs: Programs): Res | null {
    const g = gl!;
    const all = Object.values(progs);
    if (!all.every((p) => linked(g, p))) {
      all.forEach((p) => g.deleteProgram(p));
      return null;
    }
    const { snow, solid } = progs;
    const float = !!g.getExtension('EXT_color_buffer_float');
    const empty = g.createVertexArray();
    // Tileable value noise: random values, smoothed by the texture's own filtering.
    const N = 64;
    const rnd = random(5);
    const data = new Uint8Array(N * N);
    for (let i = 0; i < data.length; i++) data[i] = Math.round(rnd() * 255);
    const noise = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, noise);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texImage2D(g.TEXTURE_2D, 0, g.R8, N, N, 0, g.RED, g.UNSIGNED_BYTE, data);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.REPEAT);
    const target = () => {
      const t = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      return t;
    };
    const postBuf = g.createBuffer();
    const postVao = g.createVertexArray();
    g.bindVertexArray(postVao);
    g.bindBuffer(g.ARRAY_BUFFER, postBuf);
    const sp = 7 * 4;
    const loc = (p: WebGLProgram, n: string) => g.getAttribLocation(p, n);
    g.enableVertexAttribArray(loc(solid, 'aPos'));
    g.vertexAttribPointer(loc(solid, 'aPos'), 3, g.FLOAT, false, sp, 0);
    g.enableVertexAttribArray(loc(solid, 'aNor'));
    g.vertexAttribPointer(loc(solid, 'aNor'), 3, g.FLOAT, false, sp, 12);
    g.enableVertexAttribArray(loc(solid, 'aMat'));
    g.vertexAttribPointer(loc(solid, 'aMat'), 1, g.FLOAT, false, sp, 24);
    const snowBuf = g.createBuffer();
    const snowVao = g.createVertexArray();
    g.bindVertexArray(snowVao);
    g.bindBuffer(g.ARRAY_BUFFER, snowBuf);
    maxFlakes = flakeCount(o.tier === 'low' ? 'medium' : o.tier, 1e4);
    g.bufferData(g.ARRAY_BUFFER, snowSeeds(maxFlakes), g.STATIC_DRAW);
    g.enableVertexAttribArray(loc(snow, 'aSeedA'));
    g.vertexAttribPointer(loc(snow, 'aSeedA'), 4, g.FLOAT, false, 32, 0);
    g.vertexAttribDivisor(loc(snow, 'aSeedA'), 1);
    g.enableVertexAttribArray(loc(snow, 'aSeedB'));
    g.vertexAttribPointer(loc(snow, 'aSeedB'), 4, g.FLOAT, false, 32, 16);
    g.vertexAttribDivisor(loc(snow, 'aSeedB'), 1);
    g.bindVertexArray(null);
    return {
      ...progs,
      empty,
      postVao,
      postBuf,
      snowVao,
      snowBuf,
      noise,
      bakeTex: target(),
      bakeFbo: g.createFramebuffer(),
      wideTex: [target(), target()],
      wideFbo: [g.createFramebuffer(), g.createFramebuffer()],
      sceneTex: target(),
      sceneFbo: g.createFramebuffer(),
      depth: g.createRenderbuffer(),
      float,
    };
  }

  // Uniform locations, looked up once per program.
  const cache = new WeakMap<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const U = (p: WebGLProgram, name: string) => {
    let m = cache.get(p);
    if (!m) cache.set(p, (m = new Map()));
    if (!m.has(name)) m.set(name, gl!.getUniformLocation(p, name));
    return m.get(name) ?? null;
  };

  function setLights(p: WebGLProgram) {
    const g = gl!;
    const hv = new Float32Array(16);
    const ha = new Float32Array(12);
    const hf = new Float32Array(4);
    heads.forEach((h, i) => {
      hv.set([h.x, h.y, h.z, h.power * look.power], i * 4);
      ha.set(h.aim, i * 3);
      hf[i] = h.far ? 1 : 0;
    });
    g.uniform4fv(U(p, 'uHead'), hv);
    g.uniform3fv(U(p, 'uAim'), ha);
    g.uniform1fv(U(p, 'uIsFar'), hf);
    g.uniform4f(U(p, 'uFog'), look.sigmaS, look.sigmaT, look.g, look.halo);
    g.uniform3f(U(p, 'uCone'), look.cone[0], look.cone[1], look.cone[2]);
  }

  function resize(): boolean {
    const g = gl!;
    const r = R!;
    // Relative to the canvas, which the scroll may move (with the mark's slot) for parallax.
    const fr = o.canvas.getBoundingClientRect();
    const mr = o.mark.getBoundingClientRect();
    if (!fr.width || !fr.height || !mr.width) return false;
    const small = fr.width < 700;
    const cap = o.tier === 'high' && !small ? 1.5 : 1.25;
    base = o.pixelRatio ?? Math.min(window.devicePixelRatio || 1, cap);
    const mark = { x: mr.left - fr.left, y: mr.top - fr.top, w: mr.width, h: mr.height };
    layout = nightLayout({ w: fr.width, h: fr.height }, mark, o.barHeight?.() ?? 72, look, rectIn(o.words, fr));
    heads = headsOf(layout, look);
    mirrors = heads.map((h) => mirrorOf(layout!, h, look));
    flakes = Math.min(maxFlakes, flakeCount(o.tier === 'low' ? 'medium' : o.tier, fr.width));
    // The fog at a third of the size (it is soft, and computing it is the costly part), whatever the
    // resolution does later.
    BW = Math.max(96, Math.min(720, Math.round((fr.width * base) / 3)));
    BH = Math.max(64, Math.round((BW * fr.height) / fr.width));
    const fmt = r.float ? g.RGBA16F : g.RGBA8;
    const type = r.float ? g.HALF_FLOAT : g.UNSIGNED_BYTE;
    scaleOut = r.float ? 1 : 1 / 8;
    g.bindTexture(g.TEXTURE_2D, r.bakeTex);
    g.texImage2D(g.TEXTURE_2D, 0, fmt, BW, BH, 0, g.RGBA, type, null);
    g.bindFramebuffer(g.FRAMEBUFFER, r.bakeFbo);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, r.bakeTex, 0);
    if (!targets()) return false;
    // The posts.
    const geo = postGeometry(layout, look);
    postCount = geo.length / 7;
    g.bindBuffer(g.ARRAY_BUFFER, r.postBuf);
    g.bufferData(g.ARRAY_BUFFER, geo, g.STATIC_DRAW);
    // The fog, once.
    g.bindFramebuffer(g.FRAMEBUFFER, r.bakeFbo);
    g.viewport(0, 0, BW, BH);
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    g.useProgram(r.bake);
    setLights(r.bake);
    const s = BW / layout.w;
    g.uniform2f(U(r.bake, 'uSize'), BW, BH);
    g.uniform3f(U(r.bake, 'uCam'), layout.cx * s, layout.hy * s, layout.f * s);
    g.uniform4f(U(r.bake, 'uScene'), layout.eye, layout.near.z, 160, look.groundAlbedo);
    g.bindVertexArray(r.empty);
    g.drawArrays(g.TRIANGLES, 0, 3);
    // Multiple scattering: a quarter-size copy, blurred across and down, twice.
    const QW = Math.max(24, Math.round(BW / 4));
    const QH = Math.max(16, Math.round(BH / 4));
    for (let i = 0; i < 2; i++) {
      g.bindTexture(g.TEXTURE_2D, r.wideTex[i]!);
      g.texImage2D(g.TEXTURE_2D, 0, fmt, QW, QH, 0, g.RGBA, type, null);
      g.bindFramebuffer(g.FRAMEBUFFER, r.wideFbo[i]!);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, r.wideTex[i]!, 0);
    }
    g.useProgram(r.blur);
    g.uniform1i(U(r.blur, 'uSrc'), 0);
    g.uniform2f(U(r.blur, 'uOut'), QW, QH);
    g.activeTexture(g.TEXTURE0);
    g.viewport(0, 0, QW, QH);
    const passes: Array<[WebGLTexture, number, [number, number]]> = [
      [r.bakeTex, 0, [1.5 / BW, 0]],
      [r.wideTex[0]!, 1, [0, 1.5 / QH]],
      [r.wideTex[1]!, 0, [1.5 / QW, 0]],
      [r.wideTex[0]!, 1, [0, 1.5 / QH]],
    ];
    for (const [src, dst, step] of passes) {
      g.bindFramebuffer(g.FRAMEBUFFER, r.wideFbo[dst]!);
      g.bindTexture(g.TEXTURE_2D, src);
      g.uniform2f(U(r.blur, 'uStep'), step[0], step[1]);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    return true;
  }

  /** The canvas and the scene's target, at the frame's size times the resolution. */
  function targets(): boolean {
    const g = gl!;
    const r = R!;
    const l = layout!;
    dpr = base * quality;
    W = Math.max(1, Math.round(l.w * dpr));
    H = Math.max(1, Math.round(l.h * dpr));
    o.canvas.width = W;
    o.canvas.height = H;
    const fmt = r.float ? g.RGBA16F : g.RGBA8;
    const type = r.float ? g.HALF_FLOAT : g.UNSIGNED_BYTE;
    g.bindTexture(g.TEXTURE_2D, r.sceneTex);
    g.texImage2D(g.TEXTURE_2D, 0, fmt, W, H, 0, g.RGBA, type, null);
    g.bindRenderbuffer(g.RENDERBUFFER, r.depth);
    g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, W, H);
    g.bindFramebuffer(g.FRAMEBUFFER, r.sceneFbo);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, r.sceneTex, 0);
    g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, r.depth);
    const ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    return ok;
  }

  // Levels: the near lamp, the far one and the snow, and the clock.
  let t = o.stillTime ?? 9.4;
  let onAt = -1;
  // The heads' reflections in the wet street (CSS px): centre, half width, half length.
  let mirrors: Array<{ x: number; y: number; w: number; h: number }> = [];
  // Air moved by the visitor: the pointer (CSS px in the canvas, and how strongly, easing back to
  // nothing when it stops) and the scroll (the camera's lift in metres, and its speed).
  const air = { x: -1e4, y: -1e4, push: 0, want: 0, lift: 0, speed: 0, scroll: -1 };
  const view = () => o.view?.() ?? { zoom: 1, ox: 0, oy: 0, dy: 0, lampAt: Number.NaN, fade: 0 };

  function draw(now: number) {
    const g = gl!;
    const r = R!;
    const l = layout!;
    let near = 1;
    let snow = 1;
    const v = view();
    if (moving()) {
      // The intro holds the lamp off (lampAt -1) and then gives its cue; without an intro the lamp
      // comes on when the hero is first drawn.
      const s = Number.isNaN(v.lampAt) ? (onAt < 0 ? 0 : (now - onAt) / 1000) : (now - v.lampAt) / 1000;
      near = lampOn(s);
      snow = Math.min(1, Math.max(0, (s - 0.45) / 1.4));
    }
    const far = 1;
    const sx = W / l.w;
    // The scene, in linear light.
    g.bindFramebuffer(g.FRAMEBUFFER, r.sceneFbo);
    g.viewport(0, 0, W, H);
    // The snow leaves depth writes off, and a clear only touches what the mask lets it write.
    g.depthMask(true);
    g.clear(g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    g.depthMask(false);
    g.useProgram(r.sky);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, r.bakeTex);
    g.uniform1i(U(r.sky, 'uBake'), 0);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, r.noise);
    g.uniform1i(U(r.sky, 'uNoise'), 1);
    g.activeTexture(g.TEXTURE2);
    g.bindTexture(g.TEXTURE_2D, r.wideTex[1]!);
    g.uniform1i(U(r.sky, 'uWide'), 2);
    g.uniform1f(U(r.sky, 'uWideK'), look.wide);
    g.uniform2f(U(r.sky, 'uRes'), W, H);
    g.uniform4f(U(r.sky, 'uLevel'), near, far, t, snow);
    g.uniform3f(U(r.sky, 'uLamp'), look.lamp[0], look.lamp[1], look.lamp[2]);
    const gb = new Float32Array(16);
    const gk = new Float32Array(4);
    heads.forEach((h, i) => {
      const b = lensBox(l, h, look);
      gb.set([b.x * sx, b.y * sx, b.hw * sx, b.hh * sx], i * 4);
      gk[i] = (h.far ? far * 0.55 : near) * h.power;
    });
    g.uniform3f(U(r.sky, 'uFrame'), sx, l.hy * sx, scaleOut);
    g.uniform4f(U(r.sky, 'uStreet'), look.wet, l.f * sx, l.eye, l.cx * sx);
    const mv = new Float32Array(16);
    const mk = new Float32Array(8);
    mirrors.forEach((m, i) => {
      mv.set([m.x * sx, m.y * sx, m.w * sx, m.h * sx], i * 4);
      mk.set([look.shine * heads[i]!.power, heads[i]!.far ? 1 : 0], i * 2);
    });
    g.uniform4fv(U(r.sky, 'uMirror'), mv);
    g.uniform2fv(U(r.sky, 'uMirrorK'), mk);
    g.bindVertexArray(r.empty);
    g.drawArrays(g.TRIANGLES, 0, 3);
    // The posts.
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LESS);
    g.depthMask(true);
    g.useProgram(r.solid);
    setLights(r.solid);
    g.uniform1i(U(r.solid, 'uBake'), 0);
    g.uniform1i(U(r.solid, 'uWide'), 2);
    g.uniform1f(U(r.solid, 'uWideK'), look.wide);
    g.uniform2f(U(r.solid, 'uRes'), W, H);
    g.uniform3f(U(r.solid, 'uCam'), l.cx * sx, l.hy * sx, l.f * sx);
    g.uniform2f(U(r.solid, 'uClip'), 0.5, 400);
    g.uniform4f(U(r.solid, 'uLevel'), near, far, t, snow);
    g.uniform3f(U(r.solid, 'uLamp'), look.lamp[0], look.lamp[1], look.lamp[2]);
    g.uniform3f(U(r.solid, 'uFrame'), sx, l.hy * sx, scaleOut);
    g.uniform1f(U(r.solid, 'uEmit'), look.emit);
    g.bindVertexArray(r.postVao);
    g.drawArrays(g.TRIANGLES, 0, postCount);
    // The snow, added to the light, behind the posts where they hide it.
    if (snow > 0) {
      g.depthMask(false);
      g.depthFunc(g.LEQUAL);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE);
      g.useProgram(r.snow);
      setLights(r.snow);
      g.uniform2f(U(r.snow, 'uRes'), W, H);
      g.uniform3f(U(r.snow, 'uCam'), l.cx * sx, l.hy * sx, l.f * sx);
      g.uniform2f(U(r.snow, 'uClip'), 0.5, 400);
      g.uniform4f(U(r.snow, 'uSnow'), t, look.fall, look.wind, look.shutter);
      g.uniform4f(U(r.snow, 'uSnow2'), l.focus, look.aperture * (l.f * sx) / 1330, look.zMin, look.zMax);
      g.uniform4f(U(r.snow, 'uSnow3'), l.eye, look.snowGain, look.gust, sx);
      g.uniform2f(U(r.snow, 'uFlake'), look.flake[0], look.flake[1]);
      g.uniform4f(U(r.snow, 'uLevel'), near, far, t, snow);
      g.uniform4f(U(r.snow, 'uAir'), 0, -air.lift, 0, -air.speed);
      g.uniform4f(U(r.snow, 'uPush'), air.x * sx, air.y * sx, air.push * look.push, (l.f * sx) / l.near.z);
      g.uniform3f(U(r.snow, 'uLamp'), look.lamp[0], look.lamp[1], look.lamp[2]);
      g.uniform3f(U(r.snow, 'uFrame'), sx, l.hy * sx, scaleOut);
      g.bindVertexArray(r.snowVao);
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, flakes);
      g.disable(g.BLEND);
    }
    g.disable(g.DEPTH_TEST);
    // The film.
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, W, H);
    g.useProgram(r.final);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, r.sceneTex);
    g.uniform1i(U(r.final, 'uScene'), 0);
    g.uniform2f(U(r.final, 'uRes'), W, H);
    g.uniform4f(U(r.final, 'uGrade'), look.exposure, t, look.vignette, scaleOut);
    g.uniform1f(U(r.final, 'uGrain'), look.grain);
    g.uniform4f(U(r.final, 'uGrade2'), look.black, look.contrast, look.grad, 0);
    g.uniform4fv(U(r.final, 'uGlare'), gb);
    g.uniform1fv(U(r.final, 'uGlareK'), gk);
    g.uniform4f(U(r.final, 'uLampPx'), look.lamp[0], look.lamp[1], look.lamp[2], sx);
    g.uniform4f(U(r.final, 'uView'), Math.max(1e-3, v.zoom), v.ox * sx, v.oy * sx, v.dy * sx);
    g.uniform1f(U(r.final, 'uFade'), Math.min(1, Math.max(0, v.fade)));
    g.bindVertexArray(r.empty);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.bindVertexArray(null);
  }

  let raf = 0;
  let last = 0;
  let inView = false;
  let ready = false;
  const moving = () => !reduced;

  // Frames that keep arriving late (a weak or busy GPU) cost the page its smoothness: after a
  // second and a half of them the scene draws a fifth fewer pixels per side, down to half. The fog
  // is soft and the snow is blurred by its own motion, so the picture barely changes.
  let late = 0;
  let settle = 0;
  function adapt(ms: number) {
    late = late ? late * 0.94 + Math.min(ms, 100) * 0.06 : ms;
    settle += ms;
    if (settle < 1500 || late < 24 || quality <= 0.5 || o.pixelRatio) return;
    settle = 0;
    quality = Math.max(0.5, quality * 0.8);
    if (targets()) return;
    quality = 1;
    targets();
  }

  function stepAir(dt: number) {
    if (!o.interactive) return;
    // The pointer's push eases in while it moves and fades in about a second once it stops.
    air.want = Math.max(0, air.want - dt * 0.9);
    air.push += (air.want - air.push) * (1 - Math.exp(-dt * 6));
    // A scroll lifts the camera (the hero's own height at most) and moves the air past the lens.
    const y = Math.min(Math.max(window.scrollY, 0), o.frame.offsetHeight || 1e4);
    if (air.scroll < 0) air.scroll = y;
    const dy = y - air.scroll;
    air.scroll = y;
    air.lift = y * look.lift;
    const speed = dt > 0 ? (dy * look.lift) / dt : 0;
    air.speed += (speed - air.speed) * (1 - Math.exp(-dt * 8));
  }

  function frame(now: number) {
    raf = 0;
    if (disposed || lost || !ready) return;
    const ms = now - last;
    last = now;
    if (onAt < 0) onAt = now;
    const dt = Math.min(ms / 1000, 1 / 20);
    t += dt;
    stepAir(dt);
    adapt(ms);
    draw(now);
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    const run = ready && moving() && inView && !document.hidden && !lost;
    if (run && !raf) {
      last = performance.now();
      late = 0;
      settle = 0;
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function rebuild() {
    if (disposed || lost || failed) return;
    if (!R) {
      building ??= compileAll();
      const progs = building;
      if (parallel && !Object.values(progs).every((p) => gl!.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
        pending = requestAnimationFrame(() => {
          pending = 0;
          rebuild();
        });
        return;
      }
      building = null;
      R = init(progs);
      if (!R) return fail();
    }
    if (!resize()) return;
    ready = true;
    draw(performance.now());
    o.canvas.dataset.on = '';
    sync();
  }

  // The first drawing waits for an idle moment, so it never competes with the first paint.
  let pending = 0;
  let idle = 0;
  const schedule = () => {
    if (pending || idle) return;
    if (!ready && !o.eager && typeof requestIdleCallback === 'function') {
      idle = requestIdleCallback(
        () => {
          idle = 0;
          rebuild();
        },
        { timeout: 1200 },
      );
      return;
    }
    pending = requestAnimationFrame(() => {
      pending = 0;
      rebuild();
    });
  };
  const ro = new ResizeObserver(schedule);
  ro.observe(o.frame);
  ro.observe(o.mark);
  if (o.words) ro.observe(o.words);
  const io = new IntersectionObserver(([e]) => {
    inView = !!e?.isIntersecting;
    sync();
  });
  io.observe(o.frame);
  const onVisibility = () => sync();
  document.addEventListener('visibilitychange', onVisibility);
  const onPointer = (e: PointerEvent) => {
    if (!o.interactive || reduced) return;
    const r = o.canvas.getBoundingClientRect();
    air.x = e.clientX - r.left;
    air.y = e.clientY - r.top;
    air.want = 1;
  };
  if (o.interactive) window.addEventListener('pointermove', onPointer, { passive: true });
  const offReduced = o.onReducedChange((r) => {
    reduced = r;
    if (ready && !lost) draw(performance.now());
    sync();
  });
  const mo = new MutationObserver(() => sync());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-intro'] });
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    ready = false;
    R = null;
    building = null;
    sync();
  };
  const onRestored = () => {
    lost = false;
    rebuild();
  };
  o.canvas.addEventListener('webglcontextlost', onLost);
  o.canvas.addEventListener('webglcontextrestored', onRestored);

  return () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    if (pending) cancelAnimationFrame(pending);
    if (idle) cancelIdleCallback(idle);
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pointermove', onPointer);
    offReduced();
    o.canvas.removeEventListener('webglcontextlost', onLost);
    o.canvas.removeEventListener('webglcontextrestored', onRestored);
    if (building && !gl.isContextLost()) Object.values(building).forEach((p) => gl.deleteProgram(p));
    building = null;
    if (R && !gl.isContextLost()) {
      const r = R;
      [r.bake, r.sky, r.solid, r.snow, r.final, r.blur].forEach((p) => gl.deleteProgram(p));
      [r.empty, r.postVao, r.snowVao].forEach((v) => gl.deleteVertexArray(v));
      [r.postBuf, r.snowBuf].forEach((b) => gl.deleteBuffer(b));
      [r.noise, r.bakeTex, r.sceneTex, ...r.wideTex].forEach((x) => gl.deleteTexture(x));
      [r.bakeFbo, r.sceneFbo, ...r.wideFbo].forEach((f) => gl.deleteFramebuffer(f));
      gl.deleteRenderbuffer(r.depth);
    }
    R = null;
  };
}

// ─────────────────────────────── The picture ───────────────────────────────

export type NightStill = {
  /** Path of the WebP under public/. */
  src: string;
  /** The layout it was rendered at (CSS px): the hero's, as measured in a browser, but wider or
   *  taller so it still covers frames of other proportions. */
  frame: { w: number; h: number };
  mark: Rect;
  /** The line of words under the mark, when it was rendered with one (the far lamp stands level
   *  with it). The pictures have none: where the words fall next to the post changes from screen to
   *  screen, so a far lamp drawn into the picture would land behind them on some. */
  words?: Rect;
  bar: number;
  /** Pixels per CSS pixel of the file. */
  density: number;
};

/**
 * The scene as pictures (rendered by scripts/render-night.mjs with this file), for devices that
 * should not run WebGL scenes and browsers without WebGL 2. "wide" is the hero of a desktop screen
 * (the mark as at 1440 × 900) with the street widened to 2.16:1 and 2 m of air above the lamp, as
 * much as a 2560 × 1440 screen shows; "tall" is a phone's hero (390 wide), where the post is taller.
 * Both show the near lamp alone (see NightStill.words).
 */
export const NIGHT_STILLS: Record<'wide' | 'tall', NightStill> = {
  wide: { src: '/images/night/street.webp', frame: { w: 2160, h: 1000 }, mark: { x: 985.5, y: 359, w: 189, h: 226.8 }, bar: 64, density: 1.25 },
  tall: { src: '/images/night/street-tall.webp', frame: { w: 390, h: 1200 }, mark: { x: 117, y: 152, w: 156, h: 187.2 }, bar: 64, density: 2 },
};

/** The picture that suits a layout: the tall one where the post had to grow (narrow frames). */
export function stillFor(l: NightLayout, look: Look = LOOK): 'wide' | 'tall' {
  return l.near.height > look.height + 0.01 ? 'tall' : 'wide';
}

/**
 * Where a picture goes (CSS px, scale about its top left corner): the size and place that put its
 * near post where the live scene would stand it, at the same scale, with the heads at the same
 * height. Where that would leave an edge of the hero uncovered, the picture moves the few pixels
 * that cover it (the top first).
 */
export function stillPlacement(still: NightStill, l: NightLayout, look: Look = LOOK): { scale: number; x: number; y: number } {
  const r = nightLayout(still.frame, still.mark, still.bar, look, still.words);
  const top = (m: NightLayout) => project(m, { x: m.near.x, y: m.near.height - m.eye, z: m.near.z });
  const scale = l.f / l.near.z / (r.f / r.near.z);
  const a = top(l);
  const b = top(r);
  const cover = (at: number, size: number, frame: number) => Math.min(0, Math.max(at, frame - size * scale));
  return { scale, x: cover(a.x - b.x * scale, still.frame.w, l.w), y: cover(a.y - b.y * scale, still.frame.h, l.h) };
}

export type NightStillOptions = {
  img: HTMLImageElement;
  frame: HTMLElement;
  mark: HTMLElement;
  words?: HTMLElement | null;
  barHeight?: () => number;
};

/** Shows the scene's picture in an <img> and keeps it placed on the layout. Returns the stop. */
export function startNightStill(o: NightStillOptions): () => void {
  let kind: 'wide' | 'tall' | null = null;
  const place = () => {
    const fr = o.frame.getBoundingClientRect();
    const mr = o.mark.getBoundingClientRect();
    if (!fr.width || !fr.height || !mr.width) return;
    const mark = { x: mr.left - fr.left, y: mr.top - fr.top, w: mr.width, h: mr.height };
    const l = nightLayout({ w: fr.width, h: fr.height }, mark, o.barHeight?.() ?? 72, LOOK, rectIn(o.words, fr));
    const k = stillFor(l);
    const still = NIGHT_STILLS[k];
    if (k !== kind) {
      kind = k;
      delete o.img.dataset.on;
      o.img.style.width = `${still.frame.w}px`;
      o.img.style.height = `${still.frame.h}px`;
      o.img.src = still.src;
    }
    const p = stillPlacement(still, l);
    o.img.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${p.scale.toFixed(4)})`;
  };
  const onLoad = () => {
    o.img.dataset.on = '';
  };
  o.img.addEventListener('load', onLoad);
  const ro = new ResizeObserver(place);
  ro.observe(o.frame);
  ro.observe(o.mark);
  if (o.words) ro.observe(o.words);
  place();
  return () => {
    ro.disconnect();
    o.img.removeEventListener('load', onLoad);
  };
}
