import { NextResponse, type NextRequest } from 'next/server';
import { securityHeaders } from '@shinovare/security/http.ts';

const dev = process.env.NODE_ENV !== 'production';
const variants = {
  https: securityHeaders({ dev, https: true }),
  http: securityHeaders({ dev, https: false }),
};
// Vercel previews (and any other non-production Vercel environment) hold demo data under a
// public link: keep them out of search engines. Production and self-hosted servers are unaffected.
const noindex = !!process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production';

/** Security headers on every document and API response (static assets excluded by matcher). */
export function proxy(req: NextRequest) {
  const https = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  // Layouts have no access to the URL; the Control layout needs it to send people back after login.
  // Always overwritten here, so a client cannot inject it.
  const headers = new Headers(req.headers);
  headers.set('x-shv-path', req.nextUrl.pathname);
  const res = NextResponse.next({ request: { headers } });
  for (const h of variants[https ? 'https' : 'http']) res.headers.set(h.key, h.value);
  // Only the standalone Voice document can request same-origin microphone access.
  if (req.nextUrl.pathname === '/lab/voice.html') {
    const policy = res.headers.get('Permissions-Policy');
    if (policy) res.headers.set('Permissions-Policy', policy.replace('microphone=()', 'microphone=(self)'));
  }
  if (noindex) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
};
