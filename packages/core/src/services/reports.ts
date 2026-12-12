import type { Database } from '@shinovare/database';
import { withTenant } from '@shinovare/database';
import { toCsv } from '@shinovare/security';
import { ValidationError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import { audit } from './audit';
import { isTimeZone } from '../time';

export interface SalesSummary {
  days: Array<{ day: string; orders: number; revenueCents: number }>;
  totals: { orders: number; revenueCents: number; averageTicketCents: number; cancelled: number };
  topProducts: Array<{ name: string; units: number; revenueCents: number }>;
}

/** Sales from real orders (cancelled orders excluded from revenue), bucketed by the store's calendar day. */
export async function salesSummary(db: Database, ctx: TenantContext, days = 14, timeZone = 'UTC'): Promise<SalesSummary> {
  requirePermission(ctx, 'reports.read');
  const span = Math.min(Math.max(days, 1), 366);
  const tz = isTimeZone(timeZone) ? timeZone : 'UTC';
  return withTenant(db, ctx.tenantId, async (tx) => {
    const byDay = await tx.query<{ day: string; orders: number; revenue: number }>(
      `select to_char(d.day, 'YYYY-MM-DD') as day, count(o.id)::int as orders, coalesce(sum(o.total_cents), 0)::int as revenue
       from generate_series((now() at time zone $3)::date - $2::int, (now() at time zone $3)::date, interval '1 day') as d(day)
       left join orders o on o.tenant_id = $1 and (o.created_at at time zone $3)::date = d.day::date and o.status <> 'cancelled'
       group by d.day order by d.day`,
      [ctx.tenantId, span - 1, tz],
    );
    const totals = await tx.query<{ orders: number; revenue: number; cancelled: number }>(
      `select count(*) filter (where status <> 'cancelled')::int as orders,
              coalesce(sum(total_cents) filter (where status <> 'cancelled'), 0)::int as revenue,
              count(*) filter (where status = 'cancelled')::int as cancelled
       from orders where tenant_id = $1 and created_at >= now() - ($2 || ' days')::interval`,
      [ctx.tenantId, String(span)],
    );
    const top = await tx.query<{ name: string; units: number; revenue: number }>(
      `select i.name, sum(i.quantity)::int as units, sum(i.quantity * i.unit_price_cents)::int as revenue
       from order_items i join orders o on o.tenant_id = i.tenant_id and o.id = i.order_id
       where i.tenant_id = $1 and o.status <> 'cancelled' and o.created_at >= now() - ($2 || ' days')::interval and i.product_id is not null
       group by i.name order by units desc limit 8`,
      [ctx.tenantId, String(span)],
    );
    const t = totals.rows[0] ?? { orders: 0, revenue: 0, cancelled: 0 };
    return {
      days: byDay.rows.map((r) => ({ day: r.day, orders: r.orders, revenueCents: r.revenue })),
      totals: { orders: t.orders, revenueCents: t.revenue, averageTicketCents: t.orders ? Math.round(t.revenue / t.orders) : 0, cancelled: t.cancelled },
      topProducts: top.rows.map((r) => ({ name: r.name, units: r.units, revenueCents: r.revenue })),
    };
  });
}

export const EXPORTABLE = ['orders', 'products', 'inventory_movements'] as const;
export type Exportable = (typeof EXPORTABLE)[number];

/** CSV export with formula-injection protection; every export is audited. */
export async function exportCsv(db: Database, ctx: TenantContext, entity: string): Promise<{ filename: string; csv: string }> {
  requirePermission(ctx, 'data.export');
  if (!EXPORTABLE.includes(entity as Exportable)) throw new ValidationError('Tipo de exportación no válido.');
  return withTenant(db, ctx.tenantId, async (tx) => {
    let columns: string[];
    let rows: Array<Record<string, unknown>>;
    if (entity === 'orders') {
      columns = ['number', 'created_at', 'status', 'payment_status', 'fulfillment', 'customer_name', 'customer_email', 'customer_phone', 'delivery_zone', 'subtotal_cents', 'delivery_cents', 'tax_cents', 'total_cents', 'currency'];
      rows = (await tx.query(`select ${columns.join(', ')} from orders where tenant_id = $1 order by created_at desc`, [ctx.tenantId])).rows;
    } else if (entity === 'products') {
      columns = ['name', 'slug', 'sku', 'kind', 'status', 'price_cents', 'currency', 'stock', 'low_stock_threshold', 'updated_at'];
      rows = (await tx.query(`select ${columns.join(', ')} from products where tenant_id = $1 order by kind, name`, [ctx.tenantId])).rows;
    } else {
      columns = ['created_at', 'product', 'delta', 'reason', 'note'];
      rows = (
        await tx.query(
          `select m.created_at, p.name as product, m.delta, m.reason, m.note from inventory_movements m
           join products p on p.tenant_id = m.tenant_id and p.id = m.product_id where m.tenant_id = $1 order by m.created_at desc`,
          [ctx.tenantId],
        )
      ).rows;
    }
    await audit(tx, ctx, 'data.exported', entity, '', { rows: rows.length });
    const stamp = new Date().toISOString().slice(0, 10);
    return { filename: `${ctx.tenantSlug}-${entity}-${stamp}.csv`, csv: toCsv(rows, columns) };
  });
}
