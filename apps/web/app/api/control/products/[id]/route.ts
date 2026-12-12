import { deleteProduct, updateProduct } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

/** PATCH — price changes additionally require `prices.write` (enforced in the core service). */
export const PATCH = control<{ id: string }>('catalog.write', async (req, { rt, ctx, params }) =>
  json({ product: await updateProduct(rt.db, ctx, params.id, await readJson(req, 16 * 1024)) }),
);

export const DELETE = control<{ id: string }>('catalog.write', async (_req, { rt, ctx, params }) => {
  await deleteProduct(rt.db, ctx, params.id);
  return json({ ok: true });
});
