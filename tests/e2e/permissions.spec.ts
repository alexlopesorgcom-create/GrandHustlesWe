import { expect, test } from '@playwright/test';
import { apiFromPage, authFile, DEMO_PASSWORD, watchErrors } from './helpers';

test.describe('sin sesión', () => {
  test('Control exige iniciar sesión y conserva el destino', async ({ page }) => {
    await page.goto('/control/productos');
    await expect(page).toHaveURL(/\/control\/login\?next=%2Fcontrol%2Fproductos/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('las API de Control responden 401 sin sesión', async ({ request }) => {
    const r = await request.get('/api/control/products');
    expect(r.status()).toBe(401);
  });

  test('tras iniciar sesión, una redirección externa en ?next= se ignora', async ({ page, baseURL }) => {
    await page.goto('/control/login?next=https://evil.example/');
    await page.getByLabel('Correo').fill('personal@flora.demo.test');
    await page.getByLabel('Contraseña').fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL((u) => u.pathname === '/control');
    expect(page.url()).toBe(`${baseURL}/control`); // stayed on this site
    await expect(page.getByRole('navigation', { name: 'Secciones de Control' })).toBeVisible();
  });

  test('credenciales incorrectas: mensaje genérico, sin revelar si la cuenta existe', async ({ page }) => {
    await page.goto('/control/login');
    await page.getByLabel('Correo').fill('propietaria@flora.demo.test');
    await page.getByLabel('Contraseña').fill('incorrecta-000');
    await page.getByRole('button', { name: 'Entrar' }).click();
    const msg = page.locator('.shv-notice');
    await expect(msg).toBeVisible();
    const text = (await msg.textContent()) ?? '';
    await page.getByLabel('Correo').fill('nadie@example.com');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(msg).toHaveText(text);
  });
});

test.describe('personal de piso', () => {
  test.use({ storageState: authFile('staff') });

  test('ve pedidos e inventario, pero no precios, editor ni ajustes', async ({ page }) => {
    const w = watchErrors(page, [/403/]);
    await page.goto('/control');
    const nav = page.getByRole('navigation', { name: 'Secciones de Control' });
    await expect(nav.getByRole('link', { name: 'Pedidos' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Productos e inventario' })).toBeVisible();
    for (const hidden of ['Editor visual', 'Reportes', 'Ajustes de la tienda', 'Auditoría', 'Integraciones']) {
      await expect(nav.getByRole('link', { name: hidden })).toHaveCount(0);
    }
    await page.goto('/control/editor');
    await expect(page).toHaveURL(/\/control\?denied=1/);
    await expect(page.getByText('Tu rol no tiene acceso a esa sección.')).toBeVisible();

    await page.goto('/control/productos');
    await expect(page.getByLabel(/^Precio de /)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Sumar uno a / }).first()).toBeEnabled();

    // The server enforces the same rules, whatever the UI shows.
    const list = await apiFromPage(page, '/api/control/products');
    const id = (list.body as { products: Array<{ id: string; kind: string }> }).products.find((p) => p.kind === 'stem')!.id;
    const price = await apiFromPage(page, `/api/control/products/${id}`, { method: 'PATCH', body: { priceCents: 1 } });
    expect(price.status).toBe(403);
    const publish = await apiFromPage(page, '/api/control/pages/home/publish', { body: { note: 'x' } });
    expect(publish.status).toBe(403);
    const exportCsv = await page.request.get('/api/control/export/orders');
    expect(exportCsv.status()).toBe(403);
    w.expectNone();
  });
});

test.describe('aislamiento entre negocios', () => {
  test.use({ storageState: authFile('owner') });

  test('la dueña de Flora no puede leer ni tocar datos de otro negocio', async ({ page }) => {
    await page.goto('/control');
    const r = await apiFromPage(page, '/api/demo/isolation');
    expect(r.status).toBe(200);
    const body = r.body as { results: Array<{ test: string; outcome: string; blocked: boolean }> };
    expect(body.results.length).toBeGreaterThan(0);
    for (const c of body.results) expect(c.blocked, `${c.test}: ${c.outcome}`).toBe(true);
    // Switching to a business the user does not belong to is refused.
    const sw = await apiFromPage(page, '/api/auth/switch', { body: { tenantId: '00000000-0000-4000-8000-000000000000' } });
    expect([403, 404]).toContain(sw.status);
  });
});
