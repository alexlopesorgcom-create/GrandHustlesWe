#!/usr/bin/env node
/**
 * Renders the site's still images (the SHINOVARE mark, the material specimens, the Experience Lab
 * covers) with the project's own 3D engine, in headless Chromium: no GPU, no downloads and no new
 * dependencies (Playwright, TypeScript and three are already in the project).
 *
 * The browser loads scripts/stills/main.ts from an origin that exists only inside this script:
 * TypeScript is stripped with the TypeScript compiler, three and the workspace packages are
 * resolved with an import map. Each still is rendered by accumulation (scripts/stills/accumulate.ts)
 * and saved as WebP under apps/web/public.
 *
 *   node scripts/render-stills.mjs [--samples N] [--preview DIR] [--opt key=value…] [id…]
 *
 * --preview DIR writes half-size images with few samples to DIR, to look at a change quickly;
 * --opt passes look-development values to the stills (each still documents the ones it reads).
 * Software WebGL is slow: a full run takes a few minutes per still.
 */
import { chromium } from 'playwright';
import ts from 'typescript';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://stills.invalid';

const args = process.argv.slice(2);
let samples = 96;
let preview = null;
const ids = [];
const opts = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--samples') samples = Number(args[++i]);
  else if (args[i] === '--preview') preview = args[++i];
  else if (args[i] === '--opt') {
    const [k, v = ''] = args[++i].split('=');
    opts[k] = v;
  }
  else ids.push(args[i]);
}
if (preview) samples = Math.min(samples, 12);

const HTML = `<!doctype html><meta charset="utf-8"><title>stills</title>
<style>html,body{margin:0;background:transparent}canvas{display:block}</style>
<canvas id="c" width="16" height="16"></canvas>
<script type="importmap">${JSON.stringify({
  imports: {
    three: '/node_modules/three/build/three.module.js',
    'three/addons/': '/node_modules/three/examples/jsm/',
    '@shinovare/three-engine': '/packages/three-engine/src/index.ts',
    '@shinovare/motion-engine': '/packages/motion-engine/src/index.ts',
    '@shinovare/design-system': '/packages/design-system/src/index.ts',
  },
})}</script>
<script type="module" src="/scripts/stills/main.ts"></script>`;

/** A path inside the repository, with the extensions TypeScript would try. */
async function resolve(pathname) {
  const base = normalize(join(root, pathname));
  if (base !== root && !base.startsWith(root + sep)) return null;
  for (const candidate of [base, `${base}.ts`, join(base, 'index.ts')]) {
    try {
      if ((await stat(candidate)).isFile()) return candidate;
    } catch {
      /* try the next one */
    }
  }
  return null;
}

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
  });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: HTML });
    const file = await resolve(decodeURIComponent(pathname));
    if (!file) return route.fulfill({ status: 404, body: `not found: ${pathname}` });
    let body = await readFile(file, 'utf8');
    if (file.endsWith('.ts')) {
      body = ts.transpileModule(body, {
        fileName: file,
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, isolatedModules: true, useDefineForClassFields: true },
      }).outputText;
    }
    return route.fulfill({ contentType: 'text/javascript', body });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 }).catch(() => {
    throw new Error(`the still renderer did not start:\n${errors.join('\n')}`);
  });
  const all = await page.evaluate(() => window.__stills.ids);
  const run = ids.length ? ids : all;
  const unknown = run.filter((id) => !all.includes(id));
  if (unknown.length) throw new Error(`unknown stills: ${unknown.join(', ')} (known: ${all.join(', ')})`);
  const outDir = preview ?? join(root, 'apps/web/public');
  for (const id of run) {
    const t0 = Date.now();
    const files = await page.evaluate(([id, o]) => window.__stills.run(id, o), [id, { samples, scale: preview ? 0.5 : 1, opts }]);
    for (const f of files) {
      const file = join(outDir, f.path);
      await mkdir(dirname(file), { recursive: true });
      const bytes = Buffer.from(f.b64, 'base64');
      await writeFile(file, bytes);
      console.log(`${preview ? file : file.slice(root.length + 1)}  ${f.width}×${f.height}  ${(bytes.length / 1024).toFixed(0)} KB`);
    }
    console.log(`  ${id}: ${((Date.now() - t0) / 1000).toFixed(1)} s, ${samples} samples`);
    if (errors.length) console.warn(`  messages:\n  ${errors.splice(0).join('\n  ')}`);
  }
} finally {
  await browser.close();
}
