import * as THREE from 'three';

/**
 * Procedural studio environment rendered into a PMREM cube: long softbox strips produce the
 * clean, banded highlights of product photography on metal; one dim electric-blue strip is
 * SHINOVARE's controlled accent reflection. No HDR download required.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer, opts: { accent?: number; warmth?: number } = {}): THREE.Texture {
  const env = new THREE.Scene();
  // Room: soft vertical gradient so even "empty" reflections carry form.
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { top: { value: new THREE.Color(0x15171c) }, mid: { value: new THREE.Color(0x07080a) }, bottom: { value: new THREE.Color(0x2a2d33) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y > 0.0 ? mix(mid, top, smoothstep(0.0, 0.9, y)) : mix(mid, bottom, smoothstep(0.0, -0.9, y)); gl_FragColor = vec4(c, 1.0); }',
    }),
  );
  env.add(room);
  const strip = (w: number, h: number, intensity: number, color: THREE.ColorRepresentation, pos: [number, number, number], lookAt: [number, number, number] = [0, 0, 0]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(...lookAt);
    env.add(m);
  };
  const w = opts.warmth ?? 0;
  const key = new THREE.Color(1, 0.98 - w * 0.05, 0.95 - w * 0.12);
  strip(16, 6.5, 4.2, key, [0, 3.5, 10]); // large front-top softbox: the gradient on front faces
  strip(16, 1.4, 0.9, 0xffffff, [0, -3.4, 10]); // low front fill
  strip(1.4, 14, 6.5, 0xffffff, [-10, 1, 3]); // left strip: bright edges
  strip(1.4, 14, 4.5, 0xffffff, [10, 1, 1]); // right strip
  strip(14, 0.7, 3.2, 0xffffff, [0, 6, -10]); // back rim
  strip(0.5, 7, 2.4, opts.accent ?? 0x3b6cff, [9, -1, -7]); // controlled electric accent, grazing angles only
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  env.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    (mesh.material as THREE.Material | undefined)?.dispose?.();
  });
  return rt.texture;
}

/** Canvas texture for carbon-fibre twill and brushed-metal streak maps. */
function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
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
          g.addColorStop(0, '#1a1c20');
          g.addColorStop(0.5, '#3a3e45');
          g.addColorStop(1, '#16181b');
          ctx.fillStyle = g;
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
    },
    6,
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
  polishedTitanium: { es: 'Titanio pulido', en: 'Polished titanium', note: 'metalness 1 · roughness 0.16' },
  brushedPlatinum: { es: 'Platino cepillado', en: 'Brushed platinum', note: 'anisotropía 0.85 · mapa de rugosidad' },
  opticalGlass: { es: 'Cristal óptico', en: 'Optical glass', note: 'transmisión 1 · IOR 1.52 · dispersión' },
  ceramic: { es: 'Cerámica', en: 'Ceramic', note: 'clearcoat 1 · sheen bajo' },
  carbonFiber: { es: 'Fibra de carbono', en: 'Carbon fibre', note: 'sarga 2×2 · clearcoat' },
  matteGraphite: { es: 'Grafito mate', en: 'Matte graphite', note: 'roughness 0.85 · sin reflejos' },
  obsidian: { es: 'Obsidiana', en: 'Obsidian', note: 'clearcoat 1 · base casi negra' },
};

export function createMaterial(name: MaterialName): THREE.MeshPhysicalMaterial {
  switch (name) {
    case 'polishedTitanium':
      return new THREE.MeshPhysicalMaterial({ color: 0xd9dce1, metalness: 1, roughness: 0.16, envMapIntensity: 1.15 });
    case 'brushedPlatinum':
      return new THREE.MeshPhysicalMaterial({ color: 0xcfd3d9, metalness: 1, roughness: 0.32, anisotropy: 0.85, anisotropyRotation: Math.PI / 2, roughnessMap: brushedRoughnessTexture(), envMapIntensity: 1.1 });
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
