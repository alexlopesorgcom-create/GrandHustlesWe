import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import {
  AppError,
  AuthError,
  ForbiddenError,
  RateLimitError,
  ValidationError,
  requirePermission,
  resolveSession,
  tenantContext,
  verifyCsrf,
  type Permission,
  type Session,
  type TenantContext,
} from '@shinovare/core';
import { clientIp, isSameOrigin, type RateLimiter } from '@shinovare/security';
import { getRuntime, type Runtime } from './runtime';

export const SESSION_COOKIE = 'shv_session';
export const CSRF_COOKIE = 'shv_csrf';
const MAX_JSON_BYTES = 64 * 1024;
const secureCookies = process.env.NODE_ENV === 'production' && process.env.SHINOVARE_INSECURE_COOKIES !== '1';

function allowedOrigins(): string[] {
  return (process.env.SHINOVARE_ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

export interface RouteCtx<P> {
  rt: Runtime;
  params: P;
  ip: string;
}
export interface ControlCtx<P> extends RouteCtx<P> {
  session: Session;
  ctx: TenantContext;
}

export function json(data: unknown, init: ResponseInit = {}): NextResponse {
  const res = NextResponse.json(data, init);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const res = json({ error: { code: err.code, message: err.message, details: err.details ?? null } }, { status: err.status });
    if (err instanceof RateLimitError) res.headers.set('Retry-After', String(err.retryAfterSeconds));
    return res;
  }
  console.error('[shinovare] unhandled error', err);
  return json({ error: { code: 'internal', message: 'Error interno. Inténtalo de nuevo en unos segundos.', details: null } }, { status: 500 });
}

/**
 * Base wrapper for Route Handlers: same-origin check for state-changing requests (CSRF
 * defence-in-depth alongside SameSite cookies), runtime injection and uniform error mapping.
 * Webhooks opt out of the origin check because they authenticate with signatures instead.
 */
export function route<P = Record<string, string>>(
  handler: (req: NextRequest, c: RouteCtx<P>) => Promise<Response>,
  opts: { webhook?: boolean } = {},
) {
  return async (req: NextRequest, segment: { params: Promise<P> }): Promise<Response> => {
    try {
      const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      if (unsafe && !opts.webhook && !isSameOrigin(req.headers.get('origin'), req.headers.get('host'), allowedOrigins()))
        throw new ForbiddenError('Origen de la solicitud no permitido.');
      const rt = await getRuntime();
      return await handler(req, { rt, params: (await segment?.params) ?? ({} as P), ip: clientIp(req.headers) });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Authenticated SHINOVARE Control endpoint: session + CSRF + optional permission. */
export function control<P = Record<string, string>>(
  permission: Permission | null,
  handler: (req: NextRequest, c: ControlCtx<P>) => Promise<Response>,
) {
  return route<P>(async (req, c) => {
    const session = await resolveSession(c.rt.db, req.cookies.get(SESSION_COOKIE)?.value);
    if (!session || !session.tenant) throw new AuthError('Tu sesión expiró. Inicia sesión de nuevo.', 'unauthenticated');
    if (req.method !== 'GET' && req.method !== 'HEAD' && !verifyCsrf(session, req.headers.get('x-csrf-token')))
      throw new ForbiddenError('Token de seguridad no válido. Recarga la página.');
    const ctx = tenantContext(session, c.ip);
    if (permission) requirePermission(ctx, permission);
    return handler(req, { ...c, session, ctx });
  });
}

export async function readJson<T = unknown>(req: NextRequest, maxBytes = MAX_JSON_BYTES): Promise<T> {
  const type = req.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new ValidationError('Se esperaba JSON.');
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > maxBytes) throw new ValidationError('La solicitud es demasiado grande.');
  const text = await req.text();
  if (text.length > maxBytes) throw new ValidationError('La solicitud es demasiado grande.');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ValidationError('JSON mal formado.');
  }
}

export async function limit(limiter: RateLimiter, key: string): Promise<void> {
  const r = await limiter.check(key);
  if (!r.allowed) throw new RateLimitError(r.retryAfterSeconds);
}

export function setSessionCookies(res: NextResponse, token: string, csrfToken: string, expires: Date): void {
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/', expires });
  // Readable by our own scripts (double-submit); worthless without the httpOnly session cookie.
  res.cookies.set(CSRF_COOKIE, csrfToken, { httpOnly: false, secure: secureCookies, sameSite: 'strict', path: '/', expires });
}

export function clearSessionCookies(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/', maxAge: 0 });
  res.cookies.set(CSRF_COOKIE, '', { httpOnly: false, secure: secureCookies, sameSite: 'strict', path: '/', maxAge: 0 });
}

/** For Server Components / layouts in /control. */
export async function currentSession(): Promise<{ rt: Runtime; session: Session | null }> {
  const rt = await getRuntime();
  const jar = await cookies();
  const session = await resolveSession(rt.db, jar.get(SESSION_COOKIE)?.value);
  return { rt, session };
}
