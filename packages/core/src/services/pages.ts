import type { z } from 'zod';
import type { Database } from '@shinovare/database';
import { withTenant, UUID_RE } from '@shinovare/database';
import { ConflictError, fromZod, NotFoundError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import { audit } from './audit';

/**
 * Visual editor persistence.
 *  - One mutable draft per page with a revision counter: autosave sends `baseRev`, and a
 *    stale revision (another device saved meanwhile) is rejected with 409 + the latest draft.
 *    That is what makes cross-device editing safe without localStorage.
 *  - Publishing snapshots the draft into an immutable page_versions row.
 *  - Restore copies an old version back into the draft (then it can be reviewed and published).
 */
export interface EditorState<T> {
  pageId: string;
  slug: string;
  title: string;
  draft: T;
  draftRev: number;
  draftUpdatedAt: string;
  publishedVersion: number | null;
  publishedContent: T | null;
  hasUnpublishedChanges: boolean;
}

export interface PageVersion {
  id: string;
  version: number;
  note: string;
  createdAt: string;
  createdBy: string | null;
  isPublished: boolean;
}

type PageRow = {
  id: string; slug: string; title: string; draft: unknown; draft_rev: number; draft_updated_at: Date;
  published_version_id: string | null; published_content: unknown; published_version: number | null;
};

const PAGE_SELECT = `select p.id, p.slug, p.title, p.draft, p.draft_rev, p.draft_updated_at, p.published_version_id,
  v.content as published_content, v.version as published_version
  from pages p left join page_versions v on v.tenant_id = p.tenant_id and v.id = p.published_version_id`;

function toState<T>(r: PageRow): EditorState<T> {
  return {
    pageId: r.id,
    slug: r.slug,
    title: r.title,
    draft: r.draft as T,
    draftRev: r.draft_rev,
    draftUpdatedAt: new Date(r.draft_updated_at).toISOString(),
    publishedVersion: r.published_version,
    publishedContent: (r.published_content as T) ?? null,
    hasUnpublishedChanges: JSON.stringify(r.draft) !== JSON.stringify(r.published_content),
  };
}

export async function ensurePage<T>(db: Database, tenantId: string, slug: string, title: string, initial: T, createdBy: string | null = null) {
  await withTenant(db, tenantId, async (tx) => {
    const exists = await tx.query(`select 1 from pages where tenant_id = $1 and slug = $2`, [tenantId, slug]);
    if (exists.rows.length) return;
    const p = await tx.query<{ id: string }>(
      `insert into pages (tenant_id, slug, title, draft, draft_rev) values ($1,$2,$3,$4,1) returning id`,
      [tenantId, slug, title, JSON.stringify(initial)],
    );
    const v = await tx.query<{ id: string }>(
      `insert into page_versions (tenant_id, page_id, version, content, note, created_by) values ($1,$2,1,$3,'Versión inicial',$4) returning id`,
      [tenantId, p.rows[0]!.id, JSON.stringify(initial), createdBy],
    );
    await tx.query(`update pages set published_version_id = $3 where tenant_id = $1 and id = $2`, [tenantId, p.rows[0]!.id, v.rows[0]!.id]);
  });
}

export async function getEditorState<T>(db: Database, ctx: TenantContext, slug: string): Promise<EditorState<T>> {
  requirePermission(ctx, 'pages.write');
  const r = await withTenant(db, ctx.tenantId, (tx) => tx.query<PageRow>(`${PAGE_SELECT} where p.tenant_id = $1 and p.slug = $2`, [ctx.tenantId, slug]));
  if (!r.rows[0]) throw new NotFoundError('Página no encontrada.');
  return toState<T>(r.rows[0]);
}

export async function getPublishedContent<T>(db: Database, tenantId: string, slug: string): Promise<T | null> {
  const r = await withTenant(db, tenantId, (tx) => tx.query<PageRow>(`${PAGE_SELECT} where p.tenant_id = $1 and p.slug = $2`, [tenantId, slug]));
  return (r.rows[0]?.published_content as T) ?? null;
}

export async function saveDraft<T>(
  db: Database,
  ctx: TenantContext,
  slug: string,
  input: { content: unknown; baseRev: number },
  schema: z.ZodType<T>,
): Promise<EditorState<T>> {
  requirePermission(ctx, 'pages.write');
  const parsed = schema.safeParse(input.content);
  if (!parsed.success) throw fromZod(parsed.error);
  return withTenant(db, ctx.tenantId, async (tx) => {
    const r = await tx.query(
      `update pages set draft = $3, draft_rev = draft_rev + 1, draft_updated_at = now(), draft_updated_by = $4
       where tenant_id = $1 and slug = $2 and draft_rev = $5`,
      [ctx.tenantId, slug, JSON.stringify(parsed.data), ctx.userId, input.baseRev],
    );
    const latest = await tx.query<PageRow>(`${PAGE_SELECT} where p.tenant_id = $1 and p.slug = $2`, [ctx.tenantId, slug]);
    if (!latest.rows[0]) throw new NotFoundError('Página no encontrada.');
    if (!r.rowCount) {
      throw new ConflictError('Otro dispositivo guardó cambios más recientes. Se cargó la última versión.', { latest: toState<T>(latest.rows[0]) });
    }
    return toState<T>(latest.rows[0]);
  });
}

export async function publishPage<T>(db: Database, ctx: TenantContext, slug: string, note = ''): Promise<EditorState<T>> {
  requirePermission(ctx, 'pages.publish');
  return withTenant(db, ctx.tenantId, async (tx) => {
    const p = await tx.query<{ id: string; draft: unknown }>(`select id, draft from pages where tenant_id = $1 and slug = $2 for update`, [ctx.tenantId, slug]);
    if (!p.rows[0]) throw new NotFoundError('Página no encontrada.');
    const next = await tx.query<{ v: number }>(`select coalesce(max(version), 0) + 1 as v from page_versions where tenant_id = $1 and page_id = $2`, [
      ctx.tenantId,
      p.rows[0].id,
    ]);
    const version = next.rows[0]!.v;
    const v = await tx.query<{ id: string }>(
      `insert into page_versions (tenant_id, page_id, version, content, note, created_by) values ($1,$2,$3,$4,$5,$6) returning id`,
      [ctx.tenantId, p.rows[0].id, version, JSON.stringify(p.rows[0].draft), note.slice(0, 140), ctx.userId],
    );
    await tx.query(`update pages set published_version_id = $3 where tenant_id = $1 and id = $2`, [ctx.tenantId, p.rows[0].id, v.rows[0]!.id]);
    await audit(tx, ctx, 'page.published', 'page', p.rows[0].id, { slug, version, note });
    const latest = await tx.query<PageRow>(`${PAGE_SELECT} where p.tenant_id = $1 and p.slug = $2`, [ctx.tenantId, slug]);
    return toState<T>(latest.rows[0]!);
  });
}

export async function listPageVersions(db: Database, ctx: TenantContext, slug: string): Promise<PageVersion[]> {
  requirePermission(ctx, 'pages.write');
  const r = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<{ id: string; version: number; note: string; created_at: Date; created_by: string | null; is_published: boolean }>(
      `select v.id, v.version, v.note, v.created_at, v.created_by, (p.published_version_id = v.id) as is_published
       from page_versions v join pages p on p.tenant_id = v.tenant_id and p.id = v.page_id
       where v.tenant_id = $1 and p.slug = $2 order by v.version desc limit 50`,
      [ctx.tenantId, slug],
    ),
  );
  return r.rows.map((x) => ({
    id: x.id, version: x.version, note: x.note, createdAt: new Date(x.created_at).toISOString(), createdBy: x.created_by, isPublished: !!x.is_published,
  }));
}

export async function restoreVersion<T>(db: Database, ctx: TenantContext, slug: string, versionId: string): Promise<EditorState<T>> {
  requirePermission(ctx, 'pages.write');
  if (!UUID_RE.test(versionId)) throw new NotFoundError('Versión no encontrada.');
  return withTenant(db, ctx.tenantId, async (tx) => {
    const v = await tx.query<{ content: unknown; version: number; page_id: string }>(
      `select v.content, v.version, v.page_id from page_versions v join pages p on p.tenant_id = v.tenant_id and p.id = v.page_id
       where v.tenant_id = $1 and p.slug = $2 and v.id = $3`,
      [ctx.tenantId, slug, versionId],
    );
    if (!v.rows[0]) throw new NotFoundError('Versión no encontrada.');
    await tx.query(
      `update pages set draft = $3, draft_rev = draft_rev + 1, draft_updated_at = now(), draft_updated_by = $4 where tenant_id = $1 and slug = $2`,
      [ctx.tenantId, slug, JSON.stringify(v.rows[0].content), ctx.userId],
    );
    await audit(tx, ctx, 'page.version_restored', 'page', v.rows[0].page_id, { slug, version: v.rows[0].version });
    const latest = await tx.query<PageRow>(`${PAGE_SELECT} where p.tenant_id = $1 and p.slug = $2`, [ctx.tenantId, slug]);
    return toState<T>(latest.rows[0]!);
  });
}
