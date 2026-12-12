import { saveMedia, updateProduct, ValidationError } from '@shinovare/core';
import { control, json, limit } from '@/lib/server/http';

const MAX_BYTES = 4 * 1024 * 1024;

/**
 * POST multipart {file, alt?, productId?} — images only (type checked by magic bytes, not by
 * the file name or the browser's claim), ≤ 4 MB, rate-limited per business.
 */
export const POST = control('media.write', async (req, { rt, ctx }) => {
  await limit(rt.limiters.uploads, `t:${ctx.tenantId}`);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) throw new ValidationError('La imagen supera 4 MB.');
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!form || !(file instanceof File)) throw new ValidationError('Adjunta una imagen.');
  if (file.size > MAX_BYTES) throw new ValidationError('La imagen supera 4 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const media = await saveMedia(rt.db, ctx, bytes, String(form.get('alt') ?? ''));
  const productId = form.get('productId');
  if (typeof productId === 'string' && productId) await updateProduct(rt.db, ctx, productId, { imageId: media.id });
  return json({ media: { ...media, url: `/api/media/${ctx.tenantSlug}/${media.id}` } }, { status: 201 });
});
