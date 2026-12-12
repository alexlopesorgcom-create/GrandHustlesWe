import { createPGliteDatabase, migrate, type Database } from '@shinovare/database';
import { DEMO, getTenantBySlug, login, seedDemo, tenantContext, type TenantContext } from '../src/index';

export const PASSWORD = 'demo-password-2026!';

export async function setupDemoDb(): Promise<Database> {
  const db = await createPGliteDatabase();
  await migrate(db);
  await seedDemo(db, PASSWORD);
  return db;
}

export async function ctxFor(db: Database, email: string): Promise<TenantContext> {
  const { session } = await login(db, { email, password: PASSWORD, ip: '127.0.0.1' });
  return tenantContext(session, '127.0.0.1');
}

export async function tenantId(db: Database, slug: string): Promise<string> {
  const t = await getTenantBySlug(db, slug);
  if (!t) throw new Error(`tenant ${slug} missing`);
  return t.id;
}

export { DEMO };
