'use client';

import { useMemo, useRef, useState } from 'react';
import { DEFAULT_SIMULATOR_INPUT, SIM_PLANS, simulate, type PlanAssumptions, type SimPlan, type SimulatorInput } from '@shinovare/core/client';
import { Button, Tone } from '@shinovare/design-system/react';

const PLAN_NAME: Record<SimPlan, string> = { starter: 'Starter', business: 'Business', professional: 'Professional', intelligence: 'Intelligence' };

const GLOBAL: Array<{ key: Exclude<keyof SimulatorInput, 'plans'>; label: string; step: number; suffix?: string }> = [
  { key: 'months', label: 'Horizonte (meses)', step: 1 },
  { key: 'monthlyChurnPct', label: 'Bajas mensuales', step: 0.5, suffix: '%' },
  { key: 'paymentFeePct', label: 'Comisión de cobro', step: 0.1, suffix: '%' },
  { key: 'paymentFeeFixed', label: 'Comisión fija por cobro', step: 0.05, suffix: 'US$' },
  { key: 'supportHourlyCost', label: 'Costo hora de soporte', step: 1, suffix: 'US$' },
  { key: 'devHourlyCost', label: 'Costo hora de desarrollo', step: 1, suffix: 'US$' },
  { key: 'fixedMonthly', label: 'Gastos fijos mensuales', step: 10, suffix: 'US$' },
];

const PER_PLAN: Array<{ key: keyof PlanAssumptions; label: string; step: number }> = [
  { key: 'priceMonthly', label: 'Precio mensual (US$)', step: 1 },
  { key: 'startingClients', label: 'Clientes iniciales', step: 1 },
  { key: 'newClientsPerMonth', label: 'Clientes nuevos al mes', step: 0.1 },
  { key: 'setupFee', label: 'Cuota de implementación (US$)', step: 50 },
  { key: 'onboardingHours', label: 'Horas de implementación', step: 1 },
  { key: 'hostingPerClient', label: 'Alojamiento por cliente (US$)', step: 0.5 },
  { key: 'storagePerClient', label: 'Almacenamiento por cliente (US$)', step: 0.1 },
  { key: 'apiPerClient', label: 'APIs por cliente (US$)', step: 0.5 },
  { key: 'supportHoursPerClient', label: 'Horas de soporte por cliente', step: 0.1 },
  { key: 'cac', label: 'Costo de adquisición (US$)', step: 10 },
];

const usd = (n: number, digits = 0) => new Intl.NumberFormat('es-US', { style: 'currency', currency: 'USD', maximumFractionDigits: digits }).format(n);
const num = (n: number, d = 1) => new Intl.NumberFormat('es-US', { maximumFractionDigits: d }).format(n);

/** Internal profitability simulator: every number is an editable assumption, never a result. */
export function Simulator() {
  const [input, setInput] = useState<SimulatorInput>(DEFAULT_SIMULATOR_INPUT);
  const r = useMemo(() => simulate(input), [input]);

  const setGlobal = (k: Exclude<keyof SimulatorInput, 'plans'>, v: number) => setInput((x) => ({ ...x, [k]: Number.isFinite(v) ? v : 0 }));
  const setPlan = (p: SimPlan, k: keyof PlanAssumptions, v: number) =>
    setInput((x) => ({ ...x, plans: { ...x.plans, [p]: { ...x.plans[p], [k]: Number.isFinite(v) ? Math.max(0, v) : 0 } } }));

  return (
    <div className="ctl-sim">
      <div className="ctl-kpis">
        <Kpi label={`Clientes al mes ${r.months.length}`} value={num(r.final.clients)} />
        <Kpi label="Ingreso recurrente mensual" value={usd(r.final.mrr)} note={`${usd(r.final.arr)} al año`} />
        <Kpi label="Margen bruto" value={`${num(r.final.grossMarginPct)} %`} />
        <Kpi label="Equilibrio mensual" value={r.operationalBreakEvenMonth ? `Mes ${r.operationalBreakEvenMonth}` : 'No se alcanza'} />
        <Kpi label="Recuperación acumulada" value={r.cumulativeBreakEvenMonth ? `Mes ${r.cumulativeBreakEvenMonth}` : 'No se alcanza'} />
      </div>

      <section className="ctl-card" aria-label="Resultado acumulado">
        <header className="ctl-card__head">
          <h2>Resultado acumulado</h2>
          <span className="ctl-muted ctl-small">Modelo de valor esperado: admite clientes fraccionarios.</span>
        </header>
        <CumulativeChart months={r.months} />
      </section>

      <section className="ctl-card" aria-label="Economía por cliente">
        <header className="ctl-card__head">
          <h2>Economía por cliente</h2>
        </header>
        <div className="ctl-table-wrap">
          <table className="shv-table">
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col">Contribución / mes</th>
                <th scope="col">Margen</th>
                <th scope="col">Valor de vida</th>
                <th scope="col">Adquisición neta</th>
                <th scope="col">Recuperación</th>
                <th scope="col">Alertas</th>
              </tr>
            </thead>
            <tbody>
              {r.unit.map((u) => (
                <tr key={u.plan}>
                  <th scope="row">{PLAN_NAME[u.plan]}</th>
                  <td className="shv-num">{usd(u.contributionPerClient, 2)}</td>
                  <td className="shv-num">{num(u.contributionMarginPct)} %</td>
                  <td className="shv-num">{Number.isFinite(u.ltv) ? usd(u.ltv) : '—'}</td>
                  <td className="shv-num">{usd(u.acquisitionCostPerClient)}</td>
                  <td className="shv-num">{u.paybackMonths === null ? 'Nunca' : `${num(u.paybackMonths)} meses`}</td>
                  <td>
                    {u.warnings.length ? (
                      <ul className="ctl-warnings">
                        {u.warnings.map((w) => (
                          <li key={w}>
                            <Tone tone="warning">Revisar</Tone> {w}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Tone tone="success">Sin alertas</Tone>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ctl-card" aria-label="Supuestos">
        <header className="ctl-card__head">
          <h2>Supuestos</h2>
          <Button size="s" variant="ghost" onClick={() => setInput(DEFAULT_SIMULATOR_INPUT)}>
            Restablecer valores documentados
          </Button>
        </header>
        <div className="ctl-sim__globals">
          {GLOBAL.map((g) => (
            <label key={g.key} className="ctl-label">
              <span>
                {g.label}
                {g.suffix ? <small> ({g.suffix})</small> : null}
              </span>
              <input className="shv-input shv-num" type="number" step={g.step} min={0} value={input[g.key]} onChange={(e) => setGlobal(g.key, e.target.valueAsNumber)} />
            </label>
          ))}
        </div>
        <div className="ctl-table-wrap">
          <table className="shv-table ctl-sim__plans">
            <thead>
              <tr>
                <th scope="col">Supuesto</th>
                {SIM_PLANS.map((p) => (
                  <th scope="col" key={p}>
                    {PLAN_NAME[p]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PER_PLAN.map((f) => (
                <tr key={f.key}>
                  <th scope="row">{f.label}</th>
                  {SIM_PLANS.map((p) => (
                    <td key={p}>
                      <input
                        className="shv-input shv-num"
                        type="number"
                        min={0}
                        step={f.step}
                        aria-label={`${f.label} · ${PLAN_NAME[p]}`}
                        value={input.plans[p][f.key]}
                        onChange={(e) => setPlan(p, f.key, e.target.valueAsNumber)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="ctl-muted ctl-small">
          Los valores iniciales son supuestos de trabajo documentados en docs/BUSINESS-MODEL.md, no datos de clientes reales. Cada plan tiene límites de soporte y cambios: nada es ilimitado sin costo calculado.
        </p>
      </section>
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="ctl-kpi">
      <span className="ctl-kpi__label">{label}</span>
      <strong className="ctl-kpi__value shv-num">{value}</strong>
      {note ? <span className="ctl-kpi__note">{note}</span> : null}
    </div>
  );
}

const W = 720;
const H = 240;
const PAD = { l: 64, r: 84, t: 14, b: 28 };

function niceStep(range: number): number {
  const raw = range / 4;
  const exp = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
  const n = raw / exp;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * exp;
}

/** Cumulative result — one series (no legend), crosshair snaps to the nearest month, zero is a named reference line. */
function CumulativeChart({ months }: { months: Array<{ month: number; cumulative: number; net: number; mrr: number; clients: number }> }) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const vals = months.map((m) => m.cumulative);
  const step = niceStep(Math.max(...vals, 0) - Math.min(...vals, 0) || 1000);
  const max = Math.ceil(Math.max(...vals, 0) / step) * step || step;
  const min = Math.floor(Math.min(...vals, 0) / step) * step;
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (months.length > 1 ? (i / (months.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.t + ((max - v) / (max - min || 1)) * plotH;
  const ticks: number[] = [];
  for (let v = min; v <= max + 1e-6; v += step) ticks.push(v);
  const path = months.map((m, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(m.cumulative).toFixed(1)}`).join(' ');
  const last = months[months.length - 1];
  const h = hover !== null ? months[hover] : null;
  const every = Math.max(1, Math.ceil(months.length / 8));

  const locate = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || !months.length) return;
    const rect = svg.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD.l) / plotW) * (months.length - 1));
    setHover(Math.min(Math.max(i, 0), months.length - 1));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    setHover((cur) => {
      const c = cur ?? months.length - 1;
      if (e.key === 'Home') return 0;
      if (e.key === 'End') return months.length - 1;
      return Math.min(Math.max(c + (e.key === 'ArrowRight' ? 1 : -1), 0), months.length - 1);
    });
  };

  return (
    <figure className="ctl-chart">
      <div className="ctl-chart__plot">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          tabIndex={0}
          aria-label={`Resultado acumulado por mes. Mes ${last?.month ?? 0}: ${usd(last?.cumulative ?? 0)}. Usa las flechas para recorrer los meses.`}
          onPointerMove={(e) => locate(e.clientX)}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              {v !== 0 ? <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="ctl-chart__grid" /> : null}
              <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="ctl-chart__axis">
                {usd(v)}
              </text>
            </g>
          ))}
          <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} className="ctl-chart__ref" />
          <text x={W - PAD.r + 6} y={y(0) + 4} className="ctl-chart__axis">
            Equilibrio $0
          </text>
          {months.map((m, i) =>
            (months.length - 1 - i) % every === 0 ? (
              <text key={m.month} x={x(i)} y={H - 8} textAnchor="middle" className="ctl-chart__axis">
                M{m.month}
              </text>
            ) : null,
          )}
          <path d={path} className="ctl-chart__line" />
          {last ? (
            <text x={x(months.length - 1) + 8} y={y(last.cumulative) + (Math.abs(y(last.cumulative) - y(0)) < 14 ? -10 : 4)} className="ctl-chart__end">
              {usd(last.cumulative)}
            </text>
          ) : null}
          {h && hover !== null ? (
            <g aria-hidden="true">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + plotH} className="ctl-chart__cross" />
              <circle cx={x(hover)} cy={y(h.cumulative)} r={4.5} className="ctl-chart__dot" />
            </g>
          ) : null}
        </svg>
        {h && hover !== null ? (
          <div className="ctl-chart__tip" style={{ left: `${(x(hover) / W) * 100}%` }} aria-hidden="true">
            <strong>{usd(h.cumulative)}</strong>
            <span>
              Mes {h.month} · {h.net >= 0 ? '+' : ''}
              {usd(h.net)} ese mes
            </span>
            <span>
              {usd(h.mrr)} recurrente · {num(h.clients)} clientes
            </span>
          </div>
        ) : null}
      </div>
      <details className="ctl-chart__table">
        <summary>Ver como tabla</summary>
        <table className="shv-table">
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col">Clientes</th>
              <th scope="col">Recurrente</th>
              <th scope="col">Resultado del mes</th>
              <th scope="col">Acumulado</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <td>{m.month}</td>
                <td className="shv-num">{num(m.clients)}</td>
                <td className="shv-num">{usd(m.mrr)}</td>
                <td className="shv-num">{usd(m.net)}</td>
                <td className="shv-num">{usd(m.cumulative)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
