import { useEffect, useState } from 'react';
import { ISOTIPO_BOX, ISOTIPO_PATHS, MATERIALS, type MaterialId } from '@shinovare/design-system';
import { documentMotionReduced } from '@shinovare/motion-engine';
import type { Lang } from '@/lib/content/site';
import { MarkArt } from './MarkArt';

/**
 * How long the window keeps the previous material while the new card enters (its entrances take
 * 620-760 ms and are mostly in place by then).
 */
const HOLD_MS = 280;

/**
 * Material specimen of a division: the isotipo in that division's material, on a bench with a
 * hairline grid, and the real finish parameters underneath. When the division changes, the new
 * material sweeps across the old one along the seam (CSS; instant with reduced motion).
 *
 * The specimen stays 2D on purpose: it is not a slot of the 3D scene. The scene draws on a canvas
 * fixed to the viewport, which would lag a frame behind scrolling and spill out of this chamfered
 * window. The panel that contains it is re-mounted on every selection, so `from` carries the
 * previous material for the sweep.
 *
 * Both materials of a sweep share one silhouette, so they share one shadow, drawn once underneath:
 * the art that the sweep cuts carries no filter, and the blur is never redrawn while it crosses.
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
  const sweeping = change && !held;
  const shown = held ? from! : material;
  return (
    <figure className="site-specimen">
      <div className="site-specimen__window" data-specimen data-material={shown} data-from={sweeping ? from : undefined}>
        <span className="site-specimen__marks" aria-hidden="true" />
        <SpecimenShadow />
        {sweeping ? <MarkArt id="spec-from" upper={from!} className="site-specimen__art site-specimen__art--from" /> : null}
        <MarkArt id="spec-to" upper={shown} className="site-specimen__art site-specimen__art--to" />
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

/** Same box as MarkArt's (8 units of padding), so the shadow sits exactly under the art. */
const PAD = 8;
const VIEW = `${-PAD} ${-PAD} ${ISOTIPO_BOX.width + PAD * 2} ${ISOTIPO_BOX.height + PAD * 2}`;

/** The mark's shadow on the bench: the silhouette blurred and dropped, without the silhouette. */
function SpecimenShadow() {
  return (
    <svg className="site-specimen__shadow" viewBox={VIEW} aria-hidden="true" focusable="false">
      <defs>
        <filter id="spec-shadow" x="-40%" y="-30%" width="180%" height="190%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="7.8" />
          <feOffset dy="12.7" result="drop" />
          <feFlood floodColor="#000" floodOpacity="0.6" />
          <feComposite in2="drop" operator="in" />
        </filter>
      </defs>
      <g filter="url(#spec-shadow)">
        <path d={ISOTIPO_PATHS.upper} />
        <path d={ISOTIPO_PATHS.lower} />
      </g>
    </svg>
  );
}
