#!/usr/bin/env node
/**
 * Records a vertical (9:16, 1080×1920) walkthrough of the real product for social video.
 *
 *   node scripts/record-vertical.mjs [baseURL] [--place-order] [--out=evidence/videos]
 *
 * What it shows, all live against the running server (nothing is mocked):
 *   1. The corporate site: hero, the eleven divisions, the showcase and the Experience Lab.
 *   2. Atelier Flora: a bouquet composed stem by stem, wrap and ribbon, the order form.
 *   3. With --place-order (default when the base URL is localhost): the order is placed in the
 *      fictitious demo store and then appears in SHINOVARE Control, signed in as the demo owner.
 *
 * Captions are drawn over the page while recording and say plainly that the store is
 * fictitious and that nothing is charged.
 *
 * Output: a 540×960 .webm (headless Chromium captures video frames at CSS-pixel size, whatever
 * the device scale factor) and, when ffmpeg is on PATH, a 1080×1920 H.264 .mp4 scaled exactly 2×
 * with Lanczos: the format vertical-video platforms expect.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const baseURL = (args.find((a) => !a.startsWith('--')) ?? 'http://localhost:3000').replace(/\/$/, '');
const outDir = args.find((a) => a.startsWith('--out='))?.split('=')[1] ?? 'evidence/videos';
const local = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(baseURL);
const placeOrder = args.includes('--place-order') || (local && !args.includes('--no-order'));
const password = process.env.SHINOVARE_DEMO_PASSWORD ?? 'demo-shinovare-2026';

// 9:16 at 540 CSS px wide: still the phone layout of every page (breakpoints at 560 and 900 px).
const W = 540;
const H = 960;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A caption strip at the top of the frame (visual only; hidden from assistive technology). */
async function caption(page, text) {
  await page.evaluate((text) => {
    let el = document.getElementById('rec-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rec-caption';
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, {
        position: 'fixed', left: '12px', right: '12px', top: '12px', zIndex: '2147483647',
        padding: '10px 14px', font: '600 13px/1.35 system-ui, sans-serif', letterSpacing: '0.01em',
        color: '#e1e3e6', background: 'rgba(6,7,9,0.82)', backdropFilter: 'blur(10px)',
        boxShadow: 'inset 0 0 0 1px rgba(225,227,230,0.16)', pointerEvents: 'none',
        clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)',
        transition: 'opacity 240ms ease',
      });
      document.body.appendChild(el);
    }
    el.textContent = text;
  }, text);
}

async function glide(page, px, steps = 24, pause = 28) {
  for (let i = 0; i < steps; i++) {
    await page.evaluate((d) => window.scrollBy(0, d), px / steps);
    await sleep(pause);
  }
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'es-US',
    timezoneId: 'America/Chicago',
    recordVideo: { dir: outDir, size: { width: W, height: H } },
  });
  const page = await context.newPage();

  // 1 — Corporate site. quality=medium keeps the 3D mark on even on software-rendered GPUs.
  await page.goto(`${baseURL}/?intro=1&quality=medium`, { waitUntil: 'load' });
  await caption(page, 'SHINOVARE GROUP · Genesis');
  await sleep(4800);
  await caption(page, 'BEYOND THE ORDINARY.');
  await sleep(1800);
  await page.locator('#divisiones').scrollIntoViewIfNeeded();
  await caption(page, 'Once divisiones, cada una con su estado real');
  await sleep(900);
  const tabs = page.getByRole('tab');
  for (const i of [2, 5, 7]) {
    await tabs.nth(i).tap();
    await sleep(1300);
  }
  await page.locator('#trabajo').scrollIntoViewIfNeeded();
  await caption(page, 'Trabajo: prototipos y conceptos, etiquetados como tales');
  await glide(page, 900, 30, 40);
  await page.locator('#lab').scrollIntoViewIfNeeded();
  await caption(page, 'Experience Lab: se abre una industria cuando está a la altura');
  await sleep(2200);

  // 2 — Atelier Flora.
  await page.goto(`${baseURL}/lab/flora`, { waitUntil: 'load' });
  await caption(page, 'Atelier Flora · tienda ficticia de demostración');
  await sleep(1600);
  await page.locator('#componer').scrollIntoViewIfNeeded();
  await caption(page, 'El ramo se compone tallo a tallo, con inventario real');
  const add = page.locator('#flora-flowers button[aria-label^="Añadir una "]:not([disabled])');
  for (let i = 0; i < 4; i++) {
    await add.nth(i % 3).scrollIntoViewIfNeeded();
    await add.nth(i % 3).tap();
    await sleep(650);
  }
  await page.locator('.flora-stage__svg').scrollIntoViewIfNeeded();
  const stage = page.getByRole('img', { name: /Vista previa del ramo/ });
  await stage.focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('ArrowRight');
    await sleep(160);
  }
  await caption(page, 'Envoltura y listón: el precio cambia con cada elección');
  await page.getByRole('tab', { name: 'Envoltura' }).tap();
  await sleep(500);
  await page.getByRole('radiogroup', { name: 'Envoltura' }).getByRole('radio').nth(1).tap();
  await sleep(1200);
  await page.getByRole('tab', { name: 'Listón' }).tap();
  await sleep(400);
  await page.getByRole('radiogroup', { name: 'Listón' }).getByRole('radio').nth(2).tap();
  await sleep(1200);
  await page.getByRole('button', { name: 'Continuar al pedido' }).tap();
  await caption(page, 'Pedido: recogida o entrega, con la hora de la tienda');
  await sleep(1400);
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Cliente de demostración');
  await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('demo@example.com');
  await sleep(800);

  if (placeOrder) {
    await caption(page, 'Pago con tarjeta: pendiente de credenciales · no se cobra nada');
    await page.getByRole('button', { name: /Confirmar pedido/ }).tap();
    await page.locator('.flora-done').waitFor({ timeout: 20_000 });
    await sleep(2400);

    // 3 — The order arrives in SHINOVARE Control.
    await page.goto(`${baseURL}/control/login`, { waitUntil: 'load' });
    await caption(page, 'SHINOVARE Control · cuenta de demostración');
    await page.getByLabel('Correo').fill('propietaria@flora.demo.test');
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).tap();
    await page.waitForURL((u) => u.pathname === '/control');
    await sleep(1200);
    await page.goto(`${baseURL}/control/pedidos`, { waitUntil: 'load' });
    await caption(page, 'El pedido llega al tablero en segundos');
    await sleep(1500);
    await page.getByRole('button', { name: /Cliente de demostración/ }).first().tap();
    await sleep(2600);
  } else {
    await caption(page, 'Sin enviar: grabación sin crear pedidos (--place-order para incluirlo)');
    await sleep(2000);
  }

  const video = page.video();
  await context.close(); // finalises the recording
  const raw = await video.path();
  await browser.close();
  const webm = path.join(outDir, `shinovare-demo-9x16-${new Date().toISOString().slice(0, 10)}.webm`);
  fs.renameSync(raw, webm);
  console.log(`Vídeo: ${webm}`);

  try {
    const mp4 = webm.replace(/\.webm$/, '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-vf', 'scale=1080:1920:flags=lanczos,unsharp=5:5:0.5', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', mp4]);
    console.log(`MP4: ${mp4}`);
  } catch {
    console.log('ffmpeg no está disponible: se deja solo el .webm.');
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
