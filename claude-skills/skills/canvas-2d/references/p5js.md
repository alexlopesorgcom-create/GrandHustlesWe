# p5.js 2.x

Checked against `p5` 2.4.0 in Chromium. License: LGPL-2.1. Using the unmodified library in a site
is common practice; changes to p5's own source must be published under the same license, and the
license notice must be kept. Read the license text before shipping and do not give legal advice.
p5 is a dependency: add it only with the project owner's approval.

## Read this before choosing p5 for a production site

On import, every build of p5 2.4 (including `p5/core` and the minified files) loads translations
for its Friendly Error System:

1. `fetch('./<navigator.language>.json')` relative to the current page (a 404 on most sites);
2. then `https://cdn.jsdelivr.net/npm/p5@<version>/translations/<language>/extracted.json`;
3. it caches the result in `localStorage`.

Under a strict CSP (`connect-src 'self'`) the CDN request is blocked and the console shows the 404
and the CSP violation. Under a loose CSP it is a third-party request on every first visit, which
sends the visitor's IP to the CDN. Nothing else breaks, but it fails "no console errors" checks
and a "no external resources" rule. For production pages prefer plain Canvas 2D or PixiJS; keep p5
for prototypes, art pieces, teaching and tools. Re-check this on newer versions:
`grep -rn "cdn.jsdelivr.net" node_modules/p5/dist`.

## Instance mode only

Global mode puts hundreds of functions on `window`. In an app always use instance mode:

```ts
import p5 from 'p5';

const sketch = (p: p5) => {
  let texture: p5.Image | undefined;

  p.setup = async () => {                       // 2.x: async setup replaces preload()
    p.createCanvas(host.clientWidth, host.clientHeight);
    p.pixelDensity(Math.min(window.devicePixelRatio, 2)); // the default follows the device, uncapped
    texture = await p.loadImage('/images/paper.webp');    // loaders return promises in 2.x
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) p.noLoop();
  };

  p.draw = () => {
    p.background(13, 15, 18);
    if (texture) p.image(texture, 0, 0, p.width, p.height);
  };

  p.windowResized = () => p.resizeCanvas(host.clientWidth, host.clientHeight);
};

const instance = new p5(sketch, host);
// cleanup (route change, React effect cleanup): stops the loop, removes the canvas and listeners
instance.remove();
```

`draw` does not start until the async `setup` resolves, so assets awaited in `setup` are ready on
the first frame (verified).

## Changes from 1.x that break old examples

| 1.x | 2.x |
|---|---|
| `preload()` with synchronous-looking loaders | `async setup()` and `await p.loadImage(...)`, `loadFont`, `loadJSON`... |
| `curveVertex()` | `splineVertex()` |
| `touchStarted()`, `touchMoved()`, `touchEnded()` | `mousePressed()`, `mouseDragged()`, `mouseReleased()` for every pointer type |
| `bezierVertex()` with three points per call | one point per call; the curve order comes from `bezierOrder()` (default 3) |
| custom shaders written as GLSL strings only | also `buildMaterialShader()`, `buildFilterShader()` and shader hooks written in JavaScript (p5.strands) |

Text in a `WEBGL` canvas needs a font loaded with `loadFont()`.

## Loop control

- `p.noLoop()` stops `draw`; `p.loop()` resumes; `p.isLooping()` reports; `p.redraw()` draws one
  frame. Use them for offscreen (`IntersectionObserver`), hidden tabs (`visibilitychange`) and
  reduced motion (draw one still frame).
- p5 does not pause offscreen by itself.

## Input in 2.x

Input runs on Pointer Events: `mousePressed`, `mouseDragged`, `mouseReleased` and `mouseMoved` also
fire for touch and pen, and `touchStarted`/`touchMoved`/`touchEnded` no longer exist in 2.4.
Returning `false` from a handler calls `preventDefault()` on the pointer event, which does not stop
the page from scrolling. To own a gesture, set `touch-action: none` on the canvas, and only on a
canvas that does not cover the page the user needs to scroll (see the `touch-interactions` skill).
