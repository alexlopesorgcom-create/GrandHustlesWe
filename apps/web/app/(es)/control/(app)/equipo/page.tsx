import type { Metadata } from 'next';
import { listBranches, listTeam, permissionsFor, ROLE_LABELS, ROLES, type Permission } from '@shinovare/core';
import { Branches, InviteNote, TeamTable } from '@/components/control/TeamManager';
import { Card, PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Equipo y sucursales' };
export const dynamic = 'force-dynamic';

/** Human description of the permission matrix — generated from the same table the server enforces. */
const CAPABILITIES: Array<{ label: string; needs: Permission }> = [
  { label: 'Ver pedidos y moverlos de estado', needs: 'orders.write' },
  { label: 'Ajustar inventario y marcar agotados', needs: 'inventory.write' },
  { label: 'Crear y editar productos', needs: 'catalog.write' },
  { label: 'Cambiar precios', needs: 'prices.write' },
  { label: 'Editar la página', needs: 'pages.write' },
  { label: 'Publicar la página', needs: 'pages.publish' },
  { label: 'Ver reportes y exportar', needs: 'data.export' },
  { label: 'Ver auditoría', needs: 'audit.read' },
  { label: 'Ajustes de la tienda y sucursales', needs: 'settings.write' },
  { label: 'Conectar pagos', needs: 'integrations.manage' },
  { label: 'Cambiar roles del equipo', needs: 'team.manage' },
];

export default async function TeamPage() {
  const { rt, ctx } = await requireControl('/control/equipo', 'team.read');
  const [team, branches] = await Promise.all([listTeam(rt.db, ctx), ctx.permissions.has('catalog.read') ? listBranches(rt.db, ctx) : Promise.resolve([])]);
  const matrix = ROLES.map((r) => ({ role: r, perms: permissionsFor(r, 'merchant') }));
  return (
    <>
      <PageHead eyebrow="Organización" title="Equipo y sucursales" lead="Cada persona entra con su propia cuenta y solo ve lo que su rol permite. El servidor aplica estos permisos en cada acción." />
      <div className="ctl-grid-2">
        <Card title="Equipo">
          <TeamTable members={team} me={ctx.userId ?? ''} canManage={ctx.permissions.has('team.manage')} />
          <InviteNote />
        </Card>
        <Card title="Sucursales">
          <Branches initial={branches} canManage={ctx.permissions.has('branches.manage')} />
        </Card>
      </div>
      <Card title="Qué puede hacer cada rol">
        <div className="ctl-table-wrap">
          <table className="shv-table ctl-matrix">
            <thead>
              <tr>
                <th scope="col">Acción</th>
                {matrix.map((m) => (
                  <th scope="col" key={m.role}>
                    {ROLE_LABELS[m.role]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CAPABILITIES.map((c) => (
                <tr key={c.needs}>
                  <th scope="row">{c.label}</th>
                  {matrix.map((m) => (
                    <td key={m.role} data-yes={m.perms.has(c.needs) || undefined}>
                      <span aria-hidden="true">{m.perms.has(c.needs) ? '✓' : '—'}</span>
                      <span className="shv-visually-hidden">{m.perms.has(c.needs) ? 'Sí' : 'No'}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
