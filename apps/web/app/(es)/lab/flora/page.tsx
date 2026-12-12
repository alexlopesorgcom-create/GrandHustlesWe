import { getConfiguration, floraCompositionSchema, type FloraComposition } from '@shinovare/core';
import { DEMO } from '@shinovare/core';
import { FloraApp } from '@/components/flora/FloraApp';
import { getRuntime } from '@/lib/server/runtime';
import { loadFloraStore } from '@/lib/server/flora';

export default async function FloraPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const rt = await getRuntime();
  const { tenant, settings, catalog, content } = await loadFloraStore(rt, DEMO.floraSlug);
  const code = typeof sp.c === 'string' && /^[a-z0-9]{6,12}$/.test(sp.c) ? sp.c : null;
  let initial: FloraComposition | null = null;
  if (code) {
    try {
      const cfg = await getConfiguration(rt.db, tenant.id, code);
      const parsed = floraCompositionSchema.safeParse(cfg.data);
      if (cfg.kind === 'flora' && parsed.success) initial = parsed.data;
    } catch {
      initial = null;
    }
  }
  return (
    <FloraApp
      tenantSlug={tenant.slug}
      content={content}
      catalog={catalog}
      settings={settings}
      initial={initial}
      sharedCode={initial ? code : null}
      embed={sp.embed === '1'}
      preview={sp.preview === '1'}
    />
  );
}
