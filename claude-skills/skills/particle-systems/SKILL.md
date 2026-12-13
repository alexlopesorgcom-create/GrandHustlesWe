---
name: particle-systems
description: Builds particle systems for websites - flow fields, dust and sparks, text or logo made of particles, swarms, confetti, starfields, pointer-reactive fields - from Canvas 2D (thousands) to WebGL2 points (tens of thousands) to GPU simulation (hundreds of thousands). Covers data layout without allocation, integration, forces and flow fields, neighbor search, rendering and blending, adaptive counts, reduced motion and testing. Use for any particle, swarm, dust, spark, confetti or flow-field effect.
---

# Particle systems

A particle effect is a data problem first and a drawing problem second. Get the data layout and
the per-frame budget right, then pick the renderer by count.

## Pick the tier by count (rough orders, measure on the target phone)

| Particles on screen | Renderer | Update |
|---|---|---|
| up to ~3,000 | Canvas 2D, batched paths or pre-rendered sprites | JavaScript, typed arrays |
| ~5,000-60,000 | WebGL2 points or instanced quads, one draw call | JavaScript, upload one `Float32Array` per frame with `bufferSubData` |
| 100,000+ | GPU simulation: positions in float textures updated by fragment shaders (ping-pong, see `glsl-shaders`), or WebGPU compute (`three/webgpu`) | GPU only |
| A few hundred DOM elements (confetti on a button) | CSS transforms or WAAPI on real elements | `element.animate` |

If the project already uses Three.js: `THREE.Points` with a `BufferGeometry` attribute marked
`needsUpdate`, or `InstancedMesh` for 3D shapes. PixiJS: `ParticleContainer` (see `canvas-2d`).

## Data layout

- Structure of arrays: `x`, `y`, `vx`, `vy`, `life` as `Float32Array`s of fixed capacity. No
  particle objects, no `push`/`splice`, no closures per particle, nothing allocated in the loop.
- Dead particles: swap the last live particle into the dead slot and decrement the count (O(1)).
- Emit with an accumulator: `toEmit += rate * dt; while (toEmit >= 1) { spawn(); toEmit -= 1; }`.
- Deterministic randomness (a seeded PRNG) when a still frame or a test must be reproducible.

## Motion

- Semi-implicit Euler: `v += a * dt; x += v * dt`. Damping that does not depend on the frame rate:
  `v *= Math.exp(-k * dt)`. Clamp `dt` (1/30 s).
- Steering toward a target (text, logo, shape): `a = (target - x) * stiffness - v * damping`.
- Pointer repulsion or attraction with soft falloff: strength x `(1 - d / R)` inside radius `R`,
  and a softening term (`d*d + eps`) so nothing explodes near the pointer.
- Flow fields: move particles along a divergence-free field so they swirl without clumping.
  Analytic curl: pick a potential `psi(x, y, t)` (sums of sines, or noise) and use
  `v = (dpsi/dy, -dpsi/dx)`. `templates/particles-2d.html` does this with sines, no noise library.
- Neighbor interactions (boids, collisions): a uniform grid (spatial hash) rebuilt every frame
  with a counting sort into typed arrays; cell size = interaction radius. Never O(n^2).

## Making it look good

- Shapes from data, not decoration: speed sets streak length, life sets size or brightness.
- Additive blending (`globalCompositeOperation = 'lighter'`, `gl.blendFunc(gl.SRC_ALPHA, gl.ONE)`)
  for light, sparks and glow: no sorting needed. Normal blending for smoke and dust, sorted back
  to front if they overlap heavily.
- Soft round points in WebGL: `gl_PointCoord` with a smooth falloff in the fragment shader.
- A text or logo of particles: draw the text to an offscreen canvas, sample `getImageData` on a
  grid, use the filled pixels as targets. Keep the real text in the DOM for accessibility.
- Few colors from the design tokens, grouped so each color is one batch.

## Budget and adaptation

Measure an average frame time; when it stays above ~18-20 ms for a second, cut the active count by
20%; raise it slowly when there is headroom. Start lower on small screens. Cap the canvas DPR at 2.

## Motion, accessibility and lifecycle

- Reduced motion: draw a composed still (streamlines integrated once, or particles at rest at their
  targets). No bursts on load.
- No flashing: sparkles that blink faster than 3 times a second across a large area are a seizure
  risk.
- Decorative canvas `aria-hidden="true"`; meaning goes in DOM text.
- Pause offscreen and in hidden tabs; dispose buffers and listeners on unmount.
- Confetti and bursts are feedback for a user action, not ambient decoration; keep them short.

## Testing

Playwright: the canvas is not blank, two screenshots differ when motion is allowed, nothing moves
under `reducedMotion: 'reduce'`, the loop stops offscreen, no console errors. To test adaptation,
throttle the CPU through CDP (`Emulation.setCPUThrottlingRate`) and check that the count drops.

## Files

- `templates/particles-2d.html` - Canvas 2D flow field: SoA pool, analytic curl field, pointer
  repulsion, batched strokes, adaptive count, streamline still frame for reduced motion.
- `templates/particles-webgl.html` - WebGL2 points: tens of thousands of particles, one buffer upload
  and one draw call per frame, additive soft points, same lifecycle rules.
