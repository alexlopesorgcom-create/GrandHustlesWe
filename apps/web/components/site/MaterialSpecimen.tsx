import { useEffect, useState } from 'react';
import { MATERIALS, type MaterialId } from '@shinovare/design-system';
import { documentMotionReduced } from '@shinovare/motion-engine';
import type { Lang } from '@/lib/content/site';

/**
 * How long the window keeps the previous material while the new card enters (its entrances take
 * 620-760 ms and are mostly in place by then).
 */
const HOLD_MS = 280;

const SIZES = '(max-width: 640px) 96px, 300px';
const still = (id: MaterialId) => ({
  src: `/images/materials/${id}-360.webp`,
  srcSet: `/images/materials/${id}-360.webp 360w, /images/materials/${id}.webp 640w`,
});

/** The other materials load once the first specimen is on screen, so a sweep never waits. */
let warmed = false;
function warmStills() {
  if (warmed) return;
  warmed = true;
  for (const id of Object.keys(MATERIALS) as MaterialId[]) {
    const img = new Image();
    img.sizes = SIZES;
    img.srcset = still(id).srcSet;
  }
}

/**
 * Material specimen of a division: the isotipo in that division's material, photographed on the
 * specimen bench (scripts/render-stills.mjs renders it with the 3D engine's own materials and
 * studio), and the real finish parameters underneath. When the division changes, the new material
 * sweeps across the old one along the seam (CSS; instant with reduced motion).
 *
 * The specimen is a photograph on purpose, not a slot of the 3D scene: the scene draws on a canvas
 * fixed to the viewport, which would lag a frame behind scrolling and spill out of this chamfered
 * window. The panel that contains it is re-mounted on every selection, so `from` carries the
 * previous material for the sweep.
 *
 * The two motions take turns: the card enters first, with the previous material still in the window,
 * and the new material sweeps once the card is mostly in place. One motion at a time reads better,
 * and the card's entrance stays a single layer (an entrance that contains the sweep's layers has to
 * be redrawn whole on every frame). Quick presses re-mount the card before its sweep has started, so
 * they never start a sweep at all. With reduced motion there is no hold and no sweep.
 */
export function MaterialSpecimen({ material, from, lang }: { material: MaterialId; from?: MaterialId; lang: Lang }) {
  const spec = MATERIALS[material];
  const change = !!from && from !== material;
  // Only a press gives `from`, so this never runs on the server.
  const [held, setHeld] = useState(() => change && !documentMotionReduced());
  useEffect(() => {
    if (!held) return;
    const t = window.setTimeout(() => setHeld(false), HOLD_MS);
    return () => window.clearTimeout(t);
  }, [held]);
  useEffect(warmStills, []);
  const sweeping = change && !held;
  const shown = held ? from! : material;
  return (
    <figure className="site-specimen">
      <div className="site-specimen__window" data-specimen data-material={shown} data-from={sweeping ? from : undefined}>
        {sweeping ? <img {...still(from!)} sizes={SIZES} width={640} height={768} alt="" decoding="async" className="site-specimen__art site-specimen__art--from" /> : null}
        <img {...still(shown)} sizes={SIZES} width={640} height={768} alt="" decoding="async" className="site-specimen__art site-specimen__art--to" />
        <span className="site-specimen__marks" aria-hidden="true" />
        {sweeping ? <span className="site-specimen__light" aria-hidden="true" /> : null}
      </div>
      <figcaption className="site-specimen__caption">
        <span className="shv-eyebrow">{lang === 'es' ? 'Material' : 'Material'}</span>
        <strong className="site-specimen__name">{spec.name[lang]}</strong>
        <span className="site-specimen__finish">{spec.finish[lang]}</span>
      </figcaption>
    </figure>
  );
}
