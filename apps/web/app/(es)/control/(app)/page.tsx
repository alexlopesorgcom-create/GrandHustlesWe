import type { Metadata } from 'next';
import {
  getEditorState,
  getStoreSettings,
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  listLeads,
  listOrders,
  lowStock,
  ORDER_STATUS_LABELS,
  salesSummary,
} from '@shinovare/core';
import { PLATFORM_STATUS_LABEL, PROVIDERS, serverStatus } from '@shinovare/integrations';
import { Notice } from '@shinovare/design-system/react';
import { RevenueChart } from '@/components/control/RevenueChart';
import { PLATFORM_TONE } from '@/components/control/status';
import { Card, dateTime, Empty, Kpi, money, PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Resumen' };
export const dynamic = 'force-dynamic';

export default async function ControlHome({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const { rt, session, ctx } = await requireControl('/control');
  const can = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
  const first = session.name.split(' ')[0];

  if (ctx.tenantKind === 'platform') {
    const [leads, { timeZone }] = await Promise.all([can('leads.read') ? listLeads(rt.db, ctx) : [], getStoreSettings(rt.db, ctx.tenantId)]);
    const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s, leads.filter((l) => l.status === s).length]));
    return (
      <>
        <PageHead eyebrow="SHINOVARE · plataforma" title={`Hola, ${first}`} lead="Prospectos que llegan desde el sitio y herramientas internas del estudio." />
        {denied ? <Notice tone="warning">Tu rol no tiene acceso a esa sección.</Notice> : null}
        <div className="ctl-kpis">
          <Kpi label="Prospectos nuevos" value={counts.new ?? 0} note="Desde el formulario del sitio" />
          <Kpi label="En conversación" value={(counts.contacted ?? 0) + (counts.qualified ?? 0)} />
          <Kpi label="Propuestas enviadas" value={counts.proposal ?? 0} />
          <Kpi label="Ganados" value={counts.won ?? 0} />
        </div>
        <Card title="Últimos prospectos" action={<a className="ctl-link" href="/control/prospectos">Abrir prospectos →</a>}>
          {leads.length ? (
            <ul className="ctl-list">
              {leads.slice(0, 6).map((l) => (
                <li key={l.id}>
                  <span>
                    <strong>{l.name}</strong> {l.company ? `· ${l.company}` : ''}
                  </span>
                  <span className="ctl-muted">
                    {LEAD_STATUS_LABELS[l.status]} · {dateTime(l.createdAt, timeZone)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Aún no hay prospectos. Las solicitudes enviadas desde el formulario del sitio aparecen aquí.</Empty>
          )}
        </Card>
      </>
    );
  }

  const settings = await getStoreSettings(rt.db, ctx.tenantId);
  const [summary, orders, low, page] = await Promise.all([
    can('reports.read') ? salesSummary(rt.db, ctx, 14, settings.timeZone) : null,
    can('orders.read') ? listOrders(rt.db, ctx, { limit: 30 }) : [],
    can('catalog.read') ? lowStock(rt.db, ctx) : [],
    can('pages.write') ? getEditorState(rt.db, ctx, 'home').catch(() => null) : null,
  ]);
  const open = orders.filter((o) => !['completed', 'cancelled'].includes(o.status));
  const integrations = PROVIDERS.filter((p) => p.phase === 'implemented' && ['stripe', 'square', 'resend'].includes(p.id));

  return (
    <>
      <PageHead eyebrow={session.tenant.name} title={`Hola, ${first}`} lead="Lo que necesita tu atención hoy, con datos reales de la tienda.">
        <a className="shv-btn" data-variant="secondary" data-size="s" href="/lab/flora" target="_blank" rel="noopener">
          <span className="shv-btn__face">Ver tienda ↗</span>
        </a>
      </PageHead>
      {denied ? <Notice tone="warning">Tu rol no tiene acceso a esa sección.</Notice> : null}
      {!settings.acceptOrders ? <Notice tone="warning">La tienda no está aceptando pedidos. Puedes reactivarlos en Ajustes.</Notice> : null}

      {summary ? (
        <>
          <div className="ctl-kpis">
            <Kpi label="Ventas · 14 días" value={money(summary.totals.revenueCents, settings.currency)} />
            <Kpi label="Pedidos" value={summary.totals.orders} />
            <Kpi label="Ticket promedio" value={money(summary.totals.averageTicketCents, settings.currency)} />
            <Kpi label="Cancelados" value={summary.totals.cancelled} />
          </div>
          <Card title="Ingresos por día" action={<a className="ctl-link" href="/control/reportes">Reportes →</a>}>
            <RevenueChart days={summary.days} currency={settings.currency} />
          </Card>
        </>
      ) : null}

      <div className="ctl-grid-2">
        {can('orders.read') ? (
          <Card title={`Pedidos abiertos · ${open.length}`} action={<a className="ctl-link" href="/control/pedidos">Tablero →</a>}>
            {open.length ? (
              <ul className="ctl-list">
                {open.slice(0, 6).map((o) => (
                  <li key={o.id}>
                    <span>
                      <strong>Nº {o.number}</strong> · {o.customerName}
                    </span>
                    <span className="ctl-muted">
                      {ORDER_STATUS_LABELS[o.status]} · {o.fulfillment === 'pickup' ? 'Recoger' : 'Entrega'} {o.scheduledFor ? dateTime(o.scheduledFor, settings.timeZone) : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No hay pedidos abiertos. Los nuevos pedidos de la tienda llegan aquí.</Empty>
            )}
          </Card>
        ) : null}
        {can('catalog.read') ? (
          <Card title={`Inventario bajo · ${low.length}`} action={<a className="ctl-link" href="/control/productos">Inventario →</a>}>
            {low.length ? (
              <ul className="ctl-list">
                {low.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span className={p.stock === 0 ? 'ctl-danger' : 'ctl-warn'}>{p.stock === 0 ? 'Agotado' : `Quedan ${p.stock}`}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Todo el inventario está por encima de su mínimo.</Empty>
            )}
          </Card>
        ) : null}
        {page ? (
          <Card title="Página de la tienda" action={<a className="ctl-link" href="/control/editor">Editor →</a>}>
            <p className="ctl-muted">
              {page.publishedVersion ? `Versión publicada: ${page.publishedVersion}.` : 'Aún sin publicar.'}{' '}
              {page.hasUnpublishedChanges ? 'Hay cambios en el borrador sin publicar.' : 'El borrador coincide con lo publicado.'}
            </p>
          </Card>
        ) : null}
        {can('integrations.read') ? (
          <Card title="Integraciones" action={<a className="ctl-link" href="/control/integraciones">Detalle →</a>}>
            <ul className="ctl-list">
              {integrations.map((p) => {
                const st = serverStatus(p, process.env, { databaseKind: rt.db.kind });
                return (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span className="shv-status" data-tone={PLATFORM_TONE[st]} data-wrap="">
                      {PLATFORM_STATUS_LABEL[st]}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}
      </div>
    </>
  );
}
