import { useId, type CSSProperties } from 'react';
import { COLOUR_HEX, garmentTones, type ColourId, type GarmentId } from '@/lib/lab/fashion';

/**
 * Garments drawn as technical flats, the way a pattern studio draws them: the outline, seams,
 * topstitching, buttons and pockets, front view, in a 200 × 220 box. Colour comes from custom
 * properties, so changing it is a CSS transition and needs no new drawing or photo.
 */

type Kind = 'body' | 'part' | 'inside' | 'line' | 'thin' | 'stitch' | 'denim' | 'fade' | 'button' | 'metal' | 'lace' | 'shade';
type Shape = { k: Kind; d: string } | { k: 'button' | 'metal'; c: [number, number, number] };

interface Art {
  shapes: Shape[];
  /** Overlay pattern on the body: denim twill or knit stitches. */
  texture?: 'twill' | 'knit';
}

interface ShoeArt extends Art {
  sole: string;
  /** Where each shoe of the pair stands: x, ground line, scale. */
  front: [number, number, number];
  back: [number, number, number];
}

const mirror = (pts: Array<[number, number]>) => pts.map(([x, y]) => [200 - x, y] as [number, number]);
const poly = (pts: Array<[number, number]>) => `M${pts.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;
const ribs = (x0: number, x1: number, step: number, y0: number, y1: number) => {
  let d = '';
  for (let x = x0; x <= x1; x += step) d += `M${x} ${y0} L${x} ${y1} `;
  return d.trim();
};

const CUFF_R: Array<[number, number]> = [
  [157.8, 156],
  [180.6, 156],
  [182, 170],
  [160, 175],
];

const ART: Record<Exclude<GarmentId, 'none' | 'loafer' | 'sneaker' | 'boot'>, Art> = {
  knit: {
    texture: 'knit',
    shapes: [
      { k: 'body', d: 'M80 24 Q100 36 120 24 L148 30 Q160 44 172 70 L182 170 L160 175 L150 88 L152 194 L48 194 L50 88 L40 175 L18 170 L28 70 Q40 44 52 30 Z' },
      { k: 'inside', d: 'M80 24 Q100 15 120 24 Q100 36 80 24 Z' },
      { k: 'part', d: 'M80 24 Q100 36 120 24 L124 27 Q100 45 76 27 Z' },
      { k: 'line', d: 'M148 30 Q140 60 150 88 M52 30 Q60 60 50 88' },
      { k: 'part', d: 'M48.5 180 L151.5 180 L152 194 L48 194 Z' },
      { k: 'thin', d: ribs(52, 148, 4, 181.5, 192.5) },
      { k: 'part', d: poly(CUFF_R) },
      { k: 'part', d: poly(mirror(CUFF_R)) },
      { k: 'thin', d: 'M162 157 L164 173 M166.5 157 L168.5 172.5 M171 157 L173 172 M175.5 157 L177.5 171 M38 157 L36 173 M33.5 157 L31.5 172.5 M29 157 L27 172 M24.5 157 L22.5 171' },
    ],
  },
  shirt: {
    shapes: [
      { k: 'body', d: 'M80 22 Q100 30 120 22 L148 30 Q162 46 176 70 L188 174 L168 179 L152 86 L152 196 Q126 210 100 203 Q74 210 48 196 L48 86 L32 179 L12 174 L24 70 Q38 46 52 30 Z' },
      { k: 'inside', d: 'M80 22 Q100 13 120 22 L100 40 Z' },
      { k: 'line', d: 'M148 30 Q140 58 152 86 M52 30 Q60 58 48 86' },
      { k: 'part', d: 'M94 41 L106 41 L106 203.5 L94 203.5 Z' },
      { k: 'stitch', d: 'M96.5 44 L96.5 200' },
      { k: 'part', d: 'M120 22 L132 30 L118 54 L100 40 Z' },
      { k: 'part', d: 'M80 22 L68 30 L82 54 L100 40 Z' },
      { k: 'part', d: 'M116 72 L138 72 L138 94 L127 99 L116 94 Z' },
      { k: 'stitch', d: 'M116 76 L138 76' },
      { k: 'part', d: poly([[163.9, 155], [185.5, 152], [188, 174], [168, 179]]) },
      { k: 'part', d: poly(mirror([[163.9, 155], [185.5, 152], [188, 174], [168, 179]])) },
      { k: 'button', c: [100, 62, 2.6] },
      { k: 'button', c: [100, 88, 2.6] },
      { k: 'button', c: [100, 114, 2.6] },
      { k: 'button', c: [100, 140, 2.6] },
      { k: 'button', c: [100, 166, 2.6] },
      { k: 'button', c: [100, 190, 2.6] },
      { k: 'button', c: [177, 166, 1.8] },
      { k: 'button', c: [23, 166, 1.8] },
    ],
  },
  tee: {
    shapes: [
      { k: 'body', d: 'M78 24 Q100 40 122 24 L150 32 L182 62 L166 84 L148 70 L150 200 Q100 205 50 200 L52 70 L34 84 L18 62 L50 32 Z' },
      { k: 'inside', d: 'M78 24 Q100 16 122 24 Q100 40 78 24 Z' },
      { k: 'part', d: 'M78 24 Q100 40 122 24 L125 27 Q100 46 75 27 Z' },
      { k: 'line', d: 'M150 32 Q143 52 148 70 M50 32 Q57 52 52 70' },
      { k: 'stitch', d: 'M177 58.5 L161 80.5 M23 58.5 L39 80.5 M51 193 Q100 198 149 193' },
    ],
  },
  trench: {
    shapes: [
      { k: 'body', d: 'M78 20 Q100 12 122 20 L152 28 Q164 42 178 70 L188 180 L166 184 L154 88 L160 212 L40 212 L46 88 L34 184 L12 180 L22 70 Q36 42 48 28 Z' },
      { k: 'inside', d: 'M78 20 Q100 12 122 20 L100 58 Z' },
      { k: 'line', d: 'M128 22 Q140 52 154 88 M72 22 Q60 52 46 88' },
      { k: 'part', d: 'M74 22 Q100 4 126 22 L122 26 Q100 12 78 26 Z' },
      { k: 'part', d: 'M122 20 L136 32 L130 40 L144 56 L108 96 L100 58 Z' },
      { k: 'part', d: 'M78 20 L64 32 L70 40 L56 56 L92 96 L100 58 Z' },
      { k: 'line', d: 'M108 96 L114 212' },
      { k: 'part', d: 'M124 22 L150 27 L150 33 L125 29 Z' },
      { k: 'part', d: 'M76 22 L50 27 L50 33 L75 29 Z' },
      { k: 'part', d: 'M44 138 L156 138 L157 149 L43 149 Z' },
      { k: 'line', d: 'M112 135 L126 135 L126 152 L112 152 Z M112 143.5 L126 143.5' },
      { k: 'part', d: 'M120 149 L128 149 L126 174 L120 172 Z' },
      { k: 'part', d: 'M56 160 L60 159 L72 185 L68 186 Z' },
      { k: 'part', d: 'M144 160 L140 159 L128 185 L132 186 Z' },
      { k: 'part', d: poly([[163, 160], [186, 158], [187, 166], [164, 168]]) },
      { k: 'part', d: poly(mirror([[163, 160], [186, 158], [187, 166], [164, 168]])) },
      { k: 'stitch', d: 'M41 205 L159 205 M45 141 L155 141 M45 146 L155 146' },
      { k: 'button', c: [86, 108, 3] },
      { k: 'button', c: [114, 108, 3] },
      { k: 'button', c: [86, 124, 3] },
      { k: 'button', c: [114, 124, 3] },
      { k: 'button', c: [86, 166, 3] },
      { k: 'button', c: [114, 166, 3] },
      { k: 'button', c: [86, 188, 3] },
      { k: 'button', c: [114, 188, 3] },
    ],
  },
  blazer: {
    shapes: [
      { k: 'body', d: 'M80 20 Q100 12 120 20 L150 28 Q164 42 176 70 L184 178 L164 182 L152 86 L156 176 L44 176 L48 86 L36 182 L16 178 L24 70 Q36 42 50 28 Z' },
      { k: 'inside', d: 'M80 20 Q100 12 120 20 L100 118 Z' },
      { k: 'line', d: 'M150 28 Q142 58 152 86 M50 28 Q58 58 48 86' },
      { k: 'part', d: 'M120 20 L132 30 L126 38 L140 50 L100 118 Z' },
      { k: 'part', d: 'M80 20 L68 30 L74 38 L60 50 L100 118 Z' },
      { k: 'line', d: 'M100 118 L100 176' },
      { k: 'part', d: 'M116 146 L148 146 L148 155 L116 155 Z' },
      { k: 'part', d: 'M52 146 L84 146 L84 155 L52 155 Z' },
      { k: 'part', d: 'M118 84 L140 80 L141 84 L119 88 Z' },
      { k: 'stitch', d: 'M122 22 L134 31 M78 22 L66 31' },
      { k: 'button', c: [102, 128, 3.2] },
      { k: 'button', c: [102, 152, 3.2] },
      { k: 'button', c: [178.5, 170, 1.5] },
      { k: 'button', c: [178, 164, 1.5] },
      { k: 'button', c: [177.5, 158, 1.5] },
      { k: 'button', c: [21.5, 170, 1.5] },
      { k: 'button', c: [22, 164, 1.5] },
      { k: 'button', c: [22.5, 158, 1.5] },
    ],
  },
  overshirt: {
    shapes: [
      { k: 'body', d: 'M80 22 Q100 14 120 22 L152 30 Q166 46 178 72 L188 176 L166 180 L154 86 L156 182 L44 182 L46 86 L34 180 L12 176 L22 72 Q34 46 48 30 Z' },
      { k: 'inside', d: 'M80 22 Q100 13 120 22 L100 40 Z' },
      { k: 'line', d: 'M152 30 Q143 58 154 86 M48 30 Q57 58 46 86' },
      { k: 'part', d: 'M95 42 L105 42 L105 182 L95 182 Z' },
      { k: 'part', d: 'M120 22 L134 30 L120 54 L100 40 Z' },
      { k: 'part', d: 'M80 22 L66 30 L80 54 L100 40 Z' },
      { k: 'part', d: 'M112 74 L142 74 L142 108 L127 112 L112 108 Z' },
      { k: 'part', d: 'M110 68 L144 68 L144 80 L127 84 L110 80 Z' },
      { k: 'part', d: 'M88 74 L58 74 L58 108 L73 112 L88 108 Z' },
      { k: 'part', d: 'M90 68 L56 68 L56 80 L73 84 L90 80 Z' },
      { k: 'part', d: poly([[162.9, 156], [185.8, 153], [188, 176], [166, 180]]) },
      { k: 'part', d: poly(mirror([[162.9, 156], [185.8, 153], [188, 176], [166, 180]])) },
      { k: 'stitch', d: 'M115 104 L115 77 M139 104 L139 77 M85 104 L85 77 M61 104 L61 77 M45 175 L155 175 M97.5 45 L97.5 179' },
      { k: 'button', c: [100, 58, 3] },
      { k: 'button', c: [100, 84, 3] },
      { k: 'button', c: [100, 110, 3] },
      { k: 'button', c: [100, 136, 3] },
      { k: 'button', c: [100, 162, 3] },
      { k: 'button', c: [127, 78, 2] },
      { k: 'button', c: [73, 78, 2] },
    ],
  },
  trousers: {
    shapes: [
      { k: 'body', d: 'M66 10 L134 10 L135 22 Q142 56 144 100 L150 212 L104 212 L100 88 L96 212 L50 212 L56 100 Q58 56 65 22 Z' },
      { k: 'thin', d: 'M75 42 L73 199 M125 42 L127 199' },
      { k: 'line', d: 'M100 22 L100 86 M67 24 L75 58 M133 24 L125 58 M84 22 L83 50 M116 22 L117 50 M90 22 L89.5 38 M110 22 L110.5 38' },
      { k: 'stitch', d: 'M105 22 L105 62 Q105 71 100 75' },
      { k: 'part', d: 'M66 10 L134 10 L135 22 L65 22 Z' },
      { k: 'part', d: 'M73 8 L77 8 L77 25 L73 25 Z M90 8 L94 8 L94 25 L90 25 Z M112 8 L116 8 L116 25 L112 25 Z M123 8 L127 8 L127 25 L123 25 Z' },
      { k: 'part', d: 'M50.6 200 L96.4 200 L96 212 L50 212 Z' },
      { k: 'part', d: 'M103.6 200 L149.4 200 L150 212 L104 212 Z' },
      { k: 'button', c: [103, 16, 2.4] },
    ],
  },
  jeans: {
    texture: 'twill',
    shapes: [
      { k: 'body', d: 'M64 10 L136 10 L137 22 Q143 50 144 92 L146 212 L106 212 L100 90 L94 212 L54 212 L56 92 Q57 50 63 22 Z' },
      { k: 'fade', d: 'M74 64 L90 68 M75 71 L88 74 M77 78 L86 80 M126 64 L110 68 M125 71 L112 74 M123 78 L114 80' },
      { k: 'line', d: 'M82 22 Q80 44 60 50 M118 22 Q120 44 140 50 M100 22 L100 88' },
      { k: 'denim', d: 'M86 22 Q84 49 60.5 55 M114 22 Q116 49 139.5 55 M107 22 L107 66 Q107 76 100 80 M54.5 205 L93.7 205 M106.3 205 L145.5 205' },
      { k: 'part', d: 'M121 25 L132 24.5 L133.5 38 L123 39 Z' },
      { k: 'part', d: 'M64 10 L136 10 L137 22 L63 22 Z' },
      { k: 'denim', d: 'M64.5 13 L135.5 13 M63.5 19.5 L136.5 19.5' },
      { k: 'part', d: 'M70 8 L74 8 L74 25 L70 25 Z M126 8 L130 8 L130 25 L126 25 Z' },
      { k: 'metal', c: [104, 16, 3] },
      { k: 'metal', c: [60.5, 50, 1.4] },
      { k: 'metal', c: [139.5, 50, 1.4] },
    ],
  },
  skirt: {
    shapes: [
      { k: 'body', d: 'M66 16 L134 16 L136 30 L172 200 Q100 212 28 200 L64 30 Z' },
      { k: 'shade', d: 'M88 30 L100 30 L100 207 L78 206 Z M112 30 L124 30 L150 203 L122 206 Z' },
      { k: 'thin', d: 'M76 30 L52 203 M88 30 L78 206 M100 30 L100 207 M112 30 L122 206 M124 30 L150 203' },
      { k: 'stitch', d: 'M31 194 Q100 205 169 194' },
      { k: 'part', d: 'M66 16 L134 16 L135 30 L65 30 Z' },
      { k: 'button', c: [129, 23, 2] },
    ],
  },
};

/** Shoes are drawn as a side view, toe to the right, sole at y = 0; the pair is placed in the box. */
const SHOES: Record<'loafer' | 'sneaker' | 'boot', ShoeArt> = {
  loafer: {
    sole: '#2b2019',
    front: [10, 154, 1.08],
    back: [36, 128, 1],
    shapes: [
      { k: 'body', d: 'M5 -12 L4 -36 Q4 -46 14 -46 Q32 -43 48 -40 Q64 -38 80 -38 Q92 -40 104 -40 Q128 -38 142 -30 Q154 -22 153 -10 Q153 -6 150 -6 L96 -6 Q60 -8 35 -12 Z' },
      { k: 'inside', d: 'M10 -44 Q44 -43 80 -38.5 Q46 -40.5 10 -41.5 Z' },
      { k: 'line', d: 'M84 -37 Q122 -37 139 -27 Q148 -20 148 -11' },
      { k: 'stitch', d: 'M86 -34 Q119 -34.5 135 -25 Q144 -19 144.5 -11 M8 -15 L34 -15 Q60 -11 96 -9 L148 -9' },
      { k: 'part', d: 'M78 -38 L104 -39.5 L103 -27 L80 -26 Z' },
      { k: 'inside', d: 'M86 -33 Q91.5 -35.5 97 -33 Q91.5 -30.8 86 -33 Z' },
    ],
  },
  sneaker: {
    sole: '#f1efe9',
    front: [8, 158, 1.05],
    back: [34, 132, 0.98],
    shapes: [
      { k: 'body', d: 'M3 -20 L2 -48 Q2 -56 10 -57 Q20 -58 27 -54 Q34 -50 42 -52 L58 -46 Q80 -42 100 -38 Q126 -34 142 -28 Q156 -22 155 -15 L150 -15 L60 -20 Z' },
      { k: 'part', d: 'M38 -52 Q40 -66 51 -65 Q58 -64 60 -55 L61 -46 L45 -49 Z' },
      { k: 'part', d: 'M2.4 -46 Q17 -46 23 -20 L3 -20 Z' },
      { k: 'part', d: 'M42 -52 L58 -46 L100 -38 L97 -31 L57 -39 L40 -45 Z' },
      { k: 'line', d: 'M116 -36 Q132 -30 136 -16' },
      { k: 'lace', d: 'M48 -49.5 L52 -43 M58 -46.5 L61.5 -40.5 M68 -44 L71 -38.5 M78 -42 L81 -36.5 M88 -40 L90.5 -35' },
      { k: 'stitch', d: 'M6 -23.5 L150 -17.5' },
    ],
  },
  boot: {
    sole: '#1d1916',
    front: [10, 202, 1.04],
    back: [34, 178, 0.98],
    shapes: [
      { k: 'body', d: 'M5 -12 Q2 -30 6 -48 Q9 -60 8 -76 L7 -102 Q7 -106 11 -106 L47 -106 Q51 -106 51 -102 L52 -74 Q53 -56 60 -46 Q70 -38 90 -33 Q120 -28 138 -24 Q153 -20 153 -10 L153 -7 L98 -7 Q64 -9 36 -12 Z' },
      { k: 'inside', d: 'M9 -106 Q29 -110 49 -106 Q29 -104 9 -106 Z' },
      { k: 'inside', d: 'M21 -105 L39 -105 L31 -58 Z' },
      { k: 'thin', d: 'M25 -104 L30.3 -62 M30.5 -104 L31 -60 M36 -104 L31.8 -62' },
      { k: 'part', d: 'M6 -104 L6 -117 Q6 -121 10 -121 L14 -121 Q18 -121 18 -117 L18 -104 Z' },
      { k: 'inside', d: 'M9.5 -106 L9.5 -115 Q9.5 -117.8 12 -117.8 Q14.5 -117.8 14.5 -115 L14.5 -106 Z' },
      { k: 'stitch', d: 'M8 -15 L36 -15 Q64 -12 98 -10 L148 -10' },
    ],
  },
};

const SOLE: Record<'loafer' | 'sneaker' | 'boot', string> = {
  loafer: 'M3 -12 L35 -12 Q60 -8 96 -6 L144 -6 Q153 -6 154 -3 Q154 0 148 0 L98 0 Q84 0 74 -2 L38 -2 L36 0 L5 0 Q3 0 3 -2 Z',
  sneaker: 'M0 -20 Q0 -23 3 -23 L60 -20 L150 -15 Q160 -14 159 -7 Q157 0 148 0 L8 0 Q0 0 0 -8 Z',
  boot: 'M2 -12 L36 -12 Q64 -9 98 -7 L146 -7 Q156 -7 156 -3 Q155 0 148 0 L98 0 Q84 0 74 -2 L38 -2 L36 0 L4 0 Q2 0 2 -2 Z',
};

/** The outline of a coat in dashes: "no outer layer". */
const GHOST = ART.trench.shapes[0]!;

function Shapes({ shapes, fold, texture }: { shapes: Shape[]; fold: string; texture?: string }) {
  return (
    <>
      {shapes.map((s, i) => {
        if ('c' in s) return <circle key={i} data-k={s.k} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} />;
        if (s.k !== 'body') return <path key={i} data-k={s.k} d={s.d} />;
        return (
          <g key={i}>
            <path data-k="body" d={s.d} />
            {texture ? <path d={s.d} fill={`url(#${texture})`} /> : null}
            <path d={s.d} fill={`url(#${fold})`} />
          </g>
        );
      })}
    </>
  );
}

export function Garment({ id, colour }: { id: GarmentId; colour: ColourId | null }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fold = `fold-${uid}`;
  if (id === 'none' || !colour) {
    return (
      <svg className="trazo-g" viewBox="0 0 200 220" aria-hidden="true" focusable="false">
        <path className="trazo-g__ghost" d={'d' in GHOST ? GHOST.d : ''} />
      </svg>
    );
  }
  const tones = garmentTones(COLOUR_HEX[colour]);
  const style = { '--g': tones.fill, '--g-line': tones.line, '--g-in': tones.inside, '--g-st': tones.stitch, '--g-btn': tones.button } as CSSProperties;
  const defs = (
    <defs>
      <linearGradient id={fold} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0.14" />
        <stop offset="0.2" stopColor="#000" stopOpacity="0" />
        <stop offset="0.48" stopColor="#fff" stopOpacity="0.07" />
        <stop offset="0.8" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.16" />
      </linearGradient>
      <linearGradient id={`top-${uid}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.2" />
      </linearGradient>
      <pattern id={`twill-${uid}`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
        <line x1="0" y1="0" x2="0" y2="4" stroke="#fff" strokeOpacity="0.08" strokeWidth="1.6" />
      </pattern>
      <pattern id={`knit-${uid}`} width="6" height="5" patternUnits="userSpaceOnUse">
        <path d="M0.5 0.5 L3 4 L5.5 0.5" fill="none" stroke="#000" strokeOpacity="0.09" strokeWidth="0.8" />
      </pattern>
    </defs>
  );

  if (id === 'loafer' || id === 'sneaker' || id === 'boot') {
    const art = SHOES[id];
    const shoe = (
      <>
        <path data-k="sole" d={SOLE[id]} style={{ fill: art.sole }} />
        <path data-k="outsole" d={id === 'sneaker' ? 'M2 -6.5 L157 -6.5' : 'M5 -3 L34 -3 M100 -2.6 L150 -2.6'} />
        <Shapes shapes={art.shapes} fold={`top-${uid}`} />
      </>
    );
    return (
      <svg className="trazo-g" viewBox="0 0 200 220" style={style} aria-hidden="true" focusable="false">
        {defs}
        <ellipse cx="100" cy={art.front[1] + 4} rx="90" ry="6" className="trazo-g__shadow" />
        <g className="trazo-g__back" transform={`translate(${art.back[0]} ${art.back[1]}) scale(${art.back[2]})`}>
          {shoe}
        </g>
        <g transform={`translate(${art.front[0]} ${art.front[1]}) scale(${art.front[2]})`}>{shoe}</g>
      </svg>
    );
  }

  const art = ART[id];
  return (
    <svg className="trazo-g" viewBox="0 0 200 220" style={style} aria-hidden="true" focusable="false">
      {defs}
      <Shapes shapes={art.shapes} fold={fold} texture={art.texture ? `${art.texture}-${uid}` : undefined} />
    </svg>
  );
}
