import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/**
 * Corporate site, Experience Lab and the SIGNATURE living guide. These pages are public:
 * no stored session. Every check looks at what a visitor sees or what the server stored.
 */

/** Same-origin paths linked from a page (hash and query dropped), excluding API and media URLs. */
async function internalLinks(page: Page): Promise<string[]> {
  const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
  const origin = new URL(page.url()).origin;
  const paths = new Set<string>();
  for (const h of hrefs) {
    const u = new URL(h);
    if (u.origin !== origin || u.pathname.startsWith('/api/')) continue;
    paths.add(u.pathname);
  }
  return [...paths].sort();
}

test('inicio: la intro se puede saltar y las ocho escenas están presentes', async ({ page }) => {
  const w = watchErrors(page);
  // quality=high forces the 3D path even where WebGL only runs in software (headless CI).
  await page.goto('/?intro=1&quality=high');
  const html = page.locator('html');
  const played = (await html.getAttribute('data-intro')) === 'play';
  if (played) {
    // GENESIS: skippable with the button; the content behind it is usable afterwards.
    await page.getByRole('button', { name: /Saltar intro/ }).click();
    await expect(html).not.toHaveAttribute('data-intro', 'play');
  } else {
    test.info().annotations.push({ type: 'intro', description: 'La intro no se reprodujo (sin WebGL en este navegador): se comprueba la versión estática.' });
  }
  await expect(page.getByRole('heading', { level: 1 })).toContainText('BEYOND THE');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ORDINARY.');
  await expect(page.getByText('INTELLIGENCE · INNOVATION · EVOLUTION').first()).toBeVisible();
  for (const id of ['identidad', 'divisiones', 'trabajo', 'lab', 'planes', 'contacto', 'evolucion']) {
    await expect(page.locator(`#${id}`), `escena #${id}`).toHaveCount(1);
  }
  w.expectNone();
});

test('inicio: la intro no se reproduce con movimiento reducido', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/?intro=1');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', 'play');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await context.close();
});

test('digital world: once divisiones con teclado y estado real', async ({ page }) => {
  await page.goto('/?intro=0#divisiones');
  const tabs = page.getByRole('tablist', { name: 'Divisiones de SHINOVARE' }).getByRole('tab');
  await expect(tabs).toHaveCount(11);
  await tabs.first().focus();
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.nth(1)).toBeFocused();
  const panel = page.getByRole('tabpanel');
  await expect(panel).toContainText('Control');
  // Every division shows one of the five delivery states, in words.
  await expect(panel.locator('.shv-status').filter({ hasText: /^(Implementado y probado|Implementado, pendiente de pruebas|En desarrollo|Pendiente de credenciales|Planificado)$/ })).toHaveCount(1);
});

test('sin enlaces rotos en el sitio, el Lab y la guía (ES y EN)', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const start of ['/', '/en', '/lab', '/en/lab', '/signature', '/en/signature']) {
    await page.goto(`${start}${start.includes('?') ? '&' : '?'}intro=0`);
    for (const path of await internalLinks(page)) seen.add(path);
  }
  expect(seen.size).toBeGreaterThan(8);
  const broken: string[] = [];
  for (const path of seen) {
    const res = await request.get(path, { maxRedirects: 0 });
    // /control redirects anonymous visitors to the login page: a redirect is not a broken link.
    if (res.status() >= 400) broken.push(`${path} → ${res.status()}`);
  }
  expect(broken).toEqual([]);
});

test('lab: solo Atelier Flora es un enlace; el resto muestra su estado', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/lab');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Prueba la tecnología sin registrarte.');
  const tiles = page.locator('.site-lab > li');
  await expect(tiles).toHaveCount(8);
  await expect(page.locator('.site-lab a')).toHaveCount(1);
  const tile = page.locator('.site-lab a');
  await expect(tile).toHaveAttribute('href', '/lab/flora');
  await expect(tile).toHaveAccessibleName(/^Atelier Flora .*Abrir/);
  await expect(tiles.filter({ hasText: 'Luxury' })).toContainText('Planificado');
  // What is not available is said plainly.
  await expect(page.getByText('No está publicada en App Store ni en Google Play.')).toBeVisible();
  await expect(page.getByText('Pagos con Stripe o Square').locator('..')).toContainText('Pendiente de credenciales');
  w.expectNone();
});

test('lab en inglés: rutas en inglés y aviso del idioma de las demos', async ({ page }) => {
  await page.goto('/en/lab');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Try the technology without signing up.');
  await expect(page.getByText('Store interface in Spanish.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Español', exact: true }).first()).toHaveAttribute('href', '/lab');
});

test('signature: el contraste se calcula a partir de los tokens', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/signature');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Un sistema.');
  const table = page.locator('#contrast table');
  // Body text: platinum-100 on obsidian-950. WCAG ratio computed from #e1e3e6 / #060709.
  const body = table.getByRole('row', { name: /Texto principal platinum-100/ });
  await expect(body).toContainText('15,67:1');
  await expect(body).toContainText('AAA texto');
  // No text role in either theme is below AA.
  await expect(table.getByText('No apto para texto')).toHaveCount(0);
  // The industries table says which accents are for large text only, instead of hiding it.
  await expect(page.locator('#industries').getByRole('row', { name: /Architecture/ })).toContainText('Solo texto grande');
  // The provisional mark is labelled as such.
  await expect(page.getByText(/Isotipo provisional/)).toBeVisible();
  w.expectNone();
});

test('signature: componentes accesibles y demostración de movimiento', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/signature#components');
  const play = page.locator('#components');

  // Field: error only after leaving the field, announced and tied to the input.
  const email = play.getByLabel('Correo electrónico');
  await email.fill('nombre@');
  await email.blur();
  await expect(play.locator('.shv-field__error[role="alert"]')).toHaveText(/Escribe un correo válido/);
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await email.fill('nombre@dominio.com');
  await expect(email).not.toHaveAttribute('aria-invalid', 'true');

  // Segmented: radios with arrow keys.
  const pickup = play.getByRole('radio', { name: 'Recogida' });
  await pickup.focus();
  await page.keyboard.press('ArrowRight');
  await expect(play.getByRole('radio', { name: 'Envío' })).toHaveAttribute('aria-checked', 'true');
  await expect(play.getByRole('radio', { name: 'Envío' })).toBeFocused();

  // Chip and switch expose their state.
  const chip = play.getByRole('button', { name: 'Tulipanes' });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  const sw = play.getByRole('switch', { name: 'Aceptar pedidos' });
  await sw.press('Space');
  await expect(sw).toHaveAttribute('aria-checked', 'false');

  // Toast: announced in a polite live region.
  await play.getByRole('button', { name: 'Mostrar: Correcto' }).click();
  await expect(page.locator('.shv-toasts[aria-live="polite"]')).toContainText('Pedido marcado como listo.');

  // Motion: the demo dots travel the whole track with each SIGNATURE curve.
  const dot = page.locator('.sg-curve__dot').first();
  const before = await dot.boundingBox();
  await page.getByRole('button', { name: /Reproducir/ }).click();
  await expect
    .poll(async () => ((await dot.boundingBox())?.x ?? 0) - (before?.x ?? 0), { timeout: 4000 })
    .toBeGreaterThan(200);
  w.expectNone();
});

test('signature: con movimiento reducido la demo lo dice y no anima', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/signature#motion');
  await expect(page.getByText('Movimiento reducido activo')).toBeVisible();
  await expect(page.locator('.sg-curve__dot').first()).toHaveCSS('transition-property', /none|all/);
  await context.close();
});

test('pie de página: la preferencia de movimiento se guarda', async ({ page }) => {
  await page.goto('/lab');
  await page.getByRole('radio', { name: 'Reducido' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.getByRole('radio', { name: 'Reducido' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Completo' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
});

test('contacto: el mensaje describe lo que pasó realmente con la solicitud', async ({ page }) => {
  const w = watchErrors(page, [/status of 429/]);
  await page.goto('/?intro=0#contacto');
  const form = page.locator('#contacto form');

  // Validation happens in the browser first: nothing is sent and no request of the hourly quota is spent.
  let sent = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/api/leads')) sent++;
  });
  await form.getByRole('button', { name: /Enviar solicitud/ }).click();
  await expect(page.locator('#contact-status')).toContainText('No se ha enviado nada.');
  await expect(form.getByLabel('Nombre')).toBeFocused();
  await expect(form.locator('.shv-field__error').first()).toBeVisible();
  expect(sent).toBe(0);

  await form.getByLabel('Nombre').fill('Prueba E2E Sitio');
  await form.getByLabel('Correo').fill('e2e-sitio@example.test');
  await form.getByLabel('Industria').selectOption({ index: 1 });
  await form.getByLabel('Cuéntanos tu idea').fill('Solicitud creada por la suite E2E para comprobar el formulario.');
  await form.getByRole('checkbox').check();
  const responsePromise = page.waitForResponse((r) => r.url().endsWith('/api/leads') && r.request().method() === 'POST');
  await form.getByRole('button', { name: /Enviar solicitud/ }).click();
  const response = await responsePromise;
  const status = page.locator('#contact-status');

  if (response.status() === 429) {
    // The public limit is 5 requests per hour per connection; the message must say so, not claim success.
    await expect(status).toContainText('Demasiadas solicitudes');
    await expect(status).not.toContainText('Solicitud guardada');
    test.info().annotations.push({ type: 'rate-limit', description: 'Límite de 5 solicitudes por hora alcanzado en esta ejecución.' });
    return;
  }
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { reference: string; stored: boolean; persistent: boolean; notification: string };
  expect(body.stored).toBe(true);
  await expect(status).toContainText(`Solicitud guardada — referencia ${body.reference}`);
  if (body.notification === 'not_configured') await expect(status).toContainText('El aviso por correo no está configurado');
  if (!body.persistent) await expect(status).toContainText('base de datos temporal');
  w.expectNone();
});
