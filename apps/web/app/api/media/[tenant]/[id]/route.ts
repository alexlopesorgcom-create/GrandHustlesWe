import { getMedia, getTenantBySlug, NotFoundError } from '@shinovare/core';
import { route } from '@/lib/server/http';

/** Public product images. Immutable by id; served with a locked-down CSP and no sniffing. */
export const GET = route<{ tenant: string; id: string }>(async (_req, { rt, params }) => {
  if (!/^[a-z0-9-]{2,48}$/.test(params.tenant)) throw new NotFoundError();
  const tenant = await getTenantBySlug(rt.db, params.tenant);
  if (!tenant) throw new NotFoundError();
  const media = await getMedia(rt.db, tenant.id, params.id);
  return new Response(Buffer.from(media.data), {
    headers: {
      'Content-Type': media.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: `"${media.sha256}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
});
