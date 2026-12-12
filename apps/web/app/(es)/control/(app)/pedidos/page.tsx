import type { Metadata } from 'next';
import { listOrders } from '@shinovare/core';
import { OrdersBoard, type BoardOrder } from '@/components/control/OrdersBoard';
import { PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Pedidos' };
export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  const { rt, ctx } = await requireControl('/control/pedidos', 'orders.read');
  const orders = await listOrders(rt.db, ctx, { limit: 100 });
  return (
    <>
      <PageHead eyebrow="Operación" title="Pedidos" lead="Mueve cada pedido por su recorrido. Solo se ofrecen los pasos válidos para su estado." />
      <OrdersBoard initial={orders as unknown as BoardOrder[]} canWrite={ctx.permissions.has('orders.write')} />
    </>
  );
}
