import { updateMemberRole, type Role } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

/** PATCH {role} — owners only; nobody can change their own role, so a business never loses its acting owner. */
export const PATCH = control<{ userId: string }>('team.manage', async (req, { rt, ctx, params }) => {
  const { role } = await readJson<{ role?: string }>(req, 512);
  await updateMemberRole(rt.db, ctx, params.userId, String(role ?? '') as Role);
  return json({ ok: true });
});
