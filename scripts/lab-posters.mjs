#!/usr/bin/env node
/**
 * Renders the still images of the Experience Lab 3D scenes: the first paint before the 3D loads,
 * and what devices without 3D see. Each scene draws itself in a fixed pose with `?still=<pose>`;
 * the stage is captured on a transparent background and saved as WebP at two widths.
 *
 * It also makes the covers of the Lab tiles that come from a 3D scene (cover-luxury, cover-automotive,
 * cover-beverage): the stage composed at 5:4 on the tile's own colour, like the covers that
 * scripts/render-stills.mjs photographs (the other industries).
 *
 * And the bottles of La línea Brote (`reel`): each flavour's bottle alone, lit from behind as a
 * product still, cropped to the bottle on a transparent background.
 *
 * Needs the app running (npm run dev, or npm run build && npm run start):
 *   node scripts/lab-posters.mjs [base URL, default http://localhost:3000] [scene id… | covers | reel]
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

/**
 * Tile covers from the 3D scenes. `tile` is the tile surface (the image edge), `pool` the light
 * behind the object; `fit` scales the stage to the cover's width. Brote draws its own background,
 * so it is captured opaque, still (reduced motion), and cropped.
 */
const COVERS = [
  { id: 'luxury', path: '/lab/luxury?still=assembled', stage: '.lux__stage', ready: '.lux__stage[data-ready]', tile: '#0d0f14', pool: '#1d2029', fit: 0.86, dy: 0.04 },
  { id: 'automotive', path: '/lab/automotive?still=front', stage: '.car__stage', ready: '.car__stage[data-ready]', tile: '#0b0c0e', pool: '#181a1f', fit: 1.12, dy: 0.02 },
  { id: 'beverage', path: '/lab/beverage', stage: '.bev__stage', ready: '.bev__stage[data-mode="3d"]', opaque: true, tile: '#0f1a12', pool: '#0f1a12', fit: 1, dy: 0 },
];
const COVER_WIDTHS = [720, 400];

/** La línea Brote (apps/web/lib/lab/brote-line.ts), and the widths of each bottle's still. */
const LINE = ['jamaica', 'matcha', 'mate', 'toronja', 'pepino'];
const BOTTLE_WIDTHS = [480, 300];
/** Width / height of the crop around the bottle (BOTTLE_ASPECT in brote-line.ts). */
const BOTTLE_ASPECT = 0.34;

// Everything behind the canvas is page background, drawn by CSS under the image.
const TRANSPARENT = `
  html, body, .lab-x { background: transparent !important; }
  [data-mode] { background: none !important; box-shadow: none !important; }
  [data-mode]::before, [data-mode]::after { display: none !important; }
`;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  await mkdir(out, { recursive: true });
  if (only.includes('reel')) {
    for (const id of LINE) {
      // Three device pixels per CSS pixel: the bottle is a quarter of the stage's width.
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${base}/lab/beverage?quality=high&still=bottle&line=${id}`, { waitUntil: 'networkidle' });
      const stage = page.locator('.bev__stage');
      await stage.scrollIntoViewIfNeeded();
      await page.waitForSelector('.bev__stage[data-mode="3d"]', { timeout: 120_000 });
      await page.addStyleTag({ content: `${TRANSPARENT}\n.bev__stage > :not(canvas) { visibility: hidden !important; }` });
      await page.waitForTimeout(2500);
      const png = await stage.screenshot({ omitBackground: true, animations: 'disabled' });
      for (const width of BOTTLE_WIDTHS) {
        const b64 = await page.evaluate(
          async ({ src, width, aspect, quality }) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            // The bottle's box: the opaque pixels of the right half of the stage (the glass is hidden).
            const probe = document.createElement('canvas');
            probe.width = img.naturalWidth;
            probe.height = img.naturalHeight;
            const pg = probe.getContext('2d', { willReadFrequently: true });
            pg.drawImage(img, 0, 0);
            const { data } = pg.getImageData(0, 0, probe.width, probe.height);
            let x0 = probe.width, x1 = 0, y0 = probe.height, y1 = 0;
            for (let y = 0; y < probe.height; y++)
              for (let x = Math.floor(probe.width * 0.4); x < probe.width; x++)
                if (data[(y * probe.width + x) * 4 + 3] > 24) {
                  if (x < x0) x0 = x;
                  if (x > x1) x1 = x;
                  if (y < y0) y0 = y;
                  if (y > y1) y1 = y;
                }
            // A little air around it, and the crop's fixed shape, centred on the bottle.
            const h = (y1 - y0) * 1.04;
            const w = h * aspect;
            const cx = (x0 + x1) / 2;
            const cy = (y0 + y1) / 2;
            const c = document.createElement('canvas');
            c.width = width;
            c.height = Math.round(width / aspect);
            const g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(img, cx - w / 2, cy - h / 2, w, h, 0, 0, c.width, c.height);
            return { webp: c.toDataURL('image/webp', quality).split(',')[1], box: [x1 - x0, y1 - y0] };
          },
          { src: `data:image/png;base64,${png.toString('base64')}`, width, aspect: BOTTLE_ASPECT, quality: 0.86 },
        );
        const file = join(out, `brote-${id}${width === BOTTLE_WIDTHS[0] ? '' : `-${width}`}.webp`);
        const bytes = Buffer.from(b64.webp, 'base64');
        await writeFile(file, bytes);
        console.log(`${file.slice(root.length + 1)}  ${(bytes.length / 1024).toFixed(0)} KB  (bottle ${b64.box.join(' x ')} px)`);
      }
      if (errors.length) console.warn(`  errors on bottle ${id}:\n  ${errors.join('\n  ')}`);
      await page.close();
    }
  }
  for (const scene of SCENES.filter((s) => (!only.length && !only.includes('covers')) || only.includes(s.id))) {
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
  if (!only.length || only.includes('covers')) {
    for (const cover of COVERS) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: cover.opaque ? 'reduce' : 'no-preference' });
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      const sep = cover.path.includes('?') ? '&' : '?';
      await page.goto(`${base}${cover.path}${sep}quality=high`, { waitUntil: 'networkidle' });
      const stage = page.locator(cover.stage);
      await stage.scrollIntoViewIfNeeded();
      await page.waitForSelector(cover.ready, { timeout: 120_000 });
      await page.addStyleTag({ content: `${TRANSPARENT}\n${cover.stage} > :not(canvas) { visibility: hidden !important; }` });
      await page.waitForTimeout(2000);
      const png = await stage.screenshot({ omitBackground: !cover.opaque, animations: 'disabled' });
      for (const width of COVER_WIDTHS) {
        const b64 = await page.evaluate(
          async ({ src, width, cover, quality }) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = width;
            c.height = Math.round((width * 4) / 5);
            const g = c.getContext('2d', { alpha: false });
            g.imageSmoothingQuality = 'high';
            // The tile colour with a soft pool of light behind the object.
            const pool = g.createRadialGradient(c.width / 2, c.height * 0.48, 0, c.width / 2, c.height * 0.48, c.height * 0.8);
            pool.addColorStop(0, cover.pool);
            pool.addColorStop(1, cover.tile);
            g.fillStyle = pool;
            g.fillRect(0, 0, c.width, c.height);
            // Opaque stages are cropped to fill; transparent ones are fitted to the width.
            const scale = cover.opaque ? Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight) : (c.width * cover.fit) / img.naturalWidth;
            const w = img.naturalWidth * scale;
            const h = img.naturalHeight * scale;
            const top = (c.height - h) / 2 + cover.dy * c.height;
            g.drawImage(img, (c.width - w) / 2, top, w, h);
            // A stage that ends above the cover's bottom (its own floor) fades into the tile colour.
            const bottom = top + h;
            if (!cover.opaque && bottom < c.height) {
              const fade = g.createLinearGradient(0, bottom - c.height * 0.16, 0, bottom);
              fade.addColorStop(0, cover.tile + '00');
              fade.addColorStop(1, cover.tile);
              g.fillStyle = fade;
              g.fillRect(0, bottom - c.height * 0.16, c.width, c.height * 0.16);
              g.fillStyle = cover.tile;
              g.fillRect(0, bottom - 0.5, c.width, c.height - bottom + 0.5);
            }
            return c.toDataURL('image/webp', quality).split(',')[1];
          },
          { src: `data:image/png;base64,${png.toString('base64')}`, width, cover, quality: 0.86 },
        );
        const file = join(out, `cover-${cover.id}${width === COVER_WIDTHS[0] ? '' : `-${width}`}.webp`);
        const bytes = Buffer.from(b64, 'base64');
        await writeFile(file, bytes);
        console.log(`${file.slice(root.length + 1)}  ${(bytes.length / 1024).toFixed(0)} KB`);
      }
      if (errors.length) console.warn(`  errors on cover ${cover.id}:\n  ${errors.join('\n  ')}`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
