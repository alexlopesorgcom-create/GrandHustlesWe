import { updateOrderStatus, type OrderStatus } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

/** POST {status} — only transitions allowed by the order state machine are accepted. */
export const POST = control<{ id: string }>('orders.write', async (req, { rt, ctx, params }) => {
  const { status } = await readJson<{ status?: string }>(req, 1024);
  return json({ order: await updateOrderStatus(rt.db, ctx, params.id, String(status ?? '') as OrderStatus) });
});
