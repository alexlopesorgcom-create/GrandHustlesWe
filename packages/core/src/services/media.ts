import type { Database } from '@shinovare/database';
import { withTenant, UUID_RE } from '@shinovare/database';
import { cleanText, sha256Hex, validateImageUpload } from '@shinovare/security';
import { NotFoundError, ValidationError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import { audit } from './audit';

/**
 * Media storage. The current driver stores bytes in Postgres (bytea, ≤ 4 MB), which works
 * everywhere the database works. `storage_key` is reserved for an object-storage driver
 * (S3/R2/Vercel Blob/Supabase Storage) — PENDIENTE DE CREDENCIALES.
 */
export async function saveMedia(db: Database, ctx: TenantContext, bytes: Uint8Array, alt = ''): Promise<{ id: string; contentType: string; byteSize: number }> {
  requirePermission(ctx, 'media.write');
  const check = validateImageUpload(bytes);
  if (!check.ok || !check.type) throw new ValidationError(check.error ?? 'Archivo no válido.');
  return withTenant(db, ctx.tenantId, async (tx) => {
    const r = await tx.query<{ id: string }>(
      `insert into media (tenant_id, content_type, byte_size, sha256, data, alt, created_by) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [ctx.tenantId, check.type, bytes.byteLength, sha256Hex(Buffer.from(bytes)), bytes, cleanText(alt, 200), ctx.userId],
    );
    await audit(tx, ctx, 'media.uploaded', 'media', r.rows[0]!.id, { contentType: check.type, byteSize: bytes.byteLength });
    return { id: r.rows[0]!.id, contentType: check.type!, byteSize: bytes.byteLength };
  });
}

export async function getMedia(db: Database, tenantId: string, id: string): Promise<{ contentType: string; data: Uint8Array; sha256: string }> {
  if (!UUID_RE.test(id)) throw new NotFoundError();
  const r = await withTenant(db, tenantId, (tx) =>
    tx.query<{ content_type: string; data: Uint8Array; sha256: string }>(
      `select content_type, data, sha256 from media where tenant_id = $1 and id = $2 and data is not null`,
      [tenantId, id],
    ),
  );
  if (!r.rows[0]) throw new NotFoundError();
  return { contentType: r.rows[0].content_type, data: r.rows[0].data, sha256: r.rows[0].sha256 };
}
