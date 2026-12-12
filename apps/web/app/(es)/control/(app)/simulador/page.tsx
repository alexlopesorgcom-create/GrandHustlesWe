import type { Metadata } from 'next';
import { Simulator } from '@/components/control/Simulator';
import { PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Simulador financiero' };
export const dynamic = 'force-dynamic';

export default async function SimulatorPage() {
  await requireControl('/control/simulador', 'finance.simulate');
  return (
    <>
      <PageHead
        eyebrow="Interno · SHINOVARE"
        title="Simulador de rentabilidad"
        lead="Proyección con supuestos editables: precios, bajas, costos por cliente, soporte y adquisición. Sirve para decidir precios; no es una previsión de resultados."
      />
      <Simulator />
    </>
  );
}
