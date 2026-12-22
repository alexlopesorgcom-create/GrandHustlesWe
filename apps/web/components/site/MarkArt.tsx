import { ISOTIPO_BOX, ISOTIPO_PATHS, ISOTIPO_SEAM, ISOTIPO_SEAM_NORMAL, type MaterialId } from '@shinovare/design-system';

/**
 * The isotipo painted in one of the six SIGNATURE materials, as SVG. It is the 2D twin of the 3D
 * mark: same geometry, same materials, same seam. Pure markup (no state), so it renders on the
 * server and costs nothing until CSS animates it.
 *
 * - `upper` / `lower`: one material per facet (the hero pairs titanium with brushed platinum, as
 *   the 3D mark does).
 * - `sheen`: a band of light that crosses the mark along the seam angle (CSS `.mark-sheen`).
 * - `seam`: the light that lives inside the seam, and the sparks it sheds when the facets part
 *   (the closing scene drives both with the scroll).
 *
 * Ids must be unique in the document: pass a different `id` for every instance.
 */
const W = ISOTIPO_BOX.width;
const H = ISOTIPO_BOX.height;
const [[sx1, sy1], [sx2, sy2]] = ISOTIPO_SEAM;
const [nx, ny] = ISOTIPO_SEAM_NORMAL;
/** Seam direction (unit), from the top end of the seam to its bottom end. */
const SEAM_DIR = (() => {
  const dx = sx2 - sx1;
  const dy = sy2 - sy1;
  const l = Math.hypot(dx, dy);
  return [dx / l, dy / l] as const;
})();
/** Degrees the seam leans from vertical: atan(12/18) = 33.69°. */
export const SEAM_DEG = (Math.atan2(sx1 - sx2, sy2 - sy1) * 180) / Math.PI;

/** Sparks along the seam: position on the seam (0..1), drift distance, size, delay share. */
const SPARKS: Array<[number, number, number, number]> = [
  [0.08, 26, 1.1, 0.0],
  [0.22, 34, 0.8, 0.12],
  [0.35, 22, 1.3, 0.05],
  [0.5, 40, 0.9, 0.18],
  [0.62, 28, 1.2, 0.08],
  [0.76, 36, 0.7, 0.22],
  [0.9, 24, 1.0, 0.1],
];

function Paint({ id, m, facet }: { id: string; m: MaterialId; facet: 'u' | 'l' }) {
  // The lower facet catches the same studio light a little later: shifted bands read as two pieces.
  const shift = facet === 'l' ? 'translate(7 5)' : undefined;
  const g = `${id}-${m}-${facet}`;
  switch (m) {
    case 'polished':
      return (
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2={H} gradientTransform={shift}>
          <stop offset="0" stopColor="#3a3f47" />
          <stop offset="0.13" stopColor="#f4f5f7" />
          <stop offset="0.22" stopColor="#9aa1ab" />
          <stop offset="0.35" stopColor="#e9ecef" />
          <stop offset="0.44" stopColor="#4f555e" />
          <stop offset="0.6" stopColor="#c9cdd3" />
          <stop offset="0.67" stopColor="#ffffff" />
          <stop offset="0.76" stopColor="#7d848e" />
          <stop offset="1" stopColor="#2b2f36" />
        </linearGradient>
      );
    case 'brushed':
      return (
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W * 0.9} y2={H} gradientTransform={shift}>
          <stop offset="0" stopColor="#8f96a0" />
          <stop offset="0.28" stopColor="#d5d9de" />
          <stop offset="0.52" stopColor="#99a0aa" />
          <stop offset="0.78" stopColor="#e1e4e8" />
          <stop offset="1" stopColor="#737a84" />
        </linearGradient>
      );
    case 'glass':
      return (
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2={H}>
          <stop offset="0" stopColor="#dfe8ff" stopOpacity="0.26" />
          <stop offset="0.5" stopColor="#a3b8ff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.18" />
        </linearGradient>
      );
    case 'carbon':
      return (
        <pattern id={g} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill="#121418" />
          <rect width="2.5" height="2.5" fill="#2a2e34" />
          <rect x="2.5" y="2.5" width="2.5" height="2.5" fill="#2a2e34" />
          <rect x="2.5" width="2.5" height="2.5" fill="#1a1d22" />
        </pattern>
      );
    case 'ceramic':
      return (
        <radialGradient id={g} gradientUnits="userSpaceOnUse" cx={W * 0.28} cy={H * 0.14} r={H * 1.05}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.42" stopColor="#f1eee8" />
          <stop offset="1" stopColor="#cfc9bf" />
        </radialGradient>
      );
    case 'matte':
      return (
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2={H}>
          <stop offset="0" stopColor="#30343b" />
          <stop offset="1" stopColor="#1a1d22" />
        </linearGradient>
      );
  }
}

/** Surface effects that a flat fill cannot carry: streaks, clearcoat gloss, grain, dispersion. */
function Finish({ id, m, d }: { id: string; m: MaterialId; d: string }) {
  switch (m) {
    case 'polished':
      return <path d={d} fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="0.6" />;
    case 'brushed':
      return (
        <>
          <path d={d} fill="#ffffff" filter={`url(#${id}-streaks)`} />
          <path d={d} fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="0.5" />
        </>
      );
    case 'glass':
      return (
        <>
          <path d={d} fill="none" stroke="#7fd6ff" strokeOpacity="0.4" strokeWidth="0.7" transform="translate(-0.7 0)" />
          <path d={d} fill="none" stroke="#ff8fd8" strokeOpacity="0.26" strokeWidth="0.7" transform="translate(0.7 0.3)" />
          <path d={d} fill="none" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="0.8" />
        </>
      );
    case 'carbon':
      return (
        <>
          <path d={d} fill={`url(#${id}-gloss)`} />
          <path d={d} fill="none" stroke="#5c636e" strokeOpacity="0.7" strokeWidth="0.5" />
        </>
      );
    case 'ceramic':
      return (
        <>
          <path d={d} fill={`url(#${id}-gloss)`} opacity="0.7" />
          <path d={d} fill="none" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="0.5" />
        </>
      );
    case 'matte':
      return (
        <>
          <path d={d} fill="#ffffff" filter={`url(#${id}-grain)`} />
          <path d={d} fill="none" stroke="#6c7482" strokeOpacity="0.45" strokeWidth="0.5" />
        </>
      );
  }
}

export function MarkArt({
  id,
  upper,
  lower = upper,
  sheen = false,
  seam = false,
  className,
}: {
  id: string;
  upper: MaterialId;
  lower?: MaterialId;
  sheen?: boolean;
  seam?: boolean;
  className?: string;
}) {
  const used = new Set<MaterialId>([upper, lower]);
  const pad = seam ? 24 : 8;
  // Seam line extended past the facets so its glow reaches the outer edges of the gap.
  const ext = 10;
  const seamLine = { x1: sx1 - SEAM_DIR[0] * ext, y1: sy1 - SEAM_DIR[1] * ext, x2: sx2 + SEAM_DIR[0] * ext, y2: sy2 + SEAM_DIR[1] * ext };
  return (
    <svg
      className={className}
      viewBox={`${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}`}
      aria-hidden="true"
      focusable="false"
      style={seam ? { overflow: 'visible' } : undefined}
    >
      <defs>
        {[...used].map((m) => (
          <g key={m}>
            <Paint id={id} m={m} facet="u" />
            <Paint id={id} m={m} facet="l" />
          </g>
        ))}
        <linearGradient id={`${id}-gloss`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W * 0.6} y2={H * 0.7}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        {/* One octave of noise: a second one changes no pixel by more than 6 / 255 at these sizes
            and doubles the cost of drawing the texture. */}
        {used.has('brushed') ? (
          <filter id={`${id}-streaks`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.95" numOctaves="1" seed="4" />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.42 -0.12" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        ) : null}
        {used.has('matte') ? (
          <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="9" />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.16 -0.04" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        ) : null}
        {sheen ? (
          <>
            <clipPath id={`${id}-clip`}>
              <path d={ISOTIPO_PATHS.upper} />
              <path d={ISOTIPO_PATHS.lower} />
            </clipPath>
            {/* A softbox reflection: a white core with a cool falloff. */}
            <linearGradient id={`${id}-band`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.38" stopColor="#e9eeff" stopOpacity="0.16" />
              <stop offset="0.5" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="0.62" stopColor="#e9eeff" stopOpacity="0.16" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </>
        ) : null}
        {seam ? (
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        ) : null}
      </defs>

      {seam ? (
        <g className="mark-seam" aria-hidden="true">
          <line {...seamLine} stroke="#3b6cff" strokeWidth="7" strokeLinecap="round" filter={`url(#${id}-glow)`} />
          <line {...seamLine} stroke="#dfe6ff" strokeWidth="0.9" strokeLinecap="round" />
          {SPARKS.map(([at, dist, r, delay], i) => {
            const x = sx1 + (sx2 - sx1) * (at * 1.4 - 0.2);
            const y = sy1 + (sy2 - sy1) * (at * 1.4 - 0.2);
            const side = i % 2 ? 1 : -1;
            return (
              <circle
                key={i}
                className="mark-spark"
                cx={x.toFixed(2)}
                cy={y.toFixed(2)}
                r={r}
                fill={i % 3 ? '#e1e3e6' : '#a3b8ff'}
                style={{ ['--sx' as string]: `${(nx * dist * side).toFixed(1)}px`, ['--sy' as string]: `${(ny * dist * side).toFixed(1)}px`, ['--sd' as string]: delay }}
              />
            );
          })}
        </g>
      ) : null}

      <g className="mark-facet mark-facet--upper">
        <path d={ISOTIPO_PATHS.upper} fill={`url(#${id}-${upper}-u)`} />
        <Finish id={id} m={upper} d={ISOTIPO_PATHS.upper} />
      </g>
      <g className="mark-facet mark-facet--lower">
        <path d={ISOTIPO_PATHS.lower} fill={`url(#${id}-${lower}-l)`} />
        <Finish id={id} m={lower} d={ISOTIPO_PATHS.lower} />
      </g>

      {sheen ? (
        <g clipPath={`url(#${id}-clip)`}>
          <rect className="mark-sheen" x={-59} y={-30} width={44} height={H + 60} fill={`url(#${id}-band)`} />
        </g>
      ) : null}
    </svg>
  );
}
