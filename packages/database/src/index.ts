import { migrations } from './migrations';
import { createPGliteDatabase } from './pglite';
import type { Database, Queryable } from './types';
import { UUID_RE } from './types';

export * from './types';
export { migrations, TENANT_TABLES } from './migrations';
export { createPGliteDatabase } from './pglite';

/** Apply pending migrations under an advisory lock (safe with concurrent cold starts). */
export async function migrate(db: Database): Promise<string[]> {
  // `create table if not exists` is not atomic in PostgreSQL: two sessions racing on an empty
  // database can both pass the check and one fails on the catalog's unique index. Same lock.
  await db.transaction(async (tx) => {
    await tx.query(`select pg_advisory_xact_lock(hashtext('shinovare_migrations'))`);
    await tx.query('create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())');
  });
  const appliedNow: string[] = [];
  for (const m of migrations) {
    await db.transaction(async (tx) => {
      await tx.query(`select pg_advisory_xact_lock(hashtext('shinovare_migrations'))`);
      const done = await tx.query('select 1 from schema_migrations where id = $1', [m.id]);
      if (done.rows.length) return;
      await tx.exec(m.sql);
      await tx.query('insert into schema_migrations (id) values ($1)', [m.id]);
      appliedNow.push(m.id);
    });
  }
  return appliedNow;
}

/**
 * Run `fn` inside a transaction as the restricted application role, scoped to one tenant.
 * Row-level security makes every other tenant's rows invisible and immutable for the
 * duration of the transaction. The role and setting are transaction-local (`set local`),
 * so pooled connections never leak a tenant context.
 */
export async function withTenant<T>(db: Database, tenantId: string, fn: (tx: Queryable) => Promise<T>): Promise<T> {
  if (!UUID_RE.test(tenantId)) throw new Error('withTenant: tenantId no es un UUID válido');
  return db.transaction(async (tx) => {
    await tx.query('set local role shinovare_app');
    await tx.query(`select set_config('app.tenant_id', $1, true)`, [tenantId]);
    return fn(tx);
  });
}

export interface DatabaseEnv {
  DATABASE_URL?: string;
  PGLITE_DATA_DIR?: string;
}

/** Choose the adapter from the environment: Postgres if DATABASE_URL, else PGlite. */
export async function createDatabaseFromEnv(env: DatabaseEnv = process.env as DatabaseEnv): Promise<Database> {
  if (env.DATABASE_URL) {
    const { createPostgresDatabase } = await import('./postgres');
    return createPostgresDatabase(env.DATABASE_URL);
  }
  return createPGliteDatabase(env.PGLITE_DATA_DIR ? { dataDir: env.PGLITE_DATA_DIR } : {});
}
