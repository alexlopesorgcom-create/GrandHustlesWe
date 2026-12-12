import type { Metadata } from 'next';
import { listProducts } from '@shinovare/core';
import { ProductsTable, type AdminProduct } from '@/components/control/ProductsTable';
import { PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Productos e inventario' };
export const dynamic = 'force-dynamic';

export default async function ProductsPage() {
  const { rt, ctx } = await requireControl('/control/productos', 'catalog.read');
  const products = await listProducts(rt.db, ctx);
  const has = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
  return (
    <>
      <PageHead eyebrow="Catálogo" title="Productos e inventario" lead="Los cambios se reflejan en la tienda al recargarla. Cada ajuste queda en la auditoría." />
      <ProductsTable
        initial={products as AdminProduct[]}
        tenantSlug={ctx.tenantSlug}
        perms={{ write: has('catalog.write'), prices: has('prices.write'), inventory: has('inventory.write'), media: has('media.write') }}
      />
    </>
  );
}
