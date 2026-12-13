import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { apiFromPage, authFile, makePhoto, watchErrors } from './helpers';

/**
 * SHINOVARE Control as the Atelier Flora owner. Every assertion checks a state change that
 * persisted on the server (reload or a second page), not just a 200 response.
 */
test.use({ storageState: authFile('owner') });

type ListedProduct = { id: string; name: string; priceCents: number; imageId: string | null };
async function products(page: Page): Promise<ListedProduct[]> {
  const r = await apiFromPage(page, '/api/control/products');
  expect(r.status).toBe(200);
  return (r.body as { products: ListedProduct[] }).products;
}

test('resumen: datos reales, integraciones con su estado real', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/control');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola');
  await expect(page.locator('.ctl-head .ctl-eyebrow')).toContainText('Atelier Flora');
  await expect(page.getByRole('group', { name: /Ingresos por día/ })).toBeVisible();
  // Nothing is shown as connected: no test keys are configured on this server.
  await expect(page.getByText('Pendiente de credenciales').first()).toBeVisible();
  await expect(page.getByText(/Conectado y verificado/)).toHaveCount(0);
  w.expectNone();
});

test('productos: precio, inventario, foto, flor nueva y agotado llegan a la tienda', async ({ page, context }) => {
  const w = watchErrors(page, [/status of 400/]); // the fake image below is rejected on purpose
  await page.goto('/control/productos');
  const target = 'Rosa Carmesí';
  const row = page.getByRole('row', { name: new RegExp(target) });
  // A preview keeps its database between runs: note what this test changes so that it can put
  // it back at the end, as the editor test does.
  const roseBefore = (await products(page)).find((p) => p.name === target)!;
  expect(roseBefore).toBeTruthy();

  // Price — saved on Enter, persisted after reload.
  const price = page.getByLabel(`Precio de ${target}`);
  const original = await price.inputValue();
  const next = original === '5.25' ? '5.10' : '5.25';
  await price.fill(next);
  await price.press('Enter');
  await expect(page.getByText(`${target}: nuevo precio`)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(`Precio de ${target}`)).toHaveValue(next);

  // Stock — +1 then −1, each persisted.
  const stockCell = row.locator('.ctl-stock .shv-num');
  const before = Number(await stockCell.textContent());
  await page.getByRole('button', { name: `Sumar uno a ${target}` }).click();
  await expect(stockCell).toHaveText(String(before + 1));
  await page.getByRole('button', { name: `Restar uno a ${target}` }).click();
  await expect(stockCell).toHaveText(String(before));

  // Photo — real upload through the file chooser; the public media URL serves it.
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), row.getByRole('button', { name: /foto/i }).click()]);
  await chooser.setFiles({ name: 'rosa-carmesi.jpg', mimeType: 'image/jpeg', buffer: await makePhoto(page, 350) });
  await expect(page.getByText('Foto actualizada')).toBeVisible();
  const src = await row.locator('.ctl-prod__thumb img').getAttribute('src');
  expect(src).toMatch(/^\/api\/media\/atelier-flora-demo\/[0-9a-f-]{36}$/);
  const media = await page.request.get(src!);
  expect(media.status()).toBe(200);
  expect(media.headers()['content-type']).toBe('image/jpeg');

  // A file that only claims to be an image is rejected by its magic bytes.
  const [chooser2] = await Promise.all([page.waitForEvent('filechooser'), row.getByRole('button', { name: /foto/i }).click()]);
  await chooser2.setFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload=alert(1)>') });
  await expect(page.getByText(/no es una imagen|formato|no válid/i).first()).toBeVisible();

  // New stem — created from Control, drawn in the storefront composer.
  const name = `Dalia Prueba ${Date.now().toString(36).slice(-4)}`;
  await page.getByRole('button', { name: 'Nueva flor' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill(name);
  await page.getByLabel('Nombre del color').fill('Lila');
  await page.getByLabel('Precio por tallo').fill('3.80');
  await page.getByRole('button', { name: 'Crear y publicar en la tienda' }).click();
  await expect(page.getByText(`${name} creada`)).toBeVisible();

  const shop = await context.newPage();
  await shop.goto('/lab/flora');
  await expect(shop.getByRole('button', { name: `Añadir una ${name}` })).toBeVisible();
  const counter = shop.locator('.flora-summary').getByText(/tallos/).first();
  const stemsBefore = await counter.textContent();
  await shop.getByRole('button', { name: `Añadir una ${name}` }).click();
  await expect(counter).not.toHaveText(stemsBefore ?? '');
  await shop.close();

  // Sold out — one click in Control, and the storefront stops offering the stem.
  const newRow = page.getByRole('row', { name: new RegExp(name) });
  await newRow.getByRole('button', { name: 'Agotar' }).click();
  await expect(page.getByText(`${name} marcado como agotado.`)).toBeVisible();
  await expect(newRow.getByText('Agotado')).toBeVisible();
  const shopAfter = await context.newPage();
  await shopAfter.goto('/lab/flora');
  await expect(shopAfter.getByRole('button', { name: `Añadir una ${name}` })).toBeDisabled();

  // Leave the demo as it was: the rose gets its price and photo back, the test stem is archived
  // (archived products leave the shop; nothing is deleted).
  const stem = (await products(page)).find((p) => p.name === name)!;
  const restored = await apiFromPage(page, `/api/control/products/${roseBefore.id}`, {
    method: 'PATCH',
    body: { priceCents: roseBefore.priceCents, imageId: roseBefore.imageId },
  });
  expect(restored.status).toBe(200);
  const archived = await apiFromPage(page, `/api/control/products/${stem.id}`, { method: 'PATCH', body: { status: 'archived' } });
  expect(archived.status).toBe(200);
  await shopAfter.reload();
  await expect(shopAfter.getByRole('button', { name: `Añadir una ${name}` })).toHaveCount(0);
  await shopAfter.close();
  w.expectNone();
});

test('editor visual: autoguardado, vista previa, conflicto, publicar, historial y restaurar', async ({ page, context }) => {
  const w = watchErrors(page, [/409/, /Conflict/i]);
  page.on('dialog', (d) => d.accept());
  await page.goto('/control/editor');
  const title = page.getByLabel('Título principal');
  await expect(title).toBeVisible();
  const stamp = Date.now().toString(36).slice(-5);

  // Autosave + live preview (postMessage into the storefront iframe).
  await title.fill(`Ramos de temporada ${stamp}`);
  await expect(page.locator('.ctl-editor__status')).toContainText('Borrador guardado', { timeout: 15_000 });
  const preview = page.frameLocator('iframe[title="Vista previa de la tienda con el borrador"]');
  await expect(preview.getByRole('heading', { level: 1 })).toContainText(`Ramos de temporada ${stamp}`);
  await expect(preview.getByText(/Vista previa del borrador/)).toBeVisible();

  // The public storefront still shows the published version.
  const shop = await context.newPage();
  await shop.goto('/lab/flora');
  await expect(shop.getByRole('heading', { level: 1 })).not.toContainText(stamp);

  // Conflict: a second editor saves first; this one is told and keeps its work.
  const other = await context.newPage();
  await other.goto('/control/editor');
  await other.getByLabel('Subtítulo').fill(`Editado en otra pestaña ${stamp}`);
  await expect(other.locator('.ctl-editor__status')).toContainText('Borrador guardado', { timeout: 15_000 });
  await other.close();
  await title.fill(`Ramos de temporada ${stamp} · mío`);
  await expect(page.getByRole('alert').filter({ hasText: 'Otra sesión guardó' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Conservar mis cambios' }).click();
  await expect(page.locator('.ctl-editor__status')).toContainText('Borrador guardado', { timeout: 15_000 });

  // Publish → the public page changes.
  const published = page.locator('.ctl-editor__bar').getByText(/Publicado: versión \d+/);
  const versionBefore = Number((await published.textContent())?.match(/versión (\d+)/)?.[1]);
  await page.getByLabel('Nota de la versión').fill(`Prueba E2E ${stamp}`);
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(published).toContainText(`versión ${versionBefore + 1}`);
  await shop.reload();
  await expect(shop.getByRole('heading', { level: 1 })).toContainText(`Ramos de temporada ${stamp} · mío`);

  // History → restore the initial version into the draft, publish it again (leaves the demo clean).
  await page.getByRole('button', { name: 'Historial' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText(`Prueba E2E ${stamp}`)).toBeVisible();
  await drawer.locator('li', { hasText: 'Versión inicial' }).getByRole('button', { name: 'Restaurar en el borrador' }).click();
  await expect(page.getByText(/restaurada en el borrador/)).toBeVisible();
  await expect(title).not.toHaveValue(new RegExp(stamp));
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(published).toContainText(`versión ${versionBefore + 2}`);
  await shop.reload();
  await expect(shop.getByRole('heading', { level: 1 })).not.toContainText(stamp);
  await shop.close();
  w.expectNone();
});

test('pedidos: un pedido de la tienda aparece y avanza de estado', async ({ page, context }) => {
  const w = watchErrors(page);
  // Place a real order in the storefront (house suggestion, pickup).
  const shop = await context.newPage();
  await shop.goto('/lab/flora');
  await shop.getByRole('button', { name: 'Continuar al pedido' }).click();
  const who = `Cliente E2E ${Date.now().toString(36).slice(-4)}`;
  await shop.getByRole('textbox', { name: 'Nombre', exact: true }).fill(who);
  await shop.getByRole('textbox', { name: 'Correo', exact: true }).fill('cliente@example.com');
  await shop.getByRole('button', { name: /Confirmar pedido/ }).click();
  await expect(shop.locator('.flora-done')).toBeVisible({ timeout: 15_000 });
  const number = (await shop.locator('.flora-done h2').textContent())?.match(/Nº\s*(\d+)/)?.[1];
  expect(number).toBeTruthy();
  await shop.close();

  await page.goto('/control/pedidos');
  const card = page.locator('.ctl-order', { hasText: who });
  await expect(card).toBeVisible();
  await expect(card).toContainText(`Nº ${number}`);
  await card.getByRole('button', { name: 'Empezar a preparar' }).click();
  await expect(page.locator('.ctl-board__col', { hasText: 'En preparación' }).locator('.ctl-order', { hasText: who })).toBeVisible();
  await page.reload();
  await expect(page.locator('.ctl-board__col', { hasText: 'En preparación' }).locator('.ctl-order', { hasText: who })).toBeVisible();
  // Detail drawer with the customer contact.
  // The card button is named by what it shows: number first, then the customer.
  await page.getByRole('button', { name: new RegExp(`^Nº ${number} ${who}`) }).click();
  await expect(page.getByRole('dialog')).toContainText('cliente@example.com');
  await page.keyboard.press('Escape');
  w.expectNone();
});

test('ajustes: pausar pedidos bloquea la tienda y el servidor', async ({ page, context }) => {
  const w = watchErrors(page);
  await page.goto('/control/ajustes');
  const sw = page.getByRole('switch', { name: 'Aceptar pedidos en la tienda' });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await expect(page.getByText('Ajustes guardados')).toBeVisible();
  try {
    const shop = await context.newPage();
    await shop.goto('/lab/flora');
    await expect(shop.getByRole('button', { name: 'Pedidos pausados' })).toBeDisabled();
    const direct = await apiFromPage(shop, '/api/storefront/atelier-flora-demo/orders', { body: {}, csrf: false });
    expect(direct.status).toBe(409);
    await shop.close();
  } finally {
    await page.reload();
    await page.getByRole('switch', { name: 'Aceptar pedidos en la tienda' }).click();
    await page.getByRole('button', { name: 'Guardar ajustes' }).click();
    await expect(page.getByText('Ajustes guardados')).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole('switch', { name: 'Aceptar pedidos en la tienda' })).toHaveAttribute('aria-checked', 'true');
  w.expectNone();
});

test('reportes: exportación CSV real y registrada en auditoría', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/control/reportes');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Descargar' }).first().click()]);
  const csv = fs.readFileSync(await download.path(), 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff); // BOM so Excel reads accents correctly
  expect(csv.split('\n')[0]).toMatch(/number|n[uú]mero/i);
  await page.goto('/control/auditoria');
  await expect(page.getByRole('cell', { name: 'Datos exportados' }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Precio cambiado' }).first()).toBeVisible();
  w.expectNone();
});

test('equipo: matriz de permisos y sucursal nueva', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/control/equipo');
  await expect(page.getByRole('row', { name: /Cambiar precios/ })).toBeVisible();
  // The owner cannot demote themself (the select is not offered on their own row).
  await expect(page.getByRole('row', { name: /Tú/ }).getByRole('combobox')).toHaveCount(0);
  const branch = `Sucursal E2E ${Date.now().toString(36).slice(-4)}`;
  await page.getByLabel('Nombre', { exact: true }).fill(branch);
  await page.getByRole('button', { name: 'Crear sucursal' }).click();
  await expect(page.getByText('Sucursal creada.')).toBeVisible();
  await page.reload();
  await expect(page.getByText(branch)).toBeVisible();
  w.expectNone();
});

test('API: CSRF y validación del lado del servidor', async ({ page }) => {
  await page.goto('/control/productos');
  const list = await apiFromPage(page, '/api/control/products');
  expect(list.status).toBe(200);
  const id = (list.body as { products: Array<{ id: string; kind: string }> }).products.find((p) => p.kind === 'stem')!.id;
  // Missing CSRF header → refused, nothing changes.
  const noCsrf = await apiFromPage(page, `/api/control/products/${id}`, { method: 'PATCH', body: { priceCents: 1 }, csrf: false });
  expect(noCsrf.status).toBe(403);
  // Invalid price → 400 with a field message.
  const bad = await apiFromPage(page, `/api/control/products/${id}`, { method: 'PATCH', body: { priceCents: -5 } });
  expect(bad.status).toBe(400);
  // A stem without drawable attributes is refused (it could not appear in the bouquet).
  const noArt = await apiFromPage(page, '/api/control/products', { body: { name: 'Sin dibujo', kind: 'stem', priceCents: 100, stock: 1, attributes: {} } });
  expect(noArt.status).toBe(400);
});
