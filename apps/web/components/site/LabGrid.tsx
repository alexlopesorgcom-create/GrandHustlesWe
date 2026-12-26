import { StatusBadge } from '@shinovare/design-system/react';
import { industries } from '@shinovare/design-system';
import { SITE, type Lang } from '@/lib/content/site';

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
 * Experience Lab tiles. Each vertical wears its own art direction (surface, ink, accent) and opens
 * on a photograph of its object, shot on the tile's own surface so the picture and the tile are one
 * piece: rendered from the 3D scene where the vertical has one (scripts/lab-posters.mjs), otherwise
 * modelled in code and lit in the light studio (scripts/render-stills.mjs, scripts/stills/props.ts).
 * Only verticals with an `href` are links; planned ones are plain tiles with their status.
 */
export function LabGrid({
  lang,
  lead = false,
}: {
  lang: Lang;
  /**
   * The grid opens the page (/lab): on a wide screen its first row is in the first screen and comes
   * with the page instead of entering (site.css, `[data-lead]`). The entrance waits for the scripts
   * and would hold back the page's main picture.
   */
  lead?: boolean;
}) {
  const c = SITE[lang];
  return (
    <ul className="site-lab" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {c.lab.verticals.map((v, i) => {
        const skin = industries[LAB_SKIN[v.id] ?? 'corporate'];
        const light = parseInt(skin.surface.slice(1, 3), 16) > 128;
        const style = { ['--tile-bg' as string]: skin.surface, ['--tile-ink' as string]: skin.ink, ['--tile-accent' as string]: skin.accent, ['--d' as string]: i % 4 };
        const inner = (
          <>
            <span className="site-lab__cover">
              <img
                src={`/images/lab/cover-${v.id}-400.webp`}
                srcSet={`/images/lab/cover-${v.id}-400.webp 400w, /images/lab/cover-${v.id}.webp 720w`}
                sizes="(max-width: 560px) 100vw, (max-width: 1100px) 50vw, min(25vw, 340px)"
                width={720}
                height={576}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <div className="site-lab__body">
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
          <li key={v.id} data-reveal data-play data-lead={lead && i < 4 ? '' : undefined} style={style} data-theme={light ? 'porcelain' : 'obsidian'}>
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
