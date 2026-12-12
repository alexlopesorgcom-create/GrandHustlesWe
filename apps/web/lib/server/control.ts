import 'server-only';
import { redirect } from 'next/navigation';
import { getStoreSettings, listUserTenants, tenantContext, type Permission, type Session, type TenantContext } from '@shinovare/core';
import { currentSession } from './http';
import type { Runtime } from './runtime';

export interface ControlPage {
  rt: Runtime;
  session: Session & { tenant: NonNullable<Session['tenant']> };
  ctx: TenantContext;
}

/** Server Components in /control: require a session (and optionally a permission) or redirect. */
export async function requireControl(path: string, permission?: Permission): Promise<ControlPage> {
  const { rt, session } = await currentSession();
  if (!session || !session.tenant) redirect(`/control/login?next=${encodeURIComponent(path)}`);
  const ctx = tenantContext(session);
  if (permission && !ctx.permissions.has(permission)) redirect('/control?denied=1');
  return { rt, session: session as ControlPage['session'], ctx };
}

export async function shellData(page: ControlPage) {
  const [tenants, settings] = await Promise.all([listUserTenants(page.rt.db, page.session.userId), getStoreSettings(page.rt.db, page.ctx.tenantId)]);
  return {
    user: { name: page.session.name, email: page.session.email },
    tenant: { id: page.session.tenant.id, name: page.session.tenant.name, slug: page.session.tenant.slug, kind: page.session.tenant.kind, isDemo: page.session.tenant.isDemo, role: page.session.tenant.role },
    tenants: (tenants as Array<{ id: string; name: string; role: string }>).map((t) => ({ id: t.id, name: t.name, role: t.role })),
    permissions: [...page.ctx.permissions],
    demo: page.rt.demo,
    // A shared Postgres keeps demo data between restarts; the in-memory demo does not.
    persistent: page.rt.db.persistent,
    timeZone: settings.timeZone,
  };
}
export type ShellData = Awaited<ReturnType<typeof shellData>>;
