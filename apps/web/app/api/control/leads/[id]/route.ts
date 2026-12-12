import { updateLead } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

/** PATCH {status?, notes?} — SHINOVARE's own prospect pipeline (platform tenant only). */
export const PATCH = control<{ id: string }>('leads.manage', async (req, { rt, ctx, params }) => {
  await updateLead(rt.db, ctx, params.id, await readJson(req, 8192));
  return json({ ok: true });
});
