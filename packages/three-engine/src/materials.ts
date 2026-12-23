import * as THREE from 'three';

/**
 * Procedural studio environment rendered into a PMREM cube, drawn as one shader on the inside of a
 * sphere (directions in degrees: azimuth 0 points at the camera, elevation 0 is the horizon).
 *
 * - A key softbox above the horizon, brighter towards its top, and a grey floor below it: front
 *   faces of polished metal read as chrome (light above, a dark horizon line, grey below), never
 *   as flat white, and stay legible on the dark page.
 * - Two narrow vertical strips in front: the highlights that slide across the metal when the scene
 *   turns `scene.environmentRotation` (the 2D twin is the light band of MarkArt).
 * - Side strips for bright edges, a back rim, and one dim electric-blue strip at grazing angles:
 *   SHINOVARE's controlled accent reflection.
 *
 * `key: 'gradient'` replaces the softbox band with a tall softbox whose light rises smoothly from the
 * horizon to its top, as product photographers light a logo: a flat polished face then shows a
 * gradient from graphite to white across its height (the band lights it evenly, so it reads white),
 * and the gradient slides when the face or the studio tilts.
 *
 * No HDR download required.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  opts: { accent?: number; warmth?: number; key?: 'band' | 'gradient' } = {},
): THREE.Texture {
  const env = new THREE.Scene();
  const w = opts.warmth ?? 0;
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(30, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x15171c) },
        mid: { value: new THREE.Color(0x07080a) },
        ground: { value: new THREE.Color(0x8a8f98) },
        key: { value: new THREE.Color(1, 0.98 - w * 0.05, 0.95 - w * 0.12) },
        accent: { value: new THREE.Color(opts.accent ?? 0x3b6cff) },
        gradient: { value: opts.key === 'gradient' ? 1 : 0 },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 ground; uniform vec3 key; uniform vec3 accent; uniform float gradient;
        varying vec3 vP;
        // 1 between a and b, with soft edges of width s
        float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }
        void main() {
          vec3 d = normalize(vP);
          float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
          float az = degrees(atan(d.x, d.z));
          // room: dark, with a soft gradient so even empty reflections carry form
          vec3 c = el > 0.0 ? mix(mid, top, smoothstep(0.0, 80.0, el)) : mix(mid, top, smoothstep(0.0, -80.0, el));
          // key softbox above the horizon, brighter towards its top
          float softbox = band(az, -60.0, 60.0, 7.0) * band(el, 3.5, 32.0, 2.5) * mix(1.5, 3.0, smoothstep(3.0, 26.0, el));
          // tall gradient softbox: dark at the horizon, rising to its top edge
          float tall = band(az, -64.0, 64.0, 12.0) * band(el, -2.0, 46.0, 3.0) * pow(smoothstep(-2.0, 40.0, el), 1.8) * 3.4;
          c += key * mix(softbox, tall, gradient);
          // grey floor below the horizon, fading towards the ground
          c += ground * band(az, -70.0, 70.0, 14.0) * band(el, -60.0, -3.0, 2.0) * mix(0.16, 0.62, smoothstep(-55.0, -4.0, el));
          // two narrow strips in front: the highlights that slide when the studio turns
          c += vec3(5.0) * (band(az, 22.5, 26.0, 1.0) + band(az, -26.0, -22.5, 1.0)) * band(el, -38.0, 52.0, 5.0);
          // side strips: bright edges
          c += vec3(6.5) * band(az, -80.0, -71.0, 1.5) * band(el, -40.0, 55.0, 5.0);
          c += vec3(4.5) * band(az, 79.0, 87.0, 1.5) * band(el, -40.0, 55.0, 5.0);
          // back rim
          c += vec3(3.2) * band(abs(az), 135.0, 181.0, 8.0) * band(el, 27.0, 32.0, 1.5);
          // controlled electric accent, grazing angles only
          c += accent * 2.4 * band(az, 125.0, 129.0, 1.0) * band(el, -26.0, 14.0, 3.0);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  env.add(room);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  room.geometry.dispose();
  room.material.dispose();
  return rt.texture;
}

/** Canvas texture for carbon-fibre twill and brushed-metal streak maps. */
function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = 1, colour = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  // Colour maps hold sRGB colours; data maps (roughness) stay linear.
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function carbonFiberTexture(): THREE.CanvasTexture {
  return canvasTexture(
    128,
    (ctx, s) => {
      const cell = s / 8;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const horizontal = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0;
          const g = horizontal ? ctx.createLinearGradient(x * cell, 0, (x + 1) * cell, 0) : ctx.createLinearGradient(0, y * cell, 0, (y + 1) * cell);
          // Each tow is a rounded bundle: dark at its edges, a sheen along its crown.
          g.addColorStop(0, '#0c0d10');
          g.addColorStop(0.5, '#555a63');
          g.addColorStop(1, '#0b0c0e');
          ctx.fillStyle = g;
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
    },
    6,
    true,
  );
}

export function brushedRoughnessTexture(): THREE.CanvasTexture {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#6a6a6a';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      const y = Math.random() * s;
      const v = 80 + Math.random() * 90;
      ctx.strokeStyle = `rgba(${v},${v},${v},${0.25 + Math.random() * 0.35})`;
      ctx.lineWidth = Math.random() * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + (Math.random() - 0.5) * 2);
      ctx.stroke();
    }
  });
}

export type MaterialName = 'polishedTitanium' | 'brushedPlatinum' | 'opticalGlass' | 'ceramic' | 'carbonFiber' | 'matteGraphite' | 'obsidian';

export const MATERIAL_LABELS: Record<MaterialName, { es: string; en: string; note: string }> = {
  polishedTitanium: { es: 'Titanio pulido', en: 'Polished titanium', note: 'metalness 1 · roughness 0.1' },
  brushedPlatinum: { es: 'Platino cepillado', en: 'Brushed platinum', note: 'anisotropía 0.6 · mapa de rugosidad' },
  opticalGlass: { es: 'Cristal óptico', en: 'Optical glass', note: 'transmisión 1 · IOR 1.52 · dispersión' },
  ceramic: { es: 'Cerámica', en: 'Ceramic', note: 'clearcoat 1 · sheen bajo' },
  carbonFiber: { es: 'Fibra de carbono', en: 'Carbon fibre', note: 'sarga 2×2 · clearcoat' },
  matteGraphite: { es: 'Grafito mate', en: 'Matte graphite', note: 'roughness 0.85 · sin reflejos' },
  obsidian: { es: 'Obsidiana', en: 'Obsidian', note: 'clearcoat 1 · base casi negra' },
};

export function createMaterial(name: MaterialName): THREE.MeshPhysicalMaterial {
  switch (name) {
    case 'polishedTitanium':
      return new THREE.MeshPhysicalMaterial({ color: 0xd9dce1, metalness: 1, roughness: 0.1, envMapIntensity: 1.15 });
    case 'brushedPlatinum':
      return new THREE.MeshPhysicalMaterial({ color: 0x9aa1ab, metalness: 1, roughness: 0.32, anisotropy: 0.6, anisotropyRotation: Math.PI / 2, roughnessMap: brushedRoughnessTexture(), envMapIntensity: 1.1 });
    case 'opticalGlass':
      return new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.8, ior: 1.52, dispersion: 0.4, envMapIntensity: 1.2, specularIntensity: 1, attenuationColor: new THREE.Color(0xdfe8ff), attenuationDistance: 2.5 });
    case 'ceramic':
      return new THREE.MeshPhysicalMaterial({ color: 0xf2efe9, metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.15, envMapIntensity: 0.9 });
    case 'carbonFiber':
      return new THREE.MeshPhysicalMaterial({ map: carbonFiberTexture(), metalness: 0.2, roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1 });
    case 'matteGraphite':
      return new THREE.MeshPhysicalMaterial({ color: 0x24272c, metalness: 0.1, roughness: 0.85, envMapIntensity: 0.6 });
    case 'obsidian':
      return new THREE.MeshPhysicalMaterial({ color: 0x07080a, metalness: 0.0, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1 });
  }
}

/** Soft contact shadow (radial gradient on a floor plane) — cheap and convincing. */
export function createContactShadow(width: number, depth: number, opacity = 0.55): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  return mesh;
}

/** Smoothly blend numeric/colour properties of a material toward a target (fluid material changes). */
export function blendMaterial(m: THREE.MeshPhysicalMaterial, target: Partial<Record<'roughness' | 'metalness' | 'clearcoat' | 'transmission' | 'envMapIntensity', number>> & { color?: THREE.Color }, k: number) {
  for (const [key, val] of Object.entries(target)) {
    if (key === 'color' && val instanceof THREE.Color) m.color.lerp(val, k);
    else if (typeof val === 'number') (m as unknown as Record<string, number>)[key] = THREE.MathUtils.lerp((m as unknown as Record<string, number>)[key]!, val, k);
  }
}
