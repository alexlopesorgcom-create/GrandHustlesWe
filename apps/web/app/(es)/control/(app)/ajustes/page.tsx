import type { Metadata } from 'next';
import { getStoreSettings } from '@shinovare/core';
import { Notice } from '@shinovare/design-system/react';
import { SettingsForm } from '@/components/control/SettingsForm';
import { PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Ajustes de la tienda' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const { rt, ctx } = await requireControl('/control/ajustes', 'settings.write');
  if (ctx.tenantKind !== 'merchant') {
    return (
      <>
        <PageHead eyebrow="Tienda" title="Ajustes de la tienda" />
        <Notice tone="info">Este espacio no tiene tienda. Cambia a un negocio desde el selector de la barra lateral.</Notice>
      </>
    );
  }
  const settings = await getStoreSettings(rt.db, ctx.tenantId);
  return (
    <>
      <PageHead eyebrow="Tienda" title="Ajustes de la tienda" lead="Activa o desactiva funciones sin tocar código. Los cambios se aplican a la tienda en cuanto los guardas." />
      <SettingsForm initial={settings} />
    </>
  );
}
