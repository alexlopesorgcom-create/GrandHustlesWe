#!/usr/bin/env node
/**
 * Evidence screenshots of the running product, desktop (1440×900 at 2×) and phone (Pixel 7).
 *
 *   node scripts/capture-screenshots.mjs [baseURL] [--out=evidence/screenshots]
 *
 * Each capture is a viewport shot of one scene after its entrance motion has finished (full-page
 * captures of scroll-revealed content are unreliable). Control pages are captured signed in with
 * the demo accounts, which exist only in demo mode. Nothing here is mocked or retouched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from '@playwright/test';

const args = process.argv.slice(2);
const baseURL = (args.find((a) => !a.startsWith('--')) ?? 'http://localhost:3000').replace(/\/$/, '');
const outDir = args.find((a) => a.startsWith('--out='))?.split('=')[1] ?? 'evidence/screenshots';
const password = process.env.SHINOVARE_DEMO_PASSWORD ?? 'demo-shinovare-2026';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** [file, path, optional anchor to bring into view, optional preparation step] */
const PUBLIC = [
  ['01-inicio-hero', '/es?intro=0&quality=medium', null],
  ['02-inicio-divisiones', '/es?intro=0&quality=medium', '#divisiones'],
  ['03-inicio-trabajo', '/es?intro=0&quality=medium', '#trabajo'],
  ['04-inicio-lab', '/es?intro=0&quality=medium', '#lab'],
  ['05-inicio-planes', '/es?intro=0&quality=medium', '#planes'],
  ['06-inicio-contacto', '/es?intro=0&quality=medium', '#contacto'],
  ['07-lab', '/lab', null],
  ['08-signature', '/signature', null],
  ['09-signature-contraste', '/signature', '#contrast'],
  ['10-signature-movimiento', '/signature', '#motion'],
  ['11-signature-componentes', '/signature', '#components'],
  ['12-flora', '/lab/flora', null],
  ['13-flora-compositor', '/lab/flora', '#componer'],
  [
    '14-flora-pedido',
    '/lab/flora',
    null,
    async (page) => {
      await page.getByRole('button', { name: 'Continuar al pedido' }).click();
      await page.getByRole('textbox', { name: 'Nombre', exact: true }).waitFor();
    },
  ],
];
const CONTROL = [
  ['20-control-resumen', 'propietaria@flora.demo.test', '/control'],
  ['21-control-pedidos', 'propietaria@flora.demo.test', '/control/pedidos'],
  ['22-control-productos', 'propietaria@flora.demo.test', '/control/productos'],
  ['23-control-editor', 'propietaria@flora.demo.test', '/control/editor'],
  ['24-control-integraciones', 'propietaria@flora.demo.test', '/control/integraciones'],
  ['25-control-equipo', 'propietaria@flora.demo.test', '/control/equipo'],
  ['26-control-prospectos', 'equipo@shinovare.demo.test', '/control/prospectos'],
  ['27-control-simulador', 'equipo@shinovare.demo.test', '/control/simulador'],
];
const PHONE = new Set(['01-inicio-hero', '02-inicio-divisiones', '07-lab', '12-flora', '13-flora-compositor', '14-flora-pedido', '21-control-pedidos', '27-control-simulador']);

async function settle(page) {
  await page.evaluate(() => document.fonts?.ready);
  await sleep(1400); // entrance motion and the 3D mark's first frames
  // Staggered reveals (CSS transitions with a per-item delay) can outlast that: wait until every
  // finite animation or transition has ended. Endless ones (a pulsing dot) are ignored.
  await page
    .waitForFunction(
      () => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
      null,
      { timeout: 6000, polling: 100 },
    )
    .catch(() => console.warn('  (animations still running after 6 s; captured anyway)'));
}

async function shoot(page, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
  console.log(file);
}

async function signIn(context, email) {
  const page = await context.newPage();
  await page.goto(`${baseURL}/control/login`);
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL((u) => u.pathname === '/control');
  await page.close();
}

async function run(browser, kind, contextOptions) {
  const dir = path.join(outDir, kind);
  const only = (name) => kind === 'desktop' || PHONE.has(name);
  const pub = await browser.newContext({ ...contextOptions, locale: 'es-US', timezoneId: 'America/Chicago' });
  for (const [name, url, anchor, prepare] of PUBLIC) {
    if (!only(name)) continue;
    const page = await pub.newPage();
    await page.goto(baseURL + url, { waitUntil: 'load' });
    if (anchor) await page.locator(anchor).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    if (prepare) await prepare(page);
    await settle(page);
    await shoot(page, path.join(dir, `${name}.jpg`));
    await page.close();
  }
  await pub.close();

  const sessions = new Map();
  for (const [name, email, url] of CONTROL) {
    if (!only(name)) continue;
    if (!sessions.has(email)) {
      const ctx = await browser.newContext({ ...contextOptions, locale: 'es-US', timezoneId: 'America/Chicago' });
      await signIn(ctx, email);
      sessions.set(email, ctx);
    }
    const page = await sessions.get(email).newPage();
    await page.goto(baseURL + url, { waitUntil: 'load' });
    await settle(page);
    await shoot(page, path.join(dir, `${name}.jpg`));
    await page.close();
  }
  for (const ctx of sessions.values()) await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await run(browser, 'desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await run(browser, 'mobile', { ...devices['Pixel 7'] });
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
