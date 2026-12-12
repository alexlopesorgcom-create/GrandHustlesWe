import { login } from '@shinovare/core';
import { json, limit, readJson, route, setSessionCookies } from '@/lib/server/http';

/**
 * POST /api/auth/login — email + password. Rate-limited per IP and per account; the core
 * service adds progressive lockout and constant-time password checks. Errors never reveal
 * whether the email exists.
 */
export const POST = route(async (req, { rt, ip }) => {
  const body = await readJson<{ email?: unknown; password?: unknown }>(req, 4096);
  const email = typeof body.email === 'string' ? body.email.slice(0, 254) : '';
  await limit(rt.limiters.login, `ip:${ip}`);
  await limit(rt.limiters.login, `acct:${email.trim().toLowerCase()}`);
  const result = await login(rt.db, { email, password: typeof body.password === 'string' ? body.password : '', ip, userAgent: req.headers.get('user-agent') ?? undefined });
  const res = json({
    user: { name: result.session.name, email: result.session.email },
    tenant: result.session.tenant ? { slug: result.session.tenant.slug, name: result.session.tenant.name, role: result.session.tenant.role } : null,
  });
  setSessionCookies(res, result.token, result.csrfToken, result.expiresAt);
  return res;
});
