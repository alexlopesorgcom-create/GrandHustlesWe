import { listPageVersions } from '@shinovare/core';
import { control, json } from '@/lib/server/http';
import { pageSchema } from '@/lib/server/pages';

export const GET = control<{ slug: string }>('pages.write', async (_req, { rt, ctx, params }) => {
  pageSchema(params.slug);
  return json({ versions: await listPageVersions(rt.db, ctx, params.slug) });
});
