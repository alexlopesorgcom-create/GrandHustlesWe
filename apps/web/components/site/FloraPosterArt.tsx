import type { FloraRibbonAttributes, FloraWrapAttributes } from '@shinovare/core/client';
import { Bow, Flower, PaletteDefs, WrapDefs, wrapFill } from '../flora/art';
import { TALL_SPECIES, domeRadius, headTransform, layoutBouquet, paperPaths, project, stemPathD, type StemInstance } from '../flora/layout';

/*
 * The bouquet on the Atelier Flora poster (Showcase), drawn with the builder's own geometry.
 *
 * `stems={false}` draws the wrap alone. That is all the page's HTML carries: the full bouquet is
 * 600-odd SVG nodes, and React's payload would carry them a second time, so it is drawn on the
 * client as the poster comes near (LazyFloraArt). The wrap alone is also the first frame of the
 * poster's animation (every stem starts hidden), so the swap cannot be seen.
 */

type Palette = StemInstance['palette'];
// Palettes of the demo catalogue (packages/core/src/demo/seed.ts), in the order they arrive.
const PALETTES = {
  hydrangea: { petal: '#b9cde6', shade: '#86a3c9', center: '#dde7f3' },
  peony: { petal: '#f2967f', shade: '#c8634e', center: '#f7b9a1' },
  blush: { petal: '#efc2c0', shade: '#c98987', center: '#e2a7a3' },
  porcelain: { petal: '#f4efe6', shade: '#d9cfc0', center: '#e8dcc6' },
  ranunculus: { petal: '#f7c4a0', shade: '#dd9a6f', center: '#8a9a4f' },
  tulip: { petal: '#f6dc7d', shade: '#d9b54a', center: '#efc95f' },
  lisianthus: { petal: '#c9b4e3', shade: '#9b84bf', center: '#e8dff2' },
  gypsophila: { petal: '#fbfaf6', shade: '#e3e1d8', center: '#f3f1ea' },
  lavender: { petal: '#8f7cc2', shade: '#5f4f92', center: '#a99bd4' },
  eucalyptus: { petal: '#9fb3a6', shade: '#6f8578', center: '#c3d1c6' },
  fern: { petal: '#47704f', shade: '#2c4a33', center: '#5f8a66' },
} satisfies Record<string, Palette>;

const STEMS: StemInstance[] = (
  [
    ['hydrangea', 'hydrangea', 'focal', 1.55],
    ['peony', 'peony', 'focal', 1.45],
    ['blush', 'rose', 'focal', 1],
    ['porcelain', 'rose', 'focal', 1],
    ['ranunculus', 'ranunculus', 'secondary', 0.82],
    ['tulip', 'tulip', 'secondary', 0.85],
    ['lisianthus', 'lisianthus', 'secondary', 0.8],
    ['blush', 'rose', 'focal', 1],
    ['gypsophila', 'gypsophila', 'filler', 1],
    ['lavender', 'lavender', 'filler', 0.9],
    ['eucalyptus', 'eucalyptus', 'greenery', 1],
    ['eucalyptus', 'eucalyptus', 'greenery', 1],
    ['fern', 'fern', 'greenery', 1.1],
  ] as const
).map(([p, species, role, scale], i) => ({ key: `poster-${i}`, productId: `poster-${p}`, species, role, palette: PALETTES[p], scale }));

const WRAP: FloraWrapAttributes = { color: '#b98d5f', edge: '#946b42', texture: 'kraft', colorName: 'Kraft' };
const RIBBON: FloraRibbonAttributes = { color: '#24412d', texture: 'velvet', colorName: 'Verde bosque' };
const CX = 300;
const YAW = -0.35;
const TILT = 0.62;
const R = domeRadius(STEMS.length);
const CY = 262 + R * 0.4;
const B = Math.round(CY + R * 0.55 + 84);
const TAILS = [-13, -8, -3, 2, 7, 12, 16];

function heads() {
  return layoutBouquet(STEMS).map((p, i) => {
    const pr = project(p, YAW, TILT, R);
    const tall = TALL_SPECIES.has(p.species);
    const size = (R * 0.235 * (p.scale || 1)) / 24;
    const x = CX + pr.x;
    const y = CY + pr.y;
    return { p, i, tall, facing: pr.facing + (tall ? -0.6 : 0), transform: headTransform(pr, x, y, size, tall, p.spin), stem: stemPathD(CX, x, y, pr.x, B) };
  });
}

export function FloraPosterSvg({ stems }: { stems: boolean }) {
  const paper = paperPaths(CX, CY, R, B);
  const wf = wrapFill('fp-wrap', WRAP);
  const placed = stems ? heads() : [];
  const byDepth = [...placed].sort((a, b) => a.facing - b.facing);
  const ids = stems ? [...new Set(STEMS.map((s) => s.productId))] : [];
  return (
    <svg className="flora-poster__art" viewBox="112 92 376 500" aria-hidden="true" focusable="false">
      {stems ? (
        <defs>
          <radialGradient id="fp-ao">
            <stop offset="0.42" stopColor="#1b261e" stopOpacity="0.4" />
            <stop offset="1" stopColor="#1b261e" stopOpacity="0" />
          </radialGradient>
          {ids.map((id) => (
            <PaletteDefs key={id} id={id} p={STEMS.find((s) => s.productId === id)!.palette} />
          ))}
        </defs>
      ) : null}
      <WrapDefs id="fp-wrap" wrap={WRAP} />
      <g opacity={wf.opacity}>
        <path d={paper.backOuter} fill={WRAP.edge} transform={`rotate(-4 ${CX} ${B})`} />
        <path d={paper.backInner} fill={wf.back} stroke={WRAP.edge} strokeOpacity={0.5} strokeWidth={0.8} />
        <path d={paper.backInner} fill="url(#fp-wrap-tex)" />
      </g>
      {stems ? (
        <g fill="none" stroke="#4d6b4f" strokeWidth={2.1} strokeLinecap="round" opacity={0.9}>
          {placed.map((h) => (
            <path key={h.p.key} className="flora-poster__in" data-i={h.i} d={h.stem} />
          ))}
        </g>
      ) : null}
      {byDepth.map((h) => (
        <g key={h.p.key} className="flora-poster__in" data-i={h.i}>
          <g transform={h.transform}>
            {h.tall ? null : <circle cx={2.5} cy={4.5} r={31} fill="url(#fp-ao)" />}
            <Flower species={h.p.species} palette={h.p.palette} id={h.p.productId} defs={false} />
          </g>
        </g>
      ))}
      <g opacity={wf.opacity}>
        <path d={paper.flapLeft} fill={wf.left} stroke={WRAP.edge} strokeOpacity={0.6} strokeWidth={0.9} />
        <path d={paper.flapLeft} fill="url(#fp-wrap-tex)" />
        <path d={`M${CX - 10} ${B} L${+(CX - R * 0.4).toFixed(1)} ${+(CY + R * 0.34).toFixed(1)}`} stroke="#000000" strokeOpacity={0.14} strokeWidth={4} strokeLinecap="round" />
        <path d={paper.flapRight} fill={wf.right} stroke={WRAP.edge} strokeOpacity={0.6} strokeWidth={0.9} />
        <path d={paper.flapRight} fill="url(#fp-wrap-tex)" />
        <path d={paper.flapLeftEdge} fill="none" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={1.6} />
        <path d={paper.flapRightEdge} fill="none" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.8} />
      </g>
      <g strokeLinecap="round">
        {TAILS.map((dx, i) => {
          const len = 78 + ((i * 7) % 5) * 4;
          const x2 = +(CX + dx * 1.7).toFixed(1);
          return (
            <g key={i}>
              <line x1={+(CX + dx * 0.35).toFixed(2)} y1={B} x2={x2} y2={B + len} stroke={i % 2 ? '#5d7a55' : '#4b6845'} strokeWidth={3.1} />
              <ellipse cx={x2} cy={B + len} rx={1.6} ry={1} fill="#c9d8b6" />
            </g>
          );
        })}
      </g>
      <Bow ribbon={RIBBON} x={CX} y={B - 4} />
    </svg>
  );
}

/** The full bouquet, loaded on demand by LazyFloraArt. */
export default function FloraPosterBouquet() {
  return <FloraPosterSvg stems />;
}
