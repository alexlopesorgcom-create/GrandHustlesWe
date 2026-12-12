'use client';

import { useMemo, useState } from 'react';
import { encode } from 'uqr';
import { industries, type IndustryId } from '@shinovare/design-system';
import { Button, Segmented, StatusBadge, Tone, formatMoney } from '@shinovare/design-system/react';
import { seeded } from '@shinovare/motion-engine';
import {
  AI_ACTION_LABELS,
  evaluateAiAction,
  nextPaymentStatus,
  type AiActionCategory,
  type PaymentEvent,
  type PaymentStatus,
  type Role,
} from '@shinovare/core/client';
import type { DivisionId, Lang } from '@/lib/content/site';

const tr = (lang: Lang, es: string, en: string) => (lang === 'es' ? es : en);

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', headers: { accept: 'application/json' } });
  const body = (await res.json().catch(() => null)) as T & { error?: { message: string } };
  if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
  return body;
}

/* ── Studio: one component, nine art directions ───────────────── */
function StudioDemo({ lang }: { lang: Lang }) {
  const [id, setId] = useState<IndustryId>('corporate');
  const ind = industries[id];
  const editorial = ind.type === 'editorial';
  return (
    <div className="demo-studio">
      <div>
        <Segmented
          label={tr(lang, 'Dirección de arte', 'Art direction')}
          value={id}
          onChange={setId}
          options={(Object.keys(industries) as IndustryId[]).slice(0, 5).map((k) => ({ value: k, label: industries[k].label }))}
        />
        <p className="shv-small" style={{ color: 'var(--ink-faint)', marginTop: 12 }}>
          {tr(lang, 'Material', 'Material')}: <span className="shv-mono">{ind.material}</span>
        </p>
      </div>
      <div className="demo-studio__card" style={{ background: ind.surface, color: ind.ink }} aria-live="polite">
        <span className="demo-studio__swatch" style={{ background: ind.accent }} />
        <span style={{ fontFamily: 'var(--shv-font-mono)', fontSize: 11, letterSpacing: '0.18em', opacity: 0.7 }}>{ind.label.toUpperCase()}</span>
        <strong
          style={{
            fontFamily: editorial ? 'var(--shv-font-editorial)' : 'var(--shv-font-display)',
            fontStyle: editorial ? 'italic' : 'normal',
            fontWeight: editorial ? 400 : 500,
            fontSize: 28,
            lineHeight: 1.05,
            letterSpacing: editorial ? 0 : '-0.02em',
          }}
        >
          {tr(lang, 'Nueva colección', 'New collection')}
        </strong>
        <span style={{ fontSize: 13, opacity: 0.75 }}>{tr(lang, 'Mismo componente, tokens distintos.', 'Same component, different tokens.')}</span>
      </div>
    </div>
  );
}

/* ── Control: stock thresholds ───────────────── */
function ControlDemo({ lang }: { lang: Lang }) {
  const [stock, setStock] = useState(12);
  const threshold = 10;
  const state = stock === 0 ? 'out' : stock <= threshold ? 'low' : 'ok';
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="demo-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <strong>Rosa Porcelana</strong>
          <div className="shv-small" style={{ color: 'var(--ink-faint)' }}>
            {tr(lang, 'Umbral de stock bajo', 'Low-stock threshold')}: {threshold}
          </div>
        </div>
        <Tone tone={state === 'ok' ? 'success' : state === 'low' ? 'warning' : 'danger'}>
          {state === 'ok' ? tr(lang, 'En stock', 'In stock') : state === 'low' ? tr(lang, 'Stock bajo', 'Low stock') : tr(lang, 'Agotado', 'Sold out')}
        </Tone>
      </div>
      <div className="demo-row">
        <Button variant="secondary" size="s" onClick={() => setStock((s) => Math.max(0, s - 1))} aria-label={tr(lang, 'Restar una unidad', 'Remove one unit')}>
          −
        </Button>
        <output className="shv-num" style={{ fontSize: 28, minWidth: 48, textAlign: 'center' }} aria-live="polite">
          {stock}
        </output>
        <Button variant="secondary" size="s" onClick={() => setStock((s) => s + 1)} aria-label={tr(lang, 'Sumar una unidad', 'Add one unit')}>
          +
        </Button>
        <Button variant="quiet" size="s" onClick={() => setStock(0)}>
          {tr(lang, 'Marcar agotado', 'Mark sold out')}
        </Button>
      </div>
      <p className="shv-small" style={{ color: 'var(--ink-faint)', margin: 0 }}>
        {tr(lang, 'Simulación local en tu navegador. En ', 'Local simulation in your browser. In ')}
        <a href="/control">Control</a>
        {tr(lang, ' cada cambio se guarda en PostgreSQL y queda en la auditoría.', ' every change is stored in PostgreSQL and audited.')}
      </p>
    </div>
  );
}

/* ── Connect: real integration status from the server ───────────────── */
interface Health {
  database: { kind: string; persistent: boolean };
  demo: boolean;
  integrations: Array<{ id: string; name: string; status: string; label: string }>;
}
function ConnectDemo({ lang }: { lang: Lang }) {
  const [data, setData] = useState<Health | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      setData(await getJson<Health>('/api/health'));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="demo-row">
        <Button size="s" onClick={run} loading={busy}>
          {tr(lang, 'Consultar estado real', 'Check real status')}
        </Button>
      </div>
      {err ? <p role="alert">{err}</p> : null}
      {data ? (
        <ul className="demo-checks" aria-live="polite">
          {data.integrations.map((i) => (
            <li key={i.id}>
              <span data-ok={i.status === 'configured'}>{i.status === 'configured' ? '●' : '○'}</span>
              <span>{i.name}</span>
              <span className="shv-mono">{i.label}</span>
            </li>
          ))}
          <li>
            <span data-ok="true">●</span>
            <span>{tr(lang, 'Base de datos', 'Database')}</span>
            <span className="shv-mono">
              {data.database.kind}
              {data.database.persistent ? '' : tr(lang, ' · temporal', ' · ephemeral')}
            </span>
          </li>
        </ul>
      ) : null}
    </div>
  );
}

/* ── Tap: QR + NFC capability ───────────────── */
function TapDemo({ lang }: { lang: Lang }) {
  const [text, setText] = useState(() => (typeof window !== 'undefined' ? `${window.location.origin}/lab/flora` : 'https://example.com'));
  const qr = useMemo(() => {
    try {
      return encode(text || ' ', { ecc: 'M', border: 1 });
    } catch {
      return null;
    }
  }, [text]);
  const nfc = typeof window !== 'undefined' && 'NDEFReader' in window;
  return (
    <div className="demo-qr">
      {qr ? (
        <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label={tr(lang, `Código QR para ${text}`, `QR code for ${text}`)} shapeRendering="crispEdges">
          {qr.data.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill="#0a0c0f" /> : null)))}
        </svg>
      ) : null}
      <div style={{ display: 'grid', gap: 10 }}>
        <label className="shv-field">
          <span className="shv-field__label">{tr(lang, 'Contenido del QR', 'QR content')}</span>
          <input className="shv-input" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="shv-small" style={{ margin: 0, color: 'var(--ink-muted)' }}>
          NFC: {nfc ? tr(lang, 'tu navegador admite Web NFC.', 'your browser supports Web NFC.') : tr(lang, 'este navegador no admite Web NFC (solo Chrome para Android).', 'this browser does not support Web NFC (Chrome on Android only).')}
        </p>
      </div>
    </div>
  );
}

/* ── Local: structured data preview ───────────────── */
const LOCAL_TYPES = { Florist: ['Florería', 'Florist'], Restaurant: ['Restaurante', 'Restaurant'], BarberShop: ['Barbería', 'Barber shop'], AutoDealer: ['Concesionario', 'Car dealer'] } as const;
function LocalDemo({ lang }: { lang: Lang }) {
  const [name, setName] = useState('Atelier Flora');
  const [city, setCity] = useState('Houston');
  const [type, setType] = useState<keyof typeof LOCAL_TYPES>('Florist');
  const jsonLd = JSON.stringify(
    { '@context': 'https://schema.org', '@type': type, name: name.slice(0, 80), address: { '@type': 'PostalAddress', addressLocality: city.slice(0, 60) }, availableLanguage: ['es', 'en'] },
    null,
    2,
  );
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="site-grid-2">
        <label className="shv-field">
          <span className="shv-field__label">{tr(lang, 'Nombre del negocio', 'Business name')}</span>
          <input className="shv-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="shv-field">
          <span className="shv-field__label">{tr(lang, 'Ciudad', 'City')}</span>
          <input className="shv-input" value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} />
        </label>
      </div>
      <Segmented label={tr(lang, 'Tipo', 'Type')} value={type} onChange={setType} options={(Object.keys(LOCAL_TYPES) as Array<keyof typeof LOCAL_TYPES>).map((k) => ({ value: k, label: LOCAL_TYPES[k][lang === 'es' ? 0 : 1] }))} />
      <pre className="demo-out" aria-label="JSON-LD">
        {jsonLd}
      </pre>
      <p className="shv-small" style={{ margin: 0, color: 'var(--ink-faint)' }}>
        {tr(lang, 'Vista previa: no se publica nada.', 'Preview only: nothing is published.')}
      </p>
    </div>
  );
}

/* ── Dashboard: fictitious data, labelled ───────────────── */
function DashboardDemo({ lang }: { lang: Lang }) {
  const bars = useMemo(() => {
    const r = seeded(42);
    return Array.from({ length: 14 }, () => Math.round(18 + r() * 82));
  }, []);
  const max = Math.max(...bars);
  const total = bars.reduce((a, b) => a + b, 0) * 1100;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="demo-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <div className="shv-eyebrow">{tr(lang, 'Ventas · 14 días', 'Sales · 14 days')}</div>
          <div className="shv-num" style={{ fontSize: 30 }}>
            {formatMoney(total)}
          </div>
        </div>
        <Tone tone="warning">{tr(lang, 'Datos ficticios', 'Fictitious data')}</Tone>
      </div>
      <div className="demo-bars" role="img" aria-label={tr(lang, 'Gráfico de barras con datos ficticios', 'Bar chart with fictitious data')}>
        {bars.map((b, i) => (
          <span key={i} style={{ height: `${(b / max) * 100}%`, ['--i' as string]: i }} data-peak={b === max || undefined} />
        ))}
      </div>
    </div>
  );
}

/* ── Intelligence: policy evaluation ───────────────── */
const AI_EN: Record<AiActionCategory, string> = {
  read: 'Read reports',
  draft_text: 'Draft a text',
  catalog_change: 'Change products',
  price_change: 'Change prices',
  inventory_change: 'Adjust inventory',
  refund: 'Issue a refund',
  customer_message: 'Message a customer',
  data_export: 'Export data',
  settings_change: 'Change settings',
};
function IntelligenceDemo({ lang }: { lang: Lang }) {
  const [category, setCategory] = useState<AiActionCategory>('price_change');
  const [role, setRole] = useState<Role>('manager');
  const [count, setCount] = useState(3);
  const decision = evaluateAiAction({ category, description: 'demo', affectedCount: count, amountCents: category === 'refund' ? 4500 : undefined }, role);
  const label = { auto: tr(lang, 'Automático', 'Automatic'), confirm: tr(lang, 'Requiere confirmación humana', 'Needs human confirmation'), deny: tr(lang, 'Denegado', 'Denied') }[decision.decision];
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="site-grid-2">
        <label className="shv-field">
          <span className="shv-field__label">{tr(lang, 'Acción propuesta por la IA', 'Action proposed by AI')}</span>
          <select className="shv-select" value={category} onChange={(e) => setCategory(e.target.value as AiActionCategory)}>
            {(Object.keys(AI_ACTION_LABELS) as AiActionCategory[]).map((k) => (
              <option key={k} value={k}>
                {lang === 'es' ? AI_ACTION_LABELS[k] : AI_EN[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="shv-field">
          <span className="shv-field__label">{tr(lang, 'Rol de quien la usa', 'Role of the user')}</span>
          <select className="shv-select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {(['owner', 'admin', 'manager', 'staff'] as Role[]).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="shv-field">
        <span className="shv-field__label">
          {tr(lang, 'Registros afectados', 'Records affected')}: {count}
        </span>
        <input type="range" min={1} max={40} value={count} onChange={(e) => setCount(Number(e.target.value))} />
      </label>
      <div aria-live="polite" style={{ display: 'grid', gap: 6 }}>
        <Tone tone={decision.decision === 'auto' ? 'success' : decision.decision === 'confirm' ? 'warning' : 'danger'}>{label}</Tone>
        <ul className="shv-small" style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-muted)' }}>
          {decision.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ── Commerce: payment state machine ───────────────── */
function CommerceDemo({ lang }: { lang: Lang }) {
  const order = { totalCents: 4800, currency: 'USD' };
  const [status, setStatus] = useState<PaymentStatus>('unpaid');
  const [log, setLog] = useState<string[]>([]);
  const fire = (label: string, ev: PaymentEvent) => {
    const t = nextPaymentStatus(status, ev, order);
    setStatus(t.status);
    setLog((l) => [`${label} → ${t.status}${t.changed ? '' : ' (sin cambio)'} · ${t.reason}`, ...l].slice(0, 6));
  };
  const states: PaymentStatus[] = ['unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded', 'amount_mismatch'];
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="demo-state" aria-live="polite">
        {states.map((s) => (
          <span key={s} data-active={s === status || undefined}>
            {s}
          </span>
        ))}
      </div>
      <div className="demo-row">
        <Button size="s" variant="secondary" onClick={() => fire('checkout', { kind: 'checkout_started' })}>
          {tr(lang, 'Iniciar pago', 'Start checkout')}
        </Button>
        <Button size="s" variant="secondary" onClick={() => fire('paid $48', { kind: 'payment_succeeded', amountCents: 4800, currency: 'USD' })}>
          {tr(lang, 'Pago $48 (repetible)', 'Paid $48 (repeatable)')}
        </Button>
        <Button size="s" variant="secondary" onClick={() => fire('paid $40', { kind: 'payment_succeeded', amountCents: 4000, currency: 'USD' })}>
          {tr(lang, 'Pago de monto incorrecto', 'Wrong amount')}
        </Button>
        <Button size="s" variant="secondary" onClick={() => fire('failed', { kind: 'payment_failed' })}>
          {tr(lang, 'Pago fallido', 'Payment failed')}
        </Button>
        <Button size="s" variant="secondary" onClick={() => fire('refund $48', { kind: 'refunded', refundedTotalCents: 4800 })}>
          {tr(lang, 'Reembolso total', 'Full refund')}
        </Button>
        <Button size="s" variant="quiet" onClick={() => (setStatus('unpaid'), setLog([]))}>
          {tr(lang, 'Reiniciar', 'Reset')}
        </Button>
      </div>
      {log.length ? <pre className="demo-out">{log.join('\n')}</pre> : null}
    </div>
  );
}

/* ── Infrastructure: live RLS probe ───────────────── */
interface Probe {
  database: string;
  durationMs: number;
  results: Array<{ test: string; outcome: string; blocked: boolean }>;
}
function InfrastructureDemo({ lang }: { lang: Lang }) {
  const [data, setData] = useState<Probe | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      setData(await getJson<Probe>('/api/demo/isolation'));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="demo-row">
        <Button size="s" onClick={run} loading={busy}>
          {tr(lang, 'Ejecutar sonda de aislamiento', 'Run isolation probe')}
        </Button>
        {data ? (
          <span className="shv-small" style={{ color: 'var(--ink-faint)' }}>
            {data.database} · {data.durationMs} ms
          </span>
        ) : null}
      </div>
      {err ? <p role="alert">{err}</p> : null}
      {data ? (
        <ul className="demo-checks" aria-live="polite">
          {data.results.map((r) => (
            <li key={r.test}>
              <span data-ok={r.blocked}>{r.blocked ? '✓' : '✕'}</span>
              <span>{r.test}</span>
              <span className="shv-mono" style={{ maxWidth: 260, textAlign: 'right' }}>
                {r.blocked ? tr(lang, 'Bloqueado', 'Blocked') : tr(lang, 'NO bloqueado', 'NOT blocked')}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ── Security: inspect this page's real headers ───────────────── */
const HEADER_CHECKS = ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'x-frame-options', 'cross-origin-opener-policy', 'permissions-policy', 'strict-transport-security'];
function SecurityDemo({ lang }: { lang: Lang }) {
  const [rows, setRows] = useState<Array<{ name: string; value: string | null }> | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const res = await fetch(window.location.pathname, { method: 'HEAD', cache: 'no-store' });
      setRows(HEADER_CHECKS.map((name) => ({ name, value: res.headers.get(name) })));
    } finally {
      setBusy(false);
    }
  };
  const https = typeof window !== 'undefined' && window.location.protocol === 'https:';
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="demo-row">
        <Button size="s" onClick={run} loading={busy}>
          {tr(lang, 'Inspeccionar cabeceras', 'Inspect headers')}
        </Button>
      </div>
      {rows ? (
        <ul className="demo-checks" aria-live="polite">
          {rows.map((r) => (
            <li key={r.name}>
              <span data-ok={!!r.value}>{r.value ? '✓' : '–'}</span>
              <span className="shv-mono">{r.name}</span>
              <span className="shv-small" style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.value ?? ''}>
                {r.value ?? (r.name === 'strict-transport-security' && !https ? tr(lang, 'solo sobre HTTPS', 'HTTPS only') : tr(lang, 'ausente', 'missing'))}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ── Digital Experiences ───────────────── */
function ExperiencesDemo({ lang }: { lang: Lang }) {
  return (
    <div className="demo-row" style={{ justifyContent: 'space-between' }}>
      <div style={{ display: 'grid', gap: 4 }}>
        <strong>Atelier Flora</strong>
        <span className="shv-small" style={{ color: 'var(--ink-muted)' }}>
          {tr(lang, '17 variedades · envolturas · listones · tarjeta · pedidos de prueba', '17 varieties · wraps · ribbons · card · test orders')}
        </span>
      </div>
      <div className="demo-row">
        <StatusBadge status="prototype" lang={lang} />
        <a className="shv-btn" data-variant="primary" data-size="s" href="/lab/flora">
          <span className="shv-btn__face">{tr(lang, 'Componer un ramo', 'Compose a bouquet')} →</span>
        </a>
      </div>
    </div>
  );
}

export const DEMOS: Record<DivisionId, (p: { lang: Lang }) => React.ReactNode> = {
  studio: StudioDemo,
  control: ControlDemo,
  connect: ConnectDemo,
  tap: TapDemo,
  local: LocalDemo,
  dashboard: DashboardDemo,
  intelligence: IntelligenceDemo,
  experiences: ExperiencesDemo,
  commerce: CommerceDemo,
  infrastructure: InfrastructureDemo,
  security: SecurityDemo,
};
