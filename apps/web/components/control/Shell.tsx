'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Isotipo, ToastProvider } from '@shinovare/design-system/react';
import { ROLE_LABELS, type Permission, type Role } from '@shinovare/core/client';
import { api } from '@/lib/client/api';
import { StoreTimeProvider } from './time';
import type { ShellData } from '@/lib/server/control';

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  needs?: Permission;
  kind?: 'platform' | 'merchant';
}

const I = (d: string) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const NAV: NavItem[] = [
  { href: '/control', label: 'Resumen', icon: I('M3 10.5 10 4l7 6.5M5 9v7h4v-4h2v4h4V9') },
  { href: '/control/pedidos', label: 'Pedidos', icon: I('M4 4h12l-1 12H5L4 4Zm3 3h6M7 10h6'), needs: 'orders.read', kind: 'merchant' },
  { href: '/control/productos', label: 'Productos e inventario', icon: I('M3 6.5 10 3l7 3.5v7L10 17l-7-3.5v-7Zm0 0L10 10l7-3.5M10 10v7'), needs: 'catalog.read', kind: 'merchant' },
  { href: '/control/editor', label: 'Editor visual', icon: I('M4 16h3l8.5-8.5a2.1 2.1 0 0 0-3-3L4 13v3Zm7.5-10.5 3 3'), needs: 'pages.write', kind: 'merchant' },
  { href: '/control/reportes', label: 'Reportes', icon: I('M4 16V9m4 7V4m4 12v-5m4 5V7'), needs: 'reports.read', kind: 'merchant' },
  { href: '/control/prospectos', label: 'Prospectos', icon: I('M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 7a6 6 0 0 1 12 0'), needs: 'leads.read', kind: 'platform' },
  { href: '/control/simulador', label: 'Simulador financiero', icon: I('M3 16h14M5 13l3-4 3 2 4-6'), needs: 'finance.simulate', kind: 'platform' },
  { href: '/control/integraciones', label: 'Integraciones', icon: I('M7 7 4.5 4.5M13 13l2.5 2.5M8 12l4-4M6 9l-1.5 1.5a3 3 0 0 0 4.2 4.2L10 13m4-6 1.5-1.5a3 3 0 0 0-4.2-4.2L10 3'), needs: 'integrations.read' },
  { href: '/control/equipo', label: 'Equipo y sucursales', icon: I('M7 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm6.5 0a2 2 0 1 0 0-4M2.5 16a4.5 4.5 0 0 1 9 0m2-4.5a3.5 3.5 0 0 1 4 3.5'), needs: 'team.read' },
  { href: '/control/ajustes', label: 'Ajustes de la tienda', icon: I('M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm6-2.5-1.6-.6-.4-1 .8-1.5-1.4-1.4-1.5.8-1-.4L10.3 4H8.7l-.6 1.6-1 .4-1.5-.8L4.2 6.6l.8 1.5-.4 1L3 9.6v1.6l1.6.6.4 1-.8 1.5 1.4 1.4 1.5-.8 1 .4.6 1.6h1.6l.6-1.6 1-.4 1.5.8 1.4-1.4-.8-1.5.4-1 1.6-.6V10Z'), needs: 'settings.write', kind: 'merchant' },
  { href: '/control/auditoria', label: 'Auditoría', icon: I('M6 3h6l3 3v11H6V3Zm6 0v3h3M8.5 10h4M8.5 13h4'), needs: 'audit.read' },
];

export function Shell({ data, children }: { data: ShellData; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const perms = new Set(data.permissions);
  const items = NAV.filter((n) => (!n.needs || perms.has(n.needs as Permission)) && (!n.kind || n.kind === data.tenant.kind));
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const active = (href: string) => (href === '/control' ? path === '/control' : path.startsWith(href));

  const switchTo = async (tenantId: string) => {
    if (tenantId === data.tenant.id) return;
    setBusy(true);
    try {
      await api('/api/auth/switch', { body: { tenantId } });
      window.location.assign('/control');
    } finally {
      setBusy(false);
    }
  };
  const signOut = async () => {
    setBusy(true);
    await api('/api/auth/logout', { body: {} }).catch(() => null);
    window.location.assign('/control/login');
  };

  return (
    <ToastProvider>
      <div className="ctl" data-open={open || undefined}>
        <a className="shv-skip-link" href="#ctl-main">
          Saltar al contenido
        </a>
        <aside className="ctl-side">
          <div className="ctl-side__top">
            <a href="/control" className="ctl-brand" aria-label="SHINOVARE Control — inicio">
              <Isotipo size={24} />
              <span>
                SHINOVARE <b>Control</b>
              </span>
            </a>
            <button ref={menuButton} type="button" className="ctl-menu" aria-expanded={open} aria-controls="ctl-nav" onClick={() => setOpen((o) => !o)}>
              <span className="shv-visually-hidden">Menú</span>
              <span aria-hidden="true" />
            </button>
          </div>
          <div className="ctl-side__body" id="ctl-nav">
            <label className="ctl-tenant">
              <span className="ctl-tenant__label">Negocio</span>
              <select className="shv-select" value={data.tenant.id} onChange={(e) => switchTo(e.target.value)} disabled={busy || data.tenants.length < 2}>
                {data.tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <span className="ctl-tenant__meta">
                {ROLE_LABELS[data.tenant.role as Role]} {data.tenant.isDemo ? '· demostración' : ''}
              </span>
            </label>
            <nav aria-label="Secciones de Control">
              <ul className="ctl-nav">
                {items.map((n) => (
                  <li key={n.href}>
                    <a href={n.href} aria-current={active(n.href) ? 'page' : undefined}>
                      {n.icon}
                      <span>{n.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="ctl-user">
              <span className="ctl-user__name">{data.user.name}</span>
              <span className="ctl-user__mail">{data.user.email}</span>
              <button type="button" className="ctl-link" onClick={signOut} disabled={busy}>
                Cerrar sesión
              </button>
            </div>
          </div>
        </aside>
        <main className="ctl-main" id="ctl-main">
          <StoreTimeProvider timeZone={data.timeZone}>
          {data.demo ? (
            <p className="ctl-demo" role="note">
              Entorno de demostración · negocios y datos ficticios en una base de datos{' '}
              {data.persistent ? 'de prueba compartida' : 'temporal que se reinicia'}. Ningún pago es real.
            </p>
          ) : null}
          {children}
          </StoreTimeProvider>
        </main>
      </div>
    </ToastProvider>
  );
}
