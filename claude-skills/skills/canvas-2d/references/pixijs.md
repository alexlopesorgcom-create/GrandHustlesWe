# PixiJS v8

Checked against `pixi.js` 8.23 (MIT). PixiJS is a dependency: add it only with the project
owner's approval. Most tutorials online are for v7 and earlier; the v7 API below is wrong in v8.

## Setup

```ts
import { Application, Assets, Sprite } from 'pixi.js';

const app = new Application();
await app.init({                     // v8: async init; the constructor takes no options
  background: '#0d0f12',
  antialias: true,
  autoDensity: true,                 // CSS size stays put while the backing store scales
  resolution: Math.min(window.devicePixelRatio, 2),
  preference: 'webgl',               // or 'webgpu'; it falls back automatically
});
host.appendChild(app.canvas);        // v8: app.canvas (app.view is deprecated)

const texture = await Assets.load('/images/leaf.webp');
const leaf = new Sprite(texture);
app.stage.addChild(leaf);

app.ticker.add((ticker) => {         // v8: the callback receives the Ticker, not a delta
  leaf.rotation += 0.01 * ticker.deltaTime; // ~1 per frame at 60 fps; ticker.deltaMS for ms
});
```

| v7 and earlier | v8 |
|---|---|
| `new Application({ ... })` | `new Application()` then `await app.init({ ... })` |
| `app.view` | `app.canvas` |
| `ticker.add((delta) => ...)` | `ticker.add((ticker) => ... ticker.deltaTime ...)` |
| `g.beginFill(c).drawRect(...).endFill()` | `g.rect(...).fill(c)`; `g.circle(...).stroke({ width, color })` |
| `new BlurFilter(8)` | `new BlurFilter({ strength: 8 })` |

## Sizing

`resizeTo: window` or `resizeTo: element` only listens to the window `resize` event: a container
that changes size for another reason (layout, a sidebar, fonts) is not noticed. Observe the host
yourself and resize the renderer:

```ts
const ro = new ResizeObserver(([e]) => app.renderer.resize(e.contentRect.width, e.contentRect.height));
ro.observe(host);
```

## Drawing many things

- Share geometry: build a `GraphicsContext` once (`new GraphicsContext().circle(0, 0, 8).fill(0xffffff)`)
  and pass it to many `new Graphics(context)`; each instance does not rebuild the shape.
- Sprites from one texture atlas batch into few draw calls; mixing textures and blend modes breaks
  batches.
- `ParticleContainer` with `Particle` objects is the fast path for thousands of identical sprites.
  The docs mark the API experimental. Declare which properties change per frame; the rest upload
  once:

  ```ts
  import { ParticleContainer, Particle } from 'pixi.js';
  const field = new ParticleContainer({ dynamicProperties: { position: true, rotation: false, color: false, vertex: false, uvs: false } });
  for (let i = 0; i < 5000; i++) field.addParticle(new Particle({ texture, x: Math.random() * w, y: Math.random() * h }));
  app.stage.addChild(field);
  // per frame: mutate field.particleChildren[i].x / .y
  ```
- Culling: `extensions.add(CullerPlugin)` before `init`, then `container.cullable = true` (and a
  `cullArea` for large containers) so offscreen objects are skipped.
- Filters render to extra textures: keep them on small containers, set `filterArea` when the bounds
  are known, and use `container.cacheAsTexture(true)` for static, expensive subtrees.
- Text that changes every frame: `BitmapText`. Load the font before creating `Text`.

## Strict Content Security Policy

PixiJS generates code with `new Function`. Under a CSP without `'unsafe-eval'` it throws
"Current environment does not allow unsafe-eval, please use pixi.js/unsafe-eval module to enable
support." Import the module once, before `init`; despite its name, it makes PixiJS work *without*
eval, so the CSP stays strict:

```ts
import 'pixi.js/unsafe-eval';
```

This bites in Next.js: the development CSP often allows `'unsafe-eval'`, so everything works
locally and fails in production. Test a production build.

## Pausing, reduced motion, accessibility

- Offscreen or hidden: `app.ticker.stop()` and `app.ticker.start()` from an `IntersectionObserver`
  and `visibilitychange`; the ticker does not stop by itself.
- Reduced motion: do not start the ticker; call `app.render()` once for a still frame.
- Keyboard and screen readers: `container.accessible = true` with `accessibleTitle` (or
  `accessibleHint`) adds focusable DOM overlays; configure with `accessibilityOptions` in `init`.
  Real DOM buttons next to the canvas are usually simpler and better.

## Cleanup and React

`init` is asynchronous, so a React cleanup can run before it resolves (Strict Mode does exactly
that). Guard it:

```ts
useEffect(() => {
  const app = new Application();
  let alive = true;
  let ready = false;
  (async () => {
    await app.init({ /* ... */ });
    ready = true;
    if (!alive) { app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true, context: true }); return; }
    host.appendChild(app.canvas);
    // build the scene...
  })();
  return () => {
    alive = false;
    if (ready) app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true, context: true });
  };
}, []);
```

`@pixi/react` exists but is another dependency; a plain effect like the one above is enough for
most sites.
