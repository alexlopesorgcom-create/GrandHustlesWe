import { z } from 'zod';
import type { Database } from '@shinovare/database';
import { withTenant } from '@shinovare/database';
import { fromZod } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import type { OrderPricingRules } from './orders';
import { audit } from './audit';
import { isTimeZone } from '../time';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Operational settings every merchant can change from Control ("activar o desactivar funciones"). */
export const storeSettingsSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/).default('USD'),
  /** IANA zone of the shop. Every time is shown and validated in it. 'UTC' means "not configured yet". */
  timeZone: z.string().refine(isTimeZone, { message: 'Zona horaria no válida' }).default('UTC'),
  pickupEnabled: z.boolean().default(true),
  deliveryEnabled: z.boolean().default(true),
  showStockToCustomers: z.boolean().default(true),
  acceptOrders: z.boolean().default(true),
  minLeadMinutes: z.number().int().min(0).max(10_080).default(120),
  taxRateBps: z.number().int().min(0).max(3000).default(0),
  designFeeCents: z.number().int().min(0).max(100_000).default(0),
  pickupHours: z
    .object({ open: z.string().regex(HHMM), close: z.string().regex(HHMM) })
    .refine((h) => h.open < h.close, { message: 'La hora de cierre debe ser posterior a la de apertura', path: ['close'] })
    .default({ open: '10:00', close: '19:00' }),
  deliveryZones: z
    .array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), name: z.string().min(1).max(80), feeCents: z.number().int().min(0).max(100_000) }))
    .max(20)
    .default([]),
});
export type StoreSettings = z.infer<typeof storeSettingsSchema>;

export async function getStoreSettings(db: Database, tenantId: string): Promise<StoreSettings> {
  const r = await withTenant(db, tenantId, (tx) => tx.query<{ data: unknown }>(`select data from tenant_settings where tenant_id = $1`, [tenantId]));
  const raw = (r.rows[0]?.data ?? {}) as Record<string, unknown>;
  const parsed = storeSettingsSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  // Keep every field that is still valid (e.g. after a schema change); only invalid ones fall back
  // to their defaults — never silently reset the whole store (it could re-open paused orders).
  const salvaged: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(storeSettingsSchema.shape)) {
    if (raw[key] === undefined) continue;
    const v = (field as z.ZodType).safeParse(raw[key]);
    if (v.success) salvaged[key] = v.data;
  }
  return storeSettingsSchema.parse(salvaged);
}

export async function updateStoreSettings(db: Database, ctx: TenantContext, patch: unknown): Promise<StoreSettings> {
  requirePermission(ctx, 'settings.write');
  const current = await getStoreSettings(db, ctx.tenantId);
  const merged = storeSettingsSchema.safeParse({ ...current, ...(typeof patch === 'object' && patch ? patch : {}) });
  if (!merged.success) throw fromZod(merged.error);
  await withTenant(db, ctx.tenantId, async (tx) => {
    await tx.query(
      `insert into tenant_settings (tenant_id, data, updated_at) values ($1, $2, now())
       on conflict (tenant_id) do update set data = excluded.data, updated_at = now()`,
      [ctx.tenantId, JSON.stringify(merged.data)],
    );
    await audit(tx, ctx, 'settings.updated', 'settings', ctx.tenantId, { keys: Object.keys(patch as object) });
  });
  return merged.data;
}

export function pricingRules(s: StoreSettings): OrderPricingRules {
  return {
    deliveryZones: s.deliveryZones,
    taxRateBps: s.taxRateBps,
    pickupEnabled: s.pickupEnabled && s.acceptOrders,
    deliveryEnabled: s.deliveryEnabled && s.acceptOrders,
    minLeadMinutes: s.minLeadMinutes,
    timeZone: s.timeZone,
    pickupHours: s.pickupHours,
  };
}

export async function listBranches(db: Database, ctx: TenantContext) {
  requirePermission(ctx, 'catalog.read');
  const r = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<{ id: string; name: string; address: string; phone: string; pickup_enabled: boolean; delivery_enabled: boolean }>(
      `select id, name, address, phone, pickup_enabled, delivery_enabled from branches where tenant_id = $1 order by created_at`,
      [ctx.tenantId],
    ),
  );
  return r.rows;
}

export async function createBranch(db: Database, ctx: TenantContext, raw: unknown) {
  requirePermission(ctx, 'branches.manage');
  const p = z
    .object({
      name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
      address: z.string().trim().max(300).default(''),
      phone: z.string().trim().max(32).default(''),
      pickupEnabled: z.boolean().default(true),
      deliveryEnabled: z.boolean().default(false),
    })
    .safeParse(raw);
  if (!p.success) throw fromZod(p.error);
  return withTenant(db, ctx.tenantId, async (tx) => {
    const r = await tx.query<{ id: string }>(
      `insert into branches (tenant_id, name, address, phone, pickup_enabled, delivery_enabled) values ($1,$2,$3,$4,$5,$6) returning id`,
      [ctx.tenantId, p.data.name, p.data.address, p.data.phone, p.data.pickupEnabled, p.data.deliveryEnabled],
    );
    await audit(tx, ctx, 'branch.created', 'branch', r.rows[0]!.id, { name: p.data.name });
    return r.rows[0]!;
  });
}
