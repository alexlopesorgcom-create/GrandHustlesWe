import type { Metadata } from 'next';
import {
  getStoreSettings,
  LEAD_KIND_LABELS,
  LEAD_STATUS_LABELS,
  listAudit,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  ROLE_LABELS,
  type AuditEntry,
} from '@shinovare/core';
import { Card, dateTime, Empty, money, PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Auditoría' };
export const dynamic = 'force-dynamic';

const ACTIONS: Record<string, string> = {
  'auth.login': 'Inicio de sesión',
  'auth.switch_tenant': 'Cambio de negocio',
  'category.created': 'Categoría creada',
  'product.created': 'Producto creado',
  'product.updated': 'Producto actualizado',
  'product.price_changed': 'Precio cambiado',
  'product.deleted': 'Producto eliminado',
  'inventory.adjusted': 'Inventario ajustado',
  'order.created': 'Pedido recibido',
  'order.status_changed': 'Estado de pedido',
  'payment.event': 'Evento de pago',
  'page.published': 'Página publicada',
  'page.version_restored': 'Versión restaurada',
  'media.uploaded': 'Imagen subida',
  'settings.updated': 'Ajustes cambiados',
  'branch.created': 'Sucursal creada',
  'team.role_changed': 'Rol cambiado',
  'data.exported': 'Datos exportados',
  'lead.created': 'Solicitud recibida',
  'lead.updated': 'Prospecto actualizado',
};

const FIELDS: Record<string, string> = {
  name: 'nombre', description: 'descripción', priceCents: 'precio', stock: 'existencias', status: 'visibilidad',
  imageId: 'foto', attributes: 'apariencia', categoryId: 'categoría', lowStockThreshold: 'umbral de alerta',
  sku: 'SKU', position: 'orden', trackInventory: 'control de inventario',
};
const VISIBILITY: Record<string, string> = { active: 'visible', draft: 'oculto', archived: 'archivado' };
const REASONS: Record<string, string> = { adjustment: 'ajuste', restock: 'reposición', correction: 'corrección' };
const EXPORTS: Record<string, string> = { orders: 'Pedidos', products: 'Productos', inventory_movements: 'Movimientos de inventario' };

/** IPs are shown truncated: enough to spot patterns, not to identify a person. */
const maskIp = (ip: string | null) => (!ip ? '—' : ip.includes(':') ? `${ip.split(':').slice(0, 3).join(':')}:…` : ip.replace(/\.\d+$/, '.x'));

export default async function AuditPage() {
  const { rt, ctx } = await requireControl('/control/auditoria', 'audit.read');
  const [entries, { timeZone }] = await Promise.all([listAudit(rt.db, ctx, 150), getStoreSettings(rt.db, ctx.tenantId)]);
  return (
    <>
      <PageHead eyebrow="Seguridad" title="Auditoría" lead={`Registro de solo lectura: quién hizo qué y cuándo (hora de ${timeZone}). Nadie puede editarlo ni borrarlo desde la aplicación.`} />
      <Card>
        {entries.length ? (
          <div className="ctl-table-wrap">
            <table className="shv-table ctl-audit">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Quién</th>
                  <th scope="col">Acción</th>
                  <th scope="col">Detalle</th>
                  <th scope="col">IP</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="ctl-nowrap">{dateTime(e.createdAt, timeZone)}</td>
                    <td>{e.actorName ?? (e.action === 'payment.event' ? 'Proveedor de pago' : e.actorUserId ? 'Usuario' : 'Cliente de la tienda')}</td>
                    <td>{ACTIONS[e.action] ?? e.action}</td>
                    <td className="ctl-muted">{describe(e)}</td>
                    <td className="shv-mono ctl-nowrap">{maskIp(e.ip)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Aún no hay actividad registrada.</Empty>
        )}
      </Card>
    </>
  );
}

type Change = { from?: unknown; to?: unknown };
const str = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v));
const cents = (v: unknown) => (typeof v === 'number' ? money(v) : '—');

function describe(e: AuditEntry): string {
  const d = e.data as Record<string, unknown>;
  switch (e.action) {
    case 'product.created':
      return `${str(d.name)} · ${cents(d.priceCents)}`;
    case 'product.deleted':
    case 'category.created':
    case 'branch.created':
      return str(d.name);
    case 'product.updated':
    case 'product.price_changed':
      return Object.entries(d)
        .map(([k, v]) => {
          const c = (v ?? {}) as Change;
          if (k === 'priceCents') return `precio ${cents(c.from)} → ${cents(c.to)}`;
          if (k === 'stock' || k === 'lowStockThreshold') return `${FIELDS[k]} ${str(c.from)} → ${str(c.to)}`;
          if (k === 'status') return `${VISIBILITY[str(c.from)] ?? str(c.from)} → ${VISIBILITY[str(c.to)] ?? str(c.to)}`;
          if (k === 'name') return `nombre “${str(c.to)}”`;
          return FIELDS[k] ?? k;
        })
        .join(' · ');
    case 'inventory.adjusted': {
      const delta = Number(d.delta);
      return `${delta > 0 ? '+' : ''}${delta} (${REASONS[str(d.reason)] ?? str(d.reason)}) · quedan ${str(d.stock)}`;
    }
    case 'order.created':
      return `Pedido ${str(d.number)} · ${cents(d.totalCents)}`;
    case 'order.status_changed':
      return `Pedido ${str(d.number)}: ${label(ORDER_STATUS_LABELS, d.from)} → ${label(ORDER_STATUS_LABELS, d.to)}`;
    case 'payment.event':
      return `${str(d.provider)} · ${label(PAYMENT_STATUS_LABELS, d.from)} → ${label(PAYMENT_STATUS_LABELS, d.to)}${d.changed === false ? ' (sin cambio)' : ''}`;
    case 'page.published':
      return `Versión ${str(d.version)}${d.note ? ` · “${str(d.note)}”` : ''}`;
    case 'page.version_restored':
      return `Versión ${str(d.version)} copiada al borrador`;
    case 'media.uploaded':
      return `${str(d.contentType)} · ${Math.max(1, Math.round(Number(d.byteSize) / 1024))} KB`;
    case 'settings.updated':
      return Array.isArray(d.keys) ? d.keys.join(', ') : '';
    case 'team.role_changed':
      return `Nuevo rol: ${label(ROLE_LABELS, d.role)}`;
    case 'data.exported':
      return `${EXPORTS[e.entityType] ?? e.entityType} · ${str(d.rows)} filas`;
    case 'lead.created':
      return label(LEAD_KIND_LABELS, d.kind);
    case 'lead.updated':
      return d.status ? `Estado: ${label(LEAD_STATUS_LABELS, d.status)}` : 'Notas actualizadas';
    default:
      return '';
  }
}

function label(map: Record<string, string>, v: unknown): string {
  const k = str(v);
  return map[k] ?? k;
}
