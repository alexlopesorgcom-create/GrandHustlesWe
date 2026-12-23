import { expect, test, type Page } from '@playwright/test';
import { authFile, watchErrors } from './helpers';

/**
 * Phone layout, run by the "mobile" project (Pixel 7 emulation: 412 × 915, touch).
 * Checks that nothing overflows sideways, that the menus work with touch and keyboard, and that
 * the main journeys (compose a bouquet, reach checkout, run the shop from Control) fit a phone.
 */

/**
 * Compares against the device width, not window.innerWidth: when content overflows, mobile Chrome
 * widens the layout viewport and zooms the page out, so innerWidth grows with the overflow.
 */
async function expectNoSideScroll(page: Page) {
  const device = page.viewportSize()?.width ?? 0;
  const { scroll, inner } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
  expect(inner, `la página se diseña a ${inner}px en una pantalla de ${device}px: algo desborda y el navegador la reduce`).toBe(device);
  expect(scroll, `el documento mide ${scroll}px en una pantalla de ${device}px`).toBeLessThanOrEqual(device);
}

test.describe('sitio en el teléfono', () => {
  for (const path of ['/es?intro=0', '/en?intro=0', '/lab', '/en/lab', '/signature', '/lab/flora', '/control/login']) {
    test(`sin desplazamiento lateral: ${path}`, async ({ page }) => {
      const w = watchErrors(page);
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await expectNoSideScroll(page);
      w.expectNone();
    });
  }

  test('menú: se abre con el dedo, se cierra con Escape y devuelve el foco', async ({ page }) => {
    const w = watchErrors(page);
    await page.goto('/es?intro=0');
    const button = page.getByRole('button', { name: 'Menú' });
    const plans = page.locator('#site-menu').getByRole('link', { name: 'Planes' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(plans).toBeHidden();

    await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(plans).toBeVisible();
    // The name stays "Menú" while open; the expanded state says it is open.
    await expect(button).toHaveAccessibleName('Menú');

    await plans.focus();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
    await expect(plans).toBeHidden();

    // A link in the menu takes you there and closes the menu.
    await button.tap();
    await plans.tap();
    await expect(page).toHaveURL(/#planes$/);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    w.expectNone();
  });

  test('menu in English', async ({ page }) => {
    await page.goto('/en?intro=0');
    const button = page.getByRole('button', { name: 'Menu', exact: true });
    await button.tap();
    await expect(page.locator('#site-menu').getByRole('link', { name: 'Plans' })).toBeVisible();
  });
});

test.describe('Atelier Flora en el teléfono', () => {
  test('componer un ramo y llegar al pedido', async ({ page }) => {
    const w = watchErrors(page);
    await page.goto('/lab/flora');
    const box = page.getByRole('complementary', { name: 'Resumen del ramo' });
    const stems = async () => Number((await box.textContent())?.match(/(\d+)\s*tallos/)?.[1] ?? NaN);
    const before = await stems();

    const add = page.locator('#flora-flowers button[aria-label^="Añadir una "]:not([disabled])').first();
    await add.scrollIntoViewIfNeeded();
    await add.tap();
    await expect.poll(stems).toBe(before + 1);
    await expect(page.locator('.flora-stage__svg [data-stem]')).toHaveCount(before + 1);

    await page.getByRole('button', { name: 'Continuar al pedido' }).tap();
    const name = page.getByRole('textbox', { name: 'Nombre', exact: true });
    await expect(name).toBeVisible();
    await expectNoSideScroll(page);

    // Touch targets in the checkout are at least 44 px tall.
    const confirm = page.getByRole('button', { name: /Confirmar pedido/ });
    const box2 = await confirm.boundingBox();
    expect(box2?.height ?? 0).toBeGreaterThanOrEqual(44);
    w.expectNone();
  });
});

test.describe('Control en el teléfono', () => {
  test.use({ storageState: authFile('owner') });

  test('menú del panel: abrir, navegar y cerrar con Escape', async ({ page }) => {
    const w = watchErrors(page);
    await page.goto('/control');
    const button = page.getByRole('button', { name: 'Menú' });
    const nav = page.getByRole('navigation', { name: 'Secciones de Control' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();

    await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toBeVisible();
    await nav.getByRole('link', { name: 'Productos e inventario' }).focus();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();

    await button.tap();
    await nav.getByRole('link', { name: 'Pedidos' }).tap();
    await expect(page).toHaveURL(/\/control\/pedidos$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeVisible();
    await expectNoSideScroll(page);
    w.expectNone();
  });

  for (const path of ['/control', '/control/productos', '/control/editor', '/control/reportes', '/control/integraciones', '/control/ajustes', '/control/equipo', '/control/auditoria']) {
    test(`sin desplazamiento lateral: ${path}`, async ({ page }) => {
      const w = watchErrors(page);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSideScroll(page);
      w.expectNone();
    });
  }
});

test.describe('Control en el teléfono · equipo SHINOVARE', () => {
  test.use({ storageState: authFile('platform') });
  for (const path of ['/control/prospectos', '/control/simulador']) {
    test(`sin desplazamiento lateral: ${path}`, async ({ page }) => {
      const w = watchErrors(page);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSideScroll(page);
      w.expectNone();
    });
  }
});
