import { markSoldOut } from '@shinovare/core';
import { control, json } from '@/lib/server/http';

export const POST = control<{ id: string }>('inventory.write', async (_req, { rt, ctx, params }) => json({ product: await markSoldOut(rt.db, ctx, params.id) }));
