import { expect, test, type Locator, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/**
 * Atelier Flora, the flagship storefront, as a customer. No session. Orders placed here are
 * real rows in the demo database (fictional store: nothing is charged or delivered).
 */

/** "$12.50" / "US$12.50" → 12.5 (es-US uses "." for decimals). */
const amount = (text: string | null) => Number((text ?? '').replace(/[^\d.]/g, ''));

function summary(page: Page) {
  const box = page.getByRole('complementary', { name: 'Resumen del ramo' });
  return {
    box,
    stems: async () => Number((await box.textContent())?.match(/(\d+)\s*tallos/)?.[1] ?? NaN),
    price: async () => amount(await box.locator('strong').first().textContent()),
  };
}

const drawnStems = (page: Page) => page.locator('.flora-stage__svg [data-stem]');

/** First flower that can still be added (in stock and under the bouquet limit). */
function addableFlower(page: Page): Locator {
  return page.locator('#flora-flowers button[aria-label^="Añadir una "]:not([disabled])').first();
}

/** Tomorrow's date in the store's time zone (the browser runs in the same zone: America/Chicago). */
function tomorrowAt(hhmm: string): string {
  const d = new Date(Date.now() + 24 * 3600_000);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return `${parts}T${hhmm}`;
}

test('componer: añadir una flor cambia el ramo dibujado, el precio y se puede girar', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/lab/flora');
  const s = summary(page);
  const stage = page.getByRole('img', { name: /Vista previa del ramo/ });
  await expect(stage).toBeVisible();

  const stems0 = await s.stems();
  const price0 = await s.price();
  await expect(drawnStems(page)).toHaveCount(stems0);

  // The labels read as written. innerText follows the rendering: if the words became separate
  // flex items, it would hold "Guardar\ndiseño", and the screen showed "Guardardiseño".
  const actions = s.box.locator('.flora-summary__actions button');
  expect(await actions.evaluateAll((bs) => bs.map((b) => (b as HTMLElement).innerText))).toEqual([
    'Guardar diseño',
    'Continuar al pedido',
  ]);

  const add = addableFlower(page);
  const flowerName = ((await add.getAttribute('aria-label')) ?? '').replace('Añadir una ', '');
  await add.click();
  await expect.poll(s.stems).toBe(stems0 + 1);
  await expect.poll(s.price).toBeGreaterThan(price0);
  await expect(drawnStems(page)).toHaveCount(stems0 + 1);
  await expect(stage).toHaveAttribute('aria-label', new RegExp(`${stems0 + 1} tallos`));

  // Rotate with the keyboard: the flower heads move.
  const head = drawnStems(page).first();
  const before = await head.getAttribute('transform');
  await stage.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => head.getAttribute('transform'), { timeout: 4000 }).not.toBe(before);

  // And remove it again.
  await page.getByRole('button', { name: `Quitar una ${flowerName}` }).click();
  await expect.poll(s.stems).toBe(stems0);
  await expect.poll(s.price).toBe(price0);
  w.expectNone();
});

test('envoltura, listón y tarjeta: se reflejan en la vista y en el precio', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/lab/flora');
  const s = summary(page);
  const stage = page.getByRole('img', { name: /Vista previa del ramo/ });

  await page.getByRole('tab', { name: 'Envoltura' }).click();
  const wraps = page.getByRole('radiogroup', { name: 'Envoltura' }).getByRole('radio');
  // Pin the target by position: a locator filtered on aria-checked would move to another radio after the click.
  const states = await wraps.evaluateAll((els) => els.map((e) => e.getAttribute('aria-checked') === 'false' && !(e as HTMLButtonElement).disabled));
  const other = wraps.nth(states.indexOf(true));
  const checked = await wraps.evaluateAll((els) => els.findIndex((e) => e.getAttribute('aria-checked') === 'true'));
  const wrapPrice = async (i: number) => amount(((await wraps.nth(i).locator('.flora-option__meta').textContent()) ?? '').split('·')[1] ?? '');
  const wrapName = ((await other.locator('.flora-option__name').textContent()) ?? '').trim();
  const before = await s.price();
  const delta = (await wrapPrice(states.indexOf(true))) - (checked >= 0 ? await wrapPrice(checked) : 0);
  await other.click();
  await expect(other).toHaveAttribute('aria-checked', 'true');
  await expect(stage).toHaveAttribute('aria-label', new RegExp(wrapName));
  await expect.poll(s.price).toBeCloseTo(before + delta, 2);

  await page.getByRole('tab', { name: 'Listón' }).click();
  const ribbons = page.getByRole('radiogroup', { name: 'Listón' }).getByRole('radio');
  await ribbons.first().click(); // "Sin listón"
  await expect(ribbons.first()).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('tab', { name: 'Tarjeta' }).click();
  const price0 = await s.price();
  const cardToggle = page.getByRole('checkbox', { name: /Añadir tarjeta de dedicatoria/ });
  await cardToggle.check();
  await page.getByLabel('Para', { exact: true }).fill('Ana');
  await page.getByLabel('Mensaje', { exact: true }).fill('Feliz cumpleaños');
  await expect(page.getByText('16/300')).toBeVisible();
  const cardPrice = amount(await cardToggle.locator('xpath=..').textContent());
  if (cardPrice > 0) await expect.poll(s.price).toBeCloseTo(price0 + cardPrice, 2);
  w.expectNone();
});

test('guardar y compartir: el enlace restaura el diseño en otro navegador', async ({ page, browser }) => {
  const w = watchErrors(page);
  await page.goto('/lab/flora');
  const s = summary(page);
  await addableFlower(page).click();
  await addableFlower(page).click();
  const stems = await s.stems();
  const price = await s.price();

  await page.getByRole('button', { name: /Guardar/ }).click();
  const link = page.getByRole('textbox', { name: 'Enlace del diseño' });
  await expect(link).toHaveValue(/\/lab\/flora\?/);
  const url = await link.inputValue();

  const other = await browser.newContext();
  const visitor = await other.newPage();
  await visitor.goto(url);
  await expect(visitor.getByText(/Abriste un diseño guardado/)).toBeVisible();
  const s2 = summary(visitor);
  expect(await s2.stems()).toBe(stems);
  expect(await s2.price()).toBe(price);
  await expect(drawnStems(visitor)).toHaveCount(stems);
  await other.close();
  w.expectNone();
});

test('pedido con entrega: total con envío, pago explicado, reintento idempotente y comprobante protegido', async ({ page, request }) => {
  const w = watchErrors(page);
  await page.goto('/lab/flora');
  await page.getByRole('button', { name: 'Continuar al pedido' }).click();
  await page.getByRole('radio', { name: 'Entrega a domicilio' }).click();

  const zone = page.getByLabel('Zona de entrega');
  const fee = amount(((await zone.locator('option:checked').textContent()) ?? '').split('·')[1] ?? '');
  await page.getByLabel('Dirección').fill('Calle Ficticia 123');
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Cliente E2E Entrega');
  await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('entrega@example.com');

  const totals = page.locator('.flora-totals');
  const bouquet = amount(await totals.locator('dd').first().textContent());
  const total = amount(await totals.locator('dd.flora-totals__total').textContent());
  expect(fee).toBeGreaterThan(0);
  expect(total).toBeCloseTo(bouquet + fee, 2); // the demo store has no sales tax configured
  await expect(page.getByText('Demostración: el pago en línea no está activado.')).toBeVisible();

  const sent = page.waitForRequest((r) => r.url().includes('/api/storefront/') && r.url().endsWith('/orders') && r.method() === 'POST');
  await page.getByRole('button', { name: /Confirmar pedido/ }).click();
  const body = (await sent).postData()!;
  const done = page.locator('.flora-done');
  await expect(done).toBeVisible({ timeout: 15_000 });
  const number = (await done.locator('h2').textContent())?.match(/Nº\s*(\d+)/)?.[1];
  expect(number).toBeTruthy();
  await expect(done).toContainText('Entrega');
  await expect(done.locator('.flora-done__total')).toContainText(String(total.toFixed(2)));
  // Honest payment state: nothing charged.
  await expect(done.getByText(/Estado del pago/)).toBeVisible();

  // A network retry with the same idempotency key returns the same order, not a second one.
  const replay = await page.evaluate(async ({ url, body }) => {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    return { status: r.status, json: await r.json() };
  }, { url: '/api/storefront/atelier-flora-demo/orders', body });
  expect(replay.status).toBeLessThan(300);
  expect(String(replay.json.order.number)).toBe(number);

  // Receipt: opens with the customer's key, not with the order id alone.
  const receipt = done.getByRole('link', { name: 'Ver comprobante' });
  const href = (await receipt.getAttribute('href'))!;
  await receipt.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(number!);
  await expect(page.getByText('este pedido no se cobra ni se entrega')).toBeVisible();
  const bare = await request.get(href.split('?')[0]!);
  expect(bare.status()).toBe(404);
  w.expectNone();
});

test('recogida fuera de horario: el servidor la rechaza con un mensaje claro', async ({ page }) => {
  const w = watchErrors(page, [/status of 400/]);
  await page.goto('/lab/flora');
  await page.getByRole('button', { name: 'Continuar al pedido' }).click();
  await expect(page.getByRole('radio', { name: /Recoger \(10:00–19:00\)/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByLabel('Fecha y hora de recogida').fill(tomorrowAt('08:00'));
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Cliente E2E Temprano');
  await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('temprano@example.com');
  await page.getByRole('button', { name: /Confirmar pedido/ }).click();
  await expect(page.getByText('La recogida es de 10:00 a 19:00 (hora de la tienda).').first()).toBeVisible();
  await expect(page.locator('.flora-done')).toHaveCount(0);
  w.expectNone();
});
