import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * Password hashing with scrypt (memory-hard, built into Node — no native deps).
 * Format: scrypt$<logN>$<r>$<p>$<saltB64url>$<hashB64url>
 * Parameters are stored with the hash so they can be raised later without
 * invalidating existing credentials (see needsRehash).
 */
const KEY_LEN = 64;
const DEFAULT = { logN: 15, r: 8, p: 1 } as const;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 256;

function scrypt(password: string, salt: Buffer, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCb(password.normalize('NFKC'), salt, KEY_LEN, { ...opts, maxmem: 128 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key as Buffer),
    );
  });
}

export async function hashPassword(password: string, params = DEFAULT): Promise<string> {
  assertPasswordPolicy(password);
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, { N: 2 ** params.logN, r: params.r, p: params.p });
  return ['scrypt', params.logN, params.r, params.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, logN, r, p, saltB64, hashB64] = parts as [string, string, string, string, string, string];
  const n = Number(logN);
  if (!Number.isInteger(n) || n < 10 || n > 20) return false;
  if (typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH) return false;
  const expected = Buffer.from(hashB64, 'base64url');
  const key = await scrypt(password, Buffer.from(saltB64, 'base64url'), { N: 2 ** n, r: Number(r), p: Number(p) });
  return expected.length === key.length && timingSafeEqual(expected, key);
}

export function needsRehash(stored: string): boolean {
  const [, logN, r, p] = stored.split('$');
  return Number(logN) < DEFAULT.logN || Number(r) !== DEFAULT.r || Number(p) !== DEFAULT.p;
}

/** A pre-computed hash used to keep login timing uniform when the user does not exist. */
let dummyHash: Promise<string> | null = null;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('dummy-password-for-timing-equalisation');
  return dummyHash;
}

export class PasswordPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PasswordPolicyError';
  }
}

export function assertPasswordPolicy(password: string): void {
  if (typeof password !== 'string') throw new PasswordPolicyError('La contraseña es obligatoria.');
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new PasswordPolicyError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  if (password.length > MAX_PASSWORD_LENGTH) throw new PasswordPolicyError('La contraseña es demasiado larga.');
  if (/^(.)\1+$/.test(password)) throw new PasswordPolicyError('La contraseña no puede ser un solo carácter repetido.');
}
