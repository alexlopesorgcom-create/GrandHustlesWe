# Models, textures and the Content Security Policy (three r187)

## Pipeline

- Format: glTF 2.0 (`.glb`, or `.gltf` with external files). Nothing else in production.
- Geometry: Draco or Meshopt compression. Textures: KTX2 (Basis Universal; ETC1S for color,
  UASTC for normal maps) or WebP/AVIF for small ones.
- Budgets for a hero on a phone: under ~1-2 MB transferred for the model and its textures,
  under ~100k triangles, textures at most 2048 px (1024 px is usually enough).
- Optimizing tools such as `gltf-transform` are new dependencies: ask before adding them.

## Loader setup

```ts
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const draco = new DRACOLoader();                       // decoder files resolve next to the module
const ktx2 = new KTX2Loader().detectSupport(renderer);
const loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/models/product.glb');
scene.add(gltf.scene);
draco.dispose();                                       // stops the decoder workers
ktx2.dispose();
```

In r18x the Draco and Basis decoders are referenced with `new URL('../libs/...', import.meta.url)`.
Webpack 5 and Vite emit those files as assets; check the build output (Turbopack included) for
`draco_decoder.wasm` and `basis_transcoder.wasm`. If they are missing, copy them from
`node_modules/three/examples/jsm/libs/` to your public folder and call `setDecoderPath('/draco/')`
or `setTranscoderPath('/basis/')`. Never point them at a CDN.

## What each feature needs from the CSP

Verified in Chromium against a policy without these sources:

| Feature | Needs | Without it |
|---|---|---|
| Any model, HDR or texture file (loaded with `fetch`) | `connect-src 'self'` (or the asset host) | the request is refused |
| **GLB with textures embedded in the binary** | `connect-src blob:` | GLTFLoader turns each embedded image into a `blob:` URL and fetches it (ImageBitmapLoader): the model loads **without its textures** and the console shows a CSP violation |
| Draco, Basis/KTX2 and Meshopt decoders (WebAssembly) | `script-src 'wasm-unsafe-eval'` | decoding fails |
| The decoders' workers | `worker-src blob:` | decoding fails |
| Images used by materials outside glTF | `img-src` for their origin (`blob:` and `data:` if generated) | blank textures |

Ways out when the CSP cannot change (changing it needs the owner's authorization):

- Export glTF with **external textures** (`.gltf` + `.webp` files, or a `.glb` that references
  image files): same-origin fetches pass `connect-src 'self'`.
- Skip mesh compression and rely on HTTP compression (gzip/brotli) of the uncompressed GLB; bigger,
  but needs no WebAssembly.
- `dracoLoader.setDecoderConfig({ type: 'js' })` avoids WebAssembly but is deprecated (removal
  announced for r194) and much slower. Temporary only.

Development servers often send a looser CSP (`'unsafe-eval'` also allows WebAssembly): test a
production build before calling a model "working".

## Loading without hurting the page

- The 3D scene is never the LCP element: render a real `<img>` poster (same framing as the first
  frame) with fixed dimensions, then fade the canvas in when the model and environment are ready.
- Start loading when the section approaches the viewport (`IntersectionObserver` with a
  `rootMargin`), not on page load, unless the scene is the hero.
- Show progress for loads over ~1 s (`LoadingManager.onProgress`), and an error state with the
  poster when loading fails. Never an infinite spinner.
- Compile before the first visible frame to avoid a hitch: `await renderer.compileAsync(scene, camera)`.
- Reuse loaded assets across views; dispose them when the view is gone for good.
