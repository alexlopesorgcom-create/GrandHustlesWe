import { restoreVersion } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';
import { pageSchema } from '@/lib/server/pages';

/** POST {versionId} — copies an earlier version into the draft (publishing stays explicit). */
export const POST = control<{ slug: string }>('pages.write', async (req, { rt, ctx, params }) => {
  pageSchema(params.slug);
  const { versionId } = await readJson<{ versionId?: string }>(req, 1024);
  return json({ state: await restoreVersion(rt.db, ctx, params.slug, String(versionId ?? '')) });
});
