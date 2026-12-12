import { createBranch } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

export const POST = control('branches.manage', async (req, { rt, ctx }) => json({ branch: await createBranch(rt.db, ctx, await readJson(req, 4096)) }, { status: 201 }));
