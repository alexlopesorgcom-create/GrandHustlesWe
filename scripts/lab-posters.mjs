#!/usr/bin/env node
/**
 * Renders the still images of the Experience Lab 3D scenes: the first paint before the 3D loads,
 * and what devices without 3D see. Each scene draws itself in a fixed pose with `?still=<pose>`;
 * the stage is captured on a transparent background and saved as WebP at two widths.
 *
 * Needs the app running (npm run dev, or npm run build && npm run start):
 *   node scripts/lab-posters.mjs [base URL, default http://localhost:3000] [scene id…]
 * Headless Chromium draws WebGL with SwiftShader, so no GPU is needed.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'apps/web/public/images/lab');
const [base = 'http://localhost:3000', ...only] = process.argv.slice(2);

/** Each scene: its page, the poses to render, the element that holds the canvas, its shape and widths. */
const SCENES = [
  { id: 'luxury', path: '/lab/luxury', poses: ['assembled', 'exploded'], stage: '.lux__stage', aspect: 1, widths: [1200, 720] },
  { id: 'automotive', path: '/lab/automotive', poses: ['front'], stage: '.car__stage', aspect: 16 / 10, widths: [1600, 720] },
];
const QUALITY = 0.82;

// Everything behind the canvas is page background, drawn by CSS under the image.
const TRANSPARENT = `
  html, body, .lab-x { background: transparent !important; }
  [data-mode] { background: none !important; box-shadow: none !important; }
  [data-mode]::before, [data-mode]::after { display: none !important; }
`;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  await mkdir(out, { recursive: true });
  for (const scene of SCENES.filter((s) => !only.length || only.includes(s.id))) {
    for (const pose of scene.poses) {
      // At this size the stages are 660-870 CSS px wide; twice that covers the largest image.
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${base}${scene.path}?quality=high&still=${pose}`, { waitUntil: 'networkidle' });
      const stage = page.locator(scene.stage);
      await stage.scrollIntoViewIfNeeded();
      await page.waitForSelector(`${scene.stage}[data-ready]`, { timeout: 120_000 });
      await page.addStyleTag({ content: TRANSPARENT });
      await page.waitForTimeout(1200);
      const png = await stage.screenshot({ omitBackground: true, animations: 'disabled' });
      for (const width of scene.widths) {
        const b64 = await page.evaluate(
          async ({ src, width, aspect, quality }) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            // Sub-pixel layout can add a row or a column: crop to the stage's exact shape.
            const w = Math.min(img.naturalWidth, img.naturalHeight * aspect);
            const h = w / aspect;
            const c = document.createElement('canvas');
            c.width = width;
            c.height = Math.round(width / aspect);
            const g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, 0, 0, c.width, c.height);
            return c.toDataURL('image/webp', quality).split(',')[1];
          },
          { src: `data:image/png;base64,${png.toString('base64')}`, width, aspect: scene.aspect, quality: QUALITY },
        );
        const file = join(out, `${scene.id}-${pose}${width === scene.widths[0] ? '' : `-${width}`}.webp`);
        const bytes = Buffer.from(b64, 'base64');
        await writeFile(file, bytes);
        console.log(`${file.slice(root.length + 1)}  ${(bytes.length / 1024).toFixed(0)} KB`);
      }
      if (errors.length) console.warn(`  errors on ${scene.id}/${pose}:\n  ${errors.join('\n  ')}`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
