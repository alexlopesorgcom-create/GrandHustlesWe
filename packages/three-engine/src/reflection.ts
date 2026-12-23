import * as THREE from 'three';

/**
 * The reflection of an object standing on a dark glossy floor, without a second render pass: the
 * object's meshes drawn again, mirrored about the floor, with materials that fade with the distance
 * below the floor. Right for one object on a black floor (the SHINOVARE mark in its studio); a
 * Reflector costs a full extra pass of the scene.
 *
 * `source` is mirrored about the plane y = `floor` of its parent's space. Add `group` to the same
 * parent and call `sync()` after moving the source (or its descendants) each frame. Geometry is
 * shared; materials are clones (call `refresh()` after changing a source material's properties).
 */
export interface MirrorReflection {
  group: THREE.Group;
  /** Copy the local transforms and visibility of every node of the source. */
  sync(): void;
  /** Re-copy the source materials (after their colour, opacity or maps change). */
  refresh(): void;
  /** Overall strength, 0-1 (fades the whole reflection). */
  setStrength(s: number): void;
  dispose(): void;
}

export interface MirrorOptions {
  /** Floor height in the parent's space. */
  floor: number;
  /** Reflection brightness at the floor line, 0-1. */
  strength?: number;
  /** Distance below the floor (parent space) over which the reflection fades out. */
  falloff?: number;
}

interface Pair {
  src: THREE.Object3D;
  dst: THREE.Object3D;
}

const FADE_VERTEX = /* glsl */ `
varying float vMirrorDepth;
uniform float uMirrorFloor;
`;
const FADE_FRAGMENT = /* glsl */ `
varying float vMirrorDepth;
uniform float uMirrorStrength;
uniform float uMirrorFalloff;
`;

export function createMirrorReflection(source: THREE.Object3D, opts: MirrorOptions): MirrorReflection {
  const uniforms = {
    uMirrorFloor: { value: 0 },
    uMirrorStrength: { value: opts.strength ?? 0.32 },
    uMirrorFalloff: { value: opts.falloff ?? 1 },
  };
  const base = opts.strength ?? 0.32;
  const falloff = opts.falloff ?? 1;
  const group = new THREE.Group();
  group.name = 'mirror';
  // Mirror about y = floor: translate by 2·floor, then flip y. three flips the face winding of
  // objects whose world matrix has a negative determinant, so culling stays correct.
  group.position.y = 2 * opts.floor;
  group.scale.y = -1;
  const pairs: Pair[] = [];
  const materials = new Map<THREE.Material, THREE.Material>();

  const fadeMaterial = (m: THREE.Material): THREE.Material => {
    const existing = materials.get(m);
    if (existing) return existing;
    const c = m.clone();
    c.transparent = true;
    c.depthWrite = true;
    c.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = FADE_VERTEX + shader.vertexShader.replace(
        '#include <project_vertex>',
        // World height of the reflected point: the reflection lives below the floor, so the depth
        // under the floor is floor - y (positive).
        '#include <project_vertex>\n  vMirrorDepth = uMirrorFloor - (modelMatrix * vec4(transformed, 1.0)).y;',
      );
      // A fragment whose reflection would be fainter than half a level of 255 is dropped before any
      // lighting runs: past most of the falloff nothing is left to see, and a software renderer
      // shades every fragment of the mirrored mark on the CPU.
      shader.fragmentShader = FADE_FRAGMENT + shader.fragmentShader
        .replace(
          'void main() {',
          'void main() {\n  float mirrorFade = 1.0 - smoothstep(0.0, uMirrorFalloff, vMirrorDepth);\n  if (uMirrorStrength * mirrorFade * mirrorFade < 0.002) discard;',
        )
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a *= uMirrorStrength * mirrorFade * mirrorFade;');
    };
    c.customProgramCacheKey = () => `mirror:${m.customProgramCacheKey()}`;
    materials.set(m, c);
    return c;
  };

  const copyNode = (src: THREE.Object3D): THREE.Object3D => {
    let dst: THREE.Object3D;
    const mesh = src as THREE.Mesh;
    const single = mesh.isMesh && !Array.isArray(mesh.material);
    // Additive glows (the seam light) have no reflection worth its cost: an empty node keeps the tree.
    if (single && (mesh.material as THREE.Material).blending !== THREE.AdditiveBlending) {
      dst = new THREE.Mesh(mesh.geometry, fadeMaterial(mesh.material as THREE.Material));
    } else if (mesh.isMesh) {
      dst = new THREE.Object3D();
    } else {
      dst = new THREE.Group();
    }
    pairs.push({ src, dst });
    for (const child of src.children) dst.add(copyNode(child));
    return dst;
  };
  group.add(copyNode(source));

  const floorWorld = new THREE.Vector3();
  const parentScale = new THREE.Vector3();

  return {
    group,
    sync() {
      for (const { src, dst } of pairs) {
        dst.position.copy(src.position);
        dst.quaternion.copy(src.quaternion);
        dst.scale.copy(src.scale);
        dst.visible = src.visible;
      }
      // The fade works in world units: follow the floor and the parent's scale.
      const parent = source.parent;
      if (parent) {
        parent.updateWorldMatrix(true, false);
        floorWorld.set(0, opts.floor, 0).applyMatrix4(parent.matrixWorld);
        parent.getWorldScale(parentScale);
        uniforms.uMirrorFloor.value = floorWorld.y;
        uniforms.uMirrorFalloff.value = falloff * Math.abs(parentScale.y);
      }
    },
    refresh() {
      for (const [src, dst] of materials) {
        const keep = { transparent: dst.transparent, depthWrite: dst.depthWrite, onBeforeCompile: dst.onBeforeCompile, key: dst.customProgramCacheKey };
        dst.copy(src);
        dst.transparent = keep.transparent;
        dst.depthWrite = keep.depthWrite;
        dst.onBeforeCompile = keep.onBeforeCompile;
        dst.customProgramCacheKey = keep.key;
      }
    },
    setStrength(s: number) {
      uniforms.uMirrorStrength.value = base * s;
      group.visible = s > 0.001;
    },
    dispose() {
      for (const m of materials.values()) m.dispose();
      materials.clear();
    },
  };
}
