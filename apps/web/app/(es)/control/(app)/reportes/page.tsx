import type { Metadata } from 'next';
import { getStoreSettings, salesSummary } from '@shinovare/core';
import { RevenueChart } from '@/components/control/RevenueChart';
import { Card, Empty, Kpi, money, PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Reportes' };
export const dynamic = 'force-dynamic';

const EXPORTS = [
  { entity: 'orders', label: 'Pedidos', note: 'Una fila por pedido, con totales y estado de pago.' },
  { entity: 'products', label: 'Productos', note: 'Catálogo con precio e inventario actual.' },
  { entity: 'inventory_movements', label: 'Movimientos de inventario', note: 'Cada entrada y salida con su motivo.' },
];

export default async function ReportsPage() {
  const { rt, ctx } = await requireControl('/control/reportes', 'reports.read');
  const settings = await getStoreSettings(rt.db, ctx.tenantId);
  const s = await salesSummary(rt.db, ctx, 30, settings.timeZone);
  return (
    <>
      <PageHead eyebrow="Análisis" title="Reportes" lead="Calculados a partir de los pedidos reales de la base de datos. Los pedidos cancelados no suman ingresos." />
      <div className="ctl-kpis">
        <Kpi label="Ventas · 30 días" value={money(s.totals.revenueCents, settings.currency)} />
        <Kpi label="Pedidos" value={s.totals.orders} />
        <Kpi label="Ticket promedio" value={money(s.totals.averageTicketCents, settings.currency)} />
        <Kpi label="Cancelados" value={s.totals.cancelled} />
      </div>
      <Card title="Ingresos por día · 30 días">
        <RevenueChart days={s.days} currency={settings.currency} />
      </Card>
      <div className="ctl-grid-2">
        <Card title="Productos más vendidos">
          {s.topProducts.length ? (
            <table className="shv-table">
              <thead>
                <tr>
                  <th scope="col">Producto</th>
                  <th scope="col">Unidades</th>
                  <th scope="col">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                {s.topProducts.map((p) => (
                  <tr key={p.name}>
                    <td>{p.name}</td>
                    <td className="shv-num">{p.units}</td>
                    <td className="shv-num">{money(p.revenueCents, settings.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>Sin ventas en los últimos 30 días.</Empty>
          )}
        </Card>
        <Card title="Exportar datos (CSV)">
          {ctx.permissions.has('data.export') ? (
            <ul className="ctl-list">
              {EXPORTS.map((e) => (
                <li key={e.entity}>
                  <span>
                    <strong>{e.label}</strong>
                    <span className="ctl-muted"> · {e.note}</span>
                  </span>
                  <a className="ctl-link" href={`/api/control/export/${e.entity}`} download>
                    Descargar
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Tu rol no puede exportar datos.</Empty>
          )}
          <p className="ctl-muted">Cada exportación queda registrada en la auditoría. Los archivos se abren en Excel, Numbers o Google Sheets.</p>
        </Card>
      </div>
    </>
  );
}
