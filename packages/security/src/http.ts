/**
 * HTTP-level protections shared by every API route.
 */

/**
 * Same-origin check for state-changing requests (CSRF defence in depth, alongside the
 * per-session CSRF token and SameSite=Lax cookies). Browsers always send Origin on
 * cross-site POST/PUT/PATCH/DELETE; requests without Origin (server-to-server, mobile)
 * must authenticate with a bearer token instead of cookies.
 */
export function isSameOrigin(originHeader: string | null, hostHeader: string | null, allowed: string[] = []): boolean {
  if (!originHeader) return false;
  let origin: URL;
  try {
    origin = new URL(originHeader);
  } catch {
    return false;
  }
  if (allowed.includes(origin.origin)) return true;
  return !!hostHeader && origin.host === hostHeader;
}

export function clientIp(headers: { get(name: string): string | null }): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]!.trim().slice(0, 64);
  return (headers.get('x-real-ip') ?? 'unknown').slice(0, 64);
}

export interface CspOptions {
  dev?: boolean;
  /** Extra hosts allowed for form submissions / redirects (e.g. hosted checkout). */
  formAction?: string[];
  /** Request arrived over HTTPS: enables upgrade-insecure-requests and HSTS (default: !dev). */
  https?: boolean;
}

/**
 * Content-Security-Policy. Next.js App Router injects inline bootstrap scripts, so script-src
 * keeps 'unsafe-inline' until nonce-based CSP is enabled (requires dynamic rendering).
 * Documented as a known limitation in docs/SECURITY.md.
 */
export function buildCsp({ dev = false, formAction = [], https = !dev }: CspOptions = {}): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...(dev ? ['ws:'] : [])],
    'media-src': ["'self'", 'blob:'],
    'worker-src': ["'self'", 'blob:'],
    'frame-src': ["'self'"],
    'frame-ancestors': ["'self'"],
    'form-action': ["'self'", ...formAction],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(' ')}`);
  if (https) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function securityHeaders(opts: CspOptions = {}): Array<{ key: string; value: string }> {
  const headers = [
    { key: 'Content-Security-Policy', value: buildCsp(opts) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(self), usb=(), interest-cohort=()' },
  ];
  if (opts.https ?? !opts.dev) headers.push({ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' });
  return headers;
}
