import { ForbiddenError, runIsolationProbe } from '@shinovare/core';
import { json, limit, route } from '@/lib/server/http';

/**
 * Live tenant-isolation probe between the two demo businesses. Every write attempt runs inside
 * the restricted role with RLS; nothing can leak, and nothing persists (blocked or 0 rows).
 */
export const GET = route(async (_req, { rt, ip }) => {
  if (!rt.demo || !rt.tenants.flora || !rt.tenants.bodega) throw new ForbiddenError('La sonda solo está disponible en el entorno de demostración.');
  await limit(rt.limiters.probe, `probe:${ip}`);
  const t0 = performance.now();
  const results = await runIsolationProbe(rt.db, rt.tenants.flora, rt.tenants.bodega);
  return json({ database: rt.db.kind === 'postgres' ? 'PostgreSQL' : 'PostgreSQL (PGlite)', durationMs: Math.round(performance.now() - t0), results });
});
