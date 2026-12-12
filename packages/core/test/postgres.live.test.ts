import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabaseFromEnv, migrate, withTenant, type Database } from '@shinovare/database';
import { DEMO, getTenantBySlug, login, seedDemo } from '../src/index';

/**
 * Opt-in suite against a real PostgreSQL server, the way a hosted deployment runs: several
 * serverless instances (separate pools) booting at once, a login role that is NOT a superuser,
 * and FORCE row-level security. Skipped unless SHINOVARE_TEST_PG_ADMIN_URL is set to a role with
 * CREATEDB and CREATEROLE (for example a hosted database's owner role). The suite creates a
 * throwaway database and drops it afterwards; it never touches the database in the URL.
 */
const ADMIN_URL = process.env.SHINOVARE_TEST_PG_ADMIN_URL;
const PASSWORD = 'live-test-password-2026';
const INSTANCES = 4;

describe.skipIf(!ADMIN_URL)('real PostgreSQL (opt-in)', () => {
  const dbName = `shinovare_live_${randomBytes(4).toString('hex')}`;
  let admin: pg.Client;
  let url: string;
  const instances: Database[] = [];

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL });
    await admin.connect();
    await admin.query(`create database ${dbName}`);
    const u = new URL(ADMIN_URL!);
    u.pathname = `/${dbName}`;
    url = u.toString();
    for (let i = 0; i < INSTANCES; i++) instances.push(await createDatabaseFromEnv({ DATABASE_URL: url }));
  });

  afterAll(async () => {
    await Promise.all(instances.map((d) => d.close()));
    if (admin) {
      // pool.end() resolves before every socket has closed: wait for the backends to leave.
      for (let i = 0; i < 40; i++) {
        const r = await admin.query<{ n: number }>(`select count(*)::int as n from pg_stat_activity where datname = $1`, [dbName]);
        if (r.rows[0]!.n === 0) break;
        await new Promise((ok) => setTimeout(ok, 50));
      }
      await admin.query(`drop database if exists ${dbName} with (force)`);
      await admin.end();
    }
  });

  it('survives the server closing idle connections (hosted databases do this when they scale to zero)', async () => {
    const db = instances[3]!;
    await db.query('select 1');
    const pid = await db.query<{ pid: number }>('select pg_backend_pid() as pid');
    await admin.query('select pg_terminate_backend($1)', [pid.rows[0]!.pid]);
    await new Promise((ok) => setTimeout(ok, 100));
    // No crash, and the next query gets a fresh connection.
    expect((await db.query<{ ok: number }>('select 1 as ok')).rows[0]!.ok).toBe(1);
  });

  it('boots several instances at once on an empty database: one seeds, the rest wait and reuse it', async () => {
    const results = await Promise.all(
      instances.map(async (d) => {
        await migrate(d);
        return seedDemo(d, PASSWORD);
      }),
    );
    expect(results.filter((r) => r.created)).toHaveLength(1);
    const db = instances[0]!;
    const tenants = await db.query<{ slug: string }>(`select slug from tenants order by slug`);
    expect(tenants.rows.map((r) => r.slug)).toEqual([DEMO.floraSlug, DEMO.bodegaSlug, DEMO.platformSlug].sort());
    const users = await db.query<{ n: number }>(`select count(*)::int as n from users`);
    expect(users.rows[0]!.n).toBe(4);
  });

  it('runs as a role that cannot bypass row-level security', async () => {
    const db = instances[0]!;
    const role = await db.query<{ rolsuper: boolean; rolbypassrls: boolean }>(
      `select rolsuper, rolbypassrls from pg_roles where rolname = current_user`,
    );
    expect(role.rows[0], 'run this suite as a non-superuser role, like a hosted database owner').toEqual({ rolsuper: false, rolbypassrls: false });
    // FORCE RLS: without a tenant context even the tables' owner sees no tenant rows…
    const bare = await db.query<{ n: number }>(`select count(*)::int as n from products`);
    expect(bare.rows[0]!.n).toBe(0);
    // …and inside withTenant it sees exactly that tenant's catalogue.
    const flora = await getTenantBySlug(db, DEMO.floraSlug);
    const scoped = await withTenant(db, flora!.id, (tx) => tx.query<{ n: number }>(`select count(*)::int as n from products`));
    expect(scoped.rows[0]!.n).toBe(27);
  });

  it('signs in through the pg adapter and keeps the session in the shared database', async () => {
    const r = await login(instances[1]!, { email: DEMO.users.floraOwner, password: PASSWORD, ip: '127.0.0.1' });
    expect(r.session.tenant?.slug).toBe(DEMO.floraSlug);
    // Another instance (another pool) sees the same session row.
    const seen = await instances[2]!.query<{ n: number }>(`select count(*)::int as n from sessions where user_id = $1`, [r.session.userId]);
    expect(seen.rows[0]!.n).toBeGreaterThan(0);
  });
});
