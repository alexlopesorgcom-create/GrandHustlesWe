import { z } from 'zod';
import type { Database, Queryable } from '@shinovare/database';
import { withTenant, UUID_RE } from '@shinovare/database';
import { slugify } from '@shinovare/security';
import { ConflictError, fromZod, isUniqueViolation, NotFoundError, ValidationError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import { audit } from './audit';

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  description: string;
  kind: string;
  priceCents: number;
  currency: string;
  status: 'active' | 'draft' | 'archived';
  trackInventory: boolean;
  stock: number;
  lowStockThreshold: number;
  attributes: Record<string, unknown>;
  categoryId: string | null;
  imageId: string | null;
  position: number;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  position: number;
}

type ProductRow = {
  id: string; name: string; slug: string; sku: string | null; description: string; kind: string;
  price_cents: number; currency: string; status: Product['status']; track_inventory: boolean; stock: number;
  low_stock_threshold: number; attributes: Record<string, unknown>; category_id: string | null; image_id: string | null;
  position: number; updated_at: Date;
};

const PRODUCT_COLUMNS = `id, name, slug, sku, description, kind, price_cents, currency, status, track_inventory, stock,
  low_stock_threshold, attributes, category_id, image_id, position, updated_at`;

export function mapProduct(r: ProductRow): Product {
  return {
    id: r.id, name: r.name, slug: r.slug, sku: r.sku, description: r.description, kind: r.kind,
    priceCents: r.price_cents, currency: r.currency, status: r.status, trackInventory: r.track_inventory,
    stock: r.stock, lowStockThreshold: r.low_stock_threshold, attributes: r.attributes ?? {},
    categoryId: r.category_id, imageId: r.image_id, position: r.position,
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

const uuid = z.string().regex(UUID_RE, 'Identificador no válido');
const money = z.number().int('Usa centavos enteros').min(0, 'El precio no puede ser negativo').max(100_000_000);

export const productInputSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(140),
  slug: z.string().trim().max(48).optional(),
  sku: z.string().trim().max(64).nullable().optional(),
  description: z.string().trim().max(4000).optional(),
  kind: z.string().trim().min(1).max(32).optional(),
  priceCents: money,
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  status: z.enum(['active', 'draft', 'archived']).optional(),
  trackInventory: z.boolean().optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  lowStockThreshold: z.number().int().min(0).max(100_000).optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
  categoryId: uuid.nullable().optional(),
  imageId: uuid.nullable().optional(),
  position: z.number().int().min(0).max(100_000).optional(),
});
export type ProductInput = z.infer<typeof productInputSchema>;

export const productPatchSchema = productInputSchema.omit({ stock: true }).partial();
export type ProductPatch = z.infer<typeof productPatchSchema>;

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw fromZod(r.error);
  return r.data;
}

export async function listCategories(db: Database, tenantId: string): Promise<Category[]> {
  const r = await withTenant(db, tenantId, (tx) =>
    tx.query<Category>(`select id, name, slug, position from categories where tenant_id = $1 order by position, name`, [tenantId]),
  );
  return r.rows;
}

export async function createCategory(db: Database, ctx: TenantContext, input: { name: string }): Promise<Category> {
  requirePermission(ctx, 'catalog.write');
  const { name } = parse(z.object({ name: z.string().trim().min(1, 'El nombre es obligatorio').max(80) }), input);
  const slug = slugify(name) || 'categoria';
  try {
    return await withTenant(db, ctx.tenantId, async (tx) => {
      const r = await tx.query<Category>(
        `insert into categories (tenant_id, name, slug, position)
         values ($1, $2, $3, coalesce((select max(position) + 1 from categories where tenant_id = $1), 0))
         returning id, name, slug, position`,
        [ctx.tenantId, name, slug],
      );
      await audit(tx, ctx, 'category.created', 'category', r.rows[0]!.id, { name });
      return r.rows[0]!;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError('Ya existe una categoría con ese nombre.');
    throw e;
  }
}

export async function listProducts(
  db: Database,
  ctx: TenantContext,
  opts: { includeArchived?: boolean } = {},
): Promise<Product[]> {
  requirePermission(ctx, 'catalog.read');
  const r = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<ProductRow>(
      `select ${PRODUCT_COLUMNS} from products where tenant_id = $1 ${opts.includeArchived ? '' : `and status <> 'archived'`}
       order by kind, position, name`,
      [ctx.tenantId],
    ),
  );
  return r.rows.map(mapProduct);
}

/** Public storefront catalog: active products only. */
export async function listPublicCatalog(db: Database, tenantId: string): Promise<Product[]> {
  const r = await withTenant(db, tenantId, (tx) =>
    tx.query<ProductRow>(
      `select ${PRODUCT_COLUMNS} from products where tenant_id = $1 and status = 'active' order by kind, position, name`,
      [tenantId],
    ),
  );
  return r.rows.map(mapProduct);
}

async function fetchProduct(tx: Queryable, tenantId: string, id: string): Promise<Product> {
  if (!UUID_RE.test(id)) throw new NotFoundError('Producto no encontrado.');
  const r = await tx.query<ProductRow>(`select ${PRODUCT_COLUMNS} from products where tenant_id = $1 and id = $2`, [tenantId, id]);
  if (!r.rows[0]) throw new NotFoundError('Producto no encontrado.');
  return mapProduct(r.rows[0]);
}

export async function getProduct(db: Database, ctx: TenantContext, id: string): Promise<Product> {
  requirePermission(ctx, 'catalog.read');
  return withTenant(db, ctx.tenantId, (tx) => fetchProduct(tx, ctx.tenantId, id));
}

export async function createProduct(db: Database, ctx: TenantContext, input: unknown): Promise<Product> {
  requirePermission(ctx, 'catalog.write');
  requirePermission(ctx, 'prices.write');
  const data = parse(productInputSchema, input);
  const slug = slugify(data.slug || data.name) || `producto-${Date.now().toString(36)}`;
  try {
    return await withTenant(db, ctx.tenantId, async (tx) => {
      const r = await tx.query<ProductRow>(
        `insert into products (tenant_id, name, slug, sku, description, kind, price_cents, currency, status,
            track_inventory, stock, low_stock_threshold, attributes, category_id, image_id, position)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         returning ${PRODUCT_COLUMNS}`,
        [
          ctx.tenantId, data.name, slug, data.sku ?? null, data.description ?? '', data.kind ?? 'product', data.priceCents,
          data.currency ?? 'USD', data.status ?? 'active', data.trackInventory ?? true, data.stock ?? 0,
          data.lowStockThreshold ?? 5, JSON.stringify(data.attributes ?? {}), data.categoryId ?? null, data.imageId ?? null,
          data.position ?? 0,
        ],
      );
      const product = mapProduct(r.rows[0]!);
      if (product.stock > 0) {
        await tx.query(
          `insert into inventory_movements (tenant_id, product_id, delta, reason, note, actor_user_id) values ($1,$2,$3,'restock','Inventario inicial',$4)`,
          [ctx.tenantId, product.id, product.stock, ctx.userId],
        );
      }
      await audit(tx, ctx, 'product.created', 'product', product.id, { name: product.name, priceCents: product.priceCents });
      return product;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError('Ya existe un producto con ese identificador (slug).');
    if ((e as { code?: string }).code === '23503') throw new ValidationError('La categoría o imagen indicada no existe en este negocio.');
    throw e;
  }
}

export async function updateProduct(db: Database, ctx: TenantContext, id: string, input: unknown): Promise<Product> {
  requirePermission(ctx, 'catalog.write');
  const patch = parse(productPatchSchema, input);
  if (patch.priceCents !== undefined) requirePermission(ctx, 'prices.write');
  try {
    return await withTenant(db, ctx.tenantId, async (tx) => {
      const before = await fetchProduct(tx, ctx.tenantId, id);
      const next = {
        name: patch.name ?? before.name,
        slug: patch.slug ? slugify(patch.slug) || before.slug : before.slug,
        sku: patch.sku === undefined ? before.sku : patch.sku,
        description: patch.description ?? before.description,
        kind: patch.kind ?? before.kind,
        priceCents: patch.priceCents ?? before.priceCents,
        currency: patch.currency ?? before.currency,
        status: patch.status ?? before.status,
        trackInventory: patch.trackInventory ?? before.trackInventory,
        lowStockThreshold: patch.lowStockThreshold ?? before.lowStockThreshold,
        attributes: patch.attributes ?? before.attributes,
        categoryId: patch.categoryId === undefined ? before.categoryId : patch.categoryId,
        imageId: patch.imageId === undefined ? before.imageId : patch.imageId,
        position: patch.position ?? before.position,
      };
      const r = await tx.query<ProductRow>(
        `update products set name=$3, slug=$4, sku=$5, description=$6, kind=$7, price_cents=$8, currency=$9, status=$10,
           track_inventory=$11, low_stock_threshold=$12, attributes=$13, category_id=$14, image_id=$15, position=$16, updated_at=now()
         where tenant_id=$1 and id=$2 returning ${PRODUCT_COLUMNS}`,
        [
          ctx.tenantId, id, next.name, next.slug, next.sku, next.description, next.kind, next.priceCents, next.currency,
          next.status, next.trackInventory, next.lowStockThreshold, JSON.stringify(next.attributes), next.categoryId,
          next.imageId, next.position,
        ],
      );
      const after = mapProduct(r.rows[0]!);
      const changes: Record<string, unknown> = {};
      for (const key of Object.keys(patch) as Array<keyof typeof next>) {
        const b = before[key as keyof Product];
        const a = after[key as keyof Product];
        if (JSON.stringify(b) !== JSON.stringify(a)) changes[key] = { from: b, to: a };
      }
      await audit(tx, ctx, patch.priceCents !== undefined && 'priceCents' in changes ? 'product.price_changed' : 'product.updated', 'product', id, changes);
      return after;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError('Ya existe un producto con ese identificador (slug).');
    if ((e as { code?: string }).code === '23503') throw new ValidationError('La categoría o imagen indicada no existe en este negocio.');
    throw e;
  }
}

export async function deleteProduct(db: Database, ctx: TenantContext, id: string): Promise<void> {
  requirePermission(ctx, 'catalog.write');
  await withTenant(db, ctx.tenantId, async (tx) => {
    const before = await fetchProduct(tx, ctx.tenantId, id);
    await tx.query(`delete from products where tenant_id = $1 and id = $2`, [ctx.tenantId, id]);
    await audit(tx, ctx, 'product.deleted', 'product', id, { name: before.name, priceCents: before.priceCents, stock: before.stock });
  });
}

export const stockAdjustmentSchema = z.object({
  delta: z.number().int().min(-1_000_000).max(1_000_000).refine((d) => d !== 0, 'El ajuste no puede ser cero'),
  reason: z.enum(['adjustment', 'restock', 'correction']).default('adjustment'),
  note: z.string().trim().max(200).optional(),
});

/** Atomic stock change; refuses to go below zero. Every change is logged as an inventory movement. */
export async function adjustStock(db: Database, ctx: TenantContext, productId: string, input: unknown): Promise<Product> {
  requirePermission(ctx, 'inventory.write');
  const { delta, reason, note } = parse(stockAdjustmentSchema, input);
  return withTenant(db, ctx.tenantId, async (tx) => {
    await fetchProduct(tx, ctx.tenantId, productId);
    const r = await tx.query<ProductRow>(
      `update products set stock = stock + $3, updated_at = now() where tenant_id = $1 and id = $2 and stock + $3 >= 0
       returning ${PRODUCT_COLUMNS}`,
      [ctx.tenantId, productId, delta],
    );
    if (!r.rows[0]) throw new ConflictError('El inventario no puede quedar en negativo.');
    await tx.query(
      `insert into inventory_movements (tenant_id, product_id, delta, reason, note, actor_user_id) values ($1,$2,$3,$4,$5,$6)`,
      [ctx.tenantId, productId, delta, reason, note ?? '', ctx.userId],
    );
    await audit(tx, ctx, 'inventory.adjusted', 'product', productId, { delta, reason, stock: r.rows[0].stock });
    return mapProduct(r.rows[0]);
  });
}

/** Mark sold out = stock to zero (logged), keeping the product visible as unavailable. */
export async function markSoldOut(db: Database, ctx: TenantContext, productId: string): Promise<Product> {
  requirePermission(ctx, 'inventory.write');
  const p = await getProduct(db, ctx, productId);
  if (p.stock === 0) return p;
  return adjustStock(db, ctx, productId, { delta: -p.stock, reason: 'correction', note: 'Marcado como agotado' });
}

export async function lowStock(db: Database, ctx: TenantContext): Promise<Product[]> {
  requirePermission(ctx, 'catalog.read');
  const r = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<ProductRow>(
      `select ${PRODUCT_COLUMNS} from products where tenant_id = $1 and status = 'active' and track_inventory
       and stock <= low_stock_threshold order by stock asc, name limit 50`,
      [ctx.tenantId],
    ),
  );
  return r.rows.map(mapProduct);
}
