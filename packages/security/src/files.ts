/**
 * Upload validation by content (magic bytes), never by filename or client-declared MIME.
 * SVG is deliberately rejected: it can carry scripts and is an XSS vector when served inline.
 */
export type AllowedImageType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  )
    return 'image/png';
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (b.length >= 12 && ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12))) return 'image/avif';
  return null;
}

export interface FileValidationResult {
  ok: boolean;
  type?: AllowedImageType;
  error?: string;
}

export function validateImageUpload(bytes: Uint8Array, maxBytes = MAX_IMAGE_BYTES): FileValidationResult {
  if (bytes.byteLength === 0) return { ok: false, error: 'El archivo está vacío.' };
  if (bytes.byteLength > maxBytes)
    return { ok: false, error: `La imagen supera el límite de ${Math.round(maxBytes / 1024 / 1024)} MB.` };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: 'Formato no permitido. Usa JPEG, PNG, WebP o AVIF.' };
  return { ok: true, type };
}
