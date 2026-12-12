import type { Database, Queryable } from '@shinovare/database';
import { withTenant } from '@shinovare/database';
import { requirePermission, type TenantContext } from '../permissions';

export interface AuditEntry {
  id: number;
  action: string;
  entityType: string;
  entityId: string;
  data: Record<string, unknown>;
  actorUserId: string | null;
  actorName: string | null;
  ip: string | null;
  createdAt: string;
}

/** Append an audit record inside the caller's tenant transaction. */
export async function audit(
  tx: Queryable,
  ctx: Pick<TenantContext, 'tenantId' | 'userId' | 'ip'>,
  action: string,
  entityType = '',
  entityId = '',
  data: Record<string, unknown> = {},
): Promise<void> {
  await tx.query(
    `insert into audit_log (tenant_id, actor_user_id, action, entity_type, entity_id, data, ip)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [ctx.tenantId, ctx.userId, action, entityType, entityId, JSON.stringify(data), ctx.ip ?? null],
  );
}

export async function listAudit(db: Database, ctx: TenantContext, limit = 100): Promise<AuditEntry[]> {
  requirePermission(ctx, 'audit.read');
  const rows = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<{
      id: number; action: string; entity_type: string; entity_id: string; data: Record<string, unknown>;
      actor_user_id: string | null; ip: string | null; created_at: Date;
    }>(
      `select id, action, entity_type, entity_id, data, actor_user_id, ip, created_at
       from audit_log where tenant_id = $1 order by created_at desc, id desc limit $2`,
      [ctx.tenantId, Math.min(Math.max(limit, 1), 500)],
    ),
  );
  // Actor names live in the global users table: resolve only users who belong to this tenant.
  const ids = [...new Set(rows.rows.map((r) => r.actor_user_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const r = await db.query<{ id: string; name: string }>(
      `select u.id, u.name from users u join memberships m on m.user_id = u.id and m.tenant_id = $1 where u.id = any($2::uuid[])`,
      [ctx.tenantId, ids],
    );
    for (const u of r.rows) names.set(u.id, u.name);
  }
  return rows.rows.map((r) => ({
    id: r.id,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    data: r.data,
    actorUserId: r.actor_user_id,
    actorName: r.actor_user_id ? (names.get(r.actor_user_id) ?? 'Usuario externo') : null,
    ip: r.ip,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}
