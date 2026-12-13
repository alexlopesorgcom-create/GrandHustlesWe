# Liquids on the web

Pick by what the liquid has to do, cheapest first.

| Look | Technique | Cost |
|---|---|---|
| Blobs that merge (gooey buttons, menus, a few DOM shapes) | SVG goo filter on DOM elements | low, no canvas |
| Blobs, lava lamp, mercury, a liquid logo | metaballs / smooth-min SDF in one fragment shader | low-medium |
| Ripples on water, a pond surface, a touch ripple over an image | height-field wave equation (two buffers) | medium |
| Ink in water, smoke, swirling paint following the pointer | stable fluids (`templates/fluid.html`) | high: about 27 passes per frame |
| A bottle or glass filling, a liquid level | analytic surface in a shader (sine waves + fresnel) or Three.js with transmission | low-medium |
| Photo that wobbles like it is under water | UV displacement by noise or a normal map | low |

## Stable fluids (the template)

Grids: velocity at 128 on the short side, dye at 480-640. The visual detail comes from the dye
resolution; the motion from the velocity grid. Per frame:

1. **Curl** of velocity, then **vorticity confinement** (`curl` strength 15-30): puts back the
   small swirls that numerical diffusion eats. Zero gives smooth, viscous motion.
2. **Divergence**, then **pressure** by Jacobi iterations (15-25; fewer on phones), warm-started
   with a fraction of last frame's pressure (`pressureDecay` 0.8).
3. **Subtract the pressure gradient**: the velocity becomes divergence-free (incompressible).
4. **Advect** velocity by itself, then the dye by the velocity (semi-Lagrangian: sample backwards
   along the flow; stable at any time step).
5. **Display**: shade the dye using its density gradient as a normal for a wet sheen, tone-map
   softly, dither.

Knobs: `dyeDissipation` (how long ink stays: 0.2-1 per second), `velocityDissipation` (how long it
keeps moving), `splatRadius`, `splatForce`. Clamp `dt` (1/30 s) so a dropped frame does not explode
the simulation.

Phones: dye 480, velocity 96-128, 12-16 pressure iterations, DPR 1-1.5 for the display pass. Keep
the half-float format fallback chain (`RG16F`/`R16F` -> `RGBA16F` -> static frame).

## Height-field water (ripples)

Two height buffers, current and previous. Per step, for every cell:
`next = (left + right + up + down) / 2 - previous; next *= damping (0.985-0.995)`, then swap.
Render by taking the height gradient as a normal: refract a background image
(`uv + normal.xy * strength`) and add a specular highlight. A drop is a small bump added to the
current buffer under the pointer. Runs on the GPU with ping-pong targets, or on the CPU on a small
grid (for example 160 x 90) uploaded as a texture each frame.

## Metaballs and smooth-min

Signed distance per blob, merged with a smooth minimum:

```glsl
float smin(float a, float b, float k) {          // polynomial smooth minimum
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// d = smin(smin(circle(p, c0, r0), circle(p, c1, r1), 0.25), circle(p, c2, r2), 0.25);
// fill: 1.0 - smoothstep(-fwidth(d), fwidth(d), d)
```

Add a fake normal from the distance gradient for a glossy mercury or glass look. Animate blob
centers with slow, out-of-phase sines; under reduced motion keep them still.

## Gooey DOM (no canvas)

```html
<svg width="0" height="0" aria-hidden="true" style="position:absolute">
  <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="10" result="b" />
    <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" result="g" />
    <feComposite in="SourceGraphic" in2="g" operator="atop" /></filter>
</svg>
<!-- .blobs { filter: url(#goo); } on the container of the moving circles -->
```

Filters repaint every frame the content moves: keep the filtered area small, and never put text
inside it (the blur destroys it).

## Liquid level and filling

In a fragment shader: `surface = level + amp * sin(x * f + t) + amp2 * sin(x * f2 - t * 1.3)`;
color below the surface, a thin bright meniscus line at it, and fresnel-like darkening at the
container edges. Tie `level` to a real value (progress, a percentage) and animate it with an ease,
not a linear ramp. In 3D, a `MeshPhysicalMaterial` with `transmission` for the glass and a second
mesh for the liquid with `attenuationColor`.

## Always

- One still, composed frame under reduced motion; a play button if the liquid is the content.
- Pause offscreen and in hidden tabs; a liquid hero burns battery fast.
- A CSS gradient or image behind the canvas for no-WebGL and for the first paint.
