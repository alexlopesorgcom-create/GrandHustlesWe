import pg from 'pg';
import type { Database, Queryable } from './types';

// int8 / numeric come back as strings by default in node-postgres; normalise like PGlite.
pg.types.setTypeParser(20, (v: string) => {
  const n = Number(v);
  return Number.isSafeInteger(n) ? n : v;
});
pg.types.setTypeParser(1700, (v: string) => Number.parseFloat(v));

function wrap(client: pg.Pool | pg.PoolClient): Queryable {
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const r = await client.query(sql, params as unknown[]);
      return { rows: r.rows as T[], rowCount: r.rowCount ?? r.rows.length };
    },
    async exec(sql: string) {
      await client.query(sql);
    },
  };
}

/**
 * Production adapter (Supabase, Neon, RDS, self-hosted…). Requires DATABASE_URL.
 * The login role must be allowed to `SET ROLE shinovare_app` (granted by the first migration)
 * and must NOT be used directly for tenant data: every tenant query runs through withTenant().
 */
export async function createPostgresDatabase(connectionString: string): Promise<Database> {
  const pool = new pg.Pool({
    connectionString,
    max: Number(process.env.PG_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
  });
  // The server may close an idle pooled connection at any time (a hosted database scaling to
  // zero, a pooler recycling connections, a network blip). node-postgres reports it as an
  // 'error' event on the pool, which would crash the process if nobody listened. The pool has
  // already discarded that client; the next query simply opens a new connection.
  pool.on('error', (err: Error & { code?: string }) => {
    console.error(`[database] idle connection closed by the server (${err.code ?? err.message}); it will be replaced on demand.`);
  });
  // Fail fast on bad credentials instead of on the first user request.
  await pool.query('select 1');
  const base = wrap(pool);
  return {
    ...base,
    kind: 'postgres',
    persistent: true,
    async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await fn(wrap(client));
        await client.query('commit');
        return result;
      } catch (err) {
        await client.query('rollback').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
