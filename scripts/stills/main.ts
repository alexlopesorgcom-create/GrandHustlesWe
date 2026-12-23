import * as THREE from 'three';
import { STILLS } from './catalog';
import type { Ctx } from './types';

/*
 * Browser side of scripts/render-stills.mjs: one WebGL canvas, the catalogue of stills, and
 * window.__stills.run(id) that renders one still and returns its files as base64 WebP.
 */

interface File {
  path: string;
  b64: string;
  width: number;
  height: number;
}

declare global {
  interface Window {
    __stills: { ids: string[]; run(id: string, o: { samples: number; scale: number; opts?: Record<string, string> }): Promise<File[]> };
  }
}

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
// As the live stage (packages/three-engine/src/stage.ts).
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;

/** Halve with good filtering until close, then draw at the exact size. */
function encode(src: HTMLCanvasElement, width: number, height: number, quality: number, opaque: boolean): string {
  let cur: HTMLCanvasElement = src;
  while (cur.width / 2 >= width * 1.25) {
    const t = document.createElement('canvas');
    t.width = Math.round(cur.width / 2);
    t.height = Math.round(cur.height / 2);
    const g = t.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, t.width, t.height);
    cur = t;
  }
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const g = out.getContext('2d', { alpha: !opaque })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, width, height);
  if (!opaque) clearFaintAlpha(g, width, height);
  return out.toDataURL('image/webp', quality).split(',')[1]!;
}

/**
 * The last tail of a soft fade (the reflection, the contact shadow) leaves thousands of pixels at
 * alpha 1 or 2: at most 2 levels of 255 over the dark studio, so nothing anyone sees, but WebP keeps
 * its alpha plane lossless and pays for every one. They become fully transparent, with no colour.
 */
function clearFaintAlpha(g: CanvasRenderingContext2D, width: number, height: number) {
  const img = g.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i]! < 3) {
      d[i - 3] = d[i - 2] = d[i - 1] = 0;
      d[i] = 0;
    }
  }
  g.putImageData(img, 0, 0);
}

window.__stills = {
  ids: Object.keys(STILLS),
  async run(id, o) {
    const still = STILLS[id];
    if (!still) throw new Error(`unknown still: ${id}`);
    const files: File[] = [];
    const ctx: Ctx = {
      renderer,
      samples: o.samples,
      opts: o.opts ?? {},
      width: Math.round(still.widths[0]! * o.scale),
      async emit(name, size) {
        still.widths.forEach((w, i) => {
          const width = Math.round(w * o.scale);
          const height = Math.round((size.height * width) / size.width);
          const b64 = encode(canvas, width, height, still.quality ?? 0.86, !!still.opaque);
          files.push({ path: `${name}${i === 0 ? '' : `-${w}`}.webp`, b64, width, height });
        });
      },
    };
    await still.run(ctx);
    renderer.renderLists.dispose();
    return files;
  },
};
document.title = 'ready';
