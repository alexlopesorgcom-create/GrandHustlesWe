import { listOrders, ORDER_STATUSES, type OrderStatus } from '@shinovare/core';
import { control, json } from '@/lib/server/http';

export const GET = control('orders.read', async (req, { rt, ctx }) => {
  const s = req.nextUrl.searchParams.get('status');
  const status = s && (ORDER_STATUSES as readonly string[]).includes(s) ? (s as OrderStatus) : undefined;
  return json({ orders: await listOrders(rt.db, ctx, { limit: 100, status }) });
});
