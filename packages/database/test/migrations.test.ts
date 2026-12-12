import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPGliteDatabase, migrate, TENANT_TABLES, withTenant, type Database } from '../src/index';

let db: Database;
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';

beforeAll(async () => {
  db = await createPGliteDatabase();
  await migrate(db);
  await db.query(`insert into tenants (id, slug, name) values ($1,'tenant-a','A'), ($2,'tenant-b','B')`, [A, B]);
});
afterAll(() => db.close());

describe('migrations', () => {
  it('are idempotent', async () => {
    expect(await migrate(db)).toEqual([]);
  });

  it('enable FORCE row level security on every tenant table', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `select relname, relrowsecurity, relforcerowsecurity from pg_class where relname = any($1::text[])`,
      [TENANT_TABLES],
    );
    expect(r.rows).toHaveLength(TENANT_TABLES.length);
    for (const row of r.rows) {
      expect(row.relrowsecurity, row.relname).toBe(true);
      expect(row.relforcerowsecurity, row.relname).toBe(true);
    }
  });

  it('deny the application role any access to global auth tables', async () => {
    await expect(withTenant(db, A, (tx) => tx.query('select * from users'))).rejects.toThrow(/permission denied/);
    await expect(withTenant(db, A, (tx) => tx.query('select * from sessions'))).rejects.toThrow(/permission denied/);
  });

  it('make audit_log append-only for the application role', async () => {
    await withTenant(db, A, (tx) => tx.query(`insert into audit_log (tenant_id, action) values ($1, 'test.event')`, [A]));
    await expect(withTenant(db, A, (tx) => tx.query(`update audit_log set action = 'tampered'`))).rejects.toThrow(/permission denied/);
    await expect(withTenant(db, A, (tx) => tx.query(`delete from audit_log`))).rejects.toThrow(/permission denied/);
  });

  it('block cross-tenant foreign keys via composite references', async () => {
    const cat = await withTenant(db, B, (tx) =>
      tx.query<{ id: string }>(`insert into categories (tenant_id, name, slug) values ($1,'B cat','b-cat') returning id`, [B]),
    );
    await expect(
      withTenant(db, A, (tx) =>
        tx.query(`insert into products (tenant_id, category_id, name, slug, price_cents) values ($1,$2,'x','x',100)`, [A, cat.rows[0]!.id]),
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it('reject a non-UUID tenant id before touching the database', async () => {
    await expect(withTenant(db, "' or 1=1 --", async () => 1)).rejects.toThrow(/UUID/);
  });
});
