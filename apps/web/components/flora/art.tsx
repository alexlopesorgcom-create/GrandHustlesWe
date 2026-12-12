import { memo, type ReactNode } from 'react';
import type { FloraSpecies, FloraStemAttributes, FloraWrapAttributes, FloraRibbonAttributes } from '@shinovare/core/client';

/**
 * Original procedural flower illustrations (SVG). Every species is drawn from code with the
 * product's own palette, so new colours in Control appear in the bouquet without new assets.
 * Heads are drawn around (0,0) with a nominal radius of 24 units.
 */

type Palette = FloraStemAttributes['palette'];
const R = 24;

function petal(r: number, width = 0.62): string {
  // teardrop petal pointing up from the origin
  const w = r * width;
  return `M0 0 C ${-w} ${-r * 0.22} ${-w * 1.05} ${-r * 0.92} 0 ${-r} C ${w * 1.05} ${-r * 0.92} ${w} ${-r * 0.22} 0 0Z`;
}
function ruffle(r: number, width = 0.7): string {
  const w = r * width;
  return `M0 0 C ${-w} ${-r * 0.2} ${-w} ${-r * 0.8} ${-w * 0.45} ${-r * 0.96} Q ${-w * 0.2} ${-r * 0.86} 0 ${-r} Q ${w * 0.2} ${-r * 0.86} ${w * 0.45} ${-r * 0.96} C ${w} ${-r * 0.8} ${w} ${-r * 0.2} 0 0Z`;
}
/** Blend two #rrggbb colours (t = 0 → a, 1 → b). */
export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1, 7), 16);
  const pb = parseInt(b.slice(1, 7), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}

const ring = (count: number, offset: number, draw: (i: number, deg: number) => ReactNode) =>
  Array.from({ length: count }, (_, i) => draw(i, offset + (360 / count) * i));

export function PaletteDefs({ id, p }: { id: string; p: Palette }) {
  return (
    <>
      <radialGradient id={`${id}-pt`} cx="50%" cy="85%" r="95%">
        <stop offset="0" stopColor={p.shade} />
        <stop offset="0.55" stopColor={p.petal} />
        <stop offset="1" stopColor={p.petal} stopOpacity="0.92" />
      </radialGradient>
      <radialGradient id={`${id}-ct`} cx="45%" cy="40%" r="70%">
        <stop offset="0" stopColor={p.center} />
        <stop offset="1" stopColor={p.shade} />
      </radialGradient>
    </>
  );
}

function Head({ species, id, p }: { species: FloraSpecies; id: string; p: Palette }): ReactNode {
  const pt = `url(#${id}-pt)`;
  const ct = `url(#${id}-ct)`;
  const edge = { stroke: p.shade, strokeOpacity: 0.35, strokeWidth: 0.6 } as const;
  switch (species) {
    case 'rose':
      return (
        <g>
          {ring(6, 0, (i, d) => <path key={`a${i}`} d={petal(R, 0.78)} fill={pt} {...edge} transform={`rotate(${d})`} />)}
          {ring(5, 30, (i, d) => <path key={`b${i}`} d={petal(R * 0.74, 0.8)} fill={pt} {...edge} transform={`rotate(${d})`} />)}
          {ring(4, 12, (i, d) => <path key={`c${i}`} d={petal(R * 0.5, 0.85)} fill={p.petal} {...edge} transform={`rotate(${d})`} />)}
          <circle r={R * 0.24} fill={ct} />
          <path d={`M${-R * 0.16} 0 A ${R * 0.16} ${R * 0.16} 0 1 1 ${R * 0.1} ${R * 0.12} M ${-R * 0.06} 0 A ${R * 0.07} ${R * 0.07} 0 1 0 ${R * 0.05} ${-R * 0.04}`} fill="none" stroke={p.shade} strokeWidth={1} strokeLinecap="round" />
        </g>
      );
    case 'peony':
      return (
        <g>
          {ring(8, 0, (i, d) => <path key={`a${i}`} d={ruffle(R, 0.72)} fill={pt} {...edge} transform={`rotate(${d})`} />)}
          {ring(7, 22, (i, d) => <path key={`b${i}`} d={ruffle(R * 0.8, 0.74)} fill={pt} {...edge} transform={`rotate(${d})`} />)}
          {ring(6, 8, (i, d) => <path key={`c${i}`} d={ruffle(R * 0.58, 0.78)} fill={p.petal} {...edge} transform={`rotate(${d})`} />)}
          {ring(5, 40, (i, d) => <path key={`d${i}`} d={ruffle(R * 0.36, 0.8)} fill={ct} {...edge} transform={`rotate(${d})`} />)}
        </g>
      );
    case 'ranunculus':
      return (
        <g>
          {[1, 0.84, 0.68, 0.53, 0.39, 0.26].map((k, i) => (
            <circle key={i} r={R * k} fill={i % 2 ? p.petal : pt} stroke={p.shade} strokeOpacity={0.45} strokeWidth={0.7} />
          ))}
          {ring(9, 0, (i, d) => <path key={i} d={`M0 ${-R * 0.3} Q ${R * 0.28} ${-R * 0.62} 0 ${-R * 0.92}`} fill="none" stroke={p.shade} strokeOpacity={0.4} strokeWidth={0.8} transform={`rotate(${d})`} />)}
          <circle r={R * 0.12} fill={p.center} />
        </g>
      );
    case 'tulip':
      return (
        <g transform={`translate(0 ${R * 0.15})`}>
          <path d={`M0 ${R * 0.55} C ${-R * 0.95} ${R * 0.4} ${-R * 0.9} ${-R * 0.6} ${-R * 0.35} ${-R * 0.95} C ${-R * 0.1} ${-R * 0.5} ${R * 0.1} ${-R * 0.5} ${R * 0.35} ${-R * 0.95} C ${R * 0.9} ${-R * 0.6} ${R * 0.95} ${R * 0.4} 0 ${R * 0.55}Z`} fill={p.shade} />
          <path d={`M0 ${R * 0.6} C ${-R * 0.9} ${R * 0.42} ${-R * 0.85} ${-R * 0.5} ${-R * 0.05} ${-R * 0.85} C ${R * 0.25} ${-R * 0.4} ${R * 0.4} ${R * 0.1} 0 ${R * 0.6}Z`} fill={pt} {...edge} />
          <path d={`M0 ${R * 0.6} C ${R * 0.9} ${R * 0.42} ${R * 0.85} ${-R * 0.5} ${R * 0.05} ${-R * 0.85} C ${-R * 0.25} ${-R * 0.4} ${-R * 0.4} ${R * 0.1} 0 ${R * 0.6}Z`} fill={pt} {...edge} />
          <path d={`M${-R * 0.12} ${R * 0.3} Q 0 ${-R * 0.3} ${R * 0.12} ${-R * 0.6}`} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.4} strokeLinecap="round" />
        </g>
      );
    case 'calla':
      return (
        <g transform={`translate(0 ${R * 0.1})`}>
          <path d={`M0 ${R * 0.8} C ${-R * 0.75} ${R * 0.3} ${-R * 0.9} ${-R * 0.55} ${-R * 0.15} ${-R * 1.0} C ${R * 0.55} ${-R * 1.1} ${R * 0.95} ${-R * 0.55} ${R * 0.55} ${-R * 0.2} C ${R * 0.3} ${R * 0.15} ${R * 0.18} ${R * 0.4} 0 ${R * 0.8}Z`} fill={pt} {...edge} />
          <path d={`M${-R * 0.15} ${-R * 1.0} C ${R * 0.2} ${-R * 0.7} ${R * 0.45} ${-R * 0.5} ${R * 0.55} ${-R * 0.2}`} fill="none" stroke={p.shade} strokeWidth={1.2} strokeOpacity={0.6} />
          <path d={`M${R * 0.05} ${R * 0.35} Q ${R * 0.12} ${-R * 0.2} ${R * 0.02} ${-R * 0.55}`} fill="none" stroke={p.center} strokeWidth={3} strokeLinecap="round" />
        </g>
      );
    case 'lisianthus':
      return (
        <g>
          {ring(5, 0, (i, d) => <path key={`a${i}`} d={ruffle(R, 0.95)} fill={pt} {...edge} transform={`rotate(${d})`} />)}
          {ring(5, 36, (i, d) => <path key={`b${i}`} d={ruffle(R * 0.62, 0.9)} fill={p.petal} {...edge} transform={`rotate(${d})`} />)}
          <circle r={R * 0.22} fill={ct} />
          {ring(5, 18, (i, d) => <line key={`s${i}`} y1={0} y2={-R * 0.3} stroke={p.center} strokeWidth={1.2} transform={`rotate(${d})`} />)}
        </g>
      );
    case 'hydrangea': {
      const pts = Array.from({ length: 26 }, (_, i) => {
        const r = Math.sqrt((i + 0.5) / 26) * R * 0.95;
        const a = i * 2.39996;
        return [Math.cos(a) * r, Math.sin(a) * r] as const;
      });
      return (
        <g>
          <circle r={R * 1.02} fill={p.shade} opacity={0.55} />
          {pts.map(([x, y], i) => (
            <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 37) % 90})`}>
              {ring(4, 0, (j, d) => <path key={j} d={petal(R * 0.22, 0.75)} fill={i % 3 ? p.petal : pt} stroke={p.shade} strokeOpacity={0.3} strokeWidth={0.4} transform={`rotate(${d})`} />)}
              <circle r={0.9} fill={p.center} />
            </g>
          ))}
        </g>
      );
    }
    case 'gerbera':
      return (
        <g>
          {ring(22, 0, (i, d) => <path key={`a${i}`} d={petal(R, 0.2)} fill={pt} transform={`rotate(${d})`} />)}
          {ring(16, 11, (i, d) => <path key={`b${i}`} d={petal(R * 0.7, 0.2)} fill={p.petal} transform={`rotate(${d})`} />)}
          <circle r={R * 0.3} fill={p.center} />
          <circle r={R * 0.3} fill="none" stroke={p.shade} strokeWidth={2} strokeDasharray="1 1.6" />
          <circle r={R * 0.14} fill={p.shade} />
        </g>
      );
    case 'orchid':
      return (
        <g>
          {[-90, 30, 150].map((d) => (
            <path key={d} d={petal(R * 0.95, 0.4)} fill={p.petal} {...edge} transform={`rotate(${d + 90})`} />
          ))}
          {[-55, 55].map((d) => (
            <path key={d} d={petal(R * 0.9, 0.82)} fill={pt} {...edge} transform={`rotate(${d})`} />
          ))}
          <path d={`M0 ${-R * 0.05} C ${-R * 0.35} ${R * 0.15} ${-R * 0.3} ${R * 0.6} 0 ${R * 0.55} C ${R * 0.3} ${R * 0.6} ${R * 0.35} ${R * 0.15} 0 ${-R * 0.05}Z`} fill={p.center} />
          <circle r={R * 0.08} cy={-R * 0.08} fill="#f4e7b8" />
        </g>
      );
    case 'gypsophila': {
      const pts = Array.from({ length: 22 }, (_, i) => {
        const r = Math.sqrt((i + 0.5) / 22) * R * 1.05;
        const a = i * 2.39996;
        return [Math.cos(a) * r, Math.sin(a) * r] as const;
      });
      return (
        <g>
          {pts.map(([x, y], i) => (
            <line key={`l${i}`} x1={0} y1={R * 0.6} x2={x} y2={y} stroke={p.shade} strokeWidth={0.5} opacity={0.6} />
          ))}
          {pts.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.6 + (i % 3) * 0.5} fill={p.petal} stroke={p.shade} strokeWidth={0.3} strokeOpacity={0.4} />
          ))}
        </g>
      );
    }
    // Tall items: drawn pointing "up" (−y); the stage rotates them outward.
    case 'lavender':
      return (
        <g>
          <line y1={R * 0.4} y2={-R * 2.4} stroke={p.center} strokeWidth={1.2} />
          {Array.from({ length: 11 }, (_, i) => {
            const y = -R * 0.3 - i * R * 0.19;
            const s = 1 - i * 0.05;
            return (
              <g key={i}>
                <ellipse cx={-2.2 * s} cy={y} rx={2.4 * s} ry={3.6 * s} fill={i % 2 ? p.petal : p.shade} />
                <ellipse cx={2.2 * s} cy={y - 1.5} rx={2.4 * s} ry={3.6 * s} fill={i % 2 ? p.shade : p.petal} />
              </g>
            );
          })}
        </g>
      );
    case 'eucalyptus':
      return (
        <g>
          <path d={`M0 ${R * 0.4} Q ${R * 0.15} ${-R * 1.1} ${-R * 0.05} ${-R * 2.4}`} fill="none" stroke={p.center} strokeWidth={1.3} />
          {Array.from({ length: 7 }, (_, i) => {
            const y = R * 0.1 - i * R * 0.38;
            const side = i % 2 ? 1 : -1;
            const r = R * (0.36 - i * 0.025);
            return <circle key={i} cx={side * r * 0.85} cy={y} r={r} fill={i % 2 ? p.petal : p.shade} stroke={p.shade} strokeOpacity={0.5} strokeWidth={0.6} />;
          })}
        </g>
      );
    case 'fern':
      return (
        <g>
          <path d={`M0 ${R * 0.4} Q ${R * 0.1} ${-R} 0 ${-R * 2.5}`} fill="none" stroke={p.center} strokeWidth={1.2} />
          {Array.from({ length: 13 }, (_, i) => {
            const y = R * 0.15 - i * R * 0.2;
            const len = R * (0.75 - i * 0.05);
            return (
              <g key={i}>
                <path d={`M0 ${y} q ${-len * 0.5} ${-len * 0.1} ${-len} ${-len * 0.45}`} fill="none" stroke={p.petal} strokeWidth={2.6} strokeLinecap="round" />
                <path d={`M0 ${y} q ${len * 0.5} ${-len * 0.1} ${len} ${-len * 0.45}`} fill="none" stroke={p.shade} strokeWidth={2.6} strokeLinecap="round" />
              </g>
            );
          })}
        </g>
      );
  }
}

/**
 * One flower head (memoised: palettes rarely change). With `defs={false}` the caller renders
 * PaletteDefs once per product, so a 40-stem bouquet does not repeat gradient ids.
 */
export const Flower = memo(function Flower({ species, palette, id, defs = true }: { species: FloraSpecies; palette: Palette; id: string; defs?: boolean }) {
  return (
    <g>
      {defs ? (
        <defs>
          <PaletteDefs id={id} p={palette} />
        </defs>
      ) : null}
      <Head species={species} id={id} p={palette} />
    </g>
  );
});

/** Small swatch for product cards. */
export function FlowerSwatch({ species, palette, id, size = 56 }: { species: FloraSpecies; palette: Palette; id: string; size?: number }) {
  const tall = species === 'lavender' || species === 'eucalyptus' || species === 'fern';
  return (
    <svg width={size} height={size} viewBox={tall ? '-34 -64 68 72' : '-30 -30 60 60'} aria-hidden="true">
      <Flower species={species} palette={palette} id={`sw-${id}`} />
    </svg>
  );
}

/* ── Wraps, ribbon, card ───────────────────────────────── */

export function WrapDefs({ id, wrap }: { id: string; wrap: FloraWrapAttributes }) {
  // Solid colours only: a translucent stop would let the stems show through opaque paper.
  const lift = wrap.texture === 'silk' ? 0.2 : wrap.texture === 'cellophane' ? 0.6 : 0.1;
  const hi = mixHex(wrap.color, '#ffffff', lift);
  const lo = mixHex(wrap.edge, '#000000', wrap.texture === 'silk' ? 0.25 : 0.06);
  return (
    <defs>
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0" stopColor={lo} />
        <stop offset="0.38" stopColor={wrap.color} />
        <stop offset="0.52" stopColor={hi} />
        <stop offset="1" stopColor={wrap.edge} />
      </linearGradient>
      <linearGradient id={`${id}-fl`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={hi} />
        <stop offset="0.6" stopColor={wrap.color} />
        <stop offset="1" stopColor={wrap.edge} />
      </linearGradient>
      <linearGradient id={`${id}-fr`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={lo} />
        <stop offset="0.25" stopColor={wrap.color} />
        <stop offset="0.7" stopColor={hi} />
        <stop offset="1" stopColor={wrap.edge} />
      </linearGradient>
      <pattern id={`${id}-tex`} width="6" height="6" patternUnits="userSpaceOnUse">
        {wrap.texture === 'linen' ? (
          <path d="M0 3h6M3 0v6" stroke={wrap.edge} strokeOpacity="0.18" strokeWidth="0.6" />
        ) : wrap.texture === 'kraft' ? (
          <path d="M0.5 1.5l2 0.6M3.5 4l2-0.4M1 5l1.2-0.8" stroke="#5b3b1d" strokeOpacity="0.3" strokeWidth="0.5" />
        ) : (
          <rect width="6" height="6" fill="none" />
        )}
      </pattern>
    </defs>
  );
}

export function wrapFill(id: string, wrap: FloraWrapAttributes): { back: string; left: string; right: string; opacity: number } {
  const opacity = wrap.texture === 'cellophane' ? 0.34 : wrap.texture === 'tissue' ? 0.94 : 1;
  return { back: `url(#${id}-sheen)`, left: `url(#${id}-fl)`, right: `url(#${id}-fr)`, opacity };
}

export function Bow({ ribbon, x, y }: { ribbon: FloraRibbonAttributes; x: number; y: number }) {
  const satin = ribbon.texture === 'satin' || ribbon.texture === 'silk';
  const dash = ribbon.texture === 'jute' ? '2 1.4' : undefined;
  const id = `bow-${ribbon.color.replace('#', '')}`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ribbon.color} />
          <stop offset="0.4" stopColor={satin ? '#ffffff' : ribbon.color} stopOpacity={satin ? 0.5 : 1} />
          <stop offset="1" stopColor={ribbon.color} />
        </linearGradient>
      </defs>
      <path d="M-4 4 L-22 46 L-12 44 L-6 52 L2 8Z" fill={ribbon.color} stroke="rgba(0,0,0,.18)" strokeWidth="0.6" strokeDasharray={dash} />
      <path d="M4 4 L20 48 L11 45 L5 53 L-1 8Z" fill={ribbon.color} stroke="rgba(0,0,0,.18)" strokeWidth="0.6" strokeDasharray={dash} />
      <path d="M0 0 C -14 -22 -42 -14 -34 2 C -28 14 -10 8 0 0Z" fill={`url(#${id})`} stroke="rgba(0,0,0,.2)" strokeWidth="0.6" strokeDasharray={dash} />
      <path d="M0 0 C 14 -22 42 -14 34 2 C 28 14 10 8 0 0Z" fill={`url(#${id})`} stroke="rgba(0,0,0,.2)" strokeWidth="0.6" strokeDasharray={dash} />
      <rect x="-6" y="-6" width="12" height="12" rx="3" fill={ribbon.color} stroke="rgba(0,0,0,.25)" strokeWidth="0.6" />
    </g>
  );
}

export function CardTag({ x, y, to }: { x: number; y: number; to: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-8)`}>
      <path d="M0 -36 Q 10 -18 18 0" fill="none" stroke="#9c8f7a" strokeWidth="0.8" />
      <g transform="translate(6 0)">
        <rect width="74" height="46" rx="3" fill="#fbf8f2" stroke="#d9cfbf" strokeWidth="0.8" />
        <circle cx="10" cy="10" r="2.2" fill="none" stroke="#b8ab95" strokeWidth="0.8" />
        <text x="37" y="27" textAnchor="middle" fontFamily="var(--font-fraunces), Georgia, serif" fontStyle="italic" fontSize="11" fill="#3b4a40">
          {to ? `Para ${to.slice(0, 12)}` : 'Con cariño'}
        </text>
      </g>
    </g>
  );
}
