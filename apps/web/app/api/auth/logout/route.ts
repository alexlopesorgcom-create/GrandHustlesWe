import { logout } from '@shinovare/core';
import { clearSessionCookies, json, route, SESSION_COOKIE } from '@/lib/server/http';

/** POST /api/auth/logout — revokes the session server-side, then clears the cookies. */
export const POST = route(async (req, { rt }) => {
  await logout(rt.db, req.cookies.get(SESSION_COOKIE)?.value);
  const res = json({ ok: true });
  clearSessionCookies(res);
  return res;
});
