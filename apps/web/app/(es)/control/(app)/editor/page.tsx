import type { Metadata } from 'next';
import { defaultFloraPage, ensurePage, floraPageSchema, getEditorState, type FloraPageContent } from '@shinovare/core';
import { Notice } from '@shinovare/design-system/react';
import { PageEditor } from '@/components/control/PageEditor';
import { PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Editor visual' };
export const dynamic = 'force-dynamic';

export default async function EditorPage() {
  const { rt, ctx } = await requireControl('/control/editor', 'pages.write');
  if (ctx.tenantSlug !== 'atelier-flora-demo') {
    return (
      <>
        <PageHead eyebrow="Contenido" title="Editor visual" />
        <Notice tone="info">El editor visual está disponible para tiendas con una plantilla de SHINOVARE Experiences. Este negocio aún no tiene una.</Notice>
      </>
    );
  }
  await ensurePage(rt.db, ctx.tenantId, 'home', 'Inicio de la tienda', defaultFloraPage);
  const state = await getEditorState<FloraPageContent>(rt.db, ctx, 'home');
  const draft = floraPageSchema.safeParse(state.draft);
  return (
    <>
      <PageHead eyebrow="Contenido" title="Editor visual" lead="Edita los textos y el estilo de la tienda. El borrador se guarda solo; los clientes ven los cambios cuando publicas." />
      <PageEditor slug="home" initial={{ ...state, draft: draft.success ? draft.data : defaultFloraPage }} canPublish={ctx.permissions.has('pages.publish')} />
    </>
  );
}
