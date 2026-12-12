import { publishPage } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';
import { pageSchema } from '@/lib/server/pages';

/** POST {note} — snapshots the current draft as a new immutable version and makes it live. */
export const POST = control<{ slug: string }>('pages.publish', async (req, { rt, ctx, params }) => {
  pageSchema(params.slug);
  const { note } = await readJson<{ note?: string }>(req, 2048);
  return json({ state: await publishPage(rt.db, ctx, params.slug, typeof note === 'string' ? note : '') });
});
