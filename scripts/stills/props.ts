import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded } from '@shinovare/motion-engine';
import { render } from './accumulate';
import { castShadows, createStudio } from './studio';
import type { Ctx } from './types';

/*
 * Covers of the Experience Lab tiles: the object each industry is about, modelled from code and
 * photographed in the light studio on the tile's own surface colour, so the photograph and the
 * tile read as one surface. Sizes are in decimetres (a plate is 2 wide).
 */

type Profile = Array<[number, number]>;

/** A smooth lathe from a coarse (radius, height) profile. */
function lathe(profile: Profile, opts: { segments?: number; samples?: number; phiStart?: number; phiLength?: number } = {}): THREE.LatheGeometry {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(opts.samples ?? 64).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(pts, opts.segments ?? 128, opts.phiStart ?? 0, opts.phiLength ?? Math.PI * 2);
}

function physical(color: THREE.ColorRepresentation, o: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, ...o });
}

/** Grey noise in a canvas: bump and roughness detail (concrete, glaze, skin of fruit). */
function noiseTexture(seed: number, size = 256, scale = 1, contrast = 40): THREE.CanvasTexture {
  const rand = seeded(seed);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  // Two octaves of value noise, blurred by drawing at a low resolution first.
  const coarse = document.createElement('canvas');
  const n = Math.max(8, Math.round(size / (8 * scale)));
  coarse.width = coarse.height = n;
  const cg = coarse.getContext('2d')!;
  const cimg = cg.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = 128 + (rand() - 0.5) * contrast * 2;
    cimg.data.set([v, v, v, 255], i * 4);
  }
  cg.putImageData(cimg, 0, 0);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (rand() - 0.5) * contrast;
    img.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  g.globalAlpha = 0.65;
  g.imageSmoothingEnabled = true;
  g.drawImage(coarse, 0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Vertical ribs of a knit, as a bump map. */
function ribTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  for (let x = 0; x < 128; x++) {
    const v = 128 + Math.sin((x / 128) * Math.PI * 2 * 16) * 70;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, 0, 1, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A leaf: a strip along a bent midrib, wide in the middle, folded a little along the rib. */
function leafGeometry(length: number, width: number, bend = 0.25, fold = 0.18, steps = 24): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const across = 6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * length;
    const z = -bend * length * t * t; // arcs backwards
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (1 - 0.15 * t);
    for (let j = 0; j <= across; j++) {
      const s = (j / across) * 2 - 1;
      pos.push(s * w, y, z - Math.abs(s) * w * fold * -1);
      uv.push(j / across, t);
    }
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ───────────────────────── Atelier Flora: tulips in a glazed vase ─────────────────────────

function tulipHead(color: THREE.ColorRepresentation, blush: THREE.ColorRepresentation): THREE.Group {
  const head = new THREE.Group();
  const petalMat = physical(color, { roughness: 0.62, sheen: 0.8, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide });
  const innerMat = physical(blush, { roughness: 0.6, sheen: 0.6, sheenRoughness: 0.5, side: THREE.DoubleSide });
  const profile: Profile = [
    [0.02, 0],
    [0.14, 0.05],
    [0.22, 0.16],
    [0.24, 0.3],
    [0.2, 0.44],
    [0.15, 0.52],
  ];
  for (let k = 0; k < 6; k++) {
    const inner = k % 2 === 1;
    const width = THREE.MathUtils.degToRad(inner ? 74 : 82);
    const phiStart = (k / 6) * Math.PI * 2 - width / 2;
    const geo = lathe(
      profile.map(([r, y]) => [r * (inner ? 0.93 : 1), y * (inner ? 0.97 : 1)]),
      { segments: 24, samples: 32, phiStart, phiLength: width },
    );
    // Round each petal's tip: the top of the sector drops towards its sides.
    const p = geo.getAttribute('position');
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const a = Math.atan2(v.x, v.z);
      let d = a - (phiStart + width / 2);
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const edge = Math.abs(d) / (width / 2); // 0 at the petal's middle, 1 at its sides
      const t = v.y / 0.52;
      const drop = 1 - 0.34 * Math.pow(edge, 2.2) * Math.pow(t, 3);
      // the tips flare out a little
      const flare = 1 + 0.08 * Math.pow(t, 4) * (1 - edge);
      p.setXYZ(i, v.x * flare, v.y * drop, v.z * flare);
    }
    geo.computeVertexNormals();
    head.add(new THREE.Mesh(geo, inner ? innerMat : petalMat));
  }
  return head;
}

function flora(): THREE.Group {
  const g = new THREE.Group();
  const rand = seeded(11);
  const vase = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.28, 0],
      [0.31, 0.04],
      [0.33, 0.3],
      [0.3, 0.66],
      [0.24, 0.84],
      [0.22, 0.92],
      [0.235, 0.95],
      [0.2, 0.95],
      [0.18, 0.9],
      [0.0, 0.88],
    ]),
    physical('#3f5d4a', { roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2, bumpMap: noiseTexture(3, 256, 2, 20), bumpScale: 0.4 }),
  );
  g.add(vase);
  const stemMat = physical('#5b7f3c', { roughness: 0.45, sheen: 0.3 });
  const leafMat = physical('#5f8b45', { roughness: 0.5, sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color('#cfe3b8'), side: THREE.DoubleSide });
  const heads: Array<[number, number, number, number]> = [
    // x, top height, z, lean
    [-0.32, 1.92, 0.05, -0.32],
    [0.05, 2.18, -0.06, 0.04],
    [0.36, 1.74, 0.1, 0.36],
  ];
  heads.forEach(([x, top, z, lean], i) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x * 0.25, 0.5, z * 0.3),
      new THREE.Vector3(x * 0.4, 0.95, z * 0.5),
      new THREE.Vector3(x * 0.75 + lean * 0.05, top - 0.55, z),
      new THREE.Vector3(x + lean * 0.12, top - 0.02, z),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.022, 10), stemMat));
    const head = tulipHead(i === 1 ? '#f4d6cc' : '#f1cbbf', '#ecbfb2');
    const end = curve.getPoint(1);
    const dir = curve.getTangent(1);
    head.position.copy(end).addScaledVector(dir, -0.04);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    head.rotateY(rand() * Math.PI);
    g.add(head);
    // one long leaf per stem, arching out of the vase mouth
    const leaf = new THREE.Mesh(leafGeometry(0.95 + rand() * 0.25, 0.11 + rand() * 0.02, 0.45, 0.3), leafMat);
    leaf.rotation.x = -(0.22 + rand() * 0.18);
    const holder = new THREE.Group();
    holder.add(leaf);
    holder.position.set(x * 0.25, 0.82, z * 0.25);
    holder.rotation.y = Math.PI * 0.5 + i * 2.2 + rand() * 0.4;
    g.add(holder);
  });
  return g;
}

// ───────────────────────── Food: burrata, cherry tomatoes, basil, olive oil ─────────────────────────

function food(): THREE.Group {
  const g = new THREE.Group();
  const rand = seeded(5);
  const glaze = physical('#37322d', { roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.18, bumpMap: noiseTexture(9, 256, 2, 18), bumpScale: 0.35 });
  const plate = new THREE.Mesh(
    lathe([
      [0, 0.0],
      [0.6, 0.0],
      [0.66, 0.012],
      [0.7, 0.04],
      [0.86, 0.075],
      [1.0, 0.11],
      [1.03, 0.125],
      [1.0, 0.13],
      [0.86, 0.1],
      [0.7, 0.068],
      [0.62, 0.058],
      [0.0, 0.058],
    ]),
    glaze,
  );
  g.add(plate);
  // Burrata: a soft, slightly lopsided sphere with a gathered top.
  const burrataGeo = new THREE.SphereGeometry(0.27, 96, 64);
  const p = burrataGeo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const up = v.y / 0.27;
    const wobble = 1 + 0.035 * Math.sin(v.x * 18) * Math.sin(v.z * 15) + 0.05 * Math.max(0, up) * Math.sin(Math.atan2(v.x, v.z) * 7);
    const squash = up < 0 ? 0.62 : 0.84;
    p.setXYZ(i, v.x * wobble * (1 + 0.08 * (1 - Math.abs(up))), v.y * squash, v.z * wobble);
  }
  burrataGeo.computeVertexNormals();
  const burrata = new THREE.Mesh(burrataGeo, physical('#f6f2e8', { roughness: 0.42, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ffffff'), clearcoat: 0.3, clearcoatRoughness: 0.5 }));
  burrata.position.set(-0.04, 0.058 + 0.27 * 0.62, 0.02);
  g.add(burrata);
  // Cherry tomatoes around it, with their green calyx.
  const skin = physical('#c2301c', { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, bumpMap: noiseTexture(13, 128, 1, 10), bumpScale: 0.1 });
  const calyx = physical('#4c6b2c', { roughness: 0.6 });
  const spots: Array<[number, number, number]> = [
    [0.42, 0.18, 0.13],
    [0.3, -0.36, 0.12],
    [-0.42, -0.2, 0.125],
    [-0.36, 0.32, 0.115],
    [0.12, 0.44, 0.12],
  ];
  for (const [x, z, r] of spots) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), skin);
    t.scale.set(1, 0.9, 1);
    t.position.set(x, 0.058 + r * 0.9, z);
    g.add(t);
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, r * 0.18, 5), calyx);
    c.position.set(x, 0.058 + r * 1.8, z);
    c.rotation.y = rand() * Math.PI;
    g.add(c);
  }
  // Basil leaves, glossy.
  const basil = physical('#356b25', { roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  const leaves: Array<[number, number, number, number]> = [
    [0.08, 0.3, 0.9, 0.22],
    [-0.18, 0.06, -0.4, 0.2],
    [0.25, -0.12, 2.6, 0.18],
    [-0.12, -0.32, -2.2, 0.17],
  ];
  for (const [x, z, a, l] of leaves) {
    const leaf = new THREE.Mesh(leafGeometry(l, l * 0.42, 0.1, 0.35, 16), basil);
    leaf.rotation.set(-Math.PI / 2 + 0.2, 0, 0);
    const holder = new THREE.Group();
    holder.add(leaf);
    holder.rotation.y = a;
    holder.position.set(x, x * x + z * z < 0.1 ? 0.33 : 0.08, z);
    if (x * x + z * z < 0.1) holder.rotation.x = 0.3;
    g.add(holder);
  }
  // A small terracotta bowl of olive oil behind the plate.
  const bowl = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.16, 0],
      [0.22, 0.05],
      [0.25, 0.13],
      [0.255, 0.15],
      [0.235, 0.15],
      [0.2, 0.08],
      [0.0, 0.06],
    ]),
    physical('#c4552d', { roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  );
  bowl.position.set(0.82, 0, -1.0);
  g.add(bowl);
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.215, 48).rotateX(-Math.PI / 2), physical('#a87414', { roughness: 0.05, clearcoat: 1, metalness: 0.1 }));
  oil.position.set(0.82, 0.118, -1.0);
  g.add(oil);
  return g;
}

// ───────────────────────── Fashion: a stack of folded knits ─────────────────────────

function fashion(): THREE.Group {
  const g = new THREE.Group();
  const rib = ribTexture();
  const knit = (color: string, repeat: number) => {
    const t = rib.clone();
    t.repeat.set(repeat, repeat * 0.4);
    t.needsUpdate = true;
    return physical(color, { roughness: 0.92, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35), bumpMap: t, bumpScale: 1.4 });
  };
  const layers: Array<[string, number, number, number]> = [
    // colour, height, turn, x offset
    ['#161616', 0.2, -0.05, -0.02],
    ['#8b8883', 0.19, 0.035, 0.03],
    ['#e4ddd0', 0.21, -0.015, 0.0],
  ];
  let y = 0;
  layers.forEach(([color, h, turn, dx], i) => {
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.5, h, 1.12, 6, h * 0.46), knit(color, 3));
    body.position.set(dx, y + h / 2, 0);
    body.rotation.y = turn;
    g.add(body);
    // The fold seam on top, a soft groove across, and on the top garment its rib collar.
    if (i === layers.length - 1) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 16, 64, Math.PI), knit(color, 1.2));
      collar.rotation.set(Math.PI / 2, 0, 0);
      collar.scale.set(1.3, 1, 0.75);
      collar.position.set(dx, y + h - 0.012, -0.5);
      g.add(collar);
    }
    y += h - 0.012;
  });
  // A woven label on the top garment's edge.
  const label = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.06, 0.012, 2, 0.004), physical('#efe9df', { roughness: 0.7, sheen: 0.4 }));
  label.position.set(0.55, y - 0.08, 0.565);
  g.add(label);
  return g;
}

// ───────────────────────── Beauty: amber dropper bottle and a cream jar ─────────────────────────

function beauty(): THREE.Group {
  const g = new THREE.Group();
  const amber = physical('#ffffff', { roughness: 0.04, transmission: 1, thickness: 0.35, ior: 1.5, attenuationColor: new THREE.Color('#8a3d12'), attenuationDistance: 0.55, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02 });
  const bottleProfile: Profile = [
    [0, 0],
    [0.3, 0],
    [0.33, 0.03],
    [0.34, 0.2],
    [0.34, 0.78],
    [0.31, 0.9],
    [0.2, 0.98],
    [0.13, 1.02],
    [0.125, 1.1],
  ];
  // outer wall, the rim, then the inside wall back down (a hollow bottle reads as glass)
  const wall: Profile = [...bottleProfile, [0.105, 1.1], [0.105, 1.0], [0.27, 0.9], [0.305, 0.78], [0.305, 0.06], [0, 0.05]];
  const bottle = new THREE.Mesh(lathe(wall, { samples: 120 }), amber);
  g.add(bottle);
  const serum = new THREE.Mesh(
    lathe([
      [0, 0.05],
      [0.3, 0.06],
      [0.3, 0.6],
      [0, 0.6],
    ], { samples: 16 }),
    physical('#ffffff', { roughness: 0.02, transmission: 1, thickness: 0.6, ior: 1.38, attenuationColor: new THREE.Color('#e2a54a'), attenuationDistance: 0.9 }),
  );
  g.add(serum);
  const gold = physical('#c9a46a', { metalness: 1, roughness: 0.28 });
  const collar = new THREE.Mesh(
    lathe([
      [0.0, 1.06],
      [0.15, 1.06],
      [0.155, 1.08],
      [0.155, 1.22],
      [0.14, 1.24],
      [0.0, 1.24],
    ], { samples: 24 }),
    gold,
  );
  g.add(collar);
  const bulb = new THREE.Mesh(
    lathe([
      [0, 1.24],
      [0.105, 1.24],
      [0.11, 1.3],
      [0.1, 1.42],
      [0.075, 1.52],
      [0.0, 1.55],
    ], { samples: 32 }),
    physical('#1b1716', { roughness: 0.55, sheen: 0.4, sheenRoughness: 0.5 }),
  );
  g.add(bulb);
  // Cream jar, glazed in the Beauty accent, with a brushed gold lid.
  const jar = new THREE.Group();
  jar.add(
    new THREE.Mesh(
      lathe([
        [0, 0],
        [0.42, 0],
        [0.45, 0.03],
        [0.46, 0.22],
        [0.43, 0.27],
        [0.4, 0.28],
        [0, 0.28],
      ]),
      physical('#e6cfc4', { roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
    ),
  );
  const lid = new THREE.Mesh(
    lathe([
      [0, 0.27],
      [0.44, 0.27],
      [0.465, 0.29],
      [0.465, 0.38],
      [0.45, 0.4],
      [0, 0.4],
    ]),
    physical('#9c5b4e', { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1 }),
  );
  jar.add(lid);
  jar.scale.setScalar(0.82);
  jar.position.set(0.6, 0, 0.36);
  g.add(jar);
  return g;
}

// ───────────────────────── Architecture: a concrete model on a plinth ─────────────────────────

function architecture(): THREE.Group {
  const g = new THREE.Group();
  const concrete = physical('#d9d7d1', { roughness: 0.88, bumpMap: noiseTexture(21, 256, 3, 34), bumpScale: 0.9 });
  const plaster = physical('#f2f1ed', { roughness: 0.82 });
  const glass = physical('#1b2638', { roughness: 0.06, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const box = (w: number, h: number, d: number, m: THREE.Material, r = 0.006) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m);
  const plinth = box(2.4, 0.08, 1.7, plaster, 0.01);
  plinth.position.y = 0.04;
  g.add(plinth);
  const base = box(1.5, 0.42, 0.92, concrete);
  base.position.set(-0.3, 0.08 + 0.21, 0.05);
  g.add(base);
  const band = box(1.12, 0.13, 0.02, glass, 0.002);
  band.position.set(-0.36, 0.08 + 0.22, 0.05 + 0.465);
  g.add(band);
  // The upper volume turns 90° and cantilevers over the garden.
  const upper = box(0.78, 0.36, 1.7, concrete);
  upper.position.set(0.32, 0.08 + 0.42 + 0.18, 0.05);
  g.add(upper);
  const upperGlass = box(0.02, 0.12, 1.36, glass, 0.002);
  upperGlass.position.set(0.32 + 0.391, 0.08 + 0.42 + 0.19, 0.05);
  g.add(upperGlass);
  const front = box(0.6, 0.12, 0.02, glass, 0.002);
  front.position.set(0.32, 0.08 + 0.42 + 0.19, 0.05 + 0.851);
  g.add(front);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 16), concrete);
  column.position.set(0.6, 0.08 + 0.21, 0.78);
  g.add(column);
  // Model trees: wooden sticks and foam crowns.
  const wood = physical('#c9a77c', { roughness: 0.7 });
  const foam = physical('#c8cdbf', { roughness: 0.95, bumpMap: noiseTexture(31, 128, 1, 40), bumpScale: 2 });
  for (const [x, z, s] of [
    [-0.98, 0.56, 1],
    [-0.8, -0.58, 0.8],
    [1.0, -0.52, 0.9],
  ] as Array<[number, number, number]>) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.34 * s, 8), wood);
    stick.position.set(x, 0.08 + 0.17 * s, z);
    g.add(stick);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15 * s, 3), foam);
    crown.position.set(x, 0.08 + 0.36 * s, z);
    crown.scale.set(1, 1.12, 1);
    g.add(crown);
  }
  return g;
}

// ───────────────────────── The cover shoot ─────────────────────────

export interface CoverShot {
  id: string;
  build: () => THREE.Group;
  /** Tile surface (edge of the image) and the light pool behind the object. */
  edge: string;
  pool: string;
  camera: { position: [number, number, number]; target: [number, number, number]; fov: number };
  light?: { dir: [number, number, number]; spread: number };
  key?: number;
  shadow?: number;
  envYaw?: number;
  /** Environment light relative to the key: lower reads more directional, more photographic. */
  env?: number;
}

export const COVERS: CoverShot[] = [
  { id: 'flora', build: flora, edge: '#f5f1ea', pool: '#fcfaf6', camera: { position: [0.4, 1.5, 8.2], target: [0.02, 1.3, 0], fov: 21 }, key: 2.8, env: 0.55, envYaw: 0.6 },
  { id: 'food', build: food, edge: '#f6efe4', pool: '#fdf9f3', camera: { position: [0.2, 2.35, 3.3], target: [0.06, 0.06, 0.02], fov: 27 }, key: 3, env: 0.55, light: { dir: [-0.6, 1, -0.3], spread: 11 } },
  { id: 'fashion', build: fashion, edge: '#efeeea', pool: '#f9f8f5', camera: { position: [2.0, 1.55, 3.9], target: [0.0, 0.3, 0.02], fov: 24 }, key: 2.8, env: 0.55, light: { dir: [-0.7, 1, 0.35], spread: 13 } },
  { id: 'beauty', build: beauty, edge: '#f4ece8', pool: '#fcf7f4', camera: { position: [0.15, 1.05, 5.5], target: [0.27, 0.62, 0.1], fov: 21 }, key: 2.6, env: 0.7, light: { dir: [-0.8, 1, 0.5], spread: 11 } },
  { id: 'architecture', build: architecture, edge: '#e9e9e6', pool: '#f6f6f4', camera: { position: [3.5, 2.55, 4.5], target: [0.08, 0.28, 0.1], fov: 26 }, key: 3.2, env: 0.5, light: { dir: [-0.9, 1.05, 0.4], spread: 7 } },
];

export async function coverStills(ctx: Ctx): Promise<void> {
  const only = ctx.opts.only?.split(',');
  for (const shot of COVERS) {
    if (only && !only.includes(shot.id)) continue;
    const studio = createStudio({
      renderer: ctx.renderer,
      tone: 'light',
      fov: shot.camera.fov,
      light: shot.light ?? { dir: [-0.55, 1, 0.45], spread: 12 },
      floorSize: 6,
      shadowOpacity: shot.shadow ?? 0.62,
      keyIntensity: shot.key ?? 2.4,
    });
    const { scene, camera } = studio;
    scene.environmentRotation.set(0, shot.envYaw ?? 0, 0);
    scene.environmentIntensity = shot.env ?? 1;
    const model = shot.build();
    castShadows(model);
    model.traverse((x) => {
      if ((x as THREE.Mesh).isMesh) x.receiveShadow = true;
    });
    scene.add(model);
    // A backdrop in the tile colour for refraction, colour pass only.
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(shot.edge), toneMapped: false }));
    backdrop.position.set(0, 0, -12);
    backdrop.lookAt(camera.position);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(shot.edge), toneMapped: false }));
    floor.position.y = -0.001;
    scene.add(backdrop, floor);
    const aspect = 5 / 4;
    camera.aspect = aspect;
    camera.position.set(...shot.camera.position);
    camera.lookAt(...shot.camera.target);
    camera.updateProjectionMatrix();
    backdrop.lookAt(camera.position);
    const width = ctx.width;
    const height = Math.round(width / aspect);
    render(ctx.renderer, scene, camera, {
      width,
      height,
      samples: ctx.samples,
      onSample: (_i, u, v) => studio.jitter(u, v),
      matte: { edge: shot.edge, centre: shot.pool, at: [0.5, 0.55], radius: 0.75, shadow: 0.5 },
      colourOnly: [backdrop, floor],
      maskOnly: [studio.catcher],
    });
    await ctx.emit(`images/lab/cover-${shot.id}`, { width, height });
  }
}
