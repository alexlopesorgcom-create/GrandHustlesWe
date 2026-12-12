'use client';

import { useState } from 'react';

interface Day {
  day: string;
  orders: number;
  revenueCents: number;
}

const W = 640;
const H = 210;
const PAD = { l: 52, r: 8, t: 12, b: 26 };
const BAR = 22;

function niceMax(v: number): number {
  if (v <= 0) return 10000;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * exp;
}

/**
 * Revenue per day — one series, so one hue and no legend. Each column band is the hover and
 * focus target; the same numbers are available in the table view below the chart.
 */
export function RevenueChart({ days, currency }: { days: Day[]; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const money = (c: number, digits = 2) => new Intl.NumberFormat('es-US', { style: 'currency', currency, maximumFractionDigits: digits }).format(c / 100);
  const label = (d: string) => new Intl.DateTimeFormat('es-US', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const max = niceMax(Math.max(...days.map((d) => d.revenueCents), 0));
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const band = plotW / Math.max(days.length, 1);
  // Bars stay thin (≤ 22px) and always leave a visible gap, whatever the date range.
  const bw = Math.min(BAR, Math.max(4, Math.floor(band * 0.68)));
  // Label every n-th day so labels never collide (≈ 56px apart), anchored on the most recent day.
  const every = Math.max(1, Math.ceil(56 / band));
  const y = (v: number) => PAD.t + plotH - (v / max) * plotH;
  const empty = days.every((d) => d.revenueCents === 0);
  const h = hover !== null ? days[hover] : null;

  return (
    <figure className="ctl-chart">
      <div className="ctl-chart__plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Ingresos por día, últimos ${days.length} días`}>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(max * t)} y2={y(max * t)} className="ctl-chart__grid" />
              <text x={PAD.l - 8} y={y(max * t) + 4} textAnchor="end" className="ctl-chart__axis">
                {money(max * t, 0)}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = PAD.l + band * i + (band - bw) / 2;
            const top = y(d.revenueCents);
            const hgt = PAD.t + plotH - top;
            const r = Math.min(4, hgt);
            return (
              <g
                key={d.day}
                className="ctl-chart__col"
                data-active={hover === i || undefined}
                tabIndex={0}
                role="img"
                aria-label={`${label(d.day)}: ${money(d.revenueCents)}, ${d.orders} ${d.orders === 1 ? 'pedido' : 'pedidos'}`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                <rect x={PAD.l + band * i} y={PAD.t} width={band} height={plotH} fill="transparent" />
                {hgt > 0 ? (
                  <path
                    className="ctl-chart__bar"
                    d={`M${x} ${PAD.t + plotH} V${top + r} Q${x} ${top} ${x + r} ${top} H${x + bw - r} Q${x + bw} ${top} ${x + bw} ${top + r} V${PAD.t + plotH} Z`}
                  />
                ) : null}
                {(days.length - 1 - i) % every === 0 ? (
                  <text x={PAD.l + band * i + band / 2} y={H - 8} textAnchor="middle" className="ctl-chart__axis">
                    {label(d.day)}
                  </text>
                ) : null}
              </g>
            );
          })}
          <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + plotH} y2={PAD.t + plotH} className="ctl-chart__base" />
        </svg>
        {h && hover !== null ? (
          <div className="ctl-chart__tip" style={{ left: `${((PAD.l + band * hover + band / 2) / W) * 100}%` }} aria-hidden="true">
            <strong>{money(h.revenueCents)}</strong>
            <span>
              {label(h.day)} · {h.orders} {h.orders === 1 ? 'pedido' : 'pedidos'}
            </span>
          </div>
        ) : null}
        {empty ? <p className="ctl-chart__empty">Aún no hay ventas en este periodo. Los pedidos de la tienda aparecen aquí al instante.</p> : null}
      </div>
      <details className="ctl-chart__table">
        <summary>Ver como tabla</summary>
        <table className="shv-table">
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="col">Pedidos</th>
              <th scope="col">Ingresos</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <td>{label(d.day)}</td>
                <td className="shv-num">{d.orders}</td>
                <td className="shv-num">{money(d.revenueCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
