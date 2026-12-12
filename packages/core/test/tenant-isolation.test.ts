/**
 * PROOF OF TENANT ISOLATION (directive §09): a business cannot read, modify or delete
 * another business's data — enforced by the service layer AND by Postgres row-level security.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withTenant, type Database } from '@shinovare/database';
import {
  adjustStock, createProduct, deleteProduct, exportCsv, getMedia, getOrder, getProduct, listAudit, listLeads,
  listOrders, listProducts, publishPage, saveMedia, updateOrderStatus, updateProduct, createStorefrontOrder,
  publicContext, getTenantBySlug, getStoreSettings, pricingRules, runIsolationProbe, listTeam, switchTenant, login,
  NotFoundError, ForbiddenError, type TenantContext,
} from '../src/index';
import { ctxFor, DEMO, PASSWORD, setupDemoDb, tenantId } from './helpers';

let db: Database;
let flora: TenantContext;
let bodega: TenantContext;
let floraProductId: string;
let bodegaProductId: string;
let floraOrderId: string;

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);

beforeAll(async () => {
  db = await setupDemoDb();
  flora = await ctxFor(db, DEMO.users.floraOwner);
  bodega = await ctxFor(db, DEMO.users.bodegaOwner);
  floraProductId = (await listProducts(db, flora))[0]!.id;
  bodegaProductId = (await listProducts(db, bodega))[0]!.id;
  const tenant = (await getTenantBySlug(db, DEMO.floraSlug))!;
  const settings = await getStoreSettings(db, tenant.id);
  const { order } = await createStorefrontOrder(
    db,
    publicContext(tenant),
    {
      idempotencyKey: 'isolation-test-order-0001',
      items: [{ productId: floraProductId, quantity: 1 }],
      fulfillment: 'pickup',
      customer: { name: 'Cliente Prueba', email: 'cliente@example.test' },
    },
    pricingRules(settings),
  );
  floraOrderId = order.id;
});
afterAll(() => db.close());

describe('service layer: cross-tenant access is indistinguishable from "not found"', () => {
  it('lists only the caller tenant products', async () => {
    const ids = (await listProducts(db, flora)).map((p) => p.id);
    expect(ids).toContain(floraProductId);
    expect(ids).not.toContain(bodegaProductId);
  });

  it('cannot READ another tenant product by id', async () => {
    await expect(getProduct(db, flora, bodegaProductId)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('cannot MODIFY another tenant product (price unchanged)', async () => {
    const before = await getProduct(db, bodega, bodegaProductId);
    await expect(updateProduct(db, flora, bodegaProductId, { priceCents: 1 })).rejects.toBeInstanceOf(NotFoundError);
    await expect(adjustStock(db, flora, bodegaProductId, { delta: -1 })).rejects.toBeInstanceOf(NotFoundError);
    const after = await getProduct(db, bodega, bodegaProductId);
    expect(after.priceCents).toBe(before.priceCents);
    expect(after.stock).toBe(before.stock);
  });

  it('cannot DELETE another tenant product', async () => {
    await expect(deleteProduct(db, flora, bodegaProductId)).rejects.toBeInstanceOf(NotFoundError);
    expect((await getProduct(db, bodega, bodegaProductId)).id).toBe(bodegaProductId);
  });

  it('cannot read or change another tenant orders', async () => {
    expect(await listOrders(db, bodega)).toHaveLength(0);
    await expect(getOrder(db, bodega, floraOrderId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateOrderStatus(db, bodega, floraOrderId, 'cancelled')).rejects.toBeInstanceOf(NotFoundError);
    expect((await getOrder(db, flora, floraOrderId)).status).toBe('received');
  });

  it('cannot reference another tenant category when creating a product', async () => {
    const floraCategory = (await withTenant(db, flora.tenantId, (tx) => tx.query<{ id: string }>('select id from categories limit 1'))).rows[0]!.id;
    await expect(
      createProduct(db, bodega, { name: 'Intruso', priceCents: 100, categoryId: floraCategory }),
    ).rejects.toThrow(/no existe en este negocio/);
  });

  it('cannot fetch another tenant media', async () => {
    const media = await saveMedia(db, flora, PNG, 'test');
    expect((await getMedia(db, flora.tenantId, media.id)).contentType).toBe('image/png');
    await expect(getMedia(db, bodega.tenantId, media.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('cannot publish another tenant page', async () => {
    await expect(publishPage(db, bodega, 'home')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('audit log and exports only contain the caller tenant data', async () => {
    const audit = await listAudit(db, bodega);
    expect(audit.every((a) => a.entityId !== floraOrderId)).toBe(true);
    const csv = await exportCsv(db, bodega, 'orders');
    expect(csv.csv.split('\r\n').filter(Boolean)).toHaveLength(1); // header only
  });

  it('team listing never reveals members of other tenants', async () => {
    const team = await listTeam(db, bodega);
    expect(team.map((m) => m.email)).toEqual([DEMO.users.bodegaOwner]);
  });

  it('a session cannot switch into a tenant without membership', async () => {
    const { session } = await login(db, { email: DEMO.users.bodegaOwner, password: PASSWORD });
    await expect(switchTenant(db, session, flora.tenantId)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('merchant tenants cannot read SHINOVARE leads (platform-only permission)', async () => {
    await expect(listLeads(db, flora)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('database layer: row-level security holds even when application code is wrong', () => {
  it('a query WITHOUT a tenant filter only returns the scoped tenant rows', async () => {
    const r = await withTenant(db, bodega.tenantId, (tx) => tx.query<{ tenant_id: string }>('select tenant_id from products'));
    expect(r.rows.length).toBeGreaterThan(0);
    expect(new Set(r.rows.map((x) => x.tenant_id))).toEqual(new Set([bodega.tenantId]));
  });

  it('writing a row tagged with another tenant id is rejected by Postgres', async () => {
    await expect(
      withTenant(db, bodega.tenantId, (tx) =>
        tx.query(`insert into products (tenant_id, name, slug, price_cents) values ($1,'x','x-rls',1)`, [flora.tenantId]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('moving a row into another tenant is rejected', async () => {
    await expect(
      withTenant(db, bodega.tenantId, (tx) => tx.query(`update products set tenant_id = $1`, [flora.tenantId])),
    ).rejects.toThrow(/row-level security/);
  });

  it('unfiltered UPDATE/DELETE cannot touch other tenants', async () => {
    const floraCount = (await listProducts(db, flora)).length;
    const del = await withTenant(db, bodega.tenantId, (tx) => tx.query(`delete from order_items`));
    expect(del.rowCount).toBe(0);
    await withTenant(db, bodega.tenantId, (tx) => tx.query(`update products set price_cents = price_cents`));
    expect((await listProducts(db, flora)).length).toBe(floraCount);
  });

  it('with no tenant context, the application role sees nothing', async () => {
    const r = await db.transaction(async (tx) => {
      await tx.query('set local role shinovare_app');
      return tx.query('select * from products');
    });
    expect(r.rows).toHaveLength(0);
  });

  it('the live probe used by the public demo reports every attack as blocked', async () => {
    const results = await runIsolationProbe(db, bodega.tenantId, flora.tenantId);
    expect(results).toHaveLength(4);
    expect(results.every((r) => r.blocked)).toBe(true);
  });

  it('tenant ids are validated before reaching SQL', async () => {
    const floraId = await tenantId(db, DEMO.floraSlug);
    expect(floraId).toMatch(/^[0-9a-f-]{36}$/);
    await expect(withTenant(db, `${floraId}' or '1'='1`, async () => 1)).rejects.toThrow(/UUID/);
  });
});
