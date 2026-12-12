import 'server-only';
import { createDatabaseFromEnv, migrate, type Database } from '@shinovare/database';
import { DEMO, getTenantBySlug, seedDemo } from '@shinovare/core';
import { RateLimiter } from '@shinovare/security';

/**
 * Demo password for the public, ephemeral demo database. It is intentionally public (shown on
 * the Control login page) and only ever used when no real database is configured, or when
 * SHINOVARE_DEMO=1 is set explicitly. Production deployments set DATABASE_URL and create
 * real users instead.
 */
export const PUBLIC_DEMO_PASSWORD = 'demo-shinovare-2026';

export interface Runtime {
  db: Database;
  demo: boolean;
  demoPassword: string | null;
  tenants: { platform: string; flora: string | null; bodega: string | null };
  limiters: { login: RateLimiter; leads: RateLimiter; orders: RateLimiter; uploads: RateLimiter; probe: RateLimiter; configs: RateLimiter };
  bootedAt: string;
}

const g = globalThis as typeof globalThis & { __shinovareRuntime?: Promise<Runtime> };

async function boot(): Promise<Runtime> {
  const db = await createDatabaseFromEnv({ DATABASE_URL: process.env.DATABASE_URL, PGLITE_DATA_DIR: process.env.PGLITE_DATA_DIR });
  await migrate(db);
  const demo = db.kind !== 'postgres' || process.env.SHINOVARE_DEMO === '1';
  const demoPassword = demo ? process.env.SHINOVARE_DEMO_PASSWORD || PUBLIC_DEMO_PASSWORD : null;
  if (demo && demoPassword) await seedDemo(db, demoPassword);
  const platform = await getTenantBySlug(db, DEMO.platformSlug);
  if (!platform) throw new Error('Platform tenant missing: run the provisioning script or enable SHINOVARE_DEMO=1.');
  const flora = await getTenantBySlug(db, DEMO.floraSlug);
  const bodega = await getTenantBySlug(db, DEMO.bodegaSlug);
  return {
    db,
    demo,
    demoPassword,
    tenants: { platform: platform.id, flora: flora?.id ?? null, bodega: bodega?.id ?? null },
    limiters: {
      login: new RateLimiter({ limit: 10, windowMs: 10 * 60_000 }),
      leads: new RateLimiter({ limit: 5, windowMs: 60 * 60_000 }),
      orders: new RateLimiter({ limit: 20, windowMs: 60 * 60_000 }),
      uploads: new RateLimiter({ limit: 60, windowMs: 60 * 60_000 }),
      probe: new RateLimiter({ limit: 30, windowMs: 10 * 60_000 }),
      configs: new RateLimiter({ limit: 40, windowMs: 60 * 60_000 }),
    },
    bootedAt: new Date().toISOString(),
  };
}

/** One runtime per server process (PGlite is in-process; pg keeps a small pool). */
export function getRuntime(): Promise<Runtime> {
  g.__shinovareRuntime ??= boot().catch((err) => {
    g.__shinovareRuntime = undefined;
    throw err;
  });
  return g.__shinovareRuntime;
}
