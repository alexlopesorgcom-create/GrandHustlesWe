import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM envelope for secrets at rest (e.g. merchant OAuth tokens).
 * Output format: v1.<iv>.<ciphertext>.<tag> (base64url parts).
 * The key comes from SHINOVARE_ENCRYPTION_KEY (32 bytes, base64) and never leaves the server.
 * Optional associated data binds a ciphertext to its owner (e.g. tenant id) so a value
 * copied into another tenant's row fails to decrypt.
 */
export class EncryptionKeyError extends Error {}

export function parseEncryptionKey(raw: string | undefined): Buffer {
  if (!raw) throw new EncryptionKeyError('SHINOVARE_ENCRYPTION_KEY no está configurada.');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new EncryptionKeyError('SHINOVARE_ENCRYPTION_KEY debe ser de 32 bytes en base64.');
  return key;
}

export function encryptSecret(plaintext: string, key: Buffer, associatedData?: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  if (associatedData) cipher.setAAD(Buffer.from(associatedData));
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64url'), ct.toString('base64url'), tag.toString('base64url')].join('.');
}

export function decryptSecret(envelope: string, key: Buffer, associatedData?: string): string {
  const [version, ivB64, ctB64, tagB64] = envelope.split('.');
  if (version !== 'v1' || !ivB64 || !ctB64 || !tagB64) throw new Error('Formato de secreto cifrado no válido.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
  if (associatedData) decipher.setAAD(Buffer.from(associatedData));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64url')), decipher.final()]).toString('utf8');
}

/** Show only the last 4 characters of a secret (for UIs and logs). */
export function maskSecret(value: string | undefined | null): string {
  if (!value) return '—';
  return value.length <= 8 ? '••••' : `••••${value.slice(-4)}`;
}
