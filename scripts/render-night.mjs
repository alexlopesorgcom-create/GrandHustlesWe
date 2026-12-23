#!/usr/bin/env node
/**
 * Renders the pictures of the hero's night street (NIGHT_STILLS in
 * apps/web/components/site/night-street.ts) with the scene's own WebGL 2 code, in headless
 * Chromium: no GPU, no downloads and no new dependencies (Playwright and TypeScript are already in
 * the project). The page shows them where WebGL scenes should not run.
 *
 *   node scripts/render-night.mjs [--samples N] [--quality Q] [--preview DIR] [--opt key=value…] [wide|tall…]
 *
 * --samples sets the fog's samples per pixel and lamp (default 64), --quality the WebP quality
 * (0-1, default 0.9), --preview DIR writes the files to DIR instead of apps/web/public, and --opt
 * overrides values of the look (LOOK in night-street.ts), as numbers.
 */
import { chromium } from 'playwright';
import ts from 'typescript';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://night.invalid';
const MODULE = '/apps/web/components/site/night-street.ts';

const args = process.argv.slice(2);
let samples = 64;
let quality = 0.9;
let preview = null;
const ids = [];
const look = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--samples') samples = Number(args[++i]);
  else if (args[i] === '--quality') quality = Number(args[++i]);
  else if (args[i] === '--preview') preview = args[++i];
  else if (args[i] === '--opt') {
    const [k, v = ''] = args[++i].split('=');
    look[k] = Number(v);
  } else ids.push(args[i]);
}

/** A page with the hero's frame, the mark's slot (empty: the mark is not part of the picture) and the canvas. */
const page = (still) => `<!doctype html><meta charset="utf-8"><title>night</title>
<style>
html,body{margin:0;background:#000;overflow:hidden}
#frame{position:relative;width:${still?.frame.w ?? 16}px;height:${still?.frame.h ?? 16}px;overflow:hidden}
#c{position:absolute;inset:0;width:100%;height:100%;display:block}
#mark{position:absolute;left:${still?.mark.x ?? 0}px;top:${still?.mark.y ?? 0}px;width:${still?.mark.w ?? 8}px;height:${still?.mark.h ?? 8}px}
#words{position:absolute;left:${still?.words?.x ?? 0}px;top:${still?.words?.y ?? 0}px;width:${still?.words?.w ?? 0}px;height:${still?.words?.h ?? 0}px}
</style>
<div id="frame"><canvas id="c"></canvas><div id="mark"></div>${still?.words ? '<div id="words"></div>' : ''}</div>
<script type="module">
const m = await import('${MODULE}');
window.__stills = m.NIGHT_STILLS;
window.__start = (o) => m.startNightStreet({
  canvas: document.getElementById('c'), frame: document.getElementById('frame'), mark: document.getElementById('mark'), words: document.getElementById('words'),
  tier: 'high', isReduced: () => true, onReducedChange: () => () => {}, barHeight: () => o.bar,
  pixelRatio: o.density, samples: o.samples, look: o.look, stillTime: o.time,
  onFallback: () => { window.__failed = true; },
});
document.title = 'ready';
</script>`;

async function open(browser, still, density) {
  const context = await browser.newContext({ viewport: { width: still?.frame.w ?? 64, height: still?.frame.h ?? 64 }, deviceScaleFactor: density });
  const tab = await context.newPage();
  const errors = [];
  tab.on('pageerror', (e) => errors.push(String(e)));
  tab.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await tab.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: page(still) });
    if (pathname !== MODULE) return route.fulfill({ status: 404, body: 'not found' });
    const src = await readFile(join(root, MODULE), 'utf8');
    const body = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    return route.fulfill({ contentType: 'text/javascript', body });
  });
  await tab.goto(`${ORIGIN}/`);
  await tab.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 }).catch(() => {
    throw new Error(`the scene did not load:\n${errors.join('\n')}`);
  });
  return { context, tab, errors };
}

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const first = await open(browser, null, 1);
  const stills = await first.tab.evaluate(() => window.__stills);
  await first.context.close();
  const run = ids.length ? ids : Object.keys(stills);
  const unknown = run.filter((id) => !stills[id]);
  if (unknown.length) throw new Error(`unknown pictures: ${unknown.join(', ')} (known: ${Object.keys(stills).join(', ')})`);
  for (const id of run) {
    const still = stills[id];
    const t0 = Date.now();
    const { context, tab, errors } = await open(browser, still, still.density);
    await tab.evaluate((o) => window.__start(o), { bar: still.bar, density: still.density, samples, look, time: 9.4 });
    await tab
      .waitForFunction(() => window.__failed || document.getElementById('c').dataset.on !== undefined, null, { timeout: 300_000 })
      .catch(() => {
        throw new Error(`${id}: the scene did not draw:\n${errors.join('\n')}`);
      });
    if (await tab.evaluate(() => window.__failed)) throw new Error(`${id}: WebGL 2 is not available:\n${errors.join('\n')}`);
    await tab.waitForTimeout(500);
    const png = await tab.locator('#c').screenshot({ type: 'png' });
    const webp = await tab.evaluate(
      async ([b64, q]) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const c = document.createElement('canvas');
        c.width = bitmap.width;
        c.height = bitmap.height;
        c.getContext('2d', { alpha: false }).drawImage(bitmap, 0, 0);
        return { b64: c.toDataURL('image/webp', q).split(',')[1], width: c.width, height: c.height };
      },
      [png.toString('base64'), quality],
    );
    const file = join(preview ?? join(root, 'apps/web/public'), still.src);
    await mkdir(dirname(file), { recursive: true });
    const bytes = Buffer.from(webp.b64, 'base64');
    await writeFile(file, bytes);
    console.log(`${preview ? file : file.slice(root.length + 1)}  ${webp.width}×${webp.height}  ${(bytes.length / 1024).toFixed(0)} KB  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (errors.length) console.warn(`  messages:\n  ${errors.join('\n  ')}`);
    await context.close();
  }
} finally {
  await browser.close();
}
