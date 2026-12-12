import { z } from 'zod';
import type { Database, Queryable } from '@shinovare/database';
import { withTenant, UUID_RE } from '@shinovare/database';
import { cleanText } from '@shinovare/security';
import { ConflictError, fromZod, isUniqueViolation, NotFoundError, ValidationError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import { audit } from './audit';
import { nextPaymentStatus, type PaymentEvent, type PaymentStatus } from './payments';

export const ORDER_STATUSES = ['received', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  received: 'Recibido',
  preparing: 'En preparación',
  ready: 'Listo',
  out_for_delivery: 'En camino',
  completed: 'Entregado',
  cancelled: 'Cancelado',
};

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  received: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'completed', 'cancelled'],
  out_for_delivery: ['completed'],
  completed: [],
  cancelled: [],
};

export function allowedOrderTransitions(status: OrderStatus, fulfillment: 'pickup' | 'delivery'): OrderStatus[] {
  return TRANSITIONS[status].filter((s) => !(s === 'out_for_delivery' && fulfillment === 'pickup'));
}

export interface OrderItem {
  productId: string | null;
  name: string;
  unitPriceCents: number;
  quantity: number;
  options: Record<string, unknown>;
}

export interface Order {
  id: string;
  number: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentProvider: string | null;
  fulfillment: 'pickup' | 'delivery';
  scheduledFor: string | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  deliveryAddress: string | null;
  deliveryZone: string | null;
  note: string;
  giftMessage: string;
  subtotalCents: number;
  deliveryCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  source: string;
  createdAt: string;
  items: OrderItem[];
}

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre').max(120),
  email: z.string().trim().toLowerCase().email('Correo no válido').max(200).optional().or(z.literal('')),
  phone: z.string().trim().regex(/^[0-9+()\-\s]{7,24}$/, 'Teléfono no válido').optional().or(z.literal('')),
});

export const storefrontOrderSchema = z
  .object({
    idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{16,80}$/, 'Clave de idempotencia no válida'),
    items: z
      .array(z.object({ productId: z.string().regex(UUID_RE), quantity: z.number().int().min(1).max(999) }))
      .min(1, 'El pedido está vacío')
      .max(80),
    fulfillment: z.enum(['pickup', 'delivery']),
    scheduledFor: z.string().datetime({ offset: true }).optional(),
    customer: customerSchema,
    deliveryAddress: z.string().trim().max(300).optional(),
    deliveryZoneId: z.string().trim().max(40).optional(),
    note: z.string().max(500).optional(),
    giftMessage: z.string().max(400).optional(),
    options: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.customer.email && !v.customer.phone)
      ctx.addIssue({ code: 'custom', path: ['customer', 'email'], message: 'Indica un correo o un teléfono de contacto' });
    if (v.fulfillment === 'delivery') {
      if (!v.deliveryAddress || v.deliveryAddress.length < 6)
        ctx.addIssue({ code: 'custom', path: ['deliveryAddress'], message: 'Escribe la dirección de entrega' });
      if (!v.deliveryZoneId) ctx.addIssue({ code: 'custom', path: ['deliveryZoneId'], message: 'Selecciona la zona de entrega' });
    }
  });
export type StorefrontOrderInput = z.infer<typeof storefrontOrderSchema>;

/** Lines computed by the SERVER (fees, design labour…). Never accepted from the client. */
export interface ServerLine {
  name: string;
  unitPriceCents: number;
  quantity: number;
  options?: Record<string, unknown>;
}

export interface OrderPricingRules {
  deliveryZones: Array<{ id: string; name: string; feeCents: number }>;
  taxRateBps: number;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  /** Earliest lead time for scheduled orders, minutes. */
  minLeadMinutes: number;
}

type OrderRow = {
  id: string; number: number; status: OrderStatus; payment_status: PaymentStatus; payment_provider: string | null;
  fulfillment: 'pickup' | 'delivery'; scheduled_for: Date | null; customer_name: string; customer_email: string | null;
  customer_phone: string | null; delivery_address: string | null; delivery_zone: string | null; note: string;
  gift_message: string; subtotal_cents: number; delivery_cents: number; tax_cents: number; total_cents: number;
  currency: string; source: string; created_at: Date;
};

const ORDER_COLUMNS = `id, number, status, payment_status, payment_provider, fulfillment, scheduled_for, customer_name,
  customer_email, customer_phone, delivery_address, delivery_zone, note, gift_message, subtotal_cents, delivery_cents,
  tax_cents, total_cents, currency, source, created_at`;

function mapOrder(r: OrderRow, items: OrderItem[]): Order {
  return {
    id: r.id, number: r.number, status: r.status, paymentStatus: r.payment_status, paymentProvider: r.payment_provider,
    fulfillment: r.fulfillment, scheduledFor: r.scheduled_for ? new Date(r.scheduled_for).toISOString() : null,
    customerName: r.customer_name, customerEmail: r.customer_email, customerPhone: r.customer_phone,
    deliveryAddress: r.delivery_address, deliveryZone: r.delivery_zone, note: r.note, giftMessage: r.gift_message,
    subtotalCents: r.subtotal_cents, deliveryCents: r.delivery_cents, taxCents: r.tax_cents, totalCents: r.total_cents,
    currency: r.currency, source: r.source, createdAt: new Date(r.created_at).toISOString(), items,
  };
}

async function loadOrder(tx: Queryable, tenantId: string, id: string): Promise<Order> {
  if (!UUID_RE.test(id)) throw new NotFoundError('Pedido no encontrado.');
  const r = await tx.query<OrderRow>(`select ${ORDER_COLUMNS} from orders where tenant_id = $1 and id = $2`, [tenantId, id]);
  if (!r.rows[0]) throw new NotFoundError('Pedido no encontrado.');
  const items = await tx.query<{ product_id: string | null; name: string; unit_price_cents: number; quantity: number; options: Record<string, unknown> }>(
    `select product_id, name, unit_price_cents, quantity, options from order_items where tenant_id = $1 and order_id = $2 order by name`,
    [tenantId, id],
  );
  return mapOrder(
    r.rows[0],
    items.rows.map((i) => ({ productId: i.product_id, name: i.name, unitPriceCents: i.unit_price_cents, quantity: i.quantity, options: i.options })),
  );
}

/**
 * Create a storefront order. Prices, fees and taxes are computed here from the database —
 * the client only sends product ids and quantities. Stock is decremented atomically and the
 * idempotency key makes retries (double clicks, flaky networks) return the original order.
 */
export async function createStorefrontOrder(
  db: Database,
  ctx: TenantContext,
  rawInput: unknown,
  rules: OrderPricingRules,
  serverLines: ServerLine[] = [],
): Promise<{ order: Order; replayed: boolean }> {
  const parsed = storefrontOrderSchema.safeParse(rawInput);
  if (!parsed.success) throw fromZod(parsed.error);
  const input = parsed.data;
  if (input.fulfillment === 'pickup' && !rules.pickupEnabled) throw new ValidationError('La recogida en tienda no está disponible.');
  if (input.fulfillment === 'delivery' && !rules.deliveryEnabled) throw new ValidationError('La entrega a domicilio no está disponible.');
  if (input.scheduledFor) {
    const when = new Date(input.scheduledFor).getTime();
    if (when < Date.now() + rules.minLeadMinutes * 60_000 - 60_000)
      throw new ValidationError(`Programa el pedido con al menos ${rules.minLeadMinutes} minutos de anticipación.`, {
        fields: { scheduledFor: 'Horario no disponible' },
      });
  }
  const zone = input.fulfillment === 'delivery' ? rules.deliveryZones.find((z) => z.id === input.deliveryZoneId) : undefined;
  if (input.fulfillment === 'delivery' && !zone) throw new ValidationError('Zona de entrega no válida.', { fields: { deliveryZoneId: 'Zona no válida' } });

  // Merge duplicate lines of the same product.
  const qty = new Map<string, number>();
  for (const it of input.items) qty.set(it.productId, (qty.get(it.productId) ?? 0) + it.quantity);

  const run = () =>
    withTenant(db, ctx.tenantId, async (tx) => {
      const existing = await tx.query<{ id: string }>(`select id from orders where tenant_id = $1 and idempotency_key = $2`, [
        ctx.tenantId,
        input.idempotencyKey,
      ]);
      if (existing.rows[0]) return { order: await loadOrder(tx, ctx.tenantId, existing.rows[0].id), replayed: true };

      const ids = [...qty.keys()];
      const products = await tx.query<{ id: string; name: string; price_cents: number; stock: number; track_inventory: boolean; status: string; currency: string; kind: string }>(
        `select id, name, price_cents, stock, track_inventory, status, currency, kind from products
         where tenant_id = $1 and id = any($2::uuid[]) for update`,
        [ctx.tenantId, ids],
      );
      const byId = new Map(products.rows.map((p) => [p.id, p]));
      const lines: Array<OrderItem> = [];
      for (const [productId, quantity] of qty) {
        const p = byId.get(productId);
        if (!p || p.status !== 'active') throw new ValidationError('Uno de los productos ya no está disponible.', { productId });
        if (p.track_inventory && p.stock < quantity)
          throw new ConflictError(`Sin existencias suficientes de «${p.name}» (disponibles: ${p.stock}).`, { productId, available: p.stock });
        lines.push({ productId, name: p.name, unitPriceCents: p.price_cents, quantity, options: { kind: p.kind } });
      }
      for (const s of serverLines) lines.push({ productId: null, name: s.name, unitPriceCents: s.unitPriceCents, quantity: s.quantity, options: s.options ?? {} });

      const subtotal = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
      const deliveryCents = zone?.feeCents ?? 0;
      const taxCents = Math.round(((subtotal + deliveryCents) * rules.taxRateBps) / 10_000);
      const total = subtotal + deliveryCents + taxCents;

      for (const [productId, quantity] of qty) {
        const p = byId.get(productId)!;
        if (!p.track_inventory) continue;
        const dec = await tx.query(`update products set stock = stock - $3, updated_at = now() where tenant_id = $1 and id = $2 and stock >= $3`, [
          ctx.tenantId,
          productId,
          quantity,
        ]);
        if (!dec.rowCount) throw new ConflictError(`Sin existencias suficientes de «${p.name}».`, { productId });
      }

      const counter = await tx.query<{ value: number }>(
        `insert into tenant_counters (tenant_id, name, value) values ($1, 'order', 1001)
         on conflict (tenant_id, name) do update set value = tenant_counters.value + 1 returning value`,
        [ctx.tenantId],
      );
      const number = counter.rows[0]!.value;
      const o = await tx.query<{ id: string }>(
        `insert into orders (tenant_id, number, fulfillment, scheduled_for, customer_name, customer_email, customer_phone,
           delivery_address, delivery_zone, note, gift_message, subtotal_cents, delivery_cents, tax_cents, total_cents,
           currency, idempotency_key, source)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'storefront') returning id`,
        [
          ctx.tenantId, number, input.fulfillment, input.scheduledFor ?? null, cleanText(input.customer.name, 120),
          input.customer.email || null, input.customer.phone || null,
          input.fulfillment === 'delivery' ? cleanText(input.deliveryAddress ?? '', 300) : null, zone?.name ?? null,
          cleanText(input.note ?? '', 500), cleanText(input.giftMessage ?? '', 400), subtotal, deliveryCents, taxCents, total,
          products.rows[0]?.currency ?? 'USD', input.idempotencyKey,
        ],
      );
      const orderId = o.rows[0]!.id;
      for (const l of lines) {
        await tx.query(
          `insert into order_items (tenant_id, order_id, product_id, name, unit_price_cents, quantity, options) values ($1,$2,$3,$4,$5,$6,$7)`,
          [ctx.tenantId, orderId, l.productId, l.name, l.unitPriceCents, l.quantity, JSON.stringify(l.options)],
        );
        if (l.productId && byId.get(l.productId)?.track_inventory) {
          await tx.query(
            `insert into inventory_movements (tenant_id, product_id, delta, reason, note) values ($1,$2,$3,'sale',$4)`,
            [ctx.tenantId, l.productId, -l.quantity, `Pedido #${number}`],
          );
        }
      }
      await audit(tx, ctx, 'order.created', 'order', orderId, { number, totalCents: total, source: 'storefront' });
      return { order: await loadOrder(tx, ctx.tenantId, orderId), replayed: false };
    });

  try {
    return await run();
  } catch (e) {
    // Two concurrent requests with the same key: the loser re-reads the winner's order.
    if (isUniqueViolation(e)) return run();
    throw e;
  }
}

export async function listOrders(db: Database, ctx: TenantContext, opts: { limit?: number; status?: OrderStatus } = {}): Promise<Order[]> {
  requirePermission(ctx, 'orders.read');
  return withTenant(db, ctx.tenantId, async (tx) => {
    const params: unknown[] = [ctx.tenantId, Math.min(opts.limit ?? 100, 500)];
    let where = 'tenant_id = $1';
    if (opts.status) {
      params.push(opts.status);
      where += ` and status = $3`;
    }
    const r = await tx.query<OrderRow>(`select ${ORDER_COLUMNS} from orders where ${where} order by created_at desc limit $2`, params);
    if (!r.rows.length) return [];
    const items = await tx.query<{ order_id: string; product_id: string | null; name: string; unit_price_cents: number; quantity: number; options: Record<string, unknown> }>(
      `select order_id, product_id, name, unit_price_cents, quantity, options from order_items where tenant_id = $1 and order_id = any($2::uuid[])`,
      [ctx.tenantId, r.rows.map((o) => o.id)],
    );
    const grouped = new Map<string, OrderItem[]>();
    for (const i of items.rows) {
      const list = grouped.get(i.order_id) ?? [];
      list.push({ productId: i.product_id, name: i.name, unitPriceCents: i.unit_price_cents, quantity: i.quantity, options: i.options });
      grouped.set(i.order_id, list);
    }
    return r.rows.map((o) => mapOrder(o, grouped.get(o.id) ?? []));
  });
}

export async function getOrder(db: Database, ctx: TenantContext, id: string): Promise<Order> {
  requirePermission(ctx, 'orders.read');
  return withTenant(db, ctx.tenantId, (tx) => loadOrder(tx, ctx.tenantId, id));
}

/** Public lookup for the confirmation screen: requires both the id and the idempotency key the client created. */
export async function getOrderReceipt(db: Database, tenantId: string, id: string, idempotencyKey: string): Promise<Order> {
  return withTenant(db, tenantId, async (tx) => {
    const order = await loadOrder(tx, tenantId, id);
    const k = await tx.query(`select 1 from orders where tenant_id = $1 and id = $2 and idempotency_key = $3`, [tenantId, id, idempotencyKey]);
    if (!k.rows.length) throw new NotFoundError('Pedido no encontrado.');
    return order;
  });
}

export async function updateOrderStatus(db: Database, ctx: TenantContext, id: string, status: OrderStatus): Promise<Order> {
  requirePermission(ctx, 'orders.write');
  if (!ORDER_STATUSES.includes(status)) throw new ValidationError('Estado no válido.');
  return withTenant(db, ctx.tenantId, async (tx) => {
    const order = await loadOrder(tx, ctx.tenantId, id);
    const allowed = allowedOrderTransitions(order.status, order.fulfillment);
    if (!allowed.includes(status))
      throw new ConflictError(`No se puede pasar de «${ORDER_STATUS_LABELS[order.status]}» a «${ORDER_STATUS_LABELS[status]}».`);
    await tx.query(`update orders set status = $3, updated_at = now() where tenant_id = $1 and id = $2`, [ctx.tenantId, id, status]);
    if (status === 'cancelled') {
      for (const item of order.items) {
        if (!item.productId) continue;
        const r = await tx.query(`update products set stock = stock + $3 where tenant_id = $1 and id = $2 and track_inventory`, [
          ctx.tenantId,
          item.productId,
          item.quantity,
        ]);
        if (r.rowCount)
          await tx.query(
            `insert into inventory_movements (tenant_id, product_id, delta, reason, note, actor_user_id) values ($1,$2,$3,'cancellation',$4,$5)`,
            [ctx.tenantId, item.productId, item.quantity, `Cancelación pedido #${order.number}`, ctx.userId],
          );
      }
    }
    await audit(tx, ctx, 'order.status_changed', 'order', id, { from: order.status, to: status, number: order.number });
    return loadOrder(tx, ctx.tenantId, id);
  });
}

/** Apply a verified provider payment event to an order (called from webhook handlers). */
export async function applyPaymentEvent(
  db: Database,
  tenantId: string,
  orderId: string,
  event: PaymentEvent,
  meta: { provider: string; reference?: string },
): Promise<{ status: PaymentStatus; changed: boolean; reason: string }> {
  return withTenant(db, tenantId, async (tx) => {
    const r = await tx.query<{ payment_status: PaymentStatus; total_cents: number; currency: string; number: number }>(
      `select payment_status, total_cents, currency, number from orders where tenant_id = $1 and id = $2 for update`,
      [tenantId, orderId],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundError('Pedido no encontrado.');
    const t = nextPaymentStatus(row.payment_status, event, { totalCents: row.total_cents, currency: row.currency });
    if (t.changed) {
      await tx.query(
        `update orders set payment_status = $3, payment_provider = $4, payment_ref = coalesce($5, payment_ref), updated_at = now()
         where tenant_id = $1 and id = $2`,
        [tenantId, orderId, t.status, meta.provider, meta.reference ?? null],
      );
    }
    await audit(tx, { tenantId, userId: null }, 'payment.event', 'order', orderId, {
      provider: meta.provider, event: event.kind, from: row.payment_status, to: t.status, changed: t.changed, reason: t.reason,
    });
    return t;
  });
}
