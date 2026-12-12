import { PLATFORM_STATUS_LABEL, PROVIDERS, platformStatus } from '@shinovare/integrations';
import { json, route } from '@/lib/server/http';

/** Real platform status: database kind and whether each integration has (test) credentials. */
export const GET = route(async (_req, { rt }) => {
  const integrations = PROVIDERS.filter((p) => ['stripe', 'square', 'resend'].includes(p.id)).map((p) => {
    const status = platformStatus(p, process.env);
    return { id: p.id, name: p.name, status, label: PLATFORM_STATUS_LABEL[status] };
  });
  return json({
    ok: true,
    database: { kind: rt.db.kind, persistent: rt.db.persistent },
    demo: rt.demo,
    integrations,
    bootedAt: rt.bootedAt,
  });
});
