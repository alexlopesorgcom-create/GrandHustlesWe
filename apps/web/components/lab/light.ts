import type * as THREE from 'three';

const TAU = Math.PI * 2;
/** One full turn of the light when it is swept: slow enough to follow a reflection across the product. */
const SWEEP_S = 3.6;

/**
 * The studio light of a Lab scene, turned around the product. The watch and the car are lit only by
 * their studio environment (no direct lights), so turning it about the vertical axis moves the light
 * and every reflection together, as walking the softboxes around the product would. Their canvases are
 * transparent: no visible backdrop has to turn with it.
 */
export interface StudioLight {
  /** The turn asked for, in degrees (0: as composed). */
  set(deg: number): void;
  /** One full turn of the light, from where it is back to the same place. */
  sweep(): void;
  /** Eases toward the turn asked for; true while the light still moves. */
  step(dt: number): boolean;
  /** Jumps to the turn asked for (reduced motion, stills); a sweep is dropped. */
  snap(): void;
}

export function studioLight(scene: THREE.Scene): StudioLight {
  let target = 0;
  let value = 0;
  let sweepT = -1;
  const apply = () => scene.environmentRotation.set(0, value, 0);
  return {
    set(deg) {
      // The short way round from where the light is: 359° is one degree back from 0°.
      const t = (deg * Math.PI) / 180;
      target = t + Math.round((value - t) / TAU) * TAU;
      sweepT = -1;
    },
    sweep() {
      sweepT = 0;
    },
    step(dt) {
      if (sweepT >= 0) {
        sweepT = Math.min(SWEEP_S, sweepT + dt);
        const k = sweepT / SWEEP_S;
        const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        value = target + e * TAU;
        if (sweepT >= SWEEP_S) {
          sweepT = -1;
          value = target;
        }
        apply();
        return true;
      }
      const d = target - value;
      if (Math.abs(d) < 1e-4) {
        if (d !== 0) {
          value = target;
          apply();
        }
        return false;
      }
      value += d * (1 - Math.exp(-7 * dt));
      apply();
      return true;
    },
    snap() {
      sweepT = -1;
      value = target;
      apply();
    },
  };
}
