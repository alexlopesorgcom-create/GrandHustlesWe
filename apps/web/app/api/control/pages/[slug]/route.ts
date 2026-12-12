import { getEditorState, saveDraft } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';
import { pageSchema } from '@/lib/server/pages';

export const GET = control<{ slug: string }>('pages.write', async (_req, { rt, ctx, params }) => {
  pageSchema(params.slug);
  return json({ state: await getEditorState(rt.db, ctx, params.slug) });
});

/**
 * PUT {content, baseRev} — autosave of the draft. Optimistic concurrency: if another device
 * saved first, 409 with the latest state so the editor can show the conflict instead of
 * silently overwriting someone's work.
 */
export const PUT = control<{ slug: string }>('pages.write', async (req, { rt, ctx, params }) => {
  const schema = pageSchema(params.slug);
  const body = await readJson<{ content: unknown; baseRev: number }>(req, 32 * 1024);
  return json({ state: await saveDraft(rt.db, ctx, params.slug, { content: body.content, baseRev: Number(body.baseRev) }, schema) });
});
