import { z } from 'zod';
import type { Database } from '@shinovare/database';
import { withTenant, UUID_RE } from '@shinovare/database';
import { shortCode } from '@shinovare/security';
import { fromZod, isUniqueViolation, NotFoundError, ValidationError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';

/**
 * Webhook deduplication: (provider, event_id) is unique. A delivery that was already
 * processed (or deliberately ignored) is acknowledged without re-processing; a delivery
 * whose previous attempt failed may be retried.
 */
export async function beginWebhookEvent(
  db: Database,
  e: { provider: string; eventId: string; type: string; payloadSha256: string; tenantId?: string | null },
): Promise<{ id: string; duplicate: boolean }> {
  const ins = await db.query<{ id: string }>(
    `insert into webhook_events (provider, event_id, type, payload_sha256, tenant_id) values ($1,$2,$3,$4,$5)
     on conflict (provider, event_id) do nothing returning id`,
    [e.provider, e.eventId, e.type, e.payloadSha256, e.tenantId ?? null],
  );
  if (ins.rows[0]) return { id: ins.rows[0].id, duplicate: false };
  const prev = await db.query<{ id: string; status: string }>(`select id, status from webhook_events where provider = $1 and event_id = $2`, [e.provider, e.eventId]);
  const row = prev.rows[0]!;
  if (row.status === 'processed' || row.status === 'ignored') return { id: row.id, duplicate: true };
  return { id: row.id, duplicate: false };
}

export async function finishWebhookEvent(db: Database, id: string, status: 'processed' | 'ignored' | 'failed', error?: string): Promise<void> {
  await db.query(`update webhook_events set status = $2, error = $3, processed_at = now() where id = $1`, [id, status, error?.slice(0, 500) ?? null]);
}

/** Saved configurations (e.g. a bouquet) shared by short code — public, size-limited. */
export async function saveConfiguration(db: Database, tenantId: string, kind: string, data: unknown): Promise<{ code: string }> {
  const json = JSON.stringify(data ?? null);
  if (json.length > 8000) throw new ValidationError('La composición es demasiado grande para guardarse.');
  const p = z.string().regex(/^[a-z]{3,20}$/).safeParse(kind);
  if (!p.success) throw fromZod(p.error);
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = shortCode(8);
    try {
      await withTenant(db, tenantId, (tx) =>
        tx.query(`insert into saved_configurations (tenant_id, kind, code, data) values ($1,$2,$3,$4)`, [tenantId, kind, code, json]),
      );
      return { code };
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
    }
  }
  throw new Error('No se pudo generar un código único.');
}

export async function getConfiguration<T = unknown>(db: Database, tenantId: string, code: string): Promise<{ kind: string; data: T; createdAt: string }> {
  if (!/^[a-z0-9]{6,12}$/.test(code)) throw new NotFoundError('Composición no encontrada.');
  const r = await withTenant(db, tenantId, (tx) =>
    tx.query<{ kind: string; data: T; created_at: Date }>(`select kind, data, created_at from saved_configurations where tenant_id = $1 and code = $2`, [tenantId, code]),
  );
  if (!r.rows[0]) throw new NotFoundError('Composición no encontrada.');
  return { kind: r.rows[0].kind, data: r.rows[0].data, createdAt: new Date(r.rows[0].created_at).toISOString() };
}

/**
 * Live isolation probe for the public "Infrastructure" demo: performs real cross-tenant
 * attempts against the database and reports what Postgres answered. Demo tenants only.
 */
export async function runIsolationProbe(db: Database, tenantA: string, tenantB: string) {
  if (!UUID_RE.test(tenantA) || !UUID_RE.test(tenantB)) throw new ValidationError('Tenants no válidos.');
  const results: Array<{ test: string; outcome: string; blocked: boolean }> = [];
  const visible = await withTenant(db, tenantA, (tx) => tx.query<{ tenant_id: string }>(`select distinct tenant_id from products`));
  const leaked = visible.rows.some((r) => r.tenant_id !== tenantA);
  results.push({ test: 'Consulta sin filtro WHERE desde A', outcome: leaked ? 'Se vieron filas de otro negocio' : `Solo filas de A (${visible.rowCount} tenant)`, blocked: !leaked });
  try {
    await withTenant(db, tenantA, (tx) => tx.query(`insert into products (tenant_id, name, slug, price_cents) values ($1, 'intrusion', 'intrusion-probe', 1)`, [tenantB]));
    results.push({ test: 'Insertar un producto en B desde A', outcome: 'Insertado', blocked: false });
  } catch (e) {
    results.push({ test: 'Insertar un producto en B desde A', outcome: (e as Error).message.split('\n')[0]!, blocked: true });
  }
  const upd = await withTenant(db, tenantA, (tx) => tx.query(`update products set price_cents = 0 where tenant_id = $1`, [tenantB]));
  results.push({ test: 'Poner precios de B en cero desde A', outcome: `${upd.rowCount} filas afectadas`, blocked: upd.rowCount === 0 });
  const del = await withTenant(db, tenantA, (tx) => tx.query(`delete from orders where tenant_id = $1`, [tenantB]));
  results.push({ test: 'Borrar pedidos de B desde A', outcome: `${del.rowCount} filas afectadas`, blocked: del.rowCount === 0 });
  return results;
}

export interface MerchantIntegration {
  provider: string;
  mode: 'test' | 'live';
  status: 'not_connected' | 'pending' | 'connected' | 'error';
  lastVerifiedAt: string | null;
  lastError: string | null;
}

/** The business's own connection rows (credentials are never selected). */
export async function listMerchantIntegrations(db: Database, ctx: TenantContext): Promise<MerchantIntegration[]> {
  requirePermission(ctx, 'integrations.read');
  const r = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<{ provider: string; mode: 'test' | 'live'; status: MerchantIntegration['status']; last_verified_at: Date | null; last_error: string | null }>(
      `select provider, mode, status, last_verified_at, last_error from integrations where tenant_id = $1 order by provider`,
      [ctx.tenantId],
    ),
  );
  return r.rows.map((x) => ({
    provider: x.provider,
    mode: x.mode,
    status: x.status,
    lastVerifiedAt: x.last_verified_at ? new Date(x.last_verified_at).toISOString() : null,
    lastError: x.last_error,
  }));
}
