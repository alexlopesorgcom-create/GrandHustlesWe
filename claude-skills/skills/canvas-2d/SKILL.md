---
name: canvas-2d
description: Builds HTML5 Canvas 2D graphics for web pages, and their PixiJS v8 and p5.js 2.x equivalents - generative backgrounds, drawn illustrations, sprite scenes, image effects, drawing tools and small games. Covers HiDPI sizing, the render loop, pausing offscreen, reduced motion, accessibility, CSP and cleanup in React or Next.js. Use when a request mentions canvas, 2D drawing, generative or creative coding, PixiJS or p5.js.
---

# Canvas 2D, PixiJS and p5.js

A canvas is a picture the browser cannot read, resize or pause for you. Everything a DOM element
gets for free (layout, accessibility, sharp text, stopping when hidden) is your job here.

## Pick the tool

| Need | Use | Cost |
|---|---|---|
| Up to a few thousand simple shapes per frame, full control, no dependency | Canvas 2D | none |
| Thousands of sprites, filters, masks, a scene graph, WebGL/WebGPU batching | PixiJS v8 (MIT) | dependency; read `references/pixijs.md` |
| Sketching, teaching, generative art with a familiar API | p5.js 2.x (LGPL-2.1) | heavier dependency; read `references/p5js.md` |
| 3D, physically based light, reflections | not this skill: `threejs-webgl` | |
| Per-pixel effects on the whole surface, fluids | not this skill: `glsl-shaders` | |
| Many moving particles | `particle-systems` | |

A library the project does not already have is a new dependency: ask before adding it. Load it from
the project's own bundle, never from a CDN (CSP and supply chain).

## The floor - every canvas, no exceptions

1. **Reserve the space in CSS** (`aspect-ratio` or explicit height) so the canvas never shifts
   layout. Size comes from CSS; the backing store follows it.
2. **HiDPI:** backing store = CSS size x `Math.min(devicePixelRatio, 2)`, then
   `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` and draw in CSS pixels. Re-measure with a
   `ResizeObserver`, and again when `devicePixelRatio` changes (window moved to another screen).
3. **One loop:** a single `requestAnimationFrame` chain; `dt` in seconds, clamped (for example to
   1/20 s) so a stalled tab does not teleport everything.
4. **Stop when nobody sees it:** `IntersectionObserver` for offscreen, `visibilitychange` for hidden
   tabs. Cancel the frame; do not keep an idle loop running. Reset the clock on resume.
5. **Reduced motion:** with `prefers-reduced-motion: reduce`, draw one meaningful still frame and do
   not start the loop. Offer an explicit play control only if motion is the point of the piece.
   Listen for changes to the media query.
6. **Accessibility:** decorative canvas -> `aria-hidden="true"`. Meaningful canvas ->
   `role="img"` and an `aria-label` describing what it shows, plus fallback text inside
   `<canvas>`. Interactive canvas -> real DOM controls (buttons, inputs) or keyboard handling with
   visible focus; the canvas alone is not operable. Nothing flashes more than 3 times a second.
7. **No allocation in the loop:** reuse arrays and objects; cache gradients, `Path2D` shapes and
   pre-rendered sprites; batch shapes that share a style into one path.
8. **Cleanup:** cancel the frame, disconnect observers, remove listeners (one `AbortController`
   for all of them), release big buffers. Return a `destroy()`.

`templates/canvas2d-starter.html` implements all eight in a small, dependency-free file. Start from
it. `templates/CanvasStage.tsx` is the same contract as a React client component.

## Drawing fast

- State changes cost: group draws by `fillStyle`/`strokeStyle`, then one `fill()` per group.
- `shadowBlur` and `ctx.filter` are expensive per frame (and `ctx.filter` is not available in every
  browser): pre-render the blurred or glowing shape once to an offscreen canvas and `drawImage` it.
- Trails: paint a translucent rectangle over the last frame instead of clearing. Additive glow:
  `globalCompositeOperation = 'lighter'`, then restore `'source-over'`.
- Crisp 1px lines: integer coordinates + 0.5 at a 1x transform.
- Pixel work: `getContext('2d', { willReadFrequently: true })` when you call `getImageData` often;
  process at reduced resolution and scale up with `drawImage`.
- Hit-testing: keep shapes as `Path2D` and use `ctx.isPointInPath(path, x, y)` in CSS pixels
  (the transform is applied).
- Text: wait for the font (`await document.fonts.load('600 32px "Brand Sans"')`) before drawing,
  or the first frames use the fallback font.
- Heavy and independent drawing can move to a worker with
  `canvas.transferControlToOffscreen()`; feature-detect it and keep the main-thread path.
- Decide quality by measuring: keep an average of frame time; if it stays above ~18 ms, lower the
  resolution scale or the element count; never by user-agent sniffing.

## React and Next.js

- The canvas lives in a `'use client'` component. Create everything in `useEffect` and return the
  cleanup; React Strict Mode mounts, unmounts and mounts again in development, so the cleanup must
  undo everything the setup did.
- Load heavy libraries lazily: `const { Application } = await import('pixi.js')` inside the effect,
  or `next/dynamic` with `ssr: false` for the whole component. Do not import them on the server.
- Keep the latest props in a ref read by the loop instead of restarting the loop on every render.
- Server-render the reserved box and the fallback content; the canvas paints on top after hydration.

## Testing

Check in Playwright, in a real browser (headless Chromium is fine):

- no console errors or page errors;
- the canvas is not blank (sample `getImageData` for 2D; for WebGL, compare screenshots);
- two screenshots a second apart differ when motion is allowed;
- with `reducedMotion: 'reduce'` the frame is drawn and stays still;
- scrolled offscreen, the loop stops (count `requestAnimationFrame` calls with an init script);
- after a viewport resize, `canvas.width` equals the CSS width times the capped DPR.

## References

- `references/pixijs.md` - PixiJS v8: async init, sprites, `ParticleContainer`, culling, strict CSP,
  destroy.
- `references/p5js.md` - p5.js 2.x: instance mode, async setup (no `preload`), API changes from 1.x,
  license.
- `templates/canvas2d-starter.html` - dependency-free starter with the full floor.
- `templates/CanvasStage.tsx` - React client component with the same contract.
