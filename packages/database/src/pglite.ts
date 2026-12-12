import { PGlite } from '@electric-sql/pglite';
import type { Database, Queryable } from './types';

type PGliteLike = Pick<PGlite, 'query' | 'exec'>;

function wrap(q: PGliteLike): Queryable {
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const r = await q.query<T>(sql, params as never[]);
      return { rows: r.rows, rowCount: r.affectedRows || r.rows.length };
    },
    async exec(sql: string) {
      await q.exec(sql);
    },
  };
}

/**
 * PGlite = real PostgreSQL compiled to WebAssembly, running in-process.
 * Used for development, automated tests and the self-contained demo. Same SQL, same
 * row-level-security policies as production Postgres.
 *  - no dataDir → in-memory (ephemeral: lost on restart, not shared between instances)
 *  - dataDir   → persisted on local disk (single process only)
 */
export async function createPGliteDatabase(opts: { dataDir?: string } = {}): Promise<Database> {
  const pg = opts.dataDir ? new PGlite(opts.dataDir) : new PGlite();
  await pg.waitReady;
  const base = wrap(pg);
  return {
    ...base,
    kind: opts.dataDir ? 'pglite-disk' : 'pglite-memory',
    persistent: false,
    transaction: <T>(fn: (tx: Queryable) => Promise<T>) => pg.transaction((tx) => fn(wrap(tx))),
    close: () => pg.close(),
  };
}
