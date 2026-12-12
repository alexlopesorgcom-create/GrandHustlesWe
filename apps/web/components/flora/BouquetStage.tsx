'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Spring, SPRINGS } from '@shinovare/motion-engine';
import type { FloraRibbonAttributes, FloraWrapAttributes } from '@shinovare/core/client';
import { Bow, CardTag, Flower, PaletteDefs, WrapDefs, wrapFill } from './art';
import { TALL_SPECIES, domeRadius, layoutBouquet, project, type PlacedStem, type StemInstance } from './layout';

const W = 600;
const H = 720;
const CX = 300;
const TILT = 0.62;

interface Anim {
  lx: Spring;
  ly: Spring;
  lz: Spring;
  appear: Spring;
  stem: PlacedStem;
  exiting: boolean;
}

/**
 * The live bouquet. Layout changes animate on springs (flowers drop in, neighbours make room),
 * the bouquet turns with drag or arrow keys, and depth order is recomputed as it rotates.
 * All per-frame work is imperative (one transform per head, one path for all stems).
 */
export function BouquetStage({
  stems,
  wrap,
  ribbon,
  cardTo,
  reducedMotion,
  label,
  hint,
  empty,
}: {
  stems: StemInstance[];
  wrap: { id: string; attrs: FloraWrapAttributes } | null;
  ribbon: { id: string; attrs: FloraRibbonAttributes } | null;
  cardTo: string | null;
  reducedMotion: boolean;
  label: string;
  hint: string;
  /** Shown over the stage while the bouquet has no stems. */
  empty?: { title: string; body: string };
}) {
  const placed = useMemo(() => layoutBouquet(stems), [stems]);
  const radius = domeRadius(stems.length);
  // Centre the whole bouquet (paper top → stem ends) in the frame, a little high for the hint.
  const cy = 262 + radius * 0.4;
  const bindY = cy + radius * 0.55 + 84;

  const anims = useRef(new Map<string, Anim>());
  const heads = useRef(new Map<string, SVGGElement>());
  const stemPath = useRef<SVGPathElement>(null);
  const yaw = useRef(new Spring(-0.35, SPRINGS.gentle));
  const drag = useRef<{ x: number; startYaw: number } | null>(null);
  const lastInteraction = useRef(0);
  const idleBase = useRef(-0.35);
  const raf = useRef<number | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const orderRef = useRef<string[]>([]);
  const geom = useRef({ radius, cy, bindY });
  geom.current = { radius, cy, bindY };

  // Sync layout targets into springs.
  useEffect(() => {
    const map = anims.current;
    const live = new Set(placed.map((p) => p.key));
    for (const p of placed) {
      const a = map.get(p.key);
      if (a) {
        a.stem = p;
        a.exiting = false;
        a.appear.set(1);
        a.lx.set(p.lx);
        a.ly.set(p.ly);
        a.lz.set(p.lz);
      } else {
        const appear = new Spring(reducedMotion ? 1 : 0, SPRINGS.bouncy);
        appear.set(1);
        const ly = new Spring(reducedMotion ? p.ly : Math.min(1, p.ly + 0.35), SPRINGS.gentle);
        ly.set(p.ly);
        map.set(p.key, { stem: p, exiting: false, appear, lx: new Spring(p.lx, SPRINGS.gentle), ly, lz: new Spring(p.lz, SPRINGS.gentle) });
      }
    }
    for (const [k, a] of map) if (!live.has(k)) {
      a.exiting = true;
      a.appear.set(0);
    }
    kick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed, reducedMotion]);

  function frame(now: number, last: number) {
    const dt = Math.min((now - last) / 1000, 1 / 20);
    const { radius: Rr, cy: cyy, bindY: by } = geom.current;
    const idle = !reducedMotion && !drag.current && now - lastInteraction.current > 2500;
    if (idle) yaw.current.set(idleBase.current + Math.sin((now - lastInteraction.current - 2500) / 2600) * 0.3);
    yaw.current.step(dt);
    const y = yaw.current.value;
    let moving = !yaw.current.settled || idle;
    const depth: Array<[string, number]> = [];
    let d = '';
    const removed: string[] = [];
    for (const [key, a] of anims.current) {
      for (const s of [a.lx, a.ly, a.lz, a.appear]) {
        if (reducedMotion) s.jump(s.target);
        else s.step(dt);
        if (!s.settled) moving = true;
      }
      const ap = Math.max(0, a.appear.value);
      if (a.exiting && ap < 0.02) {
        removed.push(key);
        continue;
      }
      const pr = project({ lx: a.lx.value, ly: a.ly.value, lz: a.lz.value }, y, TILT, Rr);
      const tall = TALL_SPECIES.has(a.stem.species);
      const size = ((Rr * 0.235 * (a.stem.scale || 1)) / 24) * ap;
      const x = CX + pr.x;
      const yy = cyy + pr.y;
      const el = heads.current.get(key);
      if (el) {
        let t: string;
        if (tall) {
          const out = (pr.angle * 180) / Math.PI;
          const up = -90;
          const blended = out + (up - out) * 0.35;
          t = `translate(${x.toFixed(1)} ${yy.toFixed(1)}) rotate(${(blended + 90).toFixed(1)}) scale(${(size * 0.95).toFixed(3)})`;
        } else {
          const ang = (pr.angle * 180) / Math.PI;
          const ratio = 0.5 + 0.5 * Math.max(0, pr.facing);
          t = `translate(${x.toFixed(1)} ${yy.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${ratio.toFixed(3)} 1) rotate(${(-ang + (a.stem.spin * 180) / Math.PI).toFixed(1)}) scale(${size.toFixed(3)})`;
        }
        el.setAttribute('transform', t);
        el.style.opacity = String(Math.min(1, ap * 1.4));
      }
      depth.push([key, pr.facing + (tall ? -0.6 : 0)]);
      if (ap > 0.05) d += `M${x.toFixed(1)} ${yy.toFixed(1)}Q${(CX + pr.x * 0.35).toFixed(1)} ${(by - 60).toFixed(1)} ${(CX + pr.x * 0.04).toFixed(1)} ${by.toFixed(1)}`;
    }
    stemPath.current?.setAttribute('d', d);
    for (const k of removed) {
      anims.current.delete(k);
      heads.current.delete(k);
    }
    depth.sort((p, q) => p[1] - q[1]);
    const next = depth.map((e) => e[0]);
    if (removed.length || next.join('|') !== orderRef.current.join('|')) {
      orderRef.current = next;
      setOrder(next);
    }
    return moving;
  }

  function kick() {
    if (raf.current !== null) return;
    let last = performance.now();
    const loop = (now: number) => {
      const moving = frame(now, last);
      last = now;
      raf.current = moving && !document.hidden ? requestAnimationFrame(loop) : null;
    };
    raf.current = requestAnimationFrame(loop);
  }

  useEffect(() => {
    kick();
    const onVis = () => !document.hidden && kick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, startYaw: yaw.current.target };
    lastInteraction.current = performance.now();
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    yaw.current.set(drag.current.startYaw + (e.clientX - drag.current.x) * 0.012);
    lastInteraction.current = performance.now();
    kick();
  };
  const onPointerUp = () => {
    drag.current = null;
    lastInteraction.current = performance.now();
    idleBase.current = yaw.current.target;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    yaw.current.set(yaw.current.target + (e.key === 'ArrowLeft' ? -0.4 : 0.4));
    idleBase.current = yaw.current.target;
    lastInteraction.current = performance.now();
    kick();
  };

  const wrapId = wrap ? `wrap-${wrap.id.slice(0, 8)}` : '';
  const wf = wrap ? wrapFill(wrapId, wrap.attrs) : null;
  const R = radius;
  const B = bindY;
  // Paper: two fanned back sheets rising behind the flowers, and two front flaps that cross
  // over the stems and gather at the binding — the way a florist actually wraps a bouquet.
  const backOuter = `M${CX - 12} ${B} L${CX - R * 1.24} ${cy - R * 0.32} Q${CX - R * 0.78} ${cy - R * 1.5} ${CX - R * 0.04} ${cy - R * 1.26} Q${CX + R * 0.58} ${cy - R * 1.52} ${CX + R * 1.12} ${cy - R * 0.56} L${CX + 12} ${B}Z`;
  const backInner = `M${CX - 10} ${B} L${CX - R * 1.06} ${cy - R * 0.5} Q${CX - R * 0.42} ${cy - R * 1.36} ${CX + R * 0.22} ${cy - R * 1.18} Q${CX + R * 0.86} ${cy - R * 1.12} ${CX + R * 1.2} ${cy - R * 0.22} L${CX + 10} ${B}Z`;
  const flapLeft = `M${CX + 10} ${B} L${CX - R * 1.14} ${cy + R * 0.1} C${CX - R * 0.84} ${cy + R * 0.42} ${CX - R * 0.2} ${cy + R * 0.52} ${CX + R * 0.44} ${cy + R * 0.4}Z`;
  const flapRight = `M${CX - 10} ${B} L${CX + R * 1.14} ${cy + R * 0.08} C${CX + R * 0.82} ${cy + R * 0.38} ${CX + R * 0.22} ${cy + R * 0.5} ${CX - R * 0.4} ${cy + R * 0.34}Z`;
  const known = new Map(placed.map((p) => [p.key, p]));
  for (const [k, a] of anims.current) if (!known.has(k)) known.set(k, a.stem);
  const renderOrder = order.length ? order.filter((k) => known.has(k)) : placed.map((p) => p.key);
  for (const p of placed) if (!renderOrder.includes(p.key)) renderOrder.push(p.key);
  const palettes = new Map<string, StemInstance['palette']>();
  for (const st of known.values()) palettes.set(`f-${st.productId.slice(0, 8)}`, st.palette);
  const tails = [-13, -8, -3, 2, 7, 12, 16];

  return (
    <div className="flora-stage">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKey}
        className="flora-stage__svg"
      >
        <title>{label}</title>
        <defs>
          <radialGradient id="flora-ao">
            <stop offset="0.42" stopColor="#1b261e" stopOpacity="0.4" />
            <stop offset="1" stopColor="#1b261e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="flora-ground">
            <stop offset="0" stopColor="#1f2a24" stopOpacity="0.2" />
            <stop offset="1" stopColor="#1f2a24" stopOpacity="0" />
          </radialGradient>
          {[...palettes].map(([id, p]) => (
            <PaletteDefs key={id} id={id} p={p} />
          ))}
        </defs>
        {wrap ? <WrapDefs id={wrapId} wrap={wrap.attrs} /> : null}
        <ellipse cx={CX} cy={B + 102} rx={R * 0.62 + 30} ry={13} fill="url(#flora-ground)" />
        {wrap && wf ? (
          <g className="flora-wrap-back" opacity={wf.opacity}>
            <path d={backOuter} fill={wrap.attrs.edge} transform={`rotate(-4 ${CX} ${B})`} />
            <path d={backOuter} fill={`url(#${wrapId}-tex)`} transform={`rotate(-4 ${CX} ${B})`} />
            <path d={backInner} fill={wf.back} stroke={wrap.attrs.edge} strokeOpacity={0.5} strokeWidth={0.8} />
            <path d={backInner} fill={`url(#${wrapId}-tex)`} />
            <path d={`M${CX - 4} ${B} L${CX - R * 0.5} ${cy - R * 1.08} M${CX + 4} ${B} L${CX + R * 0.62} ${cy - R * 1.02}`} stroke="#ffffff" strokeOpacity={0.32} strokeWidth={1.4} />
            <path d={`M${CX - 2} ${B} L${CX - R * 0.44} ${cy - R * 1.1} M${CX + 6} ${B} L${CX + R * 0.68} ${cy - R * 0.98}`} stroke="#000000" strokeOpacity={0.07} strokeWidth={1.2} />
          </g>
        ) : null}
        <path ref={stemPath} fill="none" stroke="#4d6b4f" strokeWidth={2.1} strokeLinecap="round" opacity={0.9} />
        <g>
          {renderOrder.map((key) => {
            const st = known.get(key)!;
            const tall = TALL_SPECIES.has(st.species);
            return (
              <g
                key={key}
                data-stem={st.productId}
                ref={(el) => {
                  if (el) heads.current.set(key, el);
                }}
                transform={`translate(${CX} ${cy}) scale(0)`}
              >
                {tall ? null : <circle cx={2.5} cy={4.5} r={31} fill="url(#flora-ao)" />}
                <Flower species={st.species} palette={st.palette} id={`f-${st.productId.slice(0, 8)}`} defs={false} />
              </g>
            );
          })}
        </g>
        {wrap && wf ? (
          <g className="flora-wrap-front" opacity={wf.opacity}>
            <path d={flapLeft} fill={wf.left} stroke={wrap.attrs.edge} strokeOpacity={0.6} strokeWidth={0.9} />
            <path d={flapLeft} fill={`url(#${wrapId}-tex)`} />
            <path d={`M${CX - 10} ${B} L${CX - R * 0.4} ${cy + R * 0.34}`} stroke="#000000" strokeOpacity={0.14} strokeWidth={4} strokeLinecap="round" />
            <path d={flapRight} fill={wf.right} stroke={wrap.attrs.edge} strokeOpacity={0.6} strokeWidth={0.9} />
            <path d={flapRight} fill={`url(#${wrapId}-tex)`} />
            <path d={`M${CX - R * 1.14} ${cy + R * 0.1} C${CX - R * 0.84} ${cy + R * 0.42} ${CX - R * 0.2} ${cy + R * 0.52} ${CX + R * 0.44} ${cy + R * 0.4}`} fill="none" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.6} />
            <path d={`M${CX + R * 1.14} ${cy + R * 0.08} C${CX + R * 0.82} ${cy + R * 0.38} ${CX + R * 0.22} ${cy + R * 0.5} ${CX - R * 0.4} ${cy + R * 0.34}`} fill="none" stroke="#ffffff" strokeOpacity={0.62} strokeWidth={1.8} />
          </g>
        ) : null}
        <g strokeLinecap="round">
          {tails.map((dx, i) => {
            const len = 78 + ((i * 7) % 5) * 4;
            const x2 = CX + dx * 1.7;
            return (
              <g key={i}>
                <line x1={CX + dx * 0.35} y1={B} x2={x2} y2={B + len} stroke={i % 2 ? '#5d7a55' : '#4b6845'} strokeWidth={3.1} />
                <ellipse cx={x2} cy={B + len} rx={1.6} ry={1} fill="#c9d8b6" />
              </g>
            );
          })}
        </g>
        {ribbon ? <Bow ribbon={ribbon.attrs} x={CX} y={B - 4} /> : <rect x={CX - 16} y={B - 6} width={32} height={9} rx={2} fill="#b59a6a" stroke="rgba(0,0,0,.18)" strokeWidth={0.6} />}
        {cardTo !== null ? <CardTag x={CX + 30} y={B + 20} to={cardTo} /> : null}
      </svg>
      {empty && stems.length === 0 ? (
        <div className="flora-stage__empty" aria-hidden="true">
          <strong>{empty.title}</strong>
          <span>{empty.body}</span>
        </div>
      ) : null}
      <p className="flora-stage__hint" aria-hidden="true">
        {hint}
      </p>
    </div>
  );
}
