/**
 * La línea Brote, drawn in one opaque WebGL2 canvas, back to front: the stage's light, the flavour's
 * word, the bottles further round the wheel, the far ingredients, the liquid, its spray, the
 * ingredients beside the bottle, the bottle in front, and the ingredients that pass before the lens.
 *
 * The liquid is a field of soft particles summed at half resolution, one colour channel per splash
 * (two splashes cross while the wheel turns), then cut at a threshold and shaded as a glossy,
 * translucent body: thin where the light comes through, deep where it is thick.
 */

export type RGB = readonly [number, number, number];

/** Floats per sprite instance: x, y, w, h | u0, v0, u1, v1 | r, g, b, a | rot, bias. */
export const SPRITE_FLOATS = 14;
/** Floats per liquid particle: x, y, vx, vy | radius, channel. */
export const BLOB_FLOATS = 6;

export interface SpriteRange {
  start: number;
  count: number;
}

export interface BottleDraw {
  tex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  alpha: number;
  dim: number;
  sweep: number;
}

export interface SplashChannel {
  body: RGB;
  light: RGB;
  deep: RGB;
  alpha: number;
}

export interface ReelFrame {
  bg: { glow: RGB; mid: RGB; edge: RGB; spot: readonly [number, number]; size: number };
  sprites: Float32Array;
  words: SpriteRange;
  far: SpriteRange;
  spray: SpriteRange;
  mid: SpriteRange;
  near: SpriteRange;
  blobs: Float32Array;
  blobCount: number;
  /** Channels from back to front, and their colours. */
  order: number[];
  channels: SplashChannel[];
  back: BottleDraw[];
  front: BottleDraw[];
  wet: number;
}

export interface ReelGL {
  setBottle(i: number, img: HTMLImageElement): void;
  setWords(canvas: HTMLCanvasElement): void;
  setAtlas(canvas: HTMLCanvasElement): void;
  resize(w: number, h: number, dpr: number): void;
  draw(f: ReelFrame): void;
  dispose(): void;
}

const QUAD_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aPosSize;
layout(location = 1) in vec4 aCell;
layout(location = 2) in vec4 aTint;
layout(location = 3) in vec2 aRotBias;
uniform vec2 uSize;
out vec2 vUv;
out vec4 vTint;
out float vBias;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 q = (c - 0.5) * aPosSize.zw;
  float cs = cos(aRotBias.x);
  float sn = sin(aRotBias.x);
  vec2 p = aPosSize.xy + vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
  vUv = mix(aCell.xy, aCell.zw, c);
  vTint = aTint;
  vBias = aRotBias.y;
}`;

const SPRITE_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform int uMode;
in vec2 vUv;
in vec4 vTint;
in float vBias;
out vec4 o;
void main() {
  vec4 t = texture(uTex, vUv, vBias);
  // Mode 1, the spray: red is the drop's body, coloured by the flavour; green its white highlight.
  o = uMode == 1 ? vec4(vTint.rgb * t.r + vec3(t.g), t.a) * vTint.a : t * vTint;
}`;

const FIELD_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aPV;
layout(location = 1) in vec2 aRC;
uniform vec2 uSize;
uniform float uShutter;
out vec2 vL;
out vec4 vMask;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float sp = length(aPV.zw);
  vec2 d = sp > 0.001 ? aPV.zw / sp : vec2(1.0, 0.0);
  // A fast drop is drawn stretched along its path, as a camera shutter sees it.
  float st = 1.0 + min(2.2, sp * uShutter / max(1.0, 2.0 * aRC.x));
  vec2 n = vec2(-d.y, d.x);
  vec2 p = aPV.xy + d * c.x * aRC.x * st + n * c.y * aRC.x / sqrt(st);
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
  vL = c;
  vMask = vec4(equal(vec4(aRC.y), vec4(0.0, 1.0, 2.0, 3.0)));
}`;

const FIELD_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vL;
in vec4 vMask;
out vec4 o;
void main() {
  float d2 = dot(vL, vL);
  if (d2 >= 1.0) discard;
  float k = 1.0 - d2;
  o = vMask * (k * k);
}`;

const FULL_VS = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const BG_FS = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uSpot;
uniform float uB;
uniform vec3 uGlow;
uniform vec3 uMid;
uniform vec3 uEdge;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 q = (p - uSpot) / uB;
  float d = length(q * vec2(0.82, 1.0));
  vec3 c = mix(uGlow, uMid, smoothstep(0.02, 0.9, d));
  c = mix(c, uEdge, smoothstep(0.75, 2.2, d));
  // A soft beam from above, onto the bottle.
  float bx = (p.x - uSpot.x) / (uB * 0.5);
  c += uGlow * exp(-bx * bx) * smoothstep(uSpot.y - uB * 0.4, uRes.y, p.y) * 0.14;
  vec2 v = p / uRes - 0.5;
  c *= 1.0 - 0.6 * dot(v, v);
  c += (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (1.6 / 255.0);
  o = vec4(c, 1.0);
}`;

const SHADE_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform vec2 uTexel;
uniform vec3 uBody[4];
uniform vec3 uLight[4];
uniform vec3 uDeep[4];
uniform float uAlpha[4];
uniform int uOrder[4];
uniform int uCount;
in vec2 vUv;
out vec4 o;
const float T = 0.5;
float hgt(float v) { return sqrt(clamp((v - T) * 1.35, 0.0, 1.0)); }
void main() {
  vec4 f = texture(uField, vUv);
  vec4 fw = fwidth(f);
  vec4 x0 = texture(uField, vUv - vec2(uTexel.x, 0.0));
  vec4 x1 = texture(uField, vUv + vec2(uTexel.x, 0.0));
  vec4 y0 = texture(uField, vUv - vec2(0.0, uTexel.y));
  vec4 y1 = texture(uField, vUv + vec2(0.0, uTexel.y));
  vec3 L = normalize(vec3(-0.5, 0.62, 0.62));
  vec3 L2 = normalize(vec3(0.85, -0.1, 0.35));
  vec3 Hv = normalize(L + vec3(0.0, 0.0, 1.0));
  vec4 acc = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    if (k >= uCount) break;
    int c = uOrder[k];
    float v = f[c];
    float a = smoothstep(T - fw[c], T + fw[c], v) * uAlpha[c];
    if (a <= 0.0) continue;
    float h = hgt(v);
    vec2 g = vec2(hgt(x1[c]) - hgt(x0[c]), hgt(y1[c]) - hgt(y0[c]));
    vec3 n = normalize(vec3(-g * 2.6, 1.0));
    float diff = clamp(dot(n, L), 0.0, 1.0);
    float nh = clamp(dot(n, Hv), 0.0, 1.0);
    float spec = pow(nh, 110.0) * 1.5 + pow(nh, 18.0) * 0.16;
    float fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.2);
    float rim = pow(clamp(dot(n, L2), 0.0, 1.0), 5.0);
    // Thin liquid lets the light through and glows; thick liquid is deep.
    vec3 col = mix(uLight[c], uBody[c], smoothstep(0.04, 0.6, h));
    col = mix(col, uDeep[c], smoothstep(0.62, 1.0, h) * 0.5);
    col *= 0.62 + 0.55 * diff;
    col += uLight[c] * pow(1.0 - h, 3.0) * 0.45;
    col += vec3(1.0) * spec + mix(uLight[c], vec3(1.0), 0.6) * fres * 0.3 + uLight[c] * rim * 0.45;
    float alpha = a * mix(0.8, 1.0, smoothstep(0.0, 0.5, h));
    acc = vec4(col, 1.0) * alpha + acc * (1.0 - alpha);
  }
  o = acc;
}`;

const BOTTLE_VS = /* glsl */ `#version 300 es
uniform vec2 uSize;
uniform vec2 uPos;
uniform vec2 uDim2;
uniform float uRot;
out vec2 vUv;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 q = (c - 0.5) * uDim2;
  float cs = cos(uRot);
  float sn = sin(uRot);
  vec2 p = uPos + vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
  vUv = c;
}`;

const BOTTLE_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uAlpha;
uniform float uDimK;
uniform float uSweep;
uniform float uWet;
uniform float uAspect;
in vec2 vUv;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
// One layer of condensation: a drop in some cells of a grid, each a small lens.
vec3 drops(vec2 uv, float cells, float density, inout float rimDark) {
  vec2 q = vec2(uv.x * uAspect, uv.y) * cells;
  vec2 id = floor(q);
  vec2 f = fract(q);
  float present = step(1.0 - density, hash(id + 7.3));
  float rr = mix(0.14, 0.44, pow(hash(id + 3.1), 2.2));
  vec2 ctr = 0.5 + (hash2(id) - 0.5) * (1.0 - 2.0 * rr);
  vec2 dv = (f - ctr) / rr;
  float dd = length(dv);
  float drop = present * smoothstep(1.0, 0.82, dd);
  float hl = smoothstep(0.5, 0.0, length(dv - vec2(-0.34, -0.4)));
  rimDark += drop * smoothstep(0.45, 1.0, dd) * clamp(dot(dv / max(dd, 1e-4), vec2(0.55, 0.83)), 0.0, 1.0);
  return vec3(drop, hl * drop, 0.0);
}
void main() {
  vec4 c = texture(uTex, vUv);
  if (c.a < 0.004) discard;
  vec3 col = c.rgb;
  // The cold drink fogs its glass from the liquid's surface down; the paper label stays drier.
  float glass = smoothstep(0.86, 0.98, c.a) * smoothstep(0.17, 0.235, vUv.y);
  float label = smoothstep(0.522, 0.538, vUv.y) * (1.0 - smoothstep(0.8, 0.816, vUv.y));
  float wet = glass * mix(1.0, 0.18, label) * uWet;
  float rim = 0.0;
  vec3 big = drops(vUv, 30.0, 0.4, rim);
  vec3 small = drops(vUv + 0.37, 64.0, 0.42, rim);
  float drop = max(big.x, small.x * 0.7);
  float hl = max(big.y, small.y * 0.5);
  col = mix(col, col * 0.62, clamp(rim, 0.0, 1.0) * wet * 0.8);
  col += col * drop * wet * 0.18 + vec3(1.0) * hl * wet * 0.32 * c.a;
  // A glint that runs across the glass when the bottle lands.
  float s = vUv.x * 0.42 + vUv.y * 0.58;
  col += vec3(1.0) * exp(-pow((s - uSweep) / 0.05, 2.0)) * 0.34 * c.a;
  o = vec4(col * uDimK, c.a) * uAlpha;
}`;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const p = gl.createProgram()!;
  const v = make(gl.VERTEX_SHADER, vs);
  const f = make(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
  return p;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;
function uniforms(gl: WebGL2RenderingContext, p: WebGLProgram, names: string[]): Uniforms {
  const u: Uniforms = {};
  for (const n of names) u[n] = gl.getUniformLocation(p, n);
  return u;
}

export function createReelGL(canvas: HTMLCanvasElement): ReelGL | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const halfFloat = !!gl.getExtension('EXT_color_buffer_float');

  const quad = compile(gl, QUAD_VS, SPRITE_FS);
  const field = compile(gl, FIELD_VS, FIELD_FS);
  const bg = compile(gl, FULL_VS, BG_FS);
  const shade = compile(gl, FULL_VS, SHADE_FS);
  const bottle = compile(gl, BOTTLE_VS, BOTTLE_FS);
  const uQuad = uniforms(gl, quad, ['uSize', 'uTex', 'uMode']);
  const uField = uniforms(gl, field, ['uSize', 'uShutter']);
  const uBg = uniforms(gl, bg, ['uRes', 'uSpot', 'uB', 'uGlow', 'uMid', 'uEdge']);
  const uShade = uniforms(gl, shade, ['uField', 'uTexel', 'uBody', 'uLight', 'uDeep', 'uAlpha', 'uOrder', 'uCount']);
  const uBottle = uniforms(gl, bottle, ['uSize', 'uPos', 'uDim2', 'uRot', 'uTex', 'uAlpha', 'uDimK', 'uSweep', 'uWet', 'uAspect']);

  const empty = gl.createVertexArray()!;
  const spriteVao = gl.createVertexArray()!;
  const spriteBuf = gl.createBuffer()!;
  const blobVao = gl.createVertexArray()!;
  const blobBuf = gl.createBuffer()!;
  let spriteCap = 0;
  let blobCap = 0;

  const texture = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const upload = (t: WebGLTexture, src: TexImageSource) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const bottles: (WebGLTexture | null)[] = [];
  const aspects: number[] = [];
  const words = texture();
  const atlas = texture();

  // The liquid's field, at half the canvas's resolution.
  const fieldTex = gl.createTexture()!;
  const fbo = gl.createFramebuffer()!;
  let fieldW = 0;
  let fieldH = 0;
  let w = 1;
  let h = 1;
  let dpr = 1;
  const allocField = () => {
    const fw = Math.max(1, Math.round(w * dpr * 0.5));
    const fh = Math.max(1, Math.round(h * dpr * 0.5));
    if (fw === fieldW && fh === fieldH) return;
    fieldW = fw;
    fieldH = fh;
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (halfFloat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, fw, fh, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const bindSpriteAttribs = (start: number) => {
    gl.bindVertexArray(spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf);
    const stride = SPRITE_FLOATS * 4;
    const base = start * stride;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, base);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, base + 16);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, base + 32);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, base + 48);
    gl.vertexAttribDivisor(3, 1);
  };
  const drawSprites = (r: SpriteRange, tex: WebGLTexture, mode: number) => {
    if (!r.count) return;
    gl.useProgram(quad);
    gl.uniform2f(uQuad.uSize!, w, h);
    gl.uniform1i(uQuad.uMode!, mode);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uQuad.uTex!, 0);
    bindSpriteAttribs(r.start);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.count);
  };
  const drawBottle = (b: BottleDraw) => {
    const t = bottles[b.tex];
    if (!t || b.alpha <= 0.001) return;
    gl.useProgram(bottle);
    gl.bindVertexArray(empty);
    gl.uniform2f(uBottle.uSize!, w, h);
    gl.uniform2f(uBottle.uPos!, b.x, b.y);
    gl.uniform2f(uBottle.uDim2!, b.w, b.h);
    gl.uniform1f(uBottle.uRot!, b.rot);
    gl.uniform1f(uBottle.uAlpha!, b.alpha);
    gl.uniform1f(uBottle.uDimK!, b.dim);
    gl.uniform1f(uBottle.uSweep!, b.sweep);
    gl.uniform1f(uBottle.uWet!, wet);
    gl.uniform1f(uBottle.uAspect!, aspects[b.tex] ?? 0.34);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(uBottle.uTex!, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  let wet = 1;
  return {
    setBottle(i, img) {
      bottles[i] = bottles[i] ?? texture();
      aspects[i] = img.naturalWidth / img.naturalHeight;
      upload(bottles[i]!, img);
    },
    setWords(c) {
      upload(words, c);
    },
    setAtlas(c) {
      upload(atlas, c);
    },
    resize(cw, ch, d) {
      w = cw;
      h = ch;
      dpr = d;
      canvas.width = Math.max(1, Math.round(cw * d));
      canvas.height = Math.max(1, Math.round(ch * d));
      allocField();
    },
    draw(f) {
      wet = f.wet;
      // Upload this frame's instances.
      gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf);
      if (f.sprites.length > spriteCap) {
        spriteCap = f.sprites.length;
        gl.bufferData(gl.ARRAY_BUFFER, spriteCap * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.sprites);
      gl.bindBuffer(gl.ARRAY_BUFFER, blobBuf);
      const blobLen = f.blobCount * BLOB_FLOATS;
      if (blobLen > blobCap) {
        blobCap = Math.max(blobLen, f.blobs.length);
        gl.bufferData(gl.ARRAY_BUFFER, blobCap * 4, gl.DYNAMIC_DRAW);
      }
      if (blobLen) gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.blobs, 0, blobLen);

      // 1. The liquid's field.
      if (f.blobCount) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, fieldW, fieldH);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(field);
        gl.uniform2f(uField.uSize!, w, h);
        gl.uniform1f(uField.uShutter!, 1 / 60);
        gl.bindVertexArray(blobVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, blobBuf);
        const stride = BLOB_FLOATS * 4;
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, 0);
        gl.vertexAttribDivisor(0, 1);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 16);
        gl.vertexAttribDivisor(1, 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.blobCount);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      // 2. The stage, back to front.
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(bg);
      gl.bindVertexArray(empty);
      gl.uniform2f(uBg.uRes!, canvas.width, canvas.height);
      gl.uniform2f(uBg.uSpot!, f.bg.spot[0] * dpr, canvas.height - f.bg.spot[1] * dpr);
      gl.uniform1f(uBg.uB!, f.bg.size * dpr);
      gl.uniform3fv(uBg.uGlow!, f.bg.glow);
      gl.uniform3fv(uBg.uMid!, f.bg.mid);
      gl.uniform3fv(uBg.uEdge!, f.bg.edge);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      drawSprites(f.words, words, 0);
      for (const b of f.back) drawBottle(b);
      drawSprites(f.far, atlas, 0);
      if (f.blobCount && f.order.length) {
        gl.useProgram(shade);
        gl.bindVertexArray(empty);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fieldTex);
        gl.uniform1i(uShade.uField!, 0);
        gl.uniform2f(uShade.uTexel!, 1 / fieldW, 1 / fieldH);
        const body = new Float32Array(12);
        const light = new Float32Array(12);
        const deep = new Float32Array(12);
        const alpha = new Float32Array(4);
        f.channels.forEach((c, i) => {
          body.set(c.body, i * 3);
          light.set(c.light, i * 3);
          deep.set(c.deep, i * 3);
          alpha[i] = c.alpha;
        });
        gl.uniform3fv(uShade.uBody!, body);
        gl.uniform3fv(uShade.uLight!, light);
        gl.uniform3fv(uShade.uDeep!, deep);
        gl.uniform1fv(uShade.uAlpha!, alpha);
        const order = new Int32Array(4);
        f.order.forEach((c, i) => (order[i] = c));
        gl.uniform1iv(uShade.uOrder!, order);
        gl.uniform1i(uShade.uCount!, f.order.length);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      drawSprites(f.spray, atlas, 1);
      drawSprites(f.mid, atlas, 0);
      for (const b of f.front) drawBottle(b);
      drawSprites(f.near, atlas, 0);
    },
    dispose() {
      for (const t of bottles) if (t) gl.deleteTexture(t);
      gl.deleteTexture(words);
      gl.deleteTexture(atlas);
      gl.deleteTexture(fieldTex);
      gl.deleteFramebuffer(fbo);
      gl.deleteBuffer(spriteBuf);
      gl.deleteBuffer(blobBuf);
      gl.deleteVertexArray(spriteVao);
      gl.deleteVertexArray(blobVao);
      gl.deleteVertexArray(empty);
      for (const p of [quad, field, bg, shade, bottle]) gl.deleteProgram(p);
    },
  };
}
