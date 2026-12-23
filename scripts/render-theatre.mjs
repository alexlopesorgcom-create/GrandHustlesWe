#!/usr/bin/env node
/**
 * Renders the stills of the division theatre (apps/web/public/images/theatre/<id>-600.webp and
 * <id>-1200.webp) from the 3D theatre itself, so the grid shown under reduced motion and on modest
 * devices is the same scene the film shows. With --flow, the stills of the order flow's seven steps
 * (apps/web/public/images/flow/step-<n>-…webp), the same way.
 *
 * Headless Chromium with software WebGL, at twice the pixels (the stills are supersampled): each act
 * is brought in front of the camera on a wide screen, the page's text is hidden, and the act is cut
 * out at 4:3. The browser itself encodes the WebP: no new dependencies.
 *
 *   node scripts/render-theatre.mjs --url http://localhost:3000/en [--flow] [--out DIR] [id…]
 *
 * Needs a running build of the site (`next start`). Software WebGL is slow: a few seconds per act.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let url = 'http://localhost:3000/en';
let out = null;
let flow = false;
const only = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--url') url = args[++i];
  else if (args[i] === '--out') out = args[++i];
  else if (args[i] === '--flow') flow = true;
  else only.push(args[i]);
}
// The film, its items, and where its subject sits in a wide frame (theatre-scene.ts, flow-scene.ts).
const FILM = flow
  ? {
      root: '.site-flow',
      item: '.site-step',
      hide: '.site-step__card, .site-flow__badge, .site-flow__ticks',
      scrim: '.site-flow__stage',
      fx: 0.64,
      // The steps, in order (apps/web/lib/content/site.ts, FLOW).
      slugs: ['step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'step-6', 'step-7'],
      dir: 'apps/web/public/images/flow',
    }
  : {
      root: '.site-theatre',
      item: '.site-act',
      hide: '.site-act__card',
      scrim: '.site-theatre__stage',
      fx: 0.66,
      // The acts follow the divisions' order (apps/web/lib/content/site.ts).
      slugs: ['studio', 'control', 'connect', 'tap', 'local', 'dashboard', 'intelligence', 'experiences', 'commerce', 'infrastructure', 'security'],
      dir: 'apps/web/public/images/theatre',
    };
out ??= join(root, FILM.dir);
await mkdir(out, { recursive: true });

const W = 1800;
const H = 1000;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const u = new URL(url);
u.searchParams.set('intro', '0');
u.searchParams.set('quality', 'high');
await page.goto(u.href, { waitUntil: 'load' });
await page.addStyleTag({
  content: `${FILM.hide}, .site-nav, .shv-skip-link { visibility: hidden !important; }
            ${FILM.scrim}::after { display: none !important; }`,
});
await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'start' }), FILM.root);
await page.waitForSelector(`${FILM.root}[data-ready]`, { timeout: 120000 });

const SLUGS = FILM.slugs;
const count = await page.$$eval(FILM.item, (els) => els.length);
if (count !== SLUGS.length) throw new Error(`expected ${SLUGS.length} items, found ${count}`);

const ch = 900;
const cw = 1200;
const clip = { x: Math.round(FILM.fx * W - cw / 2), y: Math.round(H / 2 - ch / 2), width: cw, height: ch };

for (let i = 0; i < SLUGS.length; i++) {
  const slug = SLUGS[i];
  if (only.length && !only.includes(slug)) continue;
  await page.evaluate(
    ([sel, i]) => {
      const li = document.querySelectorAll(sel)[i];
      const r = li.getBoundingClientRect();
      window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2);
    },
    [FILM.item, i],
  );
  await page.waitForTimeout(7000);
  const png = await page.screenshot({ clip, scale: 'device' });
  const webps = await page.evaluate(async (b64) => {
    // No fetch of a data: URL (the page's CSP refuses it): the bytes are decoded here.
    const blob = new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))], { type: 'image/png' });
    const bmp = await createImageBitmap(blob);
    const enc = async (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, 0, 0, w, h);
      const b = await new Promise((res) => c.toBlob(res, 'image/webp', 0.8));
      const buf = new Uint8Array(await b.arrayBuffer());
      let s = '';
      for (let j = 0; j < buf.length; j++) s += String.fromCharCode(buf[j]);
      return btoa(s);
    };
    return { big: await enc(1200, 900), small: await enc(600, 450) };
  }, png.toString('base64'));
  await writeFile(join(out, `${slug}-1200.webp`), Buffer.from(webps.big, 'base64'));
  await writeFile(join(out, `${slug}-600.webp`), Buffer.from(webps.small, 'base64'));
  console.log(slug, Math.round(Buffer.from(webps.big, 'base64').length / 1024), 'KB', Math.round(Buffer.from(webps.small, 'base64').length / 1024), 'KB');
}
if (errors.length) console.log('page errors:', errors.join('\n'));
await browser.close();
