'use client';

import { useEffect, useRef, useState } from 'react';
import { Spring, type SpringConfig } from '@shinovare/motion-engine';
import { BUFFER, DIAL_MINUTES, extrasFor, ritualSteps, type ExtraId, type RitualId, type StepKind } from '@/lib/lab/beauty';

/** Glaze colours for each kind of step, from pale clay to deep terracotta, and celadon to close. */
export const KIND_COLOUR: Record<StepKind, string> = {
  prep: '#e2bba9',
  exfoliate: '#cf9a84',
  mask: '#b06f61',
  massage: '#87463b',
  finish: '#9aa88f',
};

const C = 200;
const R = 124;
const WIDTH = 30;
const MOVE: SpringConfig = { stiffness: 170, damping: 24, mass: 1 };

interface Segment {
  id: string;
  kind: StepKind;
  extra: boolean;
  start: number;
  len: number;
}

/**
 * Every step the ritual could have, in order; the extras not chosen have no length and sit where
 * they would go, so adding one grows it in place and pushes the rest round.
 */
export function dialSegments(ritual: RitualId, extras: readonly ExtraId[]): Segment[] {
  let t = 0;
  return ritualSteps(ritual, extrasFor(ritual)).map((s) => {
    const on = !s.extra || extras.includes(s.extra);
    const seg = { id: s.id, kind: s.kind, extra: !!s.extra, start: t, len: on ? s.minutes : 0 };
    if (on) t += s.minutes;
    return seg;
  });
}

const angle = (m: number) => (m / DIAL_MINUTES) * Math.PI * 2 - Math.PI / 2;
/** A point on the dish, rounded so the server and the browser write the same numbers. */
const point = (m: number, r: number) => [Math.round((C + Math.cos(angle(m)) * r) * 100) / 100, Math.round((C + Math.sin(angle(m)) * r) * 100) / 100] as const;

/** An arc of the ring from minute a to minute b, with a hairline gap at each end. */
function arc(a: number, b: number, r = R, gap = 0.45) {
  if (b - a < 2 * gap + 0.05) return 'M0 0';
  const [x0, y0] = point(a + gap, r);
  const [x1, y1] = point(b - gap, r);
  const large = b - a - 2 * gap > DIAL_MINUTES / 2 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

const TICKS = Array.from({ length: DIAL_MINUTES / 5 }, (_, i) => i * 5);

/**
 * The ritual as glaze on a ceramic dish: two hours around, one arc per step and a hatched arc for
 * preparing the room. Arcs move with springs written straight to the drawing; nothing re-renders
 * per frame, nothing runs once they settle, and with reduced motion they jump.
 */
export function RitualDial({
  ritual,
  extras,
  highlight,
  reduced,
  grow,
  centre,
  label,
}: {
  ritual: RitualId;
  extras: readonly ExtraId[];
  highlight: string | null;
  reduced: boolean;
  /** Draw the arcs round from nothing (a new ritual was chosen). */
  grow: boolean;
  centre: { unit: string; line: string };
  label: string;
}) {
  const target = dialSegments(ritual, extras);
  const total = target.reduce((n, s) => n + s.len, 0);
  // What the server drew and what hydration sees; afterwards the dial writes its own arcs.
  const [initial] = useState(() => (grow ? target.map((s) => ({ ...s, start: 0, len: 0 })) : target));
  const [initialTotal] = useState(grow ? 0 : total);
  const springs = useRef<Array<{ start: Spring; len: Spring }> | null>(null);
  springs.current ??= initial.map((s) => ({ start: new Spring(s.start, MOVE), len: new Spring(s.len, MOVE) }));
  const end = useRef(new Spring(initialTotal, MOVE));
  const paths = useRef<Array<SVGPathElement | null>>([]);
  const speckles = useRef<Array<SVGPathElement | null>>([]);
  const totalText = useRef<SVGTextElement>(null);
  const bufferPath = useRef<SVGPathElement>(null);
  const knob = useRef<SVGCircleElement>(null);
  const raf = useRef(0);

  const draw = () => {
    springs.current!.forEach((s, i) => {
      const d = arc(s.start.value, s.start.value + Math.max(0, s.len.value));
      paths.current[i]?.setAttribute('d', d);
      speckles.current[i]?.setAttribute('d', d);
    });
    const e = end.current.value;
    if (totalText.current) totalText.current.textContent = String(Math.round(e));
    bufferPath.current?.setAttribute('d', arc(e, e + BUFFER * Math.min(1, e / 10)));
    const [x, y] = point(e, R);
    knob.current?.setAttribute('cx', x.toFixed(2));
    knob.current?.setAttribute('cy', y.toFixed(2));
  };

  useEffect(() => {
    const all = [...springs.current!.flatMap((s) => [s.start, s.len]), end.current];
    target.forEach((s, i) => {
      springs.current![i]!.start.set(s.start);
      springs.current![i]!.len.set(s.len);
    });
    end.current.set(total);
    if (reduced) {
      for (const s of all) s.jump(s.target);
      draw();
      return;
    }
    if (raf.current) return;
    // Frame times come from requestAnimationFrame alone; the first frame steps one sixtieth.
    let last = -1;
    const tick = (now: number) => {
      const dt = last < 0 ? 1 / 60 : Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      let done = true;
      for (const s of all) done = s.step(dt) && done;
      draw();
      raf.current = done ? 0 : requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    // The arcs follow the ritual's steps; `target` is derived from these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ritual, extras.join(','), reduced]);

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    },
    [],
  );

  const [kx, ky] = point(initialTotal, R);
  return (
    <svg className="barro-dial" viewBox="0 0 400 400" role="img" aria-label={label}>
      <defs>
        <radialGradient id="barro-plate" cx="46%" cy="40%" r="62%">
          <stop offset="0" stopColor="#fdf9f6" />
          <stop offset="0.7" stopColor="#f5ebe5" />
          <stop offset="1" stopColor="#e9d8ce" />
        </radialGradient>
        <pattern id="barro-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#f1e5de" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#9c5b4e" strokeOpacity="0.42" strokeWidth="1.4" />
        </pattern>
        <pattern id="barro-speckle" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="3" r="0.9" fill="#fff" fillOpacity="0.5" />
          <circle cx="6.5" cy="7" r="0.7" fill="#fff" fillOpacity="0.38" />
          <circle cx="7" cy="1.6" r="0.5" fill="#2b1f1d" fillOpacity="0.18" />
        </pattern>
      </defs>
      {/* The dish: a glazed plate with a rim and a foot ring. */}
      <circle cx={C} cy={C} r="194" fill="url(#barro-plate)" />
      <circle cx={C} cy={C} r="193" fill="none" stroke="#2b1f1d" strokeOpacity="0.1" />
      <circle cx={C} cy={C} r="181" fill="none" stroke="#2b1f1d" strokeOpacity="0.06" />
      <circle cx={C} cy={C} r={R - WIDTH / 2 - 10} fill="#fbf5f1" stroke="#2b1f1d" strokeOpacity="0.07" />
      {TICKS.map((m) => {
        const major = m % 30 === 0;
        const mid = m % 15 === 0;
        const [x0, y0] = point(m, major ? 158 : mid ? 162 : 165);
        const [x1, y1] = point(m, 171);
        return <line key={m} x1={x0} y1={y0} x2={x1} y2={y1} className="barro-dial__tick" data-major={major || undefined} />;
      })}
      {[0, 30, 60, 90].map((m) => {
        const [x, y] = point(m, 147);
        return (
          <text key={m} x={x} y={y} className="barro-dial__minute" textAnchor="middle" dominantBaseline="central">
            {m}
          </text>
        );
      })}
      {/* Bare clay where nothing is glazed yet. */}
      <circle cx={C} cy={C} r={R} fill="none" stroke="#efe2da" strokeWidth={WIDTH} />
      <path ref={bufferPath} d={arc(initialTotal, initialTotal + BUFFER)} fill="none" stroke="url(#barro-hatch)" strokeWidth={WIDTH} className="barro-dial__buffer" />
      {initial.map((s, i) => (
        <g key={s.id} className="barro-dial__seg" data-dim={highlight && highlight !== s.id ? '' : undefined} data-hi={highlight === s.id || undefined}>
          <path
            ref={(el) => {
              paths.current[i] = el;
            }}
            d={arc(s.start, s.start + s.len)}
            fill="none"
            stroke={KIND_COLOUR[s.kind]}
            strokeWidth={WIDTH}
          />
          {s.extra ? (
            <path
              ref={(el) => {
                speckles.current[i] = el;
              }}
              d={arc(s.start, s.start + s.len)}
              fill="none"
              stroke="url(#barro-speckle)"
              strokeWidth={WIDTH}
              className="barro-dial__speckle"
            />
          ) : null}
        </g>
      ))}
      <circle ref={knob} cx={kx} cy={ky} r="8.5" className="barro-dial__knob" />
      <text ref={totalText} x={C} y={C - 12} textAnchor="middle" className="barro-dial__total">
        {initialTotal}
      </text>
      <text x={C} y={C + 22} textAnchor="middle" className="barro-dial__unit">
        {centre.unit}
      </text>
      <text x={C} y={C + 50} textAnchor="middle" className="barro-dial__line">
        {centre.line}
      </text>
    </svg>
  );
}
