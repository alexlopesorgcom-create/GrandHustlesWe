import { describe, expect, it } from 'vitest';
import {
  buildCsp, csvCell, decryptSecret, encryptSecret, hashPassword, isSameOrigin, jsonForScript, MemoryRateLimitStore,
  needsRehash, PasswordPolicyError, RateLimiter, safeEqual, slugify, sniffImageType, toCsv, validateImageUpload, verifyPassword,
} from '../src/index';
import { randomBytes } from 'node:crypto';

describe('passwords', () => {
  it('hashes with scrypt and verifies', async () => {
    const h = await hashPassword('correct horse battery');
    expect(h.startsWith('scrypt$15$8$1$')).toBe(true);
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('correct horse batterz', h)).toBe(false);
    expect(needsRehash(h)).toBe(false);
  });
  it('enforces the policy', async () => {
    await expect(hashPassword('short')).rejects.toBeInstanceOf(PasswordPolicyError);
    await expect(hashPassword('aaaaaaaaaaaa')).rejects.toBeInstanceOf(PasswordPolicyError);
  });
  it('rejects malformed stored hashes without throwing', async () => {
    expect(await verifyPassword('x', 'plaintext')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$99$8$1$a$b')).toBe(false);
  });
});

describe('encryption at rest', () => {
  const key = randomBytes(32);
  it('round-trips and binds to associated data', () => {
    const env = encryptSecret('sq0atp-secret-token', key, 'tenant-a');
    expect(env).not.toContain('secret');
    expect(decryptSecret(env, key, 'tenant-a')).toBe('sq0atp-secret-token');
    expect(() => decryptSecret(env, key, 'tenant-b')).toThrow();
    expect(() => decryptSecret(env, randomBytes(32), 'tenant-a')).toThrow();
  });
  it('detects tampering', () => {
    const env = encryptSecret('value', key);
    const parts = env.split('.');
    parts[2] = Buffer.from('tampered').toString('base64url');
    expect(() => decryptSecret(parts.join('.'), key)).toThrow();
  });
});

describe('rate limiting', () => {
  it('allows up to the limit inside the window, then reports retry-after', async () => {
    const rl = new RateLimiter({ limit: 3, windowMs: 60_000 }, new MemoryRateLimitStore());
    const t = 1_000_000;
    expect((await rl.check('ip', t)).allowed).toBe(true);
    expect((await rl.check('ip', t + 1)).allowed).toBe(true);
    expect((await rl.check('ip', t + 2)).allowed).toBe(true);
    const blocked = await rl.check('ip', t + 3);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
    expect((await rl.check('ip', t + 61_000)).allowed).toBe(true);
    expect((await rl.check('other', t + 3)).allowed).toBe(true);
  });
  it('bounds memory with LRU eviction', () => {
    const store = new MemoryRateLimitStore(2);
    store.hit('a', 1, 1000);
    store.hit('b', 1, 1000);
    store.hit('c', 1, 1000);
    expect(store.hit('a', 2, 1000)).toHaveLength(1);
  });
});

describe('uploads', () => {
  it('sniffs real image signatures and rejects everything else (including SVG)', () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffImageType(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp');
    expect(sniffImageType(new TextEncoder().encode('<svg onload="alert(1)">'))).toBeNull();
    expect(validateImageUpload(new Uint8Array(0)).ok).toBe(false);
    expect(validateImageUpload(new Uint8Array(5 * 1024 * 1024).fill(0xff)).error).toMatch(/límite/);
  });
});

describe('output encoding', () => {
  it('neutralises CSV formula injection', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe(`"'=HYPERLINK(""http://evil"")"`);
    expect(csvCell('+1 555')).toBe("'+1 555");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(toCsv([{ a: 1, b: '@x' }], ['a', 'b'])).toBe("a,b\r\n1,'@x\r\n");
  });
  it('escapes JSON for inline scripts', () => {
    expect(jsonForScript({ x: '</script><script>alert(1)</script>' })).not.toContain('</script>');
  });
  it('slugifies safely', () => {
    expect(slugify('Peonía Coral ¡Nueva!')).toBe('peonia-coral-nueva');
    expect(slugify('../../etc/passwd')).toBe('etc-passwd');
  });
});

describe('http protections', () => {
  it('same-origin check', () => {
    expect(isSameOrigin('https://shinovare.com', 'shinovare.com')).toBe(true);
    expect(isSameOrigin('https://evil.com', 'shinovare.com')).toBe(false);
    expect(isSameOrigin(null, 'shinovare.com')).toBe(false);
    expect(isSameOrigin('not a url', 'shinovare.com')).toBe(false);
  });
  it('CSP forbids objects, framing by others and foreign scripts', () => {
    const csp = buildCsp();
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('unsafe-eval');
    expect(buildCsp({ dev: true })).toContain('unsafe-eval');
  });
  it('constant-time compare', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});
