import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DEMO } from '@shinovare/core';
import { Isotipo } from '@shinovare/design-system/react';
import { LoginForm } from '@/components/control/LoginForm';
import { currentSession } from '@/lib/server/http';
import { PUBLIC_DEMO_PASSWORD } from '@/lib/server/runtime';

export const metadata: Metadata = { title: 'Iniciar sesión' };
export const dynamic = 'force-dynamic';

const safeNext = (n: unknown) => (typeof n === 'string' && /^\/control(\/[a-z0-9/-]*)?$/.test(n) ? n : '/control');

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { rt, session } = await currentSession();
  if (session?.tenant) redirect(safeNext(sp.next));
  // Demo accounts exist only in demo mode, where the password is public by design.
  const demoPassword = rt.demo && !process.env.SHINOVARE_DEMO_PASSWORD ? PUBLIC_DEMO_PASSWORD : null;
  const accounts = rt.demo
    ? [
        { email: DEMO.users.floraOwner, label: 'Atelier Flora · propietaria', note: 'Acceso completo al negocio' },
        { email: DEMO.users.floraStaff, label: 'Atelier Flora · personal', note: 'Solo pedidos e inventario' },
        { email: DEMO.users.platform, label: 'SHINOVARE · equipo', note: 'Prospectos y simulador' },
      ]
    : [];
  return (
    <main className="ctl-login" data-embed={sp.embed === '1' || undefined}>
      <div className="ctl-login__panel">
        <a href="/es" className="ctl-brand" aria-label="SHINOVARE Control — ir al sitio principal">
          <Isotipo size={28} />
          <span>
            SHINOVARE <b>Control</b>
          </span>
        </a>
        <h1>Iniciar sesión</h1>
        <p className="ctl-lead">Administra pedidos, inventario, contenido y equipo de tu negocio.</p>
        <LoginForm next={safeNext(sp.next)} accounts={accounts} demoPassword={demoPassword} persistent={rt.db.persistent} />
      </div>
      <aside className="ctl-login__aside" aria-hidden="true">
        <Isotipo size={220} variant="outline" />
      </aside>
    </main>
  );
}
