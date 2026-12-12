import { switchTenant } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

/** POST /api/auth/switch — move the session to another business the user is a member of. */
export const POST = control(null, async (req, { rt, session, ip }) => {
  const { tenantId } = await readJson<{ tenantId?: string }>(req, 1024);
  await switchTenant(rt.db, session, String(tenantId ?? ''), ip);
  return json({ ok: true });
});
