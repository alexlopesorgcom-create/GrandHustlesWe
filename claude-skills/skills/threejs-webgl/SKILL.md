---
name: threejs-webgl
description: Builds Three.js and WebGL scenes for websites - 3D heroes and product views, physically based materials, realistic lighting and reflections, glTF models, CSS 3D alternatives, WebGPU. Covers renderer and color setup, tone mapping, environment maps, shadows, postprocessing, loaders under a strict CSP, phone performance, disposal and React or Next.js integration. Use for any 3D effect, Three.js, WebGL or WebGPU work, or realistic light and reflections in the browser.
---

# Three.js and WebGL

Checked against three r187. Three.js changes every month: run `npm ls three` first, and treat any
tutorial older than a year as suspect (the table below lists what old code gets wrong).

## Decide first

| Effect | Use |
|---|---|
| Card tilt, flip, layered depth, a rotating logo made of planes | CSS 3D: `perspective`, `transform-style: preserve-3d`, `rotateX/Y`. No canvas, accessible, cheap |
| A shader-only background (gradients, noise, liquid) | `glsl-shaders`: one fullscreen triangle, no scene graph |
| Real geometry, light, reflections, models, a camera | Three.js (this skill) |
| A scene already written with React Three Fiber | keep R3F and follow the project's patterns; do not mix in a second renderer |

Three.js is a dependency: if the project does not have it, ask before adding it. Import it from the
bundle (`import * as THREE from 'three'`, addons from `three/addons/...`), never from a CDN.

## Old code that is wrong in r18x (verified in r187)

| Old | Now |
|---|---|
| `renderer.outputEncoding = sRGBEncoding` | `renderer.outputColorSpace = THREE.SRGBColorSpace` (the default) |
| `texture.encoding` | `texture.colorSpace = THREE.SRGBColorSpace` for color maps only |
| `renderer.useLegacyLights` and small intensities | removed: lights use physical units, so old intensities are far too dark |
| `PCFSoftShadowMap` | removed (falls back to `PCFShadowMap`); soften with `light.shadow.radius`, or `VSMShadowMap` |
| `RGBELoader` | `HDRLoader` (`three/addons/loaders/HDRLoader.js`) |
| `THREE.Clock` | `THREE.Timer` (Clock is deprecated): `timer.update(time)`, `getDelta()`, `getElapsed()`; `timer.connect(document)` ignores time spent in hidden tabs |
| `new RoomEnvironment(renderer)` | `new RoomEnvironment()` |
| `dracoLoader.setDecoderPath('https://www.gstatic.com/...')` | not needed: Draco and KTX2 decoders resolve next to the module (`new URL(..., import.meta.url)`), so the bundler ships them |
| `dracoLoader.setDecoderConfig({ type: 'js' })` | deprecated, removal announced for r194 |
| `material.iridescenceThicknessRange` | `iridescenceThicknessMinimum` and `iridescenceThicknessMaximum` |

## Renderer, color and the loop

```ts
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(width, height, false);           // false: CSS owns the canvas size
renderer.toneMapping = THREE.AgXToneMapping;      // ACESFilmic: punchier; Neutral: faithful product color
renderer.toneMappingExposure = 1;
renderer.setAnimationLoop(render);                // setAnimationLoop(null) stops it
```

- Colors in materials (`0xc8a45c`) are sRGB and converted for you. Color textures need
  `colorSpace = SRGBColorSpace`; normal, roughness, metalness and AO maps stay linear. GLTFLoader
  sets both correctly.
- One loop through `setAnimationLoop`. Stop it offscreen (`IntersectionObserver`), in hidden tabs,
  and when nothing moves: a static product view can render on demand (on resize, on control
  change) instead of 60 times a second.
- Reduced motion: no auto-rotation, no camera drift, no parallax. Render one still frame.

## Light and reflections

Realism comes from the environment, not from adding lights. Default recipe: image-based light from
`PMREMGenerator` + `RoomEnvironment` (no download), one shadow-casting key light, a tone mapper,
then materials with correct roughness. Details, material recipes (lacquer, glass, liquid, brushed
metal, fabric), shadows and every reflection technique with its cost:
`references/lighting-reflections.md`.

## Phones first

- Budget: check `renderer.info.render.calls` and `.triangles`. Aim for under ~100 draw calls on
  phones; merge or instance (`InstancedMesh`, `BatchedMesh`) repeated objects.
- Pixel ratio is the biggest lever: cap at 2, and lower it at runtime when the average frame time
  stays high (the template does this).
- Real-time shadows, transmission (glass), SSR, AO and bloom each cost a full extra pass. Pick one
  or two, or bake them into textures.
- Textures: KTX2 (GPU-compressed) for big textures, power-of-two sizes for mipmaps, no 4K maps on
  phones.
- Draw a poster image (real `<img>`) first and let the canvas fade in over it: the image is the LCP
  element, not the 3D scene.

## Interaction

- Pointer parallax (camera eases toward the pointer) suits heroes. `OrbitControls` sets
  `touch-action: none` on its element, so on a phone a full-width canvas with controls traps page
  scrolling: use controls only on a dedicated viewer, or enable them after an explicit tap.
- Raycast from pointer events, not on every `pointermove` for large scenes (throttle to the frame).
- Give keyboard users the same result: buttons to rotate or switch views next to the canvas.

## Loading models

glTF/GLB only. Draco, Meshopt and KTX2 decoders compile WebAssembly inside `blob:` workers: they
need `'wasm-unsafe-eval'` in `script-src` and `blob:` in `worker-src`. Development CSPs often
allow `'unsafe-eval'`, so it works locally and fails in production. Changing the CSP needs the
owner's authorization. Options and loader setup: `references/assets-and-csp.md`.

## Lifecycle

- Dispose what you create: `geometry.dispose()`, `material.dispose()`, every texture, render
  targets, the PMREM generator and environment texture, then `renderer.dispose()`. Browsers allow
  only a handful of live WebGL contexts; leaking them breaks the next page in an SPA.
- Handle `webglcontextlost` (call `preventDefault()`, stop the loop, show the poster) and
  `webglcontextrestored` (regenerate render-target content such as the PMREM environment with a
  new `PMREMGenerator`, then resume). Do not dispose objects from the lost context: they are
  already gone, and deleting them logs "object does not belong to this context". Test with the
  `WEBGL_lose_context` extension.
- No WebGL at all: keep the poster and the content; never a blank box.

## React and Next.js

A `'use client'` component that creates the renderer in `useEffect` and disposes everything in the
cleanup (Strict Mode runs it twice in development). Import three inside the effect
(`await import('three')`) or load the component with `next/dynamic` and `ssr: false`, so it stays
out of the server bundle and the first load. `templates/ThreeStage.tsx` is a typed, tested version.

## WebGPU

`import * as THREE from 'three/webgpu'` gives `WebGPURenderer` (`await renderer.init()` before the
first render); it falls back to a WebGL 2 backend when WebGPU is missing (`forceWebGL: true` to
force it). Materials are node materials written in TSL (`three/tsl`), not GLSL `ShaderMaterial`.
Choose it for compute-heavy work (GPU particles, simulations); WebGL 2 remains the safe default.

## Testing

Headless Chromium renders WebGL through SwiftShader (correct, but a few frames per second: its
frame rate says nothing about real devices): launch with
`--enable-unsafe-swiftshader --use-angle=swiftshader` when `getContext('webgl2')` returns null.
Check: no console errors, the canvas is not blank (compare screenshots), it stops offscreen, it
is still under reduced motion, it survives a context loss and restore.

## Files

- `references/lighting-reflections.md` - environment light, light units, shadows, materials,
  reflections, tone mapping, postprocessing.
- `references/assets-and-csp.md` - glTF pipeline, decoders, CSP matrix, budgets, posters.
- `templates/three-studio.html` - studio scene: physical materials, PMREM environment, soft
  shadow, AgX, pointer parallax, adaptive pixel ratio, offscreen pause, reduced motion, context
  loss, disposal. Uses an import map pointing at a self-hosted copy of three.
- `templates/ThreeStage.tsx` - the same contract as a React client component.
