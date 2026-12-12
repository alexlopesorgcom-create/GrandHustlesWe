import type { Database } from '@shinovare/database';
import { UUID_RE, withTenant } from '@shinovare/database';
import {
  getDummyHash,
  hashPassword,
  needsRehash,
  randomToken,
  safeEqual,
  sha256Hex,
  verifyPassword,
} from '@shinovare/security';
import { AuthError, ForbiddenError, NotFoundError, ValidationError } from '../errors';
import { permissionsFor, requirePermission, ROLES, type Role, type TenantContext } from '../permissions';
import { audit } from './audit';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // absolute lifetime: 12 h
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

export interface SessionTenant {
  id: string;
  slug: string;
  name: string;
  kind: 'platform' | 'merchant';
  isDemo: boolean;
  role: Role;
}

export interface Session {
  id: string;
  userId: string;
  email: string;
  name: string;
  platformRole: 'platform_admin' | null;
  csrfHash: string;
  expiresAt: Date;
  tenant: SessionTenant | null;
}

export interface LoginResult {
  token: string;
  csrfToken: string;
  expiresAt: Date;
  session: Session;
}

const normEmail = (email: string) => email.trim().toLowerCase();

export async function createUser(
  db: Database,
  input: { email: string; name: string; password: string; platformRole?: 'platform_admin' | null },
): Promise<{ id: string }> {
  const email = normEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Correo no válido.');
  const hash = await hashPassword(input.password);
  const r = await db.query<{ id: string }>(
    `insert into users (email, name, password_hash, platform_role) values ($1, $2, $3, $4) returning id`,
    [email, input.name.trim(), hash, input.platformRole ?? null],
  );
  return r.rows[0]!;
}

export async function addMembership(db: Database, userId: string, tenantId: string, role: Role): Promise<void> {
  await db.query(
    `insert into memberships (user_id, tenant_id, role) values ($1, $2, $3)
     on conflict (user_id, tenant_id) do update set role = excluded.role`,
    [userId, tenantId, role],
  );
}

export async function login(
  db: Database,
  input: { email: string; password: string; ip?: string; userAgent?: string },
): Promise<LoginResult> {
  const email = normEmail(input.email ?? '');
  const password = typeof input.password === 'string' ? input.password : '';
  const r = await db.query<{
    id: string; password_hash: string; disabled: boolean; failed_logins: number; locked_until: Date | null;
  }>(`select id, password_hash, disabled, failed_logins, locked_until from users where email = $1`, [email]);
  const user = r.rows[0];

  if (!user) {
    await verifyPassword(password, await getDummyHash()); // uniform timing: no user enumeration
    throw new AuthError();
  }
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new AuthError('Cuenta bloqueada temporalmente por intentos fallidos. Inténtalo más tarde.', 'locked');
  }
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    await db.query(
      `update users set failed_logins = failed_logins + 1,
         locked_until = case when failed_logins + 1 >= $2 then now() + ($3 || ' minutes')::interval else locked_until end
       where id = $1`,
      [user.id, MAX_FAILED_LOGINS, String(LOCK_MINUTES)],
    );
    throw new AuthError();
  }
  if (user.disabled) throw new AuthError('Esta cuenta está desactivada.', 'disabled');

  const rehash = needsRehash(user.password_hash) ? await hashPassword(password) : null;
  await db.query(
    `update users set failed_logins = 0, locked_until = null, password_hash = coalesce($2, password_hash) where id = $1`,
    [user.id, rehash],
  );

  // Workspace opened at login. A SHINOVARE team member opens the platform workspace (prospects,
  // simulator) and reaches client workspaces they also belong to through the "Negocio" selector;
  // anyone else opens their oldest membership.
  const membership = await db.query<{ tenant_id: string }>(
    `select m.tenant_id from memberships m join tenants t on t.id = m.tenant_id
     where m.user_id = $1 and t.status <> 'suspended'
     order by (t.kind = 'platform') desc, m.created_at asc limit 1`,
    [user.id],
  );
  const tenantId = membership.rows[0]?.tenant_id ?? null;

  const token = randomToken(32);
  const csrfToken = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.query(`delete from sessions where user_id = $1 and expires_at < now()`, [user.id]);
  await db.query(
    `insert into sessions (token_hash, csrf_hash, user_id, tenant_id, ip, user_agent, expires_at)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [sha256Hex(token), sha256Hex(csrfToken), user.id, tenantId, input.ip ?? null, input.userAgent?.slice(0, 300) ?? null, expiresAt],
  );
  if (tenantId) {
    await withTenant(db, tenantId, (tx) => audit(tx, { tenantId, userId: user.id, ip: input.ip }, 'auth.login'));
  }
  const session = await resolveSession(db, token);
  if (!session) throw new AuthError();
  return { token, csrfToken, expiresAt, session };
}

export async function resolveSession(db: Database, token: string | undefined | null): Promise<Session | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  const r = await db.query<{
    session_id: string; csrf_hash: string; expires_at: Date; last_seen_at: Date;
    user_id: string; email: string; name: string; platform_role: 'platform_admin' | null; disabled: boolean;
    tenant_id: string | null; tenant_slug: string | null; tenant_name: string | null;
    tenant_kind: 'platform' | 'merchant' | null; tenant_status: string | null; is_demo: boolean | null; role: Role | null;
  }>(
    `select s.id as session_id, s.csrf_hash, s.expires_at, s.last_seen_at,
            u.id as user_id, u.email, u.name, u.platform_role, u.disabled,
            t.id as tenant_id, t.slug as tenant_slug, t.name as tenant_name, t.kind as tenant_kind,
            t.status as tenant_status, t.is_demo, m.role
     from sessions s
     join users u on u.id = s.user_id
     left join tenants t on t.id = s.tenant_id
     left join memberships m on m.user_id = u.id and m.tenant_id = s.tenant_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [sha256Hex(token)],
  );
  const row = r.rows[0];
  if (!row || row.disabled) return null;
  if (Date.now() - new Date(row.last_seen_at).getTime() > 5 * 60 * 1000) {
    await db.query(`update sessions set last_seen_at = now() where id = $1`, [row.session_id]);
  }
  const tenantUsable = row.tenant_id && row.role && row.tenant_status !== 'suspended';
  return {
    id: row.session_id,
    userId: row.user_id,
    email: row.email,
    name: row.name,
    platformRole: row.platform_role,
    csrfHash: row.csrf_hash,
    expiresAt: new Date(row.expires_at),
    tenant: tenantUsable
      ? { id: row.tenant_id!, slug: row.tenant_slug!, name: row.tenant_name!, kind: row.tenant_kind!, isDemo: !!row.is_demo, role: row.role! }
      : null,
  };
}

export function verifyCsrf(session: Session, token: string | null | undefined): boolean {
  if (!token) return false;
  return safeEqual(sha256Hex(token), session.csrfHash);
}

export function tenantContext(session: Session, ip?: string): TenantContext {
  if (!session.tenant) throw new ForbiddenError('No tienes acceso a ningún negocio activo.');
  return {
    tenantId: session.tenant.id,
    tenantSlug: session.tenant.slug,
    tenantKind: session.tenant.kind,
    userId: session.userId,
    role: session.tenant.role,
    permissions: permissionsFor(session.tenant.role, session.tenant.kind),
    ip,
  };
}

export async function logout(db: Database, token: string | undefined | null): Promise<void> {
  if (!token) return;
  await db.query(`delete from sessions where token_hash = $1`, [sha256Hex(token)]);
}

export async function listUserTenants(db: Database, userId: string) {
  const r = await db.query<{ id: string; slug: string; name: string; kind: 'platform' | 'merchant'; role: Role; is_demo: boolean }>(
    `select t.id, t.slug, t.name, t.kind, m.role, t.is_demo from memberships m join tenants t on t.id = m.tenant_id
     where m.user_id = $1 and t.status <> 'suspended' order by t.kind desc, t.name`,
    [userId],
  );
  return r.rows;
}

/** Switch the active tenant of a session. Membership is verified server-side. */
export async function switchTenant(db: Database, session: Session, tenantId: string, ip?: string): Promise<void> {
  const m = await db.query(
    `select 1 from memberships m join tenants t on t.id = m.tenant_id
     where m.user_id = $1 and m.tenant_id = $2 and t.status <> 'suspended'`,
    [session.userId, tenantId],
  );
  if (!m.rows.length) throw new ForbiddenError('No perteneces a ese negocio.');
  await db.query(`update sessions set tenant_id = $2 where id = $1`, [session.id, tenantId]);
  await withTenant(db, tenantId, (tx) => audit(tx, { tenantId, userId: session.userId, ip }, 'auth.switch_tenant'));
}

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  role: Role;
  since: string;
}

export async function listTeam(db: Database, ctx: TenantContext): Promise<TeamMember[]> {
  requirePermission(ctx, 'team.read');
  const r = await db.query<{ user_id: string; name: string; email: string; role: Role; created_at: Date }>(
    `select m.user_id, u.name, u.email, m.role, m.created_at from memberships m join users u on u.id = m.user_id
     where m.tenant_id = $1 order by m.created_at`,
    [ctx.tenantId],
  );
  return r.rows.map((x) => ({ userId: x.user_id, name: x.name, email: x.email, role: x.role, since: new Date(x.created_at).toISOString() }));
}

export async function updateMemberRole(db: Database, ctx: TenantContext, userId: string, role: Role): Promise<void> {
  requirePermission(ctx, 'team.manage');
  if (!(ROLES as readonly string[]).includes(role)) throw new ValidationError('Rol no válido.');
  if (!UUID_RE.test(userId)) throw new NotFoundError();
  // Nobody changes their own role, so the acting owner always remains an owner.
  if (userId === ctx.userId) throw new ValidationError('No puedes cambiar tu propio rol.');
  const r = await db.query(`update memberships set role = $3 where tenant_id = $1 and user_id = $2`, [ctx.tenantId, userId, role]);
  if (!r.rowCount) throw new NotFoundError();
  await withTenant(db, ctx.tenantId, (tx) => audit(tx, ctx, 'team.role_changed', 'user', userId, { role }));
}

export async function getTenantBySlug(db: Database, slug: string) {
  const r = await db.query<{ id: string; slug: string; name: string; kind: 'platform' | 'merchant'; status: string; is_demo: boolean; plan: string }>(
    `select id, slug, name, kind, status, is_demo, plan from tenants where slug = $1`,
    [slug],
  );
  return r.rows[0] ?? null;
}

export async function createTenant(
  db: Database,
  input: { slug: string; name: string; kind?: 'platform' | 'merchant'; plan?: string; isDemo?: boolean; status?: string },
): Promise<{ id: string }> {
  const r = await db.query<{ id: string }>(
    `insert into tenants (slug, name, kind, plan, is_demo, status) values ($1, $2, $3, $4, $5, $6) returning id`,
    [input.slug, input.name, input.kind ?? 'merchant', input.plan ?? 'starter', input.isDemo ?? false, input.status ?? 'active'],
  );
  return r.rows[0]!;
}
