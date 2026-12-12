import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '@shinovare/database';
import {
  AuthError, ForbiddenError, createProduct, listProducts, login, logout, resolveSession, tenantContext, updateProduct,
  verifyCsrf, listUserTenants, switchTenant, updateMemberRole, listTeam, exportCsv,
} from '../src/index';
import { ctxFor, DEMO, PASSWORD, setupDemoDb } from './helpers';

let db: Database;
beforeAll(async () => {
  db = await setupDemoDb();
});
afterAll(() => db.close());

describe('authentication', () => {
  it('rejects wrong passwords and unknown users with the same error', async () => {
    await expect(login(db, { email: DEMO.users.floraOwner, password: 'wrong-password-123' })).rejects.toThrow('Credenciales inválidas.');
    await expect(login(db, { email: 'nobody@nowhere.test', password: 'whatever-12345' })).rejects.toThrow('Credenciales inválidas.');
  });

  it('issues opaque session + CSRF tokens; only hashes are stored', async () => {
    const r = await login(db, { email: DEMO.users.floraOwner, password: PASSWORD });
    expect(r.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = await db.query<{ token_hash: string }>('select token_hash from sessions where id = $1', [r.session.id]);
    expect(stored.rows[0]!.token_hash).not.toBe(r.token);
    expect(verifyCsrf(r.session, r.csrfToken)).toBe(true);
    expect(verifyCsrf(r.session, 'forged-token')).toBe(false);
    expect(verifyCsrf(r.session, null)).toBe(false);
  });

  it('logout invalidates the session server-side', async () => {
    const r = await login(db, { email: DEMO.users.floraOwner, password: PASSWORD });
    expect(await resolveSession(db, r.token)).not.toBeNull();
    await logout(db, r.token);
    expect(await resolveSession(db, r.token)).toBeNull();
  });

  it('ignores garbage tokens', async () => {
    expect(await resolveSession(db, '')).toBeNull();
    expect(await resolveSession(db, 'x'.repeat(500))).toBeNull();
    expect(await resolveSession(db, "' or 1=1 --aaaaaaaaaaaaaaaaaaaa")).toBeNull();
  });

  it('locks the account after 5 failed attempts', async () => {
    for (let i = 0; i < 5; i++) {
      await expect(login(db, { email: DEMO.users.bodegaOwner, password: `bad-password-${i}` })).rejects.toBeInstanceOf(AuthError);
    }
    await expect(login(db, { email: DEMO.users.bodegaOwner, password: PASSWORD })).rejects.toThrow(/bloqueada/);
    await db.query(`update users set locked_until = null, failed_logins = 0 where email = $1`, [DEMO.users.bodegaOwner]);
    await expect(login(db, { email: DEMO.users.bodegaOwner, password: PASSWORD })).resolves.toBeTruthy();
  });
});

describe('roles and permissions (server-side)', () => {
  it('staff can read the catalog but cannot change prices or create products', async () => {
    const staff = await ctxFor(db, DEMO.users.floraStaff);
    const product = (await listProducts(db, staff))[0]!;
    await expect(updateProduct(db, staff, product.id, { priceCents: 1 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createProduct(db, staff, { name: 'x', priceCents: 1 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(exportCsv(db, staff, 'orders')).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('owner can change prices', async () => {
    const owner = await ctxFor(db, DEMO.users.floraOwner);
    const product = (await listProducts(db, owner))[0]!;
    const updated = await updateProduct(db, owner, product.id, { priceCents: product.priceCents + 10 });
    expect(updated.priceCents).toBe(product.priceCents + 10);
  });

  it('platform user opens SHINOVARE at login and can switch to a client workspace it belongs to', async () => {
    const r = await login(db, { email: DEMO.users.platform, password: PASSWORD });
    expect(r.session.tenant).toMatchObject({ slug: DEMO.platformSlug, kind: 'platform' });
    const atLogin = tenantContext(r.session);
    expect(atLogin.permissions.has('leads.read')).toBe(true);
    expect(atLogin.permissions.has('finance.simulate')).toBe(true);

    const tenants = await listUserTenants(db, r.session.userId);
    expect(tenants.map((t) => t.slug).sort()).toEqual([DEMO.floraSlug, DEMO.platformSlug].sort());
    const flora = tenants.find((t) => t.kind === 'merchant')!;
    await switchTenant(db, r.session, flora.id);
    const inFlora = tenantContext((await resolveSession(db, r.token))!);
    expect(inFlora.tenantId).toBe(flora.id);
    expect(inFlora.permissions.has('orders.read')).toBe(true);
    // Platform-only permissions do not travel into a client workspace.
    expect(inFlora.permissions.has('leads.read')).toBe(false);
    expect(inFlora.permissions.has('finance.simulate')).toBe(false);
  });

  it('merchant users open their own business at login', async () => {
    const r = await login(db, { email: DEMO.users.floraStaff, password: PASSWORD });
    expect(r.session.tenant).toMatchObject({ slug: DEMO.floraSlug, kind: 'merchant', role: 'staff' });
  });

  it('only owners manage the team, and nobody can change their own role', async () => {
    const owner = await ctxFor(db, DEMO.users.floraOwner);
    const staff = await ctxFor(db, DEMO.users.floraStaff);
    const team = await listTeam(db, owner);
    const staffMember = team.find((m) => m.email === DEMO.users.floraStaff)!;
    await expect(updateMemberRole(db, staff, staffMember.userId, 'owner')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateMemberRole(db, owner, owner.userId!, 'staff')).rejects.toThrow(/propio rol/);
    await updateMemberRole(db, owner, staffMember.userId, 'manager');
    await updateMemberRole(db, owner, staffMember.userId, 'staff');
  });
});
