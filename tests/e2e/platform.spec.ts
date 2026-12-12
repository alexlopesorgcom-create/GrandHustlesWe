import { expect, test, type Page } from '@playwright/test';
import { authFile, watchErrors } from './helpers';

/**
 * The SHINOVARE team (platform tenant): prospects CRM, proposal generator and the profitability
 * simulator. A prospect enters through the public contact form, exactly like a visitor's would.
 * The team account also administers the Atelier Flora demo, so the "Negocio" selector is exercised
 * too: each workspace shows only its own data.
 */
test.use({ storageState: authFile('platform') });

const stamp = () => Date.now().toString(36).slice(-5);
const PLATFORM = 'SHINOVARE GROUP';
const FLORA = 'Atelier Flora (demo)';

/** Opens Control in the named workspace, switching with the "Negocio" selector when needed. */
async function useWorkspace(page: Page, name: string) {
  await page.goto('/control');
  const select = page.getByRole('combobox', { name: /^Negocio/ });
  const current = select.locator('option:checked');
  if ((await current.textContent())?.trim() === name) return;
  const reloaded = page.waitForEvent('framenavigated');
  await select.selectOption({ label: name });
  await reloaded;
  await expect(page.getByRole('combobox', { name: /^Negocio/ }).locator('option:checked')).toHaveText(name);
}

test.beforeEach(async ({ page }) => {
  await useWorkspace(page, PLATFORM);
});

test('prospectos: una solicitud del sitio llega al CRM y genera una propuesta', async ({ page, browser }) => {
  const w = watchErrors(page);
  const company = `Floristería E2E ${stamp()}`;

  // A visitor (no session) sends the contact form.
  const visitorCtx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitor = await visitorCtx.newPage();
  const origin = new URL(test.info().project.use.baseURL ?? 'http://localhost:3000').origin;
  const res = await visitor.request.post('/api/leads', {
    headers: { origin },
    data: {
      kind: 'project',
      name: 'Prospecto E2E',
      email: 'prospecto-e2e@example.test',
      company,
      industry: 'flora',
      language: 'es',
      message: 'Necesito una tienda con configurador de ramos.',
      consent: true,
      website: '',
    },
  });
  const status = res.status();
  const body = (await res.json().catch(() => null)) as { reference?: string } | null;
  await visitorCtx.close();
  test.skip(status === 429, 'Límite público de 5 solicitudes por hora alcanzado en este servidor.');
  expect(status).toBe(201);
  expect(body?.reference).toMatch(/^[0-9A-F]{8}$/);

  // The team sees it in the CRM, as "Nuevo".
  await page.goto('/control/prospectos');
  const item = page.getByRole('list', { name: 'Prospectos' }).getByRole('button', { name: new RegExp(company) });
  await expect(item).toBeVisible();
  await expect(item).toContainText('Nuevo');
  await item.click();
  const detail = page.getByRole('article', { name: 'Prospecto Prospecto E2E' }).filter({ hasText: company });
  await expect(detail).toContainText('prospecto-e2e@example.test');
  await expect(detail).toContainText('Necesito una tienda con configurador de ramos.');

  // Internal notes persist.
  await detail.getByLabel('Notas internas').fill('Llamar el lunes. Interesada en Atelier Flora.');
  await detail.getByRole('button', { name: 'Guardar notas' }).click();
  await expect(page.getByText('Notas guardadas.')).toBeVisible();

  // Proposal generated from the lead, then marked as sent: the status changes on the server.
  await detail.getByRole('button', { name: 'Generar propuesta' }).click();
  const generator = page.getByRole('region', { name: 'Generador de propuestas' });
  await expect(generator.getByRole('heading', { level: 2 })).toContainText(company);
  const text = generator.getByLabel('Texto de la propuesta');
  await expect(text).toContainText('1. Lo que entendimos');
  await expect(text).toContainText('3. Inversión orientativa');
  await expect(text).toContainText('5. No incluido');
  // The English version is a translation of the same proposal, not a different offer.
  await generator.getByRole('radio', { name: 'English' }).click();
  await expect(text).toContainText('1. What we understood');
  await generator.getByRole('button', { name: 'Marcar como propuesta enviada' }).click();
  await expect(page.getByText('Estado: propuesta enviada.')).toBeVisible();

  await page.reload();
  const again = page.getByRole('list', { name: 'Prospectos' }).getByRole('button', { name: new RegExp(company) });
  await expect(again).toContainText('Propuesta enviada');
  await again.click();
  await expect(page.getByLabel('Notas internas')).toHaveValue('Llamar el lunes. Interesada en Atelier Flora.');
  w.expectNone();
});

test('simulador: los supuestos cambian el resultado y la gráfica se recorre con el teclado', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/control/simulador');
  const mrr = page.locator('.ctl-kpi', { hasText: 'Ingreso recurrente mensual' });
  const before = await mrr.textContent();

  // More new clients per month on the Starter plan → more recurring revenue at the horizon.
  const field = page.getByLabel(/^Clientes nuevos al mes · Starter/);
  const value = Number(await field.inputValue());
  await field.fill(String(value + 3));
  await expect(mrr).not.toHaveText(before ?? '');

  // Chart: keyboard moves the crosshair month by month; the tooltip and the label follow.
  const chart = page.getByRole('img', { name: /Resultado acumulado por mes/ });
  await chart.focus();
  await page.keyboard.press('Home');
  const tip = page.locator('.ctl-chart__tip');
  await expect(tip).toContainText('Mes 1');
  await page.keyboard.press('ArrowRight');
  await expect(tip).toContainText('Mes 2');
  await page.keyboard.press('End');
  await expect(tip).toContainText(/Mes \d+/);

  // The same numbers are available as a table.
  await page.getByText('Ver como tabla').click();
  const rows = page.locator('.ctl-chart__table tbody tr');
  expect(await rows.count()).toBeGreaterThan(11);

  // Reset brings back the documented assumptions.
  await page.getByRole('button', { name: 'Restablecer valores documentados' }).click();
  await expect(field).toHaveValue(String(value));
  await expect(mrr).toHaveText(before ?? '');
  w.expectNone();
});

test('selector de negocio: cada espacio ve solo sus pedidos', async ({ page, browser }) => {
  const w = watchErrors(page);
  // A customer orders from the Atelier Flora storefront (merchant tenant).
  const customer = `Cliente Aislamiento ${stamp()}`;
  const shopCtx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const shop = await shopCtx.newPage();
  await shop.goto('/lab/flora');
  await shop.getByRole('button', { name: 'Continuar al pedido' }).click();
  await shop.getByRole('textbox', { name: 'Nombre', exact: true }).fill(customer);
  await shop.getByRole('textbox', { name: 'Correo', exact: true }).fill('aislamiento@example.com');
  await shop.getByRole('button', { name: /Confirmar pedido/ }).click();
  await expect(shop.locator('.flora-done')).toBeVisible({ timeout: 15_000 });
  await shopCtx.close();

  // In the SHINOVARE workspace the merchant's order does not exist, and the merchant
  // sections are not offered.
  const nav = page.getByRole('navigation', { name: 'Secciones de Control' });
  await expect(nav.getByRole('link', { name: 'Prospectos' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Pedidos' })).toHaveCount(0);
  await page.goto('/control/pedidos');
  await expect(page.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeVisible();
  await expect(page.getByText(customer)).toHaveCount(0);

  // The same person also administers Atelier Flora: after switching, the order is there and the
  // platform sections are gone.
  await useWorkspace(page, FLORA);
  await expect(nav.getByRole('link', { name: 'Prospectos' })).toHaveCount(0);
  await nav.getByRole('link', { name: 'Pedidos' }).click();
  await expect(page.getByText(customer).first()).toBeVisible();

  // Back to SHINOVARE for the rest of the suite.
  await useWorkspace(page, PLATFORM);
  await expect(nav.getByRole('link', { name: 'Prospectos' })).toBeVisible();
  w.expectNone();
});
