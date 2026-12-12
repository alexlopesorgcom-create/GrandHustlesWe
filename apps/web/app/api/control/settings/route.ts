import { updateStoreSettings } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

export const PATCH = control('settings.write', async (req, { rt, ctx }) => json({ settings: await updateStoreSettings(rt.db, ctx, await readJson(req, 16 * 1024)) }));
