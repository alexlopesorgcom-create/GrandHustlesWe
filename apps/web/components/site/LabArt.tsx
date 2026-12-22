import type { CSSProperties, ReactNode } from 'react';

/*
 * Line drawings for the Experience Lab tiles, one per vertical: the object each experience is
 * about. Every stroke has pathLength 1, so CSS can draw it on when the tile enters the viewport
 * (site.css); without JavaScript or with reduced motion they are simply drawn. Decorative only.
 */

type Stroke = { d?: string; circle?: [number, number, number]; accent?: boolean; transform?: string };

/** A gear outline with `teeth` teeth, as one closed path. */
function gear(cx: number, cy: number, r: number, teeth: number, depth: number): string {
  const pts: string[] = [];
  const steps = teeth * 4;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r - depth;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join(' L')}Z`;
}

const petal = 'M60 44 C 51 35, 51 24, 60 17 C 69 24, 69 35, 60 44 Z';

const ART: Record<string, Stroke[]> = {
  flora: [
    { d: 'M60 118 C 60 98, 57 80, 60 60' },
    { d: 'M60 98 C 72 94, 81 86, 83 75 C 71 77, 62 85, 60 98 Z' },
    ...[0, 72, 144, 216, 288].map((deg) => ({ d: petal, transform: `rotate(${deg} 60 44)` })),
    { circle: [60, 44, 5], accent: true },
  ],
  luxury: [
    { d: 'M36 86 L92 22', accent: true },
    { circle: [42, 80, 26] },
    { circle: [42, 80, 20] },
    { d: 'M68 76 h6 v8 h-6' },
    { d: 'M42 80 L42 66 M42 80 L51 85' },
    { circle: [66, 52, 16] },
    { d: gear(90, 24, 11, 9, 3) },
    { circle: [90, 24, 3], accent: true },
  ],
  automotive: [
    { d: 'M4 92 L116 92', accent: true },
    { d: 'M12 80 L19 80 C 21 70, 37 70, 39 80 L80 80 C 82 70, 98 70, 100 80 L110 80 L110 70 C 108 64, 101 61, 92 59 L78 47 C 73 43, 66 41, 58 41 L42 41 C 34 41, 28 46, 22 53 L14 60 C 11 64, 11 72, 12 80 Z' },
    { d: 'M40 46 L56 46 L64 57 L29 57 Z' },
    { circle: [29, 81, 8.5] },
    { circle: [90, 81, 8.5] },
  ],
  beverage: [
    { d: 'M51 12 L69 12 L69 26 C 69 34, 81 38, 81 50 L81 108 C 81 112, 77 114, 73 114 L47 114 C 43 114, 39 112, 39 108 L39 50 C 39 38, 51 34, 51 26 Z' },
    { d: 'M51 20 L69 20' },
    { d: 'M39 70 C 46 65, 53 75, 60 70 C 67 65, 74 75, 81 70', accent: true },
    { circle: [53, 94, 2.2], accent: true },
    { circle: [64, 85, 1.6], accent: true },
    { circle: [61, 103, 2.8], accent: true },
  ],
  food: [
    { circle: [62, 66, 34] },
    { circle: [62, 66, 24] },
    { d: 'M46 66 A 16 16 0 0 1 78 66', accent: true },
    { d: 'M14 28 L14 44 C 14 50, 22 50, 22 44 L22 28 M18 28 L18 48 L18 108' },
    { d: 'M106 28 C 113 38, 113 58, 106 64 L106 108' },
  ],
  fashion: [
    { d: 'M60 40 L60 34 C 60 29, 70 28, 70 22 C 70 16, 64 12, 58 14 C 54 16, 52 20, 54 24' },
    { d: 'M60 40 L15 73 C 10 77, 12 82, 18 82 L102 82 C 108 82, 110 77, 105 73 Z' },
    { d: 'M30 82 L35 113 L85 113 L90 82', accent: true },
  ],
  beauty: [
    { d: 'M40 58 L80 58 L80 108 C 80 112, 76 114, 72 114 L48 114 C 44 114, 40 112, 40 108 Z' },
    { d: 'M48 58 L48 48 L72 48 L72 58' },
    { d: 'M54 48 L54 26 C 54 15, 66 15, 66 26 L66 48' },
    { d: 'M60 72 C 66 80, 68 86, 60 92 C 52 86, 54 80, 60 72 Z', accent: true },
  ],
  architecture: [
    { d: 'M60 20 L96 38 L60 56 L24 38 Z' },
    { d: 'M24 38 L24 92 L60 110 L60 56' },
    { d: 'M96 38 L96 92 L60 110' },
    { d: 'M33 52 L33 92 M42 56 L42 97 M51 61 L51 101', accent: true },
    { d: 'M60 74 L96 56 M60 92 L96 74', accent: true },
  ],
};

export function LabArt({ id }: { id: string }): ReactNode {
  const strokes = ART[id];
  if (!strokes) return null;
  return (
    <svg className="site-lab__art" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      {strokes.map((s, i) => {
        const style = { ['--p' as string]: i } as CSSProperties;
        const cls = s.accent ? 'is-accent' : undefined;
        return s.circle ? (
          <circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} pathLength={1} className={cls} style={style} />
        ) : (
          <path key={i} d={s.d} pathLength={1} transform={s.transform} className={cls} style={style} />
        );
      })}
    </svg>
  );
}
