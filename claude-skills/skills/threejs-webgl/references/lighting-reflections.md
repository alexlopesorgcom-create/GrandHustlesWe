# Realistic light and reflections (three r187)

Order of work: environment, then exposure and tone mapping, then one key light with its shadow,
then materials. Judge on a calibrated screen and on a phone; a scene tuned only on a bright
laptop looks muddy elsewhere.

## 1. Environment light (most of the realism)

```ts
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);  // sigma: slight blur
scene.environment = envRT.texture;     // lights and reflects every PBR material
scene.environmentIntensity = 1;        // global strength
scene.environmentRotation.y = Math.PI / 4; // where the bright "windows" sit
// later: envRT.dispose(); pmrem.dispose();
```

- `RoomEnvironment` is procedural: no download, neutral studio reflections. Good default.
- A real HDR gives location-specific light: `new HDRLoader().load(url, (tex) => { tex.mapping = THREE.EquirectangularReflectionMapping; scene.environment = tex; })`.
  Self-host it; 1K-2K `.hdr` is plenty for reflections (they are blurred anyway). Large HDRs are
  several MB: lazy-load after first paint.
- `fromScene(scene, sigma, near, far, { size, position })`: `size` (default 256, power of two)
  trades sharpness of glossy reflections for memory.
- Background and environment are independent: keep `scene.background` a brand color or gradient,
  or show the environment blurred with `scene.backgroundBlurriness` and `backgroundIntensity`.
- PMREM output lives in a render target: after a WebGL context restore, generate it again with a
  new `PMREMGenerator` (the old one holds objects of the lost context).

## 2. Exposure and tone mapping

| Tone mapper | Character | Use for |
|---|---|---|
| `AgXToneMapping` | soft highlights, desaturates bright colors gracefully | cinematic heroes, bright light |
| `ACESFilmicToneMapping` | contrast, saturated, shifts some hues | dramatic, game-like looks |
| `NeutralToneMapping` | keeps base colors close to their sRGB value | products where the color must match the real item or the brand |

Set `toneMappingExposure` after choosing the environment. If whites look grey, raise exposure; do
not add lights.

## 3. Lights in physical units

`useLegacyLights` is gone: point and spot lights are in candela (`light.power` sets lumens) with
physical falloff (`decay = 2`), so intensities from old tutorials are orders of magnitude too low.
Directional and hemisphere lights have no physical unit; tune them against the environment.

- One key light (directional or spot) that casts the shadow; let the environment be the fill.
- A rim light behind the object separates it from a dark background.
- `RectAreaLight` (soft panels) needs `RectAreaLightUniformsLib.init()` from
  `three/addons/lights/RectAreaLightUniformsLib.js` with the WebGL renderer, casts no shadows, and
  only affects standard and physical materials.

## 4. Shadows

```ts
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;  // PCFSoftShadowMap was removed
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);            // 2048 at most; phones: 512-1024
key.shadow.radius = 4;                         // PCF now softens with radius
key.shadow.bias = -0.0005;                     // fix acne
key.shadow.normalBias = 0.02;                  // fix acne on curved surfaces
// fit the shadow camera tightly around what casts and receives: resolution is spread over it
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
key.shadow.camera.updateProjectionMatrix();     // required after changing the bounds
```

- A static scene: render shadows once (`renderer.shadowMap.autoUpdate = false`, then
  `needsUpdate = true` when something moves).
- Cheapest grounded look: a contact shadow - a plane under the object with a radial-gradient
  texture (or a blurred depth render made once). No shadow map at all.
- Ambient occlusion: `GTAOPass` adds a full-screen pass; bake AO into textures for heroes on phones.

## 5. Materials

`MeshStandardMaterial` covers most surfaces. `MeshPhysicalMaterial` adds layers, each with a cost:

| Surface | Settings |
|---|---|
| Polished metal | `metalness: 1`, `roughness: 0.05-0.2`; its look is entirely the environment |
| Brushed metal | `metalness: 1`, `roughness: 0.3-0.5`, `anisotropy: 0.6-1`, `anisotropyRotation` |
| Lacquer, car paint, ceramic glaze | base color, `roughness: 0.4-0.6`, `clearcoat: 1`, `clearcoatRoughness: 0.02-0.1` |
| Glass | `transmission: 1`, `roughness: 0-0.1`, `ior: 1.5`, `thickness`; `dispersion` for rainbow edges |
| Colored liquid or tinted glass | as glass + `attenuationColor` and `attenuationDistance` (color deepens with thickness) |
| Fabric, velvet | `sheen: 1`, `sheenColor`, `sheenRoughness: 0.3-0.8`, high `roughness` |
| Clay, plaster, matte stone | `diffuseRoughness: 0.5-1` (EON rough diffuse instead of Lambert) |
| Soap film, oil, beetle shell | `iridescence: 1`, `iridescenceIOR`, `iridescenceThicknessMinimum` / `iridescenceThicknessMaximum` (r187 replaced `iridescenceThicknessRange`) |
| Road signs, safety tape | `retroreflectivity: 1` (specular sent back toward the light) |
| Skin, wax, jade (approximation) | `transmission` low + `thickness` + `attenuationColor`, or a custom shader |

`transmission > 0` renders the opaque scene to an extra texture every frame: one glass object
doubles the work. Keep glass small on screen, or fake it with an environment-mapped
`MeshStandardMaterial` and an `opacity` cut.

Roughness is what reads as "real": nothing in nature is 0 or 1 everywhere. Use roughness maps,
or vary roughness between parts.

## 6. Reflections, from cheapest to most expensive

1. **Environment map** (`scene.environment`): every PBR material reflects it. Static; no cost per
   frame. Enough for products and most heroes.
2. **Fake light panels:** emissive planes or a custom `RoomEnvironment`-style scene rendered once
   into the PMREM, placed where you want highlights on the object.
3. **Planar mirror** - `Reflector` (`three/addons/objects/Reflector.js`): renders the scene again
   from a mirrored camera. Use for one floor or water plane; lower `textureWidth`/`textureHeight`
   (default 512) and `multisample` (default 4) on phones. Blur or fade it with a custom material
   for a glossy floor.
4. **Dynamic cube map** - `CubeCamera` + `WebGLCubeRenderTarget`: six renders per update. Update
   on demand or every few frames, not every frame.
5. **Screen-space reflections** - `SSRPass`: reflects only what is on screen, with edge artifacts,
   at full-screen cost. Last resort for desktop showpieces.

## 7. Postprocessing

```ts
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.6, 0.9)); // strength, radius, threshold
composer.addPass(new OutputPass()); // applies renderer.toneMapping and the output color space
// render with composer.render() instead of renderer.render(); call composer.setSize() on resize
```

- Without `OutputPass` at the end, a composer output looks washed out or too dark.
- Bloom only above a threshold that real highlights reach; bloom on everything reads as cheap.
- Each pass is a full-screen draw at the composer's resolution; on phones render the composer at a
  lower pixel ratio or skip it.
