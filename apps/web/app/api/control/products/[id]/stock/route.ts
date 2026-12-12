import { adjustStock } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

/** POST {delta, reason, note} — atomic, never below zero, logged as an inventory movement. */
export const POST = control<{ id: string }>('inventory.write', async (req, { rt, ctx, params }) =>
  json({ product: await adjustStock(rt.db, ctx, params.id, await readJson(req, 2048)) }),
);
