import { floraCompositionSchema, fromZod, saveConfiguration } from '@shinovare/core';
import { json, limit, readJson, route } from '@/lib/server/http';
import { merchantBySlug } from '@/lib/server/flora';

/** Save a composition and return a short shareable code (stored server-side, not in the browser). */
export const POST = route<{ tenant: string }>(async (req, { rt, params, ip }) => {
  const tenant = await merchantBySlug(rt, params.tenant);
  await limit(rt.limiters.configs, `cfg:${ip}`);
  const body = await readJson<{ kind?: string; data?: unknown }>(req, 16 * 1024);
  const parsed = floraCompositionSchema.safeParse(body.data);
  if (!parsed.success) throw fromZod(parsed.error);
  const { code } = await saveConfiguration(rt.db, tenant.id, 'flora', parsed.data);
  return json({ code }, { status: 201 });
});
