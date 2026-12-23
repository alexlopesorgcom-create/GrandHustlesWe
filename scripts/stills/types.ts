import type * as THREE from 'three';

/** What a still receives: the renderer, the quality, and a way to save the canvas. */
export interface Ctx {
  renderer: THREE.WebGLRenderer;
  /** Samples to accumulate per image. */
  samples: number;
  /** Width to render at: the largest output width (smaller in preview runs). */
  width: number;
  /** Look-development values from --opt key=value. */
  opts: Record<string, string>;
  /** Save the canvas (already rendered at `size`) as WebP at every output width of the still. */
  emit(name: string, size: { width: number; height: number }): Promise<void>;
}

export interface Still {
  /** Output widths, largest first. The largest is saved as name.webp, the others as name-<w>.webp. */
  widths: number[];
  /** WebP quality, 0-1. */
  quality?: number;
  /** Opaque images skip the alpha channel. */
  opaque?: boolean;
  run(ctx: Ctx): Promise<void>;
}
