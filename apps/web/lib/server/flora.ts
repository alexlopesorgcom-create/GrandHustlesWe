import 'server-only';
import {
  NotFoundError,
  defaultFloraPage,
  floraPageSchema,
  getPublishedContent,
  getStoreSettings,
  getTenantBySlug,
  listPublicCatalog,
  type FloraCatalogItem,
  type FloraKind,
  type FloraPageContent,
  type Product,
} from '@shinovare/core';
import type { Runtime } from './runtime';

const FLORA_KINDS = new Set(['stem', 'wrap', 'ribbon', 'card']);

export function toFloraCatalog(products: Product[]): FloraCatalogItem[] {
  return products
    .filter((p) => FLORA_KINDS.has(p.kind))
    .map((p) => ({ id: p.id, name: p.name, kind: p.kind as FloraKind, priceCents: p.priceCents, stock: p.stock, trackInventory: p.trackInventory, description: p.description, attributes: p.attributes }));
}

export async function merchantBySlug(rt: Runtime, slug: string) {
  const tenant = /^[a-z0-9-]{3,63}$/.test(slug) ? await getTenantBySlug(rt.db, slug) : null;
  if (!tenant || tenant.kind !== 'merchant' || tenant.status === 'suspended') throw new NotFoundError('Tienda no encontrada.');
  return tenant;
}

export async function loadFloraStore(rt: Runtime, slug: string) {
  const tenant = await merchantBySlug(rt, slug);
  const [settings, products, published] = await Promise.all([
    getStoreSettings(rt.db, tenant.id),
    listPublicCatalog(rt.db, tenant.id),
    getPublishedContent<FloraPageContent>(rt.db, tenant.id, 'home'),
  ]);
  const parsed = floraPageSchema.safeParse(published);
  const content: FloraPageContent = parsed.success ? parsed.data : defaultFloraPage;
  return { tenant, settings, catalog: toFloraCatalog(products), content };
}
