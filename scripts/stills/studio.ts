import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createStudioEnvironment } from '@shinovare/three-engine';

/**
 * The studio every still is photographed in: the same environment light as the live 3D (dark
 * studio for dark pages, a bright room for porcelain ones), a shadow light that moves across a
 * softbox-sized area from sample to sample, and a floor that only catches shadows.
 */
export interface Studio {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  key: THREE.DirectionalLight;
  catcher: THREE.Mesh;
  /** Move the shadow light inside its area for sample (u, v). */
  jitter(u: number, v: number): void;
}

export interface StudioOptions {
  renderer: THREE.WebGLRenderer;
  /** 'dark': SHINOVARE's studio (as the live mark); 'light': a bright room for light pages. */
  tone: 'dark' | 'light';
  fov: number;
  /** Where the shadow light comes from (towards the light) and the half-angle of its area, in degrees. */
  light?: { dir: [number, number, number]; spread: number };
  /** Size of the floor and of the shadow camera, in scene units. */
  floorSize?: number;
  shadowOpacity?: number;
  /** Direct light added by the key, on top of the environment (0 = shadows only). */
  keyIntensity?: number;
  envRotation?: [number, number, number];
  /** Softbox of the dark studio (see createStudioEnvironment). */
  key?: 'band' | 'gradient';
  /** Colour of the dark studio's grazing accent strip. */
  accent?: number;
}

export function createStudio(o: StudioOptions): Studio {
  const scene = new THREE.Scene();
  if (o.tone === 'dark') {
    scene.environment = createStudioEnvironment(o.renderer, { key: o.key ?? 'band', ...(o.accent !== undefined ? { accent: o.accent } : {}) });
  } else {
    scene.environment = lightStudioEnvironment(o.renderer);
  }
  if (o.envRotation) scene.environmentRotation.set(...o.envRotation);
  const camera = new THREE.PerspectiveCamera(o.fov, 1, 0.05, 200);

  o.renderer.shadowMap.enabled = true;
  o.renderer.shadowMap.type = THREE.PCFShadowMap;
  const key = new THREE.DirectionalLight(0xffffff, o.keyIntensity ?? 0.0001);
  key.castShadow = true;
  const size = o.floorSize ?? 8;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -size / 2;
  key.shadow.camera.right = key.shadow.camera.top = size / 2;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 60;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 2;
  scene.add(key, key.target);

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(size * 3, size * 3).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: o.shadowOpacity ?? 0.6, depthWrite: false }));
  catcher.receiveShadow = true;
  catcher.renderOrder = -2;
  scene.add(catcher);

  const base = new THREE.Vector3(...(o.light?.dir ?? [-0.35, 1, 0.45])).normalize();
  const spread = THREE.MathUtils.degToRad(o.light?.spread ?? 14);
  // An orthonormal frame around the light direction, to sample a disc of directions.
  const t1 = new THREE.Vector3().crossVectors(base, Math.abs(base.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const t2 = new THREE.Vector3().crossVectors(base, t1).normalize();
  const dir = new THREE.Vector3();

  const jitter = (u: number, v: number) => {
    // Uniform on a disc (concentric), then tilted inside the cone of the light's area.
    const r = Math.sqrt(u) * Math.tan(spread);
    const a = v * Math.PI * 2;
    dir.copy(base).addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r).normalize();
    key.position.copy(dir).multiplyScalar(20);
    key.target.position.set(0, 0, 0);
    key.updateMatrixWorld();
    key.target.updateMatrixWorld();
  };
  jitter(0, 0);

  return { scene, camera, key, catcher, jitter };
}

/**
 * The light studio: three.js's procedural room (no download) with the softboxes a product
 * photographer adds: two tall strips at the front sides, for the long vertical highlights that make
 * glass and glaze read, and a large overhead box.
 */
function lightStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new RoomEnvironment();
  const strip = (w: number, h: number, power: number) =>
    new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
  const left = strip(1.2, 9, 9);
  left.position.set(-8, 1, 5.5);
  left.lookAt(0, 1, 0);
  const right = strip(0.8, 9, 6);
  right.position.set(8, 1, 4.5);
  right.lookAt(0, 1, 0);
  const top = strip(7, 5, 3.5);
  top.position.set(0, 9, 1);
  top.lookAt(0, 0, 0);
  room.add(left, right, top);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  return texture;
}

/** Every mesh under `root` casts shadows. */
export function castShadows(root: THREE.Object3D): void {
  root.traverse((x) => {
    if ((x as THREE.Mesh).isMesh) x.castShadow = true;
  });
}
