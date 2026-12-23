#!/usr/bin/env node
/**
 * Read-only interface audit of a running build, on desktop (1440×900) and phone (Pixel 7).
 *
 *   node scripts/audit-ui.mjs [baseURL]
 *
 * Walks each page down one viewport at a time, so scroll-revealed content renders, and reports:
 *   - words glued together: inside a flex or grid container, a space at the edge of an item
 *     collapses, so "Guardar" + "<span> diseño</span>" reads "Guardardiseño" unless a gap
 *     separates the items;
 *   - images that failed to load;
 *   - button, link and tab labels cut off by their box;
 *   - console errors and uncaught page errors.
 * Control pages are visited signed in with the demo accounts (demo mode only), which creates
 * sessions and nothing else. Exits with 1 when anything is found.
 */
import { chromium, devices } from '@playwright/test';

const baseURL = (process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'http://localhost:3000').replace(/\/$/, '');
const password = process.env.SHINOVARE_DEMO_PASSWORD ?? 'demo-shinovare-2026';

const PUBLIC = ['/es?intro=0', '/en?intro=0', '/lab', '/en/lab', '/signature', '/lab/flora', '/control/login'];
const SIGNED_IN = [
  ['propietaria@flora.demo.test', ['/control', '/control/pedidos', '/control/productos', '/control/editor', '/control/reportes', '/control/integraciones', '/control/equipo', '/control/ajustes', '/control/auditoria']],
  ['equipo@shinovare.demo.test', ['/control/prospectos', '/control/simulador']],
];

/** Runs inside the page. */
function inspect() {
  const found = { glued: [], brokenImages: [], clipped: [] };
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const text = (n) => n.textContent ?? '';
  const describe = (el) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''} "${text(el).trim().replace(/\s+/g, ' ').slice(0, 50)}"`;
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (!/flex|grid/.test(cs.display) || !visible(el)) continue;
    if ((parseFloat(cs.columnGap) || 0) > 0) continue; // a gap keeps the words apart
    const items = [...el.childNodes].filter((n) =>
      n.nodeType === 1 ? visible(n) && getComputedStyle(n).position !== 'absolute' : n.nodeType === 3 && n.data.trim() !== '',
    );
    for (let i = 1; i < items.length; i++) {
      const [a, b] = [items[i - 1], items[i]];
      if (text(a).trim() && text(b).trim() && (/\s$/.test(text(a)) || /^\s/.test(text(b)))) found.glued.push(describe(el));
    }
  }
  for (const img of document.querySelectorAll('img')) {
    if (visible(img) && img.complete && img.naturalWidth === 0) found.brokenImages.push(img.currentSrc || img.src);
  }
  for (const el of document.querySelectorAll('button, a, [role=tab], .shv-btn__face')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if ((cs.overflow.includes('hidden') || cs.textOverflow === 'ellipsis') && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      found.clipped.push(`${describe(el)} ${el.scrollWidth}>${el.clientWidth}`);
    }
  }
  return found;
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

let problems = 0;
async function audit(context, paths, device) {
  for (const path of paths) {
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
    page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 160)}`));
    const res = await page.goto(baseURL + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts?.ready);
    const seen = { glued: new Set(), brokenImages: new Set(), clipped: new Set() };
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const step = page.viewportSize().height;
    for (let y = 0; y < height; y += step) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(450);
      const found = await page.evaluate(inspect);
      for (const k of Object.keys(seen)) found[k].forEach((x) => seen[k].add(x));
    }
    const lines = [];
    if (res.status() >= 400) lines.push(`  HTTP ${res.status()}`);
    for (const [k, v] of Object.entries(seen)) if (v.size) lines.push(`  ${k}: ${[...v].join(' | ')}`);
    if (errors.length) lines.push(`  console: ${errors.join(' | ')}`);
    problems += lines.length;
    console.log(`${lines.length ? '✘' : '✓'} ${device} ${path}${lines.length ? '\n' + lines.join('\n') : ''}`);
    await page.close();
  }
}

const browser = await chromium.launch();
for (const [device, options] of [
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['phone', { ...devices['Pixel 7'] }],
]) {
  const contextOptions = { ...options, locale: 'es-US', timezoneId: 'America/Chicago' };
  const anonymous = await browser.newContext(contextOptions);
  await audit(anonymous, PUBLIC, device);
  await anonymous.close();
  for (const [email, paths] of SIGNED_IN) {
    const context = await browser.newContext(contextOptions);
    await signIn(context, email);
    await audit(context, paths, device);
    await context.close();
  }
}
await browser.close();
console.log(problems ? `\n${problems} problem group(s) found.` : '\nNo problems found.');
process.exit(problems ? 1 : 0);
