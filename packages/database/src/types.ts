export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

export interface Queryable {
  /** Parameterised query ($1, $2…). Never interpolate user input into `sql`. */
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  /** Multi-statement execution without parameters (migrations only). */
  exec(sql: string): Promise<void>;
}

export type DatabaseKind = 'pglite-memory' | 'pglite-disk' | 'postgres';

export interface Database extends Queryable {
  readonly kind: DatabaseKind;
  /** True when data survives process restarts and is shared between server instances. */
  readonly persistent: boolean;
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
