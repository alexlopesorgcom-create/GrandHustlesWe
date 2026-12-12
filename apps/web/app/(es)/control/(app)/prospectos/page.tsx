import type { Metadata } from 'next';
import { listLeads } from '@shinovare/core';
import { LeadsCrm } from '@/components/control/LeadsCrm';
import { PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Prospectos' };
export const dynamic = 'force-dynamic';

export default async function LeadsPage() {
  const { rt, ctx } = await requireControl('/control/prospectos', 'leads.read');
  const leads = await listLeads(rt.db, ctx);
  return (
    <>
      <PageHead eyebrow="Crecimiento" title="Prospectos" lead="Solicitudes reales del formulario del sitio, su seguimiento y un generador de propuestas bilingüe basado en los rangos documentados." />
      <LeadsCrm initial={leads} />
    </>
  );
}
