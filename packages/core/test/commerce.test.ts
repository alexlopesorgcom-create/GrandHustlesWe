import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '@shinovare/database';
import {
  applyPaymentEvent, createStorefrontOrder, getProduct, getStoreSettings, getTenantBySlug, listProducts, listPublicCatalog,
  nextPaymentStatus, pricingRules, publicContext, quoteFlora, updateOrderStatus, ConflictError, ValidationError,
  allowedOrderTransitions, beginWebhookEvent, finishWebhookEvent, saveConfiguration, getConfiguration, suggestFloraComposition,
  salesSummary, utcToZonedLocal, zonedToUtc,
  type FloraCatalogItem, type OrderPricingRules, type TenantContext,
} from '../src/index';
import { ctxFor, DEMO, setupDemoDb } from './helpers';

let db: Database;
let pub: TenantContext;
let owner: TenantContext;
let rules: OrderPricingRules;
let catalog: FloraCatalogItem[];
let n = 0;
const key = () => `test-key-${Date.now()}-${n++}-abcdefgh`;

beforeAll(async () => {
  db = await setupDemoDb();
  const t = (await getTenantBySlug(db, DEMO.floraSlug))!;
  pub = publicContext(t);
  owner = await ctxFor(db, DEMO.users.floraOwner);
  rules = pricingRules(await getStoreSettings(db, t.id));
  catalog = (await listPublicCatalog(db, t.id)) as unknown as FloraCatalogItem[];
});
afterAll(() => db.close());

const stem = (name: string) => catalog.find((c) => c.name === name)!;

describe('storefront orders', () => {
  it('prices are computed by the server, never taken from the client', async () => {
    const rose = stem('Rosa Rubor');
    const { order } = await createStorefrontOrder(
      db, pub,
      { idempotencyKey: key(), items: [{ productId: rose.id, quantity: 3, priceCents: 1 } as never], fulfillment: 'pickup', customer: { name: 'Ana', phone: '+1 555 0100' } },
      rules,
    );
    expect(order.subtotalCents).toBe(rose.priceCents * 3);
    expect(order.totalCents).toBe(order.subtotalCents);
  });

  it('delivery adds the zone fee from settings and requires an address', async () => {
    const rose = stem('Rosa Porcelana');
    await expect(
      createStorefrontOrder(db, pub, { idempotencyKey: key(), items: [{ productId: rose.id, quantity: 1 }], fulfillment: 'delivery', customer: { name: 'Ana', phone: '5550100' } }, rules),
    ).rejects.toBeInstanceOf(ValidationError);
    const { order } = await createStorefrontOrder(
      db, pub,
      { idempotencyKey: key(), items: [{ productId: rose.id, quantity: 1 }], fulfillment: 'delivery', deliveryAddress: 'Calle Ficticia 123', deliveryZoneId: 'media', customer: { name: 'Ana', email: 'ana@example.test' } },
      rules,
    );
    expect(order.deliveryCents).toBe(1400);
    expect(order.totalCents).toBe(rose.priceCents + 1400);
  });

  it('the same idempotency key returns the original order and does not double-charge stock', async () => {
    const tulip = stem('Tulipán Ciruela');
    const before = (await getProduct(db, owner, tulip.id)).stock;
    const k = key();
    const input = { idempotencyKey: k, items: [{ productId: tulip.id, quantity: 2 }], fulfillment: 'pickup', customer: { name: 'Leo', email: 'leo@example.test' } };
    const first = await createStorefrontOrder(db, pub, input, rules);
    const second = await createStorefrontOrder(db, pub, input, rules);
    expect(second.replayed).toBe(true);
    expect(second.order.id).toBe(first.order.id);
    expect((await getProduct(db, owner, tulip.id)).stock).toBe(before - 2);
  });

  it('refuses to oversell and leaves stock untouched', async () => {
    const orchid = stem('Orquídea Luna');
    const stock = (await getProduct(db, owner, orchid.id)).stock;
    await expect(
      createStorefrontOrder(db, pub, { idempotencyKey: key(), items: [{ productId: orchid.id, quantity: stock + 1 }], fulfillment: 'pickup', customer: { name: 'Sol', phone: '5550100' } }, rules),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await getProduct(db, owner, orchid.id)).stock).toBe(stock);
  });

  it('concurrent orders for the last units: exactly one wins', async () => {
    const peony = stem('Peonía Coral');
    const stock = (await getProduct(db, owner, peony.id)).stock;
    const mk = () =>
      createStorefrontOrder(db, pub, { idempotencyKey: key(), items: [{ productId: peony.id, quantity: stock }], fulfillment: 'pickup', customer: { name: 'Max', phone: '5550100' } }, rules);
    const results = await Promise.allSettled([mk(), mk(), mk()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await getProduct(db, owner, peony.id)).stock).toBe(0);
  });

  it('cancelling an order restocks its items; fulfilment follows the state machine', async () => {
    const calla = stem('Cala Medianoche');
    const before = (await getProduct(db, owner, calla.id)).stock;
    const { order } = await createStorefrontOrder(db, pub, { idempotencyKey: key(), items: [{ productId: calla.id, quantity: 2 }], fulfillment: 'pickup', customer: { name: 'Eva', phone: '5550100' } }, rules);
    await expect(updateOrderStatus(db, owner, order.id, 'completed')).rejects.toBeInstanceOf(ConflictError);
    expect(allowedOrderTransitions('ready', 'pickup')).not.toContain('out_for_delivery');
    await updateOrderStatus(db, owner, order.id, 'cancelled');
    expect((await getProduct(db, owner, calla.id)).stock).toBe(before);
  });
});

describe('payment reconciliation', () => {
  it('state machine never regresses a paid order and flags amount mismatches', () => {
    const order = { totalCents: 5000, currency: 'USD' };
    expect(nextPaymentStatus('unpaid', { kind: 'checkout_started' }, order).status).toBe('pending');
    expect(nextPaymentStatus('pending', { kind: 'payment_succeeded', amountCents: 5000, currency: 'usd' }, order).status).toBe('paid');
    expect(nextPaymentStatus('pending', { kind: 'payment_succeeded', amountCents: 4999, currency: 'USD' }, order).status).toBe('amount_mismatch');
    expect(nextPaymentStatus('paid', { kind: 'payment_failed' }, order).status).toBe('paid');
    expect(nextPaymentStatus('paid', { kind: 'checkout_started' }, order).changed).toBe(false);
    expect(nextPaymentStatus('paid', { kind: 'refunded', refundedTotalCents: 1000 }, order).status).toBe('partially_refunded');
    expect(nextPaymentStatus('partially_refunded', { kind: 'refunded', refundedTotalCents: 5000 }, order).status).toBe('refunded');
    expect(nextPaymentStatus('refunded', { kind: 'payment_succeeded', amountCents: 5000, currency: 'USD' }, order).status).toBe('refunded');
    expect(nextPaymentStatus('unpaid', { kind: 'refunded', refundedTotalCents: 5000 }, order).changed).toBe(false);
  });

  it('webhook events are processed exactly once; failed ones can be retried', async () => {
    const rose = stem('Rosa Carmesí');
    const { order } = await createStorefrontOrder(db, pub, { idempotencyKey: key(), items: [{ productId: rose.id, quantity: 1 }], fulfillment: 'pickup', customer: { name: 'Iris', phone: '5550100' } }, rules);
    const event = { provider: 'stripe', eventId: 'evt_test_001', type: 'checkout.session.completed', payloadSha256: 'abc', tenantId: owner.tenantId };
    const first = await beginWebhookEvent(db, event);
    expect(first.duplicate).toBe(false);
    const applied = await applyPaymentEvent(db, owner.tenantId, order.id, { kind: 'payment_succeeded', amountCents: order.totalCents, currency: 'USD' }, { provider: 'stripe', reference: 'cs_test_1' });
    expect(applied.status).toBe('paid');
    await finishWebhookEvent(db, first.id, 'processed');
    expect((await beginWebhookEvent(db, event)).duplicate).toBe(true);

    const failing = { ...event, eventId: 'evt_test_002' };
    const f = await beginWebhookEvent(db, failing);
    await finishWebhookEvent(db, f.id, 'failed', 'boom');
    expect((await beginWebhookEvent(db, failing)).duplicate).toBe(false);
  });
});

describe('Atelier Flora quote', () => {
  it('computes the same subtotal the server will charge and reports issues', () => {
    const wrap = catalog.find((c) => c.kind === 'wrap')!;
    const ribbon = catalog.find((c) => c.kind === 'ribbon')!;
    const rose = stem('Rosa Rubor');
    const fern = stem('Helecho Bosque');
    const q = quoteFlora(catalog, { stems: [{ productId: rose.id, quantity: 5 }, { productId: fern.id, quantity: 3 }], wrapId: wrap.id, ribbonId: ribbon.id, card: { to: 'Ana', message: 'Feliz día', from: 'Leo' } }, { designFeeCents: 1200 });
    expect(q.ok).toBe(true);
    expect(q.stemCount).toBe(8);
    const card = catalog.find((c) => c.kind === 'card')!;
    expect(q.subtotalCents).toBe(rose.priceCents * 5 + fern.priceCents * 3 + wrap.priceCents + ribbon.priceCents + card.priceCents + 1200);
  });

  it('flags too few stems, missing wrap and stock shortages', () => {
    const orchid = stem('Orquídea Luna');
    const q = quoteFlora(catalog, { stems: [{ productId: orchid.id, quantity: 2 }], wrapId: null, ribbonId: null, card: null }, { designFeeCents: 0 });
    expect(q.ok).toBe(false);
    expect(q.issues.map((i) => i.code).sort()).toEqual(['missing_wrap', 'too_few_stems']);
    const q2 = quoteFlora(catalog, { stems: [{ productId: orchid.id, quantity: 60 }], wrapId: null, ribbonId: null, card: null }, { designFeeCents: 0 });
    expect(q2.issues.some((i) => i.code === 'insufficient_stock')).toBe(true);
  });

  it('saved compositions round-trip by short code and reject oversized payloads', async () => {
    const { code } = await saveConfiguration(db, owner.tenantId, 'bouquet', { stems: [], wrapId: null });
    expect((await getConfiguration(db, owner.tenantId, code)).data).toEqual({ stems: [], wrapId: null });
    await expect(saveConfiguration(db, owner.tenantId, 'bouquet', { blob: 'x'.repeat(9000) })).rejects.toBeInstanceOf(ValidationError);
    await expect(getConfiguration(db, owner.tenantId, '../../etc')).rejects.toThrow();
  });

  it('the house suggestion is orderable as-is and skips sold-out items', () => {
    const fresh = catalog.map((c) => ({ ...c }));
    const suggestion = suggestFloraComposition(fresh);
    const q = quoteFlora(fresh, suggestion, { designFeeCents: 1200 });
    expect(q.ok).toBe(true);
    expect(q.stemCount).toBe(17);
    // sell out the first peony: the suggestion falls back to the next peony in stock, never a sold-out one
    const peonies = fresh.filter((c) => c.kind === 'stem' && (c.attributes as { species: string }).species === 'peony');
    peonies[0]!.stock = 0;
    const s2 = suggestFloraComposition(fresh);
    expect(s2.stems.some((s) => s.productId === peonies[0]!.id)).toBe(false);
    for (const p of peonies) p.stock = 0;
    const s3 = suggestFloraComposition(fresh);
    expect(quoteFlora(fresh, s3, { designFeeCents: 1200 }).ok).toBe(true);
    expect(s3.stems.some((s) => peonies.some((p) => p.id === s.productId))).toBe(false);
  });

  it('catalog exposes stock so the storefront can disable sold-out stems', async () => {
    const products = await listProducts(db, owner);
    expect(products.some((p) => p.kind === 'stem' && p.stock === 0)).toBe(true); // Peonía Coral sold out above
  });
});

describe('store time zone', () => {
  it('the demo shop declares its zone and pickup window', () => {
    expect(rules.timeZone).toBe('America/Chicago');
    expect(rules.pickupHours).toEqual({ open: '10:00', close: '19:00' });
  });

  it('refuses a pickup outside the shop hours, judged on the shop clock', async () => {
    const rose = stem('Rosa Rubor');
    const tz = rules.timeZone!;
    const tomorrow = utcToZonedLocal(new Date(Date.now() + 86_400_000), tz).slice(0, 10);
    const at = (hhmm: string) => zonedToUtc(`${tomorrow}T${hhmm}`, tz).toISOString();
    const order = (scheduledFor: string) =>
      createStorefrontOrder(db, pub, { idempotencyKey: key(), items: [{ productId: rose.id, quantity: 1 }], fulfillment: 'pickup', scheduledFor, customer: { name: 'Ana', phone: '5550100' } }, rules);
    await expect(order(at('08:00'))).rejects.toThrow(/recogida es de 10:00 a 19:00/);
    await expect(order(at('19:30'))).rejects.toBeInstanceOf(ValidationError);
    const { order: ok } = await order(at('11:00'));
    expect(ok.scheduledFor).toBe(at('11:00'));
  });

  it('daily sales use the shop calendar day, not the UTC day', async () => {
    const rose = stem('Rosa Porcelana');
    const tz = rules.timeZone!;
    const { order } = await createStorefrontOrder(
      db, pub, { idempotencyKey: key(), items: [{ productId: rose.id, quantity: 2 }], fulfillment: 'pickup', customer: { name: 'Leo', phone: '5550101' } }, rules,
    );
    // 23:30 yesterday at the shop is already "today" in UTC.
    const yesterday = utcToZonedLocal(new Date(Date.now() - 86_400_000), tz).slice(0, 10);
    await db.query(`update orders set created_at = $1 where id = $2`, [zonedToUtc(`${yesterday}T23:30`, tz).toISOString(), order.id]);
    const local = await salesSummary(db, owner, 3, tz);
    const utc = await salesSummary(db, owner, 3, 'UTC');
    const day = (s: typeof local, d: string) => s.days.find((x) => x.day === d)?.revenueCents ?? 0;
    expect(day(local, yesterday)).toBeGreaterThanOrEqual(order.totalCents);
    expect(day(local, yesterday) - day(utc, yesterday)).toBe(order.totalCents);
  });

  it('a stored setting that became invalid falls back alone; the rest of the store is kept', async () => {
    const t = (await getTenantBySlug(db, DEMO.floraSlug))!;
    const before = await getStoreSettings(db, t.id);
    await db.query(`update tenant_settings set data = data || '{"timeZone":"Mars/Olympus","acceptOrders":false}'::jsonb where tenant_id = $1`, [t.id]);
    const after = await getStoreSettings(db, t.id);
    expect(after.timeZone).toBe('UTC');
    expect(after.acceptOrders).toBe(false); // a paused store stays paused
    expect(after.deliveryZones).toEqual(before.deliveryZones);
    expect(after.designFeeCents).toBe(before.designFeeCents);
    await db.query(`update tenant_settings set data = $2::jsonb where tenant_id = $1`, [t.id, JSON.stringify(before)]);
    expect((await getStoreSettings(db, t.id)).timeZone).toBe(before.timeZone);
  });
});
