import { exportCsv } from '@shinovare/core';
import { control } from '@/lib/server/http';

/** GET — CSV download (formula-injection safe, audited). */
export const GET = control<{ entity: string }>('data.export', async (_req, { rt, ctx, params }) => {
  const { filename, csv } = await exportCsv(rt.db, ctx, params.entity);
  return new Response(`﻿${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename.replace(/[^a-z0-9._-]/gi, '_')}"`,
      'Cache-Control': 'no-store',
    },
  });
});
