import type { Metadata, Viewport } from 'next';
import { industryRoles, type ExperienceIndustry } from '@shinovare/design-system';
import type { Lang } from '@/lib/content/site';
import { LAB } from './experiences';

/** Metadata of a Lab page. Fictional brands are kept out of search results, like Atelier Flora. */
export function labMetadata(id: ExperienceIndustry, lang: Lang): Metadata {
  const c = LAB[id].copy[lang];
  const es = `/lab/${id}`;
  const en = `/en/lab/${id}`;
  return {
    title: `${LAB[id].name} — ${c.brand} (${lang === 'es' ? 'demostración' : 'demo'})`,
    description: `${c.lede} ${lang === 'es' ? 'Marca ficticia creada por SHINOVARE.' : 'A fictional brand created by SHINOVARE.'}`,
    alternates: { canonical: lang === 'es' ? es : en, languages: { es, en } },
    robots: { index: false, follow: true },
  };
}

export function labViewport(id: ExperienceIndustry): Viewport {
  return { themeColor: industryRoles[id].roles.bg };
}
