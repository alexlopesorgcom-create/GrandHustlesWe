---
name: glsl-shaders
description: Writes GLSL shaders and GPU effects for the web - fullscreen fragment backgrounds, noise and gradient fields, image distortion, liquid and water effects (stable-fluids simulation, ripples, metaballs), ping-pong framebuffers and GPGPU, in raw WebGL2 or Three.js ShaderMaterial. Covers precision, banding, float render targets on phones, performance, fallbacks, reduced motion and shader licensing. Use for shaders, GLSL, WebGL effects, fluid or liquid simulation, water, gooey or blob effects.
---

# GLSL shaders and liquids

## Pick the host

| Situation | Host |
|---|---|
| One fullscreen effect (background, hero field, liquid) | raw WebGL2, about 100 lines, no dependency: `templates/shader-field.html` |
| A simulation with several passes | raw WebGL2 with ping-pong framebuffers: `templates/fluid.html` |
| The effect sits on 3D geometry, or the project already uses three | `THREE.ShaderMaterial` with `glslVersion: THREE.GLSL3` (see `threejs-webgl`) |
| The project renders with `WebGPURenderer` | TSL node materials (`three/tsl`), not GLSL |

## Fullscreen triangle (no buffers)

```glsl
#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); // (0,0) (2,0) (0,2)
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
```

Draw with `gl.drawArrays(gl.TRIANGLES, 0, 3)` and an empty vertex array bound. One triangle
avoids the diagonal seam and the duplicated fragments of a two-triangle quad.

## Craft rules

- `precision highp float;` in fragment shaders: WebGL2 guarantees it, and `mediump` breaks noise
  and simulations on many phones.
- Coordinates independent of size and aspect:
  `vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;`
- Time: pass seconds and wrap it (`mod(uTime, 3600.0)`, or wrap on the CPU at a period where the
  motion loops). After hours, a growing float makes `sin(t)` jitter.
- Banding in dark gradients: add dither before output, `color += (hash(gl_FragCoord.xy) - 0.5) / 255.0`.
- Color: the canvas shows sRGB. Design gradients in sRGB; do light math (sums of lights) in linear
  and convert at the end.
- Antialias analytic edges with `fwidth`: `smoothstep(-w, w, d)` with `w = fwidth(d)`.
- Loops with constant bounds; fewer octaves on phones (4-6 desktop, 2-3 phone).
- Write your own noise and hash functions or use permissively licensed ones with attribution.

## Cost is per pixel

Fragment cost x pixels. A full-screen shader at 3x DPR on a phone shades nine times the pixels of
1x. For soft effects render at a fraction of the CSS size (0.5-0.75) and let CSS scale the canvas;
cap DPR at 1.5 for full-screen shaders. Measure frame time and lower the scale when it stays above
~18 ms. Stop the loop offscreen and in hidden tabs.

## Render targets and GPGPU

- WebGL2 can sample half-float textures (`RGBA16F`, `RG16F`, `R16F`) with linear filtering, but
  rendering into them needs `EXT_color_buffer_float` (or `EXT_color_buffer_half_float` on some
  phones). Check the extension, then `checkFramebufferStatus` for each format you use.
- Some GPUs render `RGBA16F` but not `RG16F`/`R16F`: fall back to `RGBA16F` for everything, then to
  a static frame. Never assume 32-bit float is filterable (`OES_texture_float_linear`).
- Ping-pong: two targets per field, read one and write the other, swap after each pass.
  Re-binding framebuffers is cheap; allocating them every frame is not.

## Liquids

Read `references/liquids.md`: stable-fluids simulation (the template), height-field water ripples,
metaballs and smooth-min blobs, the gooey filter for DOM elements, image distortion that reads as
liquid, and the tuning knobs for phones.

## Robustness

- Compile errors: read `getShaderInfoLog`/`getProgramInfoLog` in development; ship a fallback.
- Many programs: `KHR_parallel_shader_compile` lets you poll `COMPLETION_STATUS_KHR` instead of
  blocking the main thread on the first draw.
- `webglcontextlost`: `preventDefault()`, stop. `webglcontextrestored`: rebuild programs, textures
  and framebuffers from scratch, then resume. Test with `WEBGL_lose_context`.
- No WebGL2 or no float render targets: keep a CSS gradient or image poster. Never a blank box.

## Motion and accessibility

- Reduced motion: render one composed still frame (both templates do), and offer an explicit play
  button only when the motion is the content.
- Nothing flashes or pulses in brightness more than 3 times a second.
- Decorative canvas: `aria-hidden="true"`. Text never lives inside a shader: keep it in the DOM.

## Licensing

Code on Shadertoy is under CC BY-NC-SA 3.0 unless its author says otherwise: non-commercial, so not
for a business site. Snippets on GitHub carry their repository's license; keep attribution. Write
original shaders; describe a published technique in your own code (for example Jos Stam's stable
fluids, GPU Gems chapter 38).

## Testing

Headless Chromium runs WebGL2 on SwiftShader (launch flags in `threejs-webgl`), including half-float
render targets. Compare screenshots for "not blank" and "moving", read `gl.getError()` after a few
frames, and run with `reducedMotion: 'reduce'` to confirm the still frame.

## Files

- `references/liquids.md` - liquid techniques, parameters, phone tuning.
- `templates/shader-field.html` - domain-warped silk field: tokens to palette, pointer lens,
  dithering, resolution scale, pause, reduced motion, context loss, CSS fallback.
- `templates/fluid.html` - stable-fluids liquid: half-float ping-pong, vorticity, pressure solve,
  pointer and ambient splats, format fallbacks, still frame plus opt-in play button.
