import { StatusBadge } from '@shinovare/design-system/react';
import { industries } from '@shinovare/design-system';
import { SITE, type Lang } from '@/lib/content/site';
import { LabArt } from './LabArt';

const LAB_SKIN: Record<string, keyof typeof industries> = {
  flora: 'flora',
  luxury: 'luxury',
  automotive: 'automotive',
  beverage: 'beverage',
  food: 'food',
  fashion: 'fashion',
  beauty: 'beauty',
  architecture: 'architecture',
};

/**
 * Experience Lab tiles. Each vertical wears its own art direction (surface, ink, accent).
 * Only verticals with an `href` are links; planned ones are plain tiles with their status.
 */
export function LabGrid({ lang }: { lang: Lang }) {
  const c = SITE[lang];
  return (
    <ul className="site-lab" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {c.lab.verticals.map((v, i) => {
        const skin = industries[LAB_SKIN[v.id] ?? 'corporate'];
        const light = parseInt(skin.surface.slice(1, 3), 16) > 128;
        const style = { ['--tile-bg' as string]: skin.surface, ['--tile-ink' as string]: skin.ink, ['--tile-accent' as string]: skin.accent, ['--d' as string]: i % 4 };
        const inner = (
          <>
            <LabArt id={v.id} />
            <div>
              <p className="site-lab__name">{v.name}</p>
              <p className="site-lab__line">{v.line}</p>
              {v.href ? (
                <p className="site-lab__open">
                  {c.lab.open}
                  <span aria-hidden="true"> →</span>
                </p>
              ) : null}
            </div>
            <div className="site-lab__foot">
              <span className="site-lab__swatch" aria-hidden="true">
                <i style={{ background: skin.surface }} />
                <i style={{ background: skin.ink }} />
                <i style={{ background: skin.accent }} />
              </span>
              <StatusBadge status={v.status} lang={lang} />
            </div>
          </>
        );
        return (
          <li key={v.id} data-reveal style={style} data-theme={light ? 'porcelain' : 'obsidian'}>
            {v.href ? (
              <a className="site-lab__tile" href={v.href} style={style}>
                {inner}
              </a>
            ) : (
              <div className="site-lab__tile" style={style}>
                {inner}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
