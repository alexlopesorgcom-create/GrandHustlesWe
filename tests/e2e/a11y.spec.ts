import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { authFile } from './helpers';

/**
 * Automated accessibility scan with axe-core against the WCAG 2.0/2.1/2.2 A and AA rule sets.
 * A "serious" or "critical" finding fails the test; "moderate" and "minor" findings are attached
 * as annotations so they stay visible in the report.
 *
 * This is an automated check, not an accessibility audit: axe finds a subset of WCAG failures
 * (contrast, names, roles, structure). It says nothing about conformance on its own.
 *
 * Pages are scanned with reduced motion so content that reveals on scroll is already in its
 * final state when axe measures contrast.
 */
test.use({ reducedMotion: 'reduce' });

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const BLOCKING = new Set(['serious', 'critical']);

async function scan(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  for (const v of violations.filter((x) => !BLOCKING.has(x.impact ?? ''))) {
    test.info().annotations.push({ type: `axe ${v.impact}`, description: `${label}: ${v.id} (${v.nodes.length}) — ${v.help}` });
  }
  const blocking = violations
    .filter((v) => BLOCKING.has(v.impact ?? ''))
    .map((v) => `${v.id} [${v.impact}] ${v.help}\n    ${v.nodes.slice(0, 6).map((n) => n.target.join(' ')).join('\n    ')}`);
  expect(blocking, `${label}\n${blocking.join('\n')}`).toEqual([]);
}

test.describe('público', () => {
  for (const path of ['/es', '/en', '/lab', '/en/lab', '/signature', '/en/signature', '/control/login', '/lab/luxury', '/lab/automotive', '/lab/beverage', '/lab/food', '/lab/fashion', '/lab/beauty', '/en/lab/beauty']) {
    test(`axe ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await scan(page, path);
    });
  }

  test('axe formulario de contacto con errores', async ({ page }) => {
    await page.goto('/es?intro=0#contacto');
    const form = page.locator('#contacto form');
    await form.getByRole('button', { name: /Enviar solicitud/ }).click();
    await expect(page.locator('#contact-status')).toContainText('No se ha enviado nada.');
    await scan(page, 'contacto con errores');
  });

  test('axe Atelier Flora: composición y pedido', async ({ page }) => {
    await page.goto('/lab/flora');
    await expect(page.getByRole('complementary', { name: 'Resumen del ramo' })).toBeVisible();
    await scan(page, '/lab/flora');
    // A fresh demo database has nothing sold out, so render one row the way the store renders a
    // stem with stock 0 and measure that state too (a shared preview database does have them).
    await page.locator('li.flora-item').first().evaluate((li) => {
      li.setAttribute('data-out', 'true');
      const meta = li.querySelector('.flora-item__meta');
      meta?.querySelector('em')?.remove();
      meta?.insertAdjacentHTML('beforeend', '<em data-low="true"> · Agotado</em>');
    });
    await scan(page, '/lab/flora (agotado)');
    await page.getByRole('button', { name: 'Continuar al pedido' }).click();
    await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toBeVisible();
    await scan(page, '/lab/flora (pedido)');
  });
});

test.describe('Control · propietaria', () => {
  test.use({ storageState: authFile('owner') });
  for (const path of ['/control', '/control/pedidos', '/control/productos', '/control/editor', '/control/reportes', '/control/integraciones', '/control/equipo', '/control/ajustes', '/control/auditoria']) {
    test(`axe ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await scan(page, path);
    });
  }
});

test.describe('Control · equipo SHINOVARE', () => {
  test.use({ storageState: authFile('platform') });
  for (const path of ['/control/prospectos', '/control/simulador']) {
    test(`axe ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await scan(page, path);
    });
  }
});
